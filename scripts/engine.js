/* Gacha Manhwa — les tirages, inventaires et achats sont calculés chez le MJ. */
import {
  MOD, CAT, esc, setting, uid, rankList, rankColor, tierOf, tierRank, poolOf, bannerById,
  bannerLive, goldKey, goldOf, walletOf, fragFor, fragName, fmt, catApi, catDB, itemById,
  catIconPath, shopCfg, ticketImg, fakeTier, boughtOf, resetOf, periodKey, itemPic, pityIdx, loadVis, vis
} from "./data.js";

const fail = msg => ({ ok: false, msg });
const activeGm = () => game.users.activeGM ?? game.users.find(u => u.isGM && u.active);
const handlers = new Map(), listeners = new Map(), waiting = new Map(), seen = new Map();
export const onGm = (op, fn) => handlers.set(op, fn);
export function onBroadcast(op, fn) {
  if (!listeners.has(op)) listeners.set(op, new Set());
  listeners.get(op).add(fn);
}

/* Même clé que Manhwa Sheet et la Boutique. Seules les écritures sur la même
 * fiche ou le même réglage se bloquent mutuellement. */
const LOCKS = globalThis.__manhwaLocks ||= new Map();
export function withLock(key, fn) {
  const previous = LOCKS.get(key) || Promise.resolve();
  const run = previous.then(fn);
  const tail = run.catch(() => {});
  LOCKS.set(key, tail);
  tail.then(() => { if (LOCKS.get(key) === tail) LOCKS.delete(key); });
  return run;
}
export const actorLock = (actor, fn) => withLock(`actor:${actor?.uuid || actor}`, fn);
const historyLock = fn => withLock(`set:${MOD}.history`, fn);

async function runLocal(op, data, userId) {
  const fn = handlers.get(op);
  if (!fn) return fail("Action inconnue.");
  try {
    const run = () => fn(data, userId);
    return await (op === "clearHistory" ? historyLock(run) : run());
  } catch (error) {
    console.error(MOD, op, error);
    return fail(`Opération interrompue. ${error.message}`);
  }
}
function unpack(r) {
  if (r?.msg) ui.notifications[r.ok === false ? "warn" : "info"](esc(r.msg));
  return r?.ok === false ? null : (r?.value ?? null);
}
export async function gmDo(op, data = {}) {
  if (game.user.isGM) return unpack(await runLocal(op, data, game.user.id));
  const gm = activeGm();
  if (!gm) return unpack(fail("Aucun MJ connecté. Les synthèses passent par le MJ."));
  const rid = uid();
  return new Promise(resolve => {
    const finish = reply => {
      clearTimeout(timer);
      waiting.delete(rid);
      resolve(unpack(reply));
    };
    const timer = setTimeout(() => finish(fail("Le MJ n'a pas répondu. Vérifie ta fiche avant de recommencer.")), 30000);
    waiting.set(rid, { gm: gm.id, finish });
    try { game.socket.emit(`module.${MOD}`, { op, data, from: game.user.id, rid }); }
    catch { finish(fail("Envoi impossible. Vérifie ta connexion.")); }
  });
}
function receive(op, data, from) {
  for (const fn of listeners.get(op) || []) {
    try { Promise.resolve(fn(data, from)).catch(error => console.warn(MOD, op, error)); }
    catch (error) { console.warn(MOD, op, error); }
  }
}
export function broadcast(op, data) {
  game.socket.emit(`module.${MOD}`, { op: "bc", bop: op, data, from: game.user.id });
  receive(op, data, game.user.id);
}
let currentSocket;
export function initSocket() {
  if (currentSocket === game.socket) return;
  currentSocket = game.socket;
  game.socket.on(`module.${MOD}`, async m => {
    if (!m) return;
    if (m.op === "reply") {
      const pending = waiting.get(m.rid);
      if (pending && m.to === game.user.id && m.from === pending.gm) pending.finish(m);
      return;
    }
    const sender = game.users.get(m.from);
    if (!sender?.active) return;
    if (m.op === "bc") {
      if (m.bop === "show" && !sender.isGM) return;
      return receive(m.bop, m.data, m.from);
    }
    // Un MJ exécute en local. Refuser les demandes à son nom, anonymes ou en double.
    if (!game.user.isGM || game.user.id !== activeGm()?.id || sender.isGM || !handlers.has(m.op)) return;
    if (typeof m.rid !== "string" || !m.rid || m.rid.length > 128) return;
    const key = `${m.from}:${m.rid}`, now = Date.now();
    for (const [k, t] of seen) { if (now - t <= 60000) break; seen.delete(k); }
    if (seen.has(key)) return;
    seen.set(key, now);
    const r = await runLocal(m.op, m.data || {}, sender.id);
    game.socket.emit(`module.${MOD}`, {
      op: "reply", from: game.user.id, to: sender.id, rid: m.rid,
      ok: r?.ok !== false, msg: r?.msg || "", value: r?.value ?? null
    });
  });
}

