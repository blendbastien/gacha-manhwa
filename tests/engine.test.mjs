/* node --test tests/engine.test.mjs — doubles locaux des documents Foundry v13 */
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

let seq = 0;
const uid = () => String(++seq);
function setProperty(obj, path, value) {
  const keys = path.split("."), last = keys.pop();
  for (const k of keys) obj = obj[k] ??= {};
  if (last.startsWith("-=")) delete obj[last.slice(2)];
  else obj[last] = value;
}
function mergeObject(base, over) {
  const result = structuredClone(base);
  for (const [k, v] of Object.entries(over)) {
    result[k] = v && typeof v === "object" && !Array.isArray(v)
      ? mergeObject(base[k] || {}, v) : v;
  }
  return result;
}
globalThis.Hooks = { on() {} };
globalThis.foundry = { utils: { randomID: uid, setProperty, mergeObject, deepClone: structuredClone, escapeHTML: String } };
const { MOD, CAT, RANKS, newBanner, catDirty } = await import("../scripts/data.js");
const { gmDo, effectiveRates, ticketPulls, ticketCount, canPayTickets, initSocket, actorLock } = await import("../scripts/engine.js");
const gm = { id: "gm", isGM: true, active: true };
const player = { id: "p", isGM: false, active: true };
const entry = (id, rang = "F") => ({ id, n: id, rang, t: "item", cat: "Potion" });
const weights = over => ({ ...Object.fromEntries(RANKS.map(r => [r, 0])), ...over });
class Collection extends Map {
  find(fn) { return [...this.values()].find(fn); }
  filter(fn) { return [...this.values()].filter(fn); }
  some(fn) { return [...this.values()].some(fn); }
}
class Actor {
  type = "character";
  name = "Noctis";
  uuid = "Actor." + uid();
  items = new Collection();
  flags = { [MOD]: { wallet: { stellar: 80, astral: 10 } } };
  system = { resources: { gold: 5000 } };
  get gold() { return this.system.resources.gold; }
  get data() { return this.flags[MOD]; }
  testUserPermission() { return true; }
  async update(patch) {
    for (const [path, value] of Object.entries(patch)) setProperty(this, path, value);
    return this;
  }
  add(data) {
    const id = data._id || uid();
    const item = { ...structuredClone(data), id, toObject() {
      const { id, toObject, ...rest } = this;
      return structuredClone({ ...rest, _id: id });
    } };
    this.items.set(id, item);
    return item;
  }
  ticket(ticket, quantity) { return this.add({ flags: { [MOD]: { ticket } }, system: { quantity } }); }
  stack(id, quantity) { return this.add({ flags: { [CAT]: { id } }, system: { quantity } }); }
  async createEmbeddedDocuments(_, batch) { return batch.map(d => this.add(d)); }
  async deleteEmbeddedDocuments(_, ids) {
    const list = ids.map(id => this.items.get(id));
    for (const id of ids) this.items.delete(id);
    return list;
  }
  async updateEmbeddedDocuments(_, patches) {
    return patches.map(data => {
      const it = this.items.get(data._id);
      it.system.quantity = data["system.quantity"];
      return it;
    });
  }
}
let actor, banner, settings, entries, sent, receive, api, offer;
const pull = (data = {}) => gmDo("pull", { actor: actor.uuid, banner: banner.id, count: 1, pay: "gold", ...data });
const buy = (data = {}) => gmDo("buy", { actor: actor.uuid, section: "s", offer: "o", qty: 1, ...data });
const decon = (pid, ...ids) => gmDo("decon", { pid, actor: actor.uuid, items: ids.map(item => ({ item, stack: false })) });