function forActor(fn) {
  return async (data, userId) => {
    const user = game.users.get(userId);
    const actor = user && typeof data.actor === "string" && data.actor ? await fromUuid(data.actor) : null;
    if (!actor || actor.type !== "character") return fail("Personnage introuvable.");
    return actorLock(actor, () => {
      if (!user.isGM && !actor.testUserPermission(user, "OWNER")) return fail("Ce personnage n'est pas à toi.");
      return fn(data, actor, user);
    });
  };
}

/* Probabilités. Construire la répartition des lots une seule fois pour les dix
 * tirages. Les rangs sans objets gardent l'ancien repli sur le rang le plus
 * proche, sans réactiver un rang à 0 %. */
const randomWord = new Uint32Array(1);
function rnd() { crypto.getRandomValues(randomWord); return randomWord[0] / 4294967296; }
const pickOne = list => list[Math.floor(rnd() * list.length)];
function rollRank(rates) {
  let x = rnd() * 100, last;
  for (const [rank, weight] of Object.entries(rates)) {
    if (weight <= 0) continue;
    if (x < weight) return rank;
    x -= weight;
    last = rank;
  }
  return last; // arrondi flottant à la borne supérieure
}
function distribution(b, pool) {
  const ranks = rankList();
  const weights = ranks.map(r => {
    const w = Number(b.rates?.[r]);
    return Number.isFinite(w) && w > 0 ? w : 0;
  });
  const eligible = ranks.map((_, i) => i).filter(i => weights[i] && pool[ranks[i]]?.length);
  const total = weights.reduce((sum, w) => sum + w, 0);
  const base = ranks.map(() => 0);
  if (eligible.length && Number.isFinite(total)) {
    weights.forEach((weight, i) => {
      if (!weight) return;
      const j = eligible.reduce((a, v) => Math.abs(v - i) < Math.abs(a - i) ? v : a);
      base[j] += weight / total * 100;
    });
  }
  const last = eligible.at(-1) ?? -1;
  // Les compteurs partagés restent calculés sur les seuils habituels
  // lorsque cette bannière n'active pas la garantie correspondante.
  const pi = b.pity?.on ? Math.min(pityIdx(b), last) : pityIdx(b);
  const minRank = ranks.indexOf(b.g10?.min || "B");
  const min = b.g10?.on ? Math.min(minRank, last) : minRank;
  return { ranks, base, pi, min, valid: last >= 0 && Number.isFinite(total) };
}
function nextRates(b, st, { ranks, base, pi, min }) {
  const rates = base.slice();
  if (b.pity?.on && pi >= 0) {
    const count = (Number(st.n) || 0) + 1;
    const hard = Number(b.pity.hard) || 90, soft = Number(b.pity.soft) || hard;
    const step = Math.max(0, Number(b.pity.step) || 0);
    const high = base.slice(pi).reduce((sum, w) => sum + w, 0);
    const low = base.slice(0, pi).reduce((sum, w) => sum + w, 0);
    const target = count >= hard ? 100 : Math.min(100, high + step * Math.max(0, count - soft + 1));
    if (target > high && low > 0 && high > 0) {
      for (let i = 0; i < rates.length; i++) rates[i] *= i >= pi ? target / high : (100 - target) / low;
    }
  }
  if (b.g10?.on && Number(st.n10) >= 9 && min >= 0) {
    rates.fill(0, 0, min);
    const total = rates.reduce((sum, w) => sum + w, 0);
    if (total > 0) for (let i = min; i < rates.length; i++) rates[i] = rates[i] / total * 100;
  }
  return Object.fromEntries(ranks.map((rank, i) => [rank, rates[i]]));
}
/** Taux du prochain tirage, normalisés sur 100. Le poids d’un rang vide va
 * au rang disponible de taux positif le plus proche (le plus bas à égalité).
 * Le minimum sur dix et la pitié sont appliqués après cette redistribution. */
export function effectiveRates(b, st = {}, pool = poolOf(b)) {
  return nextRates(b, st, distribution(b, pool));
}
function picker(b, pool, st, dist) {
  const featured = new Set(b.featured || []), groups = new Map();
  const chance = Math.max(0, Math.min(100, Number(b.featRate ?? 50)));
  return forced => {
    if (forced) {
      const feat = featured.has(forced.id);
      if (feat) st.g = false;
      return { e: forced, feat };
    }
    const rank = rollRank(nextRates(b, st, dist)), list = pool[rank];
    if (!list?.length) throw new Error("Aucun objet disponible à ce rang.");
    if (!featured.size) return { e: pickOne(list), feat: false };
    if (!groups.has(rank)) {
      const yes = [], no = [];
      for (const e of list) (featured.has(e.id) ? yes : no).push(e);
      groups.set(rank, { yes, no });
    }
    const { yes, no } = groups.get(rank);
    if (!yes.length) return { e: pickOne(no), feat: false };
    const feat = !no.length || (b.featGuarantee && st.g) || rnd() * 100 < chance;
    if (feat || b.featGuarantee) st.g = !feat;
    return { e: pickOne(feat ? yes : no), feat };
  };
}

/* Tickets. On cherche la somme exacte, sans casser un ticket ×10 pour un
 * tirage simple ni refuser une combinaison valide de tickets personnalisés. */
const quantity = it => {
  const n = Number(it?.system?.quantity ?? 1);
  return it && Number.isSafeInteger(n) && n > 0 ? n : 0;
};
function ticketItems(actor, b) {
  const refs = (b.tickets || []).filter(t => String(t.ref || "").trim());
  if (!actor || !refs.length) return [];
  const out = [];
  for (const it of actor.items.values()) {
    const cid = it.flags?.[CAT]?.id, own = it.flags?.[MOD]?.ticket;
    for (const t of refs) {
      const ref = String(t.ref).trim();
      if (cid === ref || it.name === ref || (own && (own === ref || own === b.id))) {
        const pulls = Number(t.pulls ?? 1);
        if (Number.isSafeInteger(pulls) && pulls > 0 && quantity(it)) out.push({ it, pulls });
        break;
      }
    }
  }
  return out;
}
export function ticketPulls(actor, b) {
  return ticketItems(actor, b).reduce((sum, { it, pulls }) => sum + pulls * quantity(it), 0);
}
function ticketsFor(actor, b, count) {
  if (count !== 1 && count !== 10) return null;
  const sums = [[]];
  for (const { it, pulls } of ticketItems(actor, b).sort((a, b) => b.pulls - a.pulls)) {
    for (let start = count - pulls; start >= 0; start--) {
      if (!sums[start]) continue;
      for (let n = 1; n <= quantity(it) && start + n * pulls <= count; n++) {
        sums[start + n * pulls] ??= [...sums[start], { it, left: quantity(it) - n }];
      }
    }
    if (sums[count]) return sums[count];
  }
  return null;
}
export const canPayTickets = (actor, b, count) => !!ticketsFor(actor, b, count);
export function ticketCount(actor, b, count) {
  const plan = ticketsFor(actor, b, count);
  return plan ? plan.reduce((n, { it, left }) => n + quantity(it) - left, 0) : null;
}

// Le Catalogue charge sa base en asynchrone au ready. Une demande réseau
// peut parvenir au MJ avant que celui-ci n'ait ouvert une seule fenêtre.
function ensureCatalogue() {
  const api = catApi();
  if (api?.loadBase && !catDB()) return api.loadBase();
}

/* Préparer les objets avant toute écriture. Un gabarit cassé ne doit pas
 * devenir un objet vide facturé au joueur. */