beforeEach(t => {
  t.mock.method(console, "error", () => {});
  t.mock.method(console, "warn", () => {});
  catDirty();
  actor = new Actor();
  entries = [entry("eau")];
  sent = [];
  api = { getDB: () => ({ items: entries }), itemData: async e => ({ name: e.n, type: "item", system: { quantity: 1 } }) };
  banner = newBanner({ id: "b", rates: weights({ F: 100 }) });
  offer = { key: "o", id: "gm-orbis", price: 20, limit: 3, reset: "month" };
  settings = { banners: [banner], history: {}, shop: { sections: [{ id: "s", offers: [offer] }] } };
  const users = new Collection([[gm.id, gm], [player.id, player]]);
  users.activeGM = gm;
  globalThis.MANHWA = {};
  globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
  globalThis.fromUuid = async uuid => uuid === actor.uuid ? actor : null;
  globalThis.game = {
    user: gm, users, modules: new Map([[CAT, { active: true, api }]]),
    settings: { get: (_, k) => settings[k], set: async (_, k, v) => { settings[k] = v; } },
    socket: { emit: (_, message) => sent.push(message), on: (_, listener) => { receive = listener; } }
  };
});
test("répartition des rangs absents, rang désactivé et normalisation", () => {
  banner.rates = weights({ F: 1, E: 1, D: 2, C: 0 });
  const rates = effectiveRates(banner, {}, { F: [1], D: [1], C: [1] });
  assert.equal(rates.F, 50);
  assert.equal(rates.D, 50);
  assert.equal(rates.E, 0);
  assert.equal(rates.C, 0);
});
test("pitié douce, garantie dure et minimum sur dix donnent les taux annoncés", () => {
  const pool = { F: [1], E: [1], S: [1] };
  banner.rates = weights({ F: 80, E: 15, S: 5 });
  banner.pity = { on: true, rank: "S", soft: 3, hard: 5, step: 10 };
  banner.g10 = { on: true, min: "E" };
  assert.equal(effectiveRates(banner, { n: 1 }, pool).S, 5);
  assert.equal(effectiveRates(banner, { n: 2 }, pool).S, 15);
  assert.equal(effectiveRates(banner, { n: 4 }, pool).S, 100);
  assert.equal(effectiveRates(banner, { n10: 9 }, pool).E, 75);
  assert.equal(effectiveRates(banner, { n10: 9 }, pool).F, 0);
  assert.equal(effectiveRates(banner, { n10: 9, n: 4 }, pool).S, 100);
});
test("bannière sans lot actif ou prix modifié, aucun débit", async () => {
  assert.equal(await pull({ expectedCost: 0 }), null);
  banner.rates = weights({ E: 100 });
  assert.equal(await pull(), null);
  assert.equal(actor.gold, 5000);
  assert.equal(actor.items.size, 0);
});
test("chance d'affiche nulle et garantie au tirage suivant", async () => {
  entries.push(entry("vedette"));
  Object.assign(banner, { featured: ["vedette"], featRate: 0, featGuarantee: true });
  assert.equal((await pull()).results[0].id, "eau");
  assert.equal(actor.data.pity.standard.g, true);
  assert.equal((await pull()).results[0].id, "vedette");
  assert.equal(actor.data.pity.standard.g, false);
});
test("tirage imposé du MJ à usage unique et remise à zéro du compteur", async () => {
  entries.push(entry("couronne", "SSS"));
  actor.data.force = { id: "couronne", banner: "b" };
  assert.equal((await pull()).results[0].id, "couronne");
  assert.equal(actor.data.pity.standard.n, 0);
  assert.equal(actor.data.force, undefined);
  assert.equal((await pull()).results[0].id, "eau");
});
test("×10 en fragments, une création et neuf doublons, historique borné", async () => {
  settings.historyMax = 1;
  settings.history.gm = [{ ancien: true }];
  settings.history.p = [{ autre: true }];
  const result = await pull({ count: 10 });
  assert.equal(actor.items.size, 1);
  assert.equal(actor.gold, 0);
  assert.equal(result.gain.stellar, 9);
  assert.equal(actor.data.wallet.stellar, 89);
  assert.equal(result.results.filter(x => x.dup).length, 9);
  assert.deepEqual(settings.history.p, [{ autre: true }]);
  assert.equal(settings.history.gm.length, 1);
  assert.equal(settings.history.gm[0].res.length, 10);
});
test("×10 empilé dès le premier gain, déconstruction partielle et refus des doublons", async () => {
  banner.dup = "stack";
  const { pid, results } = await pull({ count: 10 });
  const id = results[0].item;
  assert.ok(results.every(x => x.item === id));
  assert.equal(actor.items.get(id).system.quantity, 10);
  assert.equal((await decon(pid, id, id)).gain.stellar, 2);
  assert.equal(actor.items.get(id).system.quantity, 8);
  assert.equal(await decon(pid, ...Array(9).fill(id)), null);
  assert.equal(actor.items.get(id).system.quantity, 8);
  assert.equal((await decon(pid, ...Array(8).fill(id))).done.length, 8);
  assert.equal(actor.items.size, 0);
  assert.equal(await decon(pid, id), null);
  assert.equal(actor.data.wallet.stellar, 90);
});
test("une carte ne peut détruire ni une pile préexistante ni un autre objet", async () => {
  banner.dup = "stack";
  const before = actor.stack("eau", 12), other = actor.stack("autre", 5);
  const { pid } = await pull();
  assert.equal(await decon(pid, other.id), null);
  assert.equal(await decon(pid, before.id, before.id), null);
  assert.equal((await decon(pid, before.id)).done.length, 1);
  assert.equal(before.system.quantity, 12);
  assert.equal(other.system.quantity, 5);
  assert.equal(await decon(pid, before.id), null);
});
test("tickets personnalisés, somme exacte et refus d'une pile vide", async () => {
  banner.tickets = [{ ref: "six", pulls: 6 }, { ref: "cinq", pulls: 5 }, { ref: "un", pulls: 1 }];
  const six = actor.ticket("six", 1), five = actor.ticket("cinq", 2);
  actor.ticket("un", 0);
  assert.equal(ticketPulls(actor, banner), 16);
  assert.equal(canPayTickets(actor, banner, 1), false);
  assert.equal(canPayTickets(actor, banner, 10), true);
  assert.equal(ticketCount(actor, banner, 1), null);
  assert.equal(ticketCount(actor, banner, 10), 2);
  assert.equal(await pull({ pay: "ticket" }), null);
  assert.equal((await pull({ count: 10, pay: "ticket" })).results.length, 10);
  assert.equal(actor.items.has(five.id), false);
  assert.equal(actor.items.has(six.id), true);
  assert.equal(actor.gold, 5000);
});
test("un billet ×10 finance dix tirages, jamais un tirage simple", async () => {
  banner.tickets = [{ ref: "dix", pulls: 10 }];
  actor.ticket("dix", 1);
  assert.equal(ticketCount(actor, banner, 10), 1);
  assert.equal(ticketCount(actor, banner, 1), null);
  assert.equal((await pull({ count: 10, pay: "ticket" })).results.length, 10);
  assert.equal(ticketCount(actor, banner, 10), null);
});
test("Chargement asynchrone du Catalogue chez le MJ, attente au premier tirage seulement", async () => {
  let ready = false, loads = 0;
  api.getDB = () => ready ? { items: entries } : null;
  api.loadBase = async () => { loads++; await Promise.resolve(); ready = true; };
  assert.equal((await pull()).results.length, 1);
  assert.equal((await pull()).results.length, 1);
  assert.equal(loads, 1);
});
test("offre modifiée pendant le chargement du Catalogue, pas de débit", async () => {
  let ready = false;
  offer.id = "eau";
  api.getDB = () => ready ? { items: entries } : null;
  api.loadBase = async () => { offer.price = 50; ready = true; };
  assert.equal(await buy({ expectedPrice: 20 }), null);
  assert.equal(actor.data.wallet.stellar, 80);
  assert.equal(actor.items.size, 0);
});
test("échec de création après consommation de deux piles de tickets, restitution complète", async () => {
  actor.ticket("un", 6);
  actor.ticket("un", 8);
  banner.tickets = [{ ref: "un", pulls: 1 }];
  const create = actor.createEmbeddedDocuments.bind(actor);
  actor.createEmbeddedDocuments = async (...args) => args[2]?.keepId ? create(...args) : [];
  assert.equal(await pull({ count: 10, pay: "ticket" }), null);
  assert.equal(ticketPulls(actor, banner), 14);
  assert.equal(actor.items.size, 2);
  assert.deepEqual(settings.history, {});
});
test("fiche refusée après création ou empilement, pas de gain ni de débit résiduel", async () => {
  actor.update = async () => null;
  assert.equal(await pull(), null);
  assert.equal(actor.items.size, 0);
  banner.dup = "stack";
  const stack = actor.stack("eau", 2);
  assert.equal(await pull(), null);
  assert.equal(stack.system.quantity, 2);
  assert.equal(actor.gold, 5000);
  assert.equal(actor.data.wallet.stellar, 80);
});
test("déconstruction interrompue, objet et reçu restaurés", async () => {
  const { pid, results } = await pull();
  const id = results[0].item;
  actor.update = async () => false;
  assert.equal(await decon(pid, id), null);
  assert.ok(actor.items.has(id));
  delete actor.update;
  assert.equal((await decon(pid, id)).gain.stellar, 1);
});
test("échecs d'historique et du chat, tirage payé toujours visible, mode solo respecté", async () => {
  game.settings.set = async () => { throw new Error("Hors ligne"); };
  settings.chat = true;
  globalThis.ChatMessage = { getSpeaker() {}, async create() { throw new Error("Chat indisponible"); } };
  assert.equal((await pull({ solo: true })).results.length, 1);
  assert.equal(actor.items.size, 1);
  assert.equal(actor.gold, 4500);
  assert.equal(sent.length, 0);
});
test("verrou partagé, aucun double débit si le solde ne permet qu'un tirage", async () => {
  await Promise.all([actorLock(actor, async () => {
    await Promise.resolve();
    actor.system.resources.gold = 500;
  }), pull(), pull()]);
  assert.equal(actor.gold, 0);
  assert.equal(actor.items.size, 1);
  assert.equal(settings.history.gm.length, 1);
});
test("refus des prix périmés et des quantités invalides, achat gratuit et limites", async () => {
  assert.equal(await buy({ expectedPrice: 0 }), null);
  assert.equal(await buy({ expectedId: "ancien" }), null);
  assert.equal(await buy({ expectedCurrency: "gold" }), null);
  assert.equal(await buy({ qty: 1.5 }), null);
  assert.equal(await buy({ qty: 0 }), null);
  assert.equal(await buy({ qty: 2 }), true);
  assert.equal(await buy({ qty: 2 }), null);
  assert.equal(actor.data.wallet.stellar, 40);
  offer.price = 0;
  assert.equal(await buy({ expectedPrice: 0 }), true);
  assert.equal(await buy(), null);
  assert.equal(actor.data.boughtP.o.n, 3);
  assert.equal(actor.data.wallet.stellar, 40);
});
test("échec de prix et de limite en boutique, aucune pile fantôme", async () => {
  actor.update = async () => null;
  assert.equal(await buy(), null);
  assert.equal(actor.items.size, 0);
  assert.equal(actor.data.wallet.stellar, 80);
  assert.equal(actor.data.boughtP, undefined);
});
test("cosmétiques du Catalogue, déblocage, doublon en fragments et refus du rachat", async () => {
  entries[0] = { ...entry("CS-card-sceau"), cosm: "card:sceau" };
  const owned = new Set();
  MANHWA.cosmetics = {
    owns: (_, id) => owned.has(id),
    unlock: async (_, id, on) => { if (on) owned.add(id); else owned.delete(id); return true; }
  };
  await pull();
  assert.ok(owned.has("card:sceau"));
  assert.equal(actor.items.size, 0);
  assert.equal((await pull()).gain.stellar, 1);
  offer.id = "CS-card-sceau";
  assert.equal(await buy(), null);
});
test("socket du MJ, contrôle des droits et dédoublonnage par requête", async () => {
  initSocket();
  const data = { banner: "b", actor: actor.uuid, count: 1, pay: "gold" };
  const request = { op: "pull", from: player.id, rid: "unique", data };
  actor.testUserPermission = () => false;
  await receive({ ...request, rid: "autre" });
  assert.equal(sent.at(-1).ok, false);
  actor.testUserPermission = () => true;
  await receive({ ...request, from: gm.id });
  await receive({ ...request, rid: "" });
  await Promise.all([receive(request), receive(request)]);
  assert.equal(actor.gold, 4500);
  assert.equal(settings.history.p.length, 1);
  assert.equal(sent.at(-1).to, player.id);
  assert.equal(sent.at(-1).from, gm.id);
});
test("déblocage téléphonique interrompu, les propriétaires gardent leurs droits antérieurs", async () => {
  const other = { id: "p2", isGM: false, active: true };
  game.users.set(other.id, other);
  const owners = new Set([player.id]);
  entries[0] = { ...entry("CS-phone-fond"), cosm: "phone:fond" };
  MANHWA.phone = {
    isUnlocked: u => owners.has(u.id),
    unlock: async (id, _, on) => { if (!on) owners.delete(id); return true; }
  };
  MANHWA.cosmetics = {
    owns: () => owners.size === 2,
    unlock: async () => { owners.add(other.id); return true; }
  };
  actor.update = async () => null;
  assert.equal(await pull(), null);
  assert.deepEqual([...owners], [player.id]);
  assert.equal(actor.gold, 5000);
});
test("annonce rare différée et unique, aucun rappel inutile sur un tirage ordinaire", async () => {
  const messages = [];
  game.modules.set("notifications-manhwa", { active: true, api: { notify: data => messages.push(data) } });
  assert.equal((await pull()).announce, false);
  settings.announceRate = 100;
  const { pid, announce } = await pull();
  assert.equal(announce, true);
  assert.equal(messages.length, 0);
  await gmDo("annNow", { pid });
  await gmDo("annNow", { pid });
  assert.equal(messages.length, 1);
});
test("réponse réseau, seule la réponse du MJ attendu résout la demande", async () => {
  initSocket();
  game.user = player;
  game.socket.emit = (_, { rid }) => {
    receive({ op: "reply", rid, from: player.id, to: player.id, value: "non" });
    receive({ op: "reply", rid, from: gm.id, to: player.id, value: "oui" });
  };
  assert.equal(await pull(), "oui");
});

test("le résultat destiné à la scène conserve le monde du Catalogue sans alourdir l’historique", async () => {
  entries[0].origin = "Nova";
  const out = await pull();
  assert.equal(out.results[0].origin, "Nova");
  assert.equal(settings.history.gm[0].res[0].origin, undefined);
});