function ticketData(e) {
  return {
    name: e.n, type: "item", img: ticketImg(e),
    system: { rank: e.rang, rarity: e.rar, quantity: 1, description: `<p>${esc(e.desc)}</p>`, lore: `<p><em>${esc(e.lore)}</em></p>` },
    flags: { [MOD]: { ticket: e.id } }
  };
}
async function itemData(e) {
  if (e.virtual) return ticketData(e);
  const api = catApi();
  const d = api?.itemData ? await api.itemData(e, undefined, catDB())
    : { name: e.n, type: "item", img: catIconPath(e), system: { rank: e.rang, quantity: 1 } };
  if (!d) throw new Error(`Objet indisponible « ${e.n} ».`);
  foundry.utils.setProperty(d, `flags.${CAT}.id`, e.id);
  return d;
}
function cosmeticId(e) {
  if (!e.cosm) return null;
  const id = e.gid || e.cosm;
  if (typeof id !== "string" || !globalThis.MANHWA?.cosmetics?.unlock) throw new Error("Cosmétique indisponible.");
  return id;
}
const isCurrency = k => k === "stellar" || k === "astral";
function addFragments(gain, rank) {
  const f = fragFor(rank);
  if (!isCurrency(f.c) || !Number.isFinite(f.n) || f.n < 0) throw new Error("Valeur de fragments invalide.");
  gain[f.c] += f.n;
  return f;
}
function credit(actor, gain, patch) {
  if (!gain.stellar && !gain.astral) return;
  const w = walletOf(actor);
  patch[`flags.${MOD}.wallet`] = { stellar: w.stellar + gain.stellar, astral: w.astral + gain.astral };
}
function checked(result, count) {
  if (result === false || result == null || (count != null && result.length !== count)) {
    throw new Error("Écriture refusée ou incomplète sur la fiche.");
  }
  return result;
}

/* Un seul changement de fiche pour le prix, les garanties et le portefeuille.
 * Les objets sont traités par lots. Si une étape échoue, défaire également
 * les créations et les piles déjà modifiées, dans l'ordre inverse. */
class Inventory {
  constructor(actor) {
    this.actor = actor;
    this.quantities = new Map();
    this.create = [];
    this.unlock = new Set();
  }
  left(it) { return this.quantities.get(it) ?? quantity(it); }

  commit(patch) {
    // Deux personnages peuvent partager le téléphone d'un même joueur.
    // Le verrou du personnage seul ne protège pas ce déblocage.
    if ([...this.unlock].some(id => id.startsWith("phone:"))) {
      return withLock(`set:${MOD}.phone`, () => {
        for (const id of this.unlock) {
          if (globalThis.MANHWA.cosmetics.owns(this.actor, id)) throw new Error("Cosmétique déjà débloqué.");
        }
        return this.apply(patch);
      });
    }
    return this.apply(patch);
  }
  async apply(patch) {
    const actor = this.actor, undo = [], remove = [], update = [], restore = [];
    for (const [it, q] of this.quantities) {
      if (!Number.isSafeInteger(q) || q < 0) throw new Error("Quantité invalide.");
      if (q === quantity(it)) continue;
      if (!q) remove.push(it.toObject());
      else {
        update.push({ _id: it.id, "system.quantity": q });
        restore.push({ _id: it.id, "system.quantity": quantity(it) });
      }
    }
    let made = [];
    try {
      if (update.length) {
        const changed = await actor.updateEmbeddedDocuments("Item", update);
        const ids = new Set((changed || []).map(it => it.id));
        const back = restore.filter(u => ids.has(u._id));
        if (back.length) undo.push(() => actor.updateEmbeddedDocuments("Item", back).then(r => checked(r, back.length)));
        checked(changed, update.length);
      }
      if (remove.length) {
        const removed = await actor.deleteEmbeddedDocuments("Item", remove.map(it => it._id));
        const ids = new Set((removed || []).map(it => it.id));
        const back = remove.filter(it => ids.has(it._id));
        if (back.length) undo.push(() => actor.createEmbeddedDocuments("Item", back, { keepId: true }).then(r => checked(r, back.length)));
        checked(removed, remove.length);
      }
      if (this.create.length) {
        made = await actor.createEmbeddedDocuments("Item", this.create);
        const ids = (made || []).map(it => it?.id).filter(Boolean);
        if (ids.length) undo.push(() => actor.deleteEmbeddedDocuments("Item", ids).then(r => checked(r, ids.length)));
        checked(ids, this.create.length);
      }
      for (const id of this.unlock) {
        const { cosmetics, phone } = globalThis.MANHWA;
        if (id.startsWith("phone:") && phone?.isUnlocked && phone?.unlock) {
          // Un téléphone est partagé par les joueurs propriétaires. Ne jamais
          // retirer un déblocage acquis auparavant par un autre propriétaire.
          const raw = id.slice(6);
          for (const u of game.users.filter(u => !u.isGM && actor.testUserPermission(u, "OWNER"))) {
            if (!phone.isUnlocked(u, raw)) undo.push(() => phone.unlock(u.id, raw, false));
          }
        } else undo.push(() => cosmetics.unlock(actor, id, false));
        checked(await cosmetics.unlock(actor, id, true));
      }
      if (Object.keys(patch).length) checked(await actor.update(patch));
      return made;
    } catch (error) {
      let incomplete = false;
      for (const restoreStep of undo.reverse()) {
        try { checked(await restoreStep()); }
        catch (e) { incomplete = true; console.error(MOD, "Restauration", e); }
      }
      if (incomplete) {
        ui.notifications.error(`Synthèse interrompue. Le MJ doit vérifier la fiche de ${esc(actor.name)}.`);
        throw new Error("Restauration incomplète. Préviens le MJ avant de recommencer.");
      }
      throw error;
    }
  }
}

/* ── Tirage ── */
const receipts = new Map();
function remember(pid, actor, user, results) {
  const lines = new Map();
  for (const { item, id, r } of results) {
    if (!item) continue;
    if (!lines.has(item)) lines.set(item, { id, r, remaining: 0 });
    lines.get(item).remaining++;
  }
  if (!lines.size) return;
  for (const [item, line] of lines) line.floor = Math.max(0, quantity(actor.items.get(item)) - line.remaining);
  // Reçus de scène éphémères, aucune écriture supplémentaire dans le monde.
  if (receipts.size >= 256) receipts.delete(receipts.keys().next().value);
  receipts.set(pid, { actor: actor.uuid, user: user.id, lines });
}

async function draw({ banner, count = 1, pay = "gold", expectedCost }, actor, user) {
  await ensureCatalogue();
  if (setting("catalogueArt") && !vis() && catApi()?.visual) await loadVis();
  const b = bannerById(banner);
  if (!b || (!user.isGM && !bannerLive(b))) return fail("Cette bannière n'est pas ouverte.");
  if (![1, 10].includes(count) || !["gold", "ticket"].includes(pay)) return fail("Tirage invalide.");
  const inventory = new Inventory(actor), patch = {};
  let paid;
  if (pay === "ticket") {
    const tickets = ticketsFor(actor, b, count);
    if (!tickets) return fail(count === 1 ? "Il faut un ticket ×1 pour ce tirage." : "Pas assez de tickets compatibles pour un ×10.");
    for (const { it, left } of tickets) inventory.quantities.set(it, left);
    paid = "tickets";
  } else {
    const cost = Number(count === 10 ? b.cost?.x10 : b.cost?.x1);
    if (!Number.isFinite(cost) || cost < 0 || (expectedCost !== undefined && expectedCost !== cost)) {
      return fail("Le prix du tirage a changé. Vérifie la bannière.");
    }
    const balance = goldOf(actor);
    if (balance < cost) return fail(`Pas assez de Gold (${fmt(cost)} requis).`);
    if (cost) patch[`system.resources.${goldKey()}`] = balance - cost;
    paid = cost ? `${fmt(cost)} G` : "gratuit";
  }

  const pool = poolOf(b), dist = distribution(b, pool);
  if (!dist.valid) return fail("Cette bannière ne contient aucun lot avec un taux positif.");
  const group = b.group || b.id;
  const st = { n: 0, n10: 0, g: false, ...actor.flags?.[MOD]?.pity?.[group] };
  const pick = picker(b, pool, st, dist);
  const forced = actor.flags?.[MOD]?.force;
  const fixed = forced && (!forced.banner || forced.banner === b.id) ? itemById(forced.id) : null;
  const at = fixed ? Math.floor(rnd() * count) : -1;
  const results = [], gain = { stellar: 0, astral: 0 }, owned = new Map(), pending = new Map();
  for (const it of actor.items.values()) {
    const id = it.flags?.[CAT]?.id || it.flags?.[MOD]?.ticket;
    if (id && !owned.has(id) && inventory.left(it) > 0) owned.set(id, it);
  }
  for (let i = 0; i < count; i++) {
    const { e, feat } = pick(i === at ? fixed : null);
    const index = dist.ranks.indexOf(e.rang);
    st.n = index >= dist.pi ? 0 : (Number(st.n) || 0) + 1;
    st.n10 = index >= dist.min ? 0 : (Number(st.n10) || 0) + 1;
    const gid = cosmeticId(e);
    const dup = gid ? inventory.unlock.has(gid) || globalThis.MANHWA.cosmetics.owns(actor, gid)
      : owned.has(e.id) || pending.has(e.id);
    const pic = itemPic(e);
    const result = {
      id: e.id, n: e.n, r: e.rang, rar: e.rar || "", origin: e.origin || "", t: e.t, cat: e.cat || "",
      desc: String(e.desc || "").slice(0, 260), icon: pic || catIconPath(e), pic,
      dup, frag: null, feat, tier: tierOf(e.rang)
    };
    if (dup && (gid || b.dup !== "stack")) {
      result.frag = addFragments(gain, e.rang);
    } else if (gid) {
      inventory.unlock.add(gid);
    } else if (owned.has(e.id)) {
      const it = owned.get(e.id);
      inventory.quantities.set(it, inventory.left(it) + 1);
      result.item = it.id;
      result.stack = true;
    } else {
      if (!pending.has(e.id)) pending.set(e.id, { e, cards: [] });
      pending.get(e.id).cards.push(result);
    }
    results.push(result);
  }

  // Tous les exemplaires d'un même objet empilable partagent le même document,
  // y compris si le premier exemplaire vient du même tirage ×10.
  for (const { e, cards } of pending.values()) {
    const d = await itemData(e);
    if (cards.length > 1) foundry.utils.setProperty(d, "system.quantity", cards.length);
    foundry.utils.setProperty(d, `flags.${MOD}.from`, { banner: b.id, t: Date.now() });
    inventory.create.push(d);
  }
  patch[`flags.${MOD}.pity.${group}`] = st;
  if (fixed) patch[`flags.${MOD}.-=force`] = null;
  credit(actor, gain, patch);
  const pid = uid();
  const made = await inventory.commit(patch);
  let index = 0;
  for (const { cards } of pending.values()) {
    const id = made[index++].id;
    for (const card of cards) {
      card.item = id;
      if (cards.length > 1) card.stack = true;
    }
  }
  remember(pid, actor, user, results);
  return { ok: true, pid, b, actor, user, results, paid, gain };
}

const lockedDraw = forActor(draw);
onGm("pull", async (data, userId) => {
  const out = await lockedDraw(data, userId);
  if (!out.ok) return out;
  // La remise est définitive. Une erreur de chat, d'historique ou d'affichage
  // ne doit pas faire croire qu'il faut relancer un tirage déjà payé.
  const { pid, b, user, actor, results, paid, gain } = out;
  const best = results.reduce((tier, x) => tierRank(x.tier) > tierRank(tier) ? x.tier : tier, "low");
  const rec = {
    pid, t: Date.now(), user: userId, b: b.id, bn: b.name, a: actor.name, ai: actor.img, n: results.length, paid,
    res: results.map(({ id, n, r, rar, dup, frag, feat }) => ({ id, n, r, rar, dup, frag, feat })), gain
  };
  const warnings = [];
  const [history, chat] = await Promise.allSettled([addHistory(userId, rec), chatCard(actor, b, results, gain, paid)]);
  for (const [status, name] of [[history, "historique"], [chat, "chat"]]) {
    if (status.status === "rejected") {
      console.warn(MOD, name, status.reason);
      warnings.push(name);
    }
  }
  const lid = !data.solo && typeof data.lid === "string" ? data.lid : null;
  const members = lid && Array.isArray(data.members) ? data.members.filter(m => game.users.get(m?.user)?.active)
    .map(m => ({ user: m.user, rel: ["group", "friend"].includes(m.rel) ? m.rel : "other" })) : [];
  const show = {
    pid, user: userId, userName: user.name, actor: { name: actor.name, img: actor.img, uuid: actor.uuid },
    banner: { id: b.id, name: b.name, color: b.color, color2: b.color2 }, results, gain, best,
    fake: fakeTier(best, (Number(setting("fakeRate")) || 0) / 100), n: results.length,
    lid, members, at: lid ? game.time.serverTime + 1600 : null
  };
  show.announce = false;
  try { show.announce = queueAnnouncement(show, b); }
  catch (error) { console.warn(MOD, "Annonce indisponible", error); }
  if (!data.solo) {
    try { broadcast("show", show); }
    catch (error) { console.warn(MOD, "Diffusion indisponible", error); warnings.push("diffusion"); }
  }
  return { ok: true, value: show, msg: warnings.length ? `Synthèse effectuée. Échec de publication (${warnings.join(", ")}).` : "" };
});

function addHistory(userId, rec) {
  return historyLock(async () => {
    const h = setting("history") || {};
    const max = Math.max(1, Math.trunc(Number(setting("historyMax"))) || 300);
    const list = [rec, ...(h[userId] || []).slice(0, max - 1)];
    await game.settings.set(MOD, "history", { ...h, [userId]: list });
  });
}
const rankChip = r => `<b class="gm-rk" style="--rc:${esc(rankColor(r))}">${esc(r)}</b>`;
async function chatCard(actor, b, results, gain, paid) {
  if (!setting("chat")) return;
  const rows = results.map(x => `<li class="t-${x.tier}">${rankChip(x.r)}<span>${esc(x.n)}</span>${x.dup ? `<em>${x.frag ? `+${x.frag.n} ${x.frag.c === "astral" ? "✦" : "✧"}` : "+1"}</em>` : `<em class="new">NOUVEAU</em>`}</li>`).join("");
  const g = [gain.stellar ? `+${gain.stellar} ${esc(fragName("stellar"))}` : "", gain.astral ? `+${gain.astral} ${esc(fragName("astral"))}` : ""].filter(Boolean).join(" · ");
  await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<div class="gm-chat" style="--bc:${esc(b.color)}"><header><i class="fa-solid fa-wand-magic-sparkles"></i><div><small>SYNTHÈSE ×${results.length}</small><b>${esc(b.name)}</b></div></header><ul>${rows}</ul><footer>${esc(paid)}${g ? ` · ${g}` : ""}</footer></div>`, flags: { [MOD]: { pull: true } } });
}
// N'armer le délai de secours que si une annonce est réellement attendue.
const announcements = new Map();
function queueAnnouncement({ pid, user, actor, results }, b) {
  const nm = game.modules.get("notifications-manhwa");
  if (!b.announce || !nm?.active || !nm.api?.notify) return false;
  const threshold = Number(setting("announceRate") ?? 0.5);
  const eligible = results.filter(x => Number(b.rates?.[x.r]) > 0 && Number(b.rates[x.r]) <= threshold);
  if (!eligible.length) return false;
  const ranks = rankList();
  const best = eligible.reduce((a, z) => ranks.indexOf(a.r) >= ranks.indexOf(z.r) ? a : z);
  const rare = best.tier === "SSS", color = rare ? "#ffffff" : rankColor(best.r);
  const payload = {
    text: `${actor.name} a obtenu\n${best.n}`, top: `SYNTHÈSE · RANG ${best.r}`, bot: b.name, theme: "custom",
    colors: { main: color, glow: rare ? "#f5c518" : color }, position: "center",
    duration: rare ? 9 : 7, targets: "all", gmToo: true
  };
  announcements.set(pid, { user, payload, timer: setTimeout(() => fireAnn(pid), 120000) });
  return true;
}
async function fireAnn(pid) {
  const pending = announcements.get(pid);
  if (!pending) return;
  announcements.delete(pid);
  clearTimeout(pending.timer);
  try { await game.modules.get("notifications-manhwa")?.api?.notify?.(pending.payload); }
  catch (error) { console.warn(MOD, error); }
}
onGm("annNow", ({ pid }, userId) => {
  if (announcements.get(pid)?.user === userId) void fireAnn(pid);
  return { ok: true };
});

/* ── boutique d'échange ── */
onGm("buy", forActor(async ({ section, offer, qty = 1, expectedPrice, expectedCurrency, expectedId }, actor) => {
  const getSection = () => shopCfg().sections.find(s => s.id === section);
  let sec = getSection();
  let o = sec?.offers?.find(x => x.key === offer);
  // Les tickets et cosmétiques virtuels fonctionnent même sans Catalogue.
  if (o && !itemById(o.id) && !catDB()) {
    await ensureCatalogue();
    sec = getSection();
    o = sec?.offers?.find(x => x.key === offer);
  }
  if (!o) return fail("Offre introuvable.");
  const cur = o.currency || sec.currency || "stellar", unit = Number(o.price ?? 0);
  if (!Number.isFinite(unit) || unit < 0 || (expectedPrice !== undefined && expectedPrice !== unit)
    || (expectedId !== undefined && expectedId !== o.id) || (expectedCurrency !== undefined && expectedCurrency !== cur)) {
    return fail("L'offre a changé. Vérifie le prix avant de confirmer.");
  }
  if (!Number.isSafeInteger(qty) || qty < 1 || qty > 99) return fail("Quantité invalide.");
  if (cur !== "gold" && !isCurrency(cur)) return fail("Monnaie invalide.");
  const e = itemById(o.id);
  if (!e) return fail("Objet introuvable.");
  const gid = cosmeticId(e);
  if (gid && qty !== 1) return fail("Un seul déblocage par achat.");
  const bought = Number(boughtOf(actor, o)) || 0;
  if (Number(o.limit) > 0 && bought + qty > Number(o.limit)) return fail(`Limite de ${o.limit} achat(s) dépassée.`);
  const price = qty * unit;
  const balance = cur === "gold" ? goldOf(actor) : walletOf(actor)[cur];
  if (!Number.isFinite(price) || price > balance) return fail(`Pas assez de ${cur === "gold" ? "Gold" : fragName(cur)}.`);
  const inventory = new Inventory(actor);
  if (gid) {
    if (globalThis.MANHWA.cosmetics.owns(actor, gid)) return fail("Déjà débloqué.");
    if (gid.startsWith("phone:") && !game.users.find(u => !u.isGM && actor.testUserPermission(u, "OWNER"))) {
      return fail("Aucun joueur ne possède ce personnage.");
    }
    inventory.unlock.add(gid);
  } else {
    const stackable = e.virtual || e.t === "item" || /consommable|munition|ticket/i.test(e.cat || "");
    const ex = stackable && actor.items.find(it => (e.virtual ? it.flags?.[MOD]?.ticket : it.flags?.[CAT]?.id) === e.id);
    if (ex) inventory.quantities.set(ex, quantity(ex) + qty);
    else {
      const d = await itemData(e);
      foundry.utils.setProperty(d, "system.quantity", qty);
      inventory.create.push(d);
    }
  }
  const reset = resetOf(o);
  const patch = reset === "none"
    ? { [`flags.${MOD}.bought.${o.key}`]: bought + qty }
    : { [`flags.${MOD}.boughtP.${o.key}`]: { p: periodKey(reset), n: bought + qty } };
  if (price > 0) patch[cur === "gold" ? `system.resources.${goldKey()}` : `flags.${MOD}.wallet.${cur}`] = balance - price;
  await inventory.commit(patch);
  const msg = gid ? `${e.n} débloqué pour ${actor.name}` : `${e.n} ×${qty} → ${actor.name}`;
  return { ok: true, msg, value: true };
}));

/* Le reçu du MJ, jamais la valeur « stack » du client, détermine les unités
 * que cette scène peut transformer en fragments. */
onGm("decon", forActor(async ({ pid, items }, actor, user) => {
  const receipt = receipts.get(pid);
  if (!receipt || receipt.actor !== actor.uuid || receipt.user !== user.id) return fail("Cette synthèse n'est plus disponible.");
  if (!Array.isArray(items) || !items.length || items.length > 10) return fail("Sélection invalide.");
  const inventory = new Inventory(actor), used = new Map(), patch = {};
  const done = [], gain = { stellar: 0, astral: 0 };
  for (const { item } of items) {
    const it = actor.items.get(item), line = receipt.lines.get(item);
    const n = (used.get(item) || 0) + 1;
    if (!it || !line || line.id !== (it.flags?.[CAT]?.id || it.flags?.[MOD]?.ticket)
      || n > line.remaining || inventory.left(it) <= line.floor) {
      return fail("Sélection périmée. Aucun objet n'a été déconstruit.");
    }
    used.set(item, n);
    inventory.quantities.set(it, inventory.left(it) - 1);
    done.push({ item, ...addFragments(gain, line.r) });
  }
  credit(actor, gain, patch);
  await inventory.commit(patch);
  for (const [item, n] of used) {
    const line = receipt.lines.get(item);
    line.remaining -= n;
    if (!line.remaining) receipt.lines.delete(item);
  }
  if (!receipt.lines.size) receipts.delete(pid);
  return { ok: true, value: { gain, done } };
}));

/* Outils MJ */
export async function giveTickets(actor, ticketId, q) {
  const e = itemById(ticketId);
  if (!game.user.isGM || !actor || !e?.virtual || e.cosm) return false;
  q = Math.max(1, Math.min(999, Math.trunc(Number(q) || 1)));
  return actorLock(actor, async () => {
    const inventory = new Inventory(actor);
    const ex = actor.items.find(it => it.flags?.[MOD]?.ticket === e.id);
    if (ex) inventory.quantities.set(ex, quantity(ex) + q);
    else {
      const d = ticketData(e);
      d.system.quantity = q;
      inventory.create.push(d);
    }
    await inventory.commit({});
    return true;
  });
}
onGm("wallet", forActor(async ({ cur, delta }, actor, user) => {
  if (!user.isGM) return fail("Réservé au MJ.");
  if (!isCurrency(cur) || !Number.isFinite(Number(delta))) return fail("Montant ou monnaie invalide.");
  const amount = Math.max(0, walletOf(actor)[cur] + Number(delta));
  checked(await actor.update({ [`flags.${MOD}.wallet.${cur}`]: amount }));
  return { ok: true };
}));
