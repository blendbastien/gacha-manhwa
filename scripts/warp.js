/* Appel des Étoiles — une fenêtre, une bannière active et un seul paiement à la fois. */
import {
  MOD, CAT, esc, absUrl, gi, setting, banners, bannerById, bannerLive, timeLeft, poolOf, rankList,
  rankColor, goldOf, walletOf, fragName, fmt, fmtS, myCharacters, itemById, catIconPath, TICKETS,
  itemPic, pityRank, catDB, catApi, ensureVisuals, worldEvent
} from "./data.js";
import { gmDo, effectiveRates, ticketPulls, ticketCount, canPayTickets, onBroadcast } from "./engine.js";
import { Scene, demoShow } from "./scene.js";
import { Lobby } from "./lobby.js";
import { Voice, load, bindSounds, prepareExpress, playOnce, volPop, closeVolume } from "./audio.js";
export { playOnce };
const { ApplicationV2, DialogV2 } = foundry.applications.api;
const percent = n => Number(n || 0).toLocaleString("fr-FR", { maximumFractionDigits: 5 }) + " %";
export const badge = (r, cls = "") => `<span class="gm-badge ${cls}" style="--rc:${esc(rankColor(r))}"><b>${esc(r)}</b></span>`;
const icon = name => `<i class="fa-solid fa-${name}" aria-hidden="true"></i>`;
const frIcon = c => `<i class="fr ${esc(c)}"></i>`;
const cssImage = url => `url('${esc(absUrl(url).replaceAll("'", "%27"))}')`;
function passIcon(b) {
  const preferred = b.tickets?.find(t => TICKETS[t.ref])?.ref;
  const e = TICKETS[preferred || (b.kind === "limited" ? "gm-orbis-p" : "gm-orbis")];
  return `<img class="gw-pass" src="${esc(itemPic(e))}" alt="" decoding="async">`;
}
const defaultArt = (b, small) => `modules/${MOD}/assets/${b.kind === "limited" ? "souverain" : "createur"}${small ? "-mini" : ""}.webp`;
export const bgOf = b => b.img?.bg ? cssImage(b.img.bg) : b.img?.art ? "none" : cssImage(defaultArt(b, false));
export const thumbOf = b => cssImage(b.img?.thumb || b.img?.bg || b.img?.art || defaultArt(b, true));
const subOf = b => b.sub === "Exemple : remplace les images et les objets à l'affiche" ? "" : b.sub;
const stateOf = (b, actor) => actor?.flags?.[MOD]?.pity?.[b.group || b.id] || {};
const eligible = (b, pool) => rankList().filter(r => pool[r]?.length && Number(b.rates?.[r]) > 0);
function minimum(rank, ranks) {
  const all = rankList();
  return ranks.find(r => all.indexOf(r) >= all.indexOf(rank)) || ranks.at(-1);
}

/** La vitrine est bornée, même pour les bannières qui contiennent toute la Boutique. */
export function showcaseOf(b, max = 6, pool = poolOf(b)) {
  const out = [], seen = new Set(), ranks = eligible(b, pool);
  const candidates = (b.showcase?.length || 0) + (b.featured?.length || 0);
  const available = candidates > 16 ? new Set(ranks.flatMap(r => pool[r])) : null;
  for (const list of [b.showcase, b.featured]) {
    for (const id of list || []) {
      if (seen.has(id)) continue;
      seen.add(id);
      const e = itemById(id);
      if (e && (available ? available.has(e) : ranks.includes(e.rang) && pool[e.rang].includes(e))) out.push(e);
      if (out.length >= max) return out;
    }
  }
  if (out.length) return out;
  // Sans vitrine MJ, présenter plusieurs familles et plusieurs niveaux de rareté.
  const families = new Set(), extra = [];
  for (const rank of ranks.reverse()) {
    let count = 0;
    for (const item of pool[rank]) {
      const key = item.t + "|" + item.cat;
      if (count < 2 && !families.has(key)) {
        families.add(key); out.push(item); count++;
        if (out.length >= max) return out;
      } else if (extra.length < max) extra.push(item);
      if (count === 2 && extra.length >= max) break;
    }
  }
  out.push(...extra.slice(0, max - out.length));
  return out;
}
function picture(e) {
  const pic = itemPic(e);
  if (pic) return `<img src="${esc(pic)}" alt="" decoding="async">`;
  if (e.cosm) return icon("wand-magic-sparkles");
  return `<i class="ico" style="--ico:${cssImage(catIconPath(e))}"></i>`;
}
function guarantees(b, actor, ranks) {
  if (!ranks.length) return "";
  const st = stateOf(b, actor), marks = [];
  if (b.pity?.on) {
    const cap = Math.max(1, Number(b.pity.hard) || 90);
    const n = Math.min(cap, Math.max(0, Number(st.n) || 0));
    marks.push(`<div class="gw-gauge"><span>${icon("shield-halved")} Garantie ${esc(minimum(pityRank(b), ranks))} ou mieux</span><b>${n} / ${cap}</b><progress max="${cap}" value="${n}"></progress></div>`);
  }
  if (b.g10?.on) marks.push(`<span>Rang ${esc(minimum(b.g10.min || "B", ranks))} ou mieux en ${Math.max(1, 10 - (Number(st.n10) || 0))} tirage(s) au plus</span>`);
  if (st.g && b.featGuarantee && b.featured?.length) marks.push("<span>Prochain rang concerné garanti à l’affiche</span>");
  return marks.length ? `<div class="gw-guarantees">${marks.join("")}</div>` : "";
}
export function bannerMainHTML(b, { actor = null, ph = false, pool = poolOf(b) } = {}) {
  const ranks = eligible(b, pool), items = showcaseOf(b, 6, pool);
  const x = Number(b.art?.x ?? 62), y = Number(b.art?.y ?? 50), k = Number(b.art?.scale || 100) / 100;
  const tag = b.tag || (b.kind === "limited" ? "Synthèse limitée" : "Synthèse permanente");
  const sub = subOf(b) || b.lore;
  const art = b.img?.art ? `<img class="gw-art" data-drag="art" src="${esc(absUrl(b.img.art))}" alt="" style="left:${x}%;top:${y}%;--sc:${k}" draggable="false">` : "";
  const logo = b.img?.logo ? `<img class="gw-logo" src="${esc(absUrl(b.img.logo))}" alt="">` : "";
  const preview = items.map(e => `<button type="button" class="gw-slot" data-a="prize" data-id="${esc(e.id)}" style="--rc:${esc(rankColor(e.rang))}" title="${esc(e.n)} · Rang ${esc(e.rang)}" aria-label="Voir ${esc(e.n)}">
    ${picture(e)}<b>${esc(e.rang)}</b></button>`).join("");
  return `<div class="gw-bg"></div>${art}<div class="gw-veil"></div>${logo}
    <div class="gw-card">
      <div class="gw-titleblock">
        <div class="gw-tag">${esc(tag)}${!bannerLive(b) ? "<strong>Fermée</strong>" : ""}</div>
        <h2 title="${esc(b.name)}">${esc(b.name)}</h2>
        ${sub ? `<p title="${esc(sub)}">${esc(sub)}</p>` : ""}
        ${b.end ? `<span class="gw-time">${icon("clock")} ${esc(timeLeft(b))}</span>` : ""}
      </div>
      <div class="gw-loot">
        ${guarantees(b, actor, ranks)}
        ${items.length ? `<h3>${b.showcase?.length ? "Sélection" : b.featured?.length ? "À l’affiche" : "Aperçu des lots"}</h3>
        <div class="gw-row">${preview}</div>` : `<p class="gw-unavailable">${catDB() ? "Aucun lot disponible avec ces taux." : "Le Catalogue est indisponible."}</p>`}
        ${ph ? "" : `<div class="gw-explore">
          <button type="button" data-a="details">${icon("circle-info")} Taux et détails</button>
          <button type="button" data-a="preview" title="Voir le voyage de l’Express sans dépenser de Gold ni de ticket">${icon("circle-play")} Aperçu gratuit</button>
        </div>`}
      </div>
    </div>`;
}
const emblem = `<svg class="gw-sigil" aria-hidden="true" viewBox="0 0 56 56" fill="none" stroke="currentColor">
  <circle cx="28" cy="28" r="18"/><path d="M28 0L32 23L52 28L32 32L28 56L24 32L4 28L24 23Z" fill="currentColor" stroke="none"/>
  <path d="M11 11L45 45M11 45L45 11M4 23A25 25 0 0 1 23 4M33 52A25 25 0 0 0 52 33"/>
  <path d="M28 21L31 28L28 35L25 28Z" fill="#071126" stroke="none"/></svg>`;
const modeLabel = () => ({ classic: "Classique", instant: "Instantané", light: "Léger" })[setting("sceneMode")] || "Express";
function header(actors, actor, b) {
  const who = actors.length > 1 ? `<select data-k="actor" aria-label="Personnage">${actors.map(a => `<option value="${esc(a.id)}"${a === actor ? " selected" : ""}>${esc(a.name)}</option>`).join("")}</select>`
    : `<span class="gw-who">${esc(actor?.name || "Aucun personnage")}</span>`;
  const wallet = walletOf(actor);
  const balance = (label, glyph, amount, cls) => `<span class="gw-money ${cls}" title="${esc(label)} · ${fmt(amount)}" aria-label="${esc(label)} ${fmt(amount)}">${glyph}${fmtS(amount)}</span>`;
  return `<header class="gw-top"><div class="gw-brand">${emblem}<b>Appel des Étoiles</b></div>
    <div class="gw-wallet">${who}
    ${actor ? balance("Gold", icon("coins"), goldOf(actor), "gold")
        + (b?.tickets?.length ? balance("Tirages en tickets", passIcon(b), ticketPulls(actor, b), "tickets") : "")
        + balance(fragName("stellar"), frIcon("stellar"), wallet.stellar, "frags")
        + balance(fragName("astral"), frIcon("astral"), wallet.astral, "frags") : ""}</div>
    <div class="gw-controls">${game.user.isGM ? `<button data-a="edit" title="Édition">${icon("pen-ruler")}<span>Édition</span></button>
      <button data-a="gmtools" title="Offrir des tirages ou imposer un résultat">${icon("crown")}<span>MJ</span></button>` : ""}
      <button data-a="prefs" title="Révélation et spectateurs · ${modeLabel()}" aria-label="Révélation et spectateurs · ${modeLabel()}">${icon("sliders")}<span>${modeLabel()}</span></button>
      <button data-a="vol" title="Volume" aria-label="Volume">${icon("volume-high")}</button></div></header>`;
}
function navigation(list, sel) {
  const thumbs = list.map(x => `<button data-a="sel" data-id="${esc(x.id)}" aria-pressed="${x.id === sel}" style="--img:${thumbOf(x)};--tint:${esc(x.color2)}">
    <small>${!bannerLive(x) ? "Fermée" : x.kind === "limited" ? "Limitée" : "Permanente"}</small>
    <b>${esc(x.name)}</b></button>`).join("");
  return `<aside class="gw-list"><h3>Bannières</h3><div class="gw-thumbs">${thumbs}</div>
    <nav>${game.user.isGM ? `<button data-a="demo" title="Tester sans dépenser">${icon("clapperboard")}<span>Simulation</span></button>` : ""}
      <button data-a="history" title="Historique">${icon("clock-rotate-left")}<span>Historique</span></button>
      <button data-a="shop" title="Boutique stellaire">${icon("store")}<span>Boutique stellaire</span></button></nav>
    </aside>`;
}
const costOf = (b, n) => Number(n === 10 ? b.cost?.x10 : b.cost?.x1) || 0;
function payment(b, actor, pay, ready, busy) {
  const tickets = Boolean(b.tickets?.length), useTickets = tickets && pay === "ticket";
  const reason = !actor ? "Aucun personnage" : !ready ? "Aucun lot disponible" : busy ? "Synthèse en cours…" : "";
  const button = n => {
    const cost = costOf(b, n), spend = actor && useTickets ? ticketCount(actor, b, n) : null;
    const problem = reason || (useTickets
      ? spend !== null ? "" : "Tickets incompatibles ou insuffisants"
      : goldOf(actor) >= cost ? "" : "Gold insuffisant");
    return `<button class="gw-pull" data-a="pull" data-n="${n}" data-cost="${cost}" title="${problem || `Synthétiser ×${n}`}"${problem ? " disabled" : ""}>
      <span class="gw-costicon" aria-hidden="true">${useTickets ? passIcon(b) : cost ? '<img src="' + esc(absUrl("modules/" + MOD + "/assets/lots/relics-0.webp")) + '" alt="">' : emblem}</span>
      <span class="gw-label"><strong>Synthétiser <b>×${n}</b></strong><small>${useTickets ? `${spend === null ? "Indisponible" : `${spend} ticket${spend > 1 ? "s" : ""}`}` : cost ? `${fmt(cost)} Gold` : "Gratuit"}</small></span></button>`;
  };
  return `<div class="gw-pay"><small>${reason || "Paiement"}</small><div>
    <button data-a="pay" data-v="gold" aria-pressed="${!useTickets}">${icon("coins")} Gold</button>
    ${tickets ? `<button data-a="pay" data-v="ticket" aria-pressed="${useTickets}">${passIcon(b)} Tickets</button>` : ""}</div></div>
    <div class="gw-actions">${button(1)}${button(10)}</div>`;
}

// La fenêtre n’attend jamais le téléchargement de l’ambiance.
const BGM = {
  v: new Voice(), key: null, request: 0,
  async start() {
    if (setting("muted") || !setting("musicVol")) return;
    const key = setting("sceneMode") === "classic" && setting("assetPath") ? "bgm" : "meridien";
    if (key === this.key) return;
    const request = ++this.request;
    const buf = await load(key);
    const app = WarpApp.instance;
    if (!buf || request !== this.request || !app?.rendered || document.hidden || app.minimized
        || app._msFsMin || Scene.current || Lobby.current || setting("muted") || !setting("musicVol")) return;
    this.key = key;
    this.v.startMusic(key, .45, { fadeIn: 1.2 });
  },
  stop() { this.request++; this.key = null; this.v.stopMusic(.6); },
  duck(lower) {
    if (lower) this.request++;
    if (this.key) this.v.fade(lower ? 0 : .45, .45);
    else if (!lower && WarpApp.instance?.rendered) this.start();
  }
};
Hooks.on("gachaAudioChanged", () => {
  if (!WarpApp.instance?.rendered) return;
  if (setting("muted") || !setting("musicVol")) BGM.stop();
  else if (!Scene.current && !Lobby.current) BGM.start();
});
Hooks.on("gachaSceneClosed", () => { if (WarpApp.instance?.rendered && !WarpApp.instance.minimized && !WarpApp.instance._msFsMin) BGM.duck(false); });
document.addEventListener("visibilitychange", () => { if (Scene.current || !WarpApp.instance?.rendered) return; if (document.hidden) BGM.duck(true); else if (!WarpApp.instance.minimized && !WarpApp.instance._msFsMin) BGM.duck(false); });


async function preferences() {
  const keys = ["sceneMode", "lobbyAccept", "watch"];
  const content = keys.map(key => {
    const { name, choices } = game.settings.settings.get(`${MOD}.${key}`);
    return `<label>${esc(name)}<select name="${key}">${Object.entries(choices).map(([v, label]) =>
      `<option value="${v}"${v === setting(key) ? " selected" : ""}>${esc(label)}</option>`).join("")}</select></label>`;
  }).join("");
  const values = await DialogV2.prompt({
    window: { title: "Révélation et spectateurs" }, classes: ["gm-app", "gm-dialog"],
    content: `<div class="gm-form">${content}</div>`, rejectClose: false,
    ok: { label: "Enregistrer", callback: (_, btn) => Object.fromEntries(new FormData(btn.form)) }
  });
  if (values) for (const k of keys) if (values[k] && values[k] !== setting(k)) await game.settings.set(MOD, k, values[k]);
}
function prizeDialog(e) {
  if (!e) return;
  return DialogV2.prompt({
    window: { title: e.n }, classes: ["gm-app", "gm-dialog"], position: { width: 420 },
    content: `<div class="gw-prize" style="--rc:${esc(rankColor(e.rang))}">${picture(e)}
      <p>${badge(e.rang)} ${esc([e.rar, e.cat, e.sub].filter(Boolean).join(" · "))}</p>
      <p>${esc(e.desc)}</p><em>${esc(e.lore)}</em></div>`,
    ok: { label: "Fermer" }, rejectClose: false
  });
}
let pending = false;
export class WarpApp extends ApplicationV2 {
  static MIN_SIZE = { w: 480, h: 420 };
  static instance = null;
  static DEFAULT_OPTIONS = { id: "gm-warp", classes: ["gm-app", "gm-warp", "ms-fsable"],
    window: { title: "Appel des Étoiles", icon: "fa-solid fa-wand-magic-sparkles", resizable: true },
    position: { width: 1280, height: 760 } };
  static async macroPull(banner, actorId, count = 1, pay = "gold") {
    if (pending || Scene.current || Lobby.current) return null;
    if (setting("sceneMode") === "express") prepareExpress();
    pending = true;
    try {
      const show = await gmDo("pull", { banner, actor: game.actors.get(actorId)?.uuid, count, pay,
        solo: setting("lobbyAccept") === "solo" });
      if (!show) return null;
      BGM.duck(true);
      return Scene.play(show, { pay });
    } finally {
      pending = false;
      if (WarpApp.instance?.rendered) WarpApp.instance.render();
    }
  }
  static open(opts = {}) {
    const app = WarpApp.instance ||= new WarpApp();
    if (!pending) {
      if (opts.banner) app.sel = opts.banner;
      if (opts.actor) app.actorId = opts.actor;
    }
    app.render({ force: true });
    return app;
  }
  pay = "gold";
  get actor() {
    const a = game.actors.get(this.actorId);
    return a?.type === "character" && a.testUserPermission(game.user, "OWNER") ? a : null;
  }
  async _renderHTML() {
    const all = banners();
    const list = game.user.isGM ? all : all.filter(b => bannerLive(b));
    const b = list.find(x => x.id === this.sel) || list[0];
    const actors = myCharacters(), a = actors.find(x => x.id === this.actorId) || actors[0];
    this.actorId = a?.id; this.sel = b?.id;
    this.scheduleAvailability(all, b);
    const top = header(actors, a, b);
    const nav = navigation(list, this.sel);
    if (!b) return `<div class="gw">${top}${nav}<div class="gw-none">${emblem}
      <p>Aucune bannière ouverte pour le moment.</p>${game.user.isGM ? '<button data-a="edit">Créer une bannière</button>' : ""}</div></div>`;
    const db = catDB(), event = worldEvent();
    if (!this.cache || this.cache.id !== this.sel || this.cache.db !== db || this.cache.event !== event) {
      this.cache = { id: this.sel, db, event, pool: poolOf(b) };
    }
    const pool = this.cache.pool;
    this.available = eligible(b, pool).length > 0;
    return `<div class="gw" style="--b1:${esc(b.color)};--b2:${esc(b.color2)}">${top}${nav}
      <section class="gw-main" style="--bg:${bgOf(b)}">${bannerMainHTML(b, { actor: a, pool })}</section>
      <footer class="gw-bar">${payment(b, a, this.pay, this.available, pending)}</footer></div>`;
  }
  scheduleAvailability(all, banner) {
    clearTimeout(this.availabilityTimer);
    const now = Date.now();
    let next = Infinity;
    for (const b of all) {
      if (!b.on) continue;
      for (const date of [b.start, b.end]) {
        const t = date && Date.parse(date);
        if (t && t >= now) next = Math.min(next, t);
      }
    }
    const tick = () => {
      if (!this.rendered || WarpApp.instance !== this) return;
      if (Date.now() >= next) {
        if (!pending) this.render();
        return;
      }
      const node = this.element?.querySelector(".gw-time");
      if (node && banner?.end) node.lastChild.textContent = " " + timeLeft(banner);
      schedule();
    };
    const schedule = () => {
      const wait = Math.min(next - Date.now() + 50, banner?.end && Date.parse(banner.end) > Date.now() ? 60000 : Infinity);
      if (Number.isFinite(wait)) this.availabilityTimer = setTimeout(tick, Math.min(wait, 2147483647));
    };
    schedule();
  }
  _replaceHTML(html, content) {
    bindSounds(this.element);
    const scroll = content.querySelector(".gw-thumbs");
    const x = scroll?.scrollLeft || 0, y = scroll?.scrollTop || 0;
    content.innerHTML = html;
    const root = content.querySelector(".gw"), list = root.querySelector(".gw-thumbs");
    list.scrollTo(x, y);
    const selected = list.querySelector('[aria-pressed="true"]');
    if (selected) selected.scrollIntoView({ block: "nearest", inline: "nearest" });
    root.addEventListener("click", ev => {
      const button = ev.target.closest("button[data-a]");
      if (!button || button.disabled || pending) return;
      this.act(button.dataset.a, button).catch(err => {
        console.error(MOD, err);
        ui.notifications.error("Action interrompue. Vérifie l’historique avant de réessayer.");
      });
    });
    const picker = root.querySelector("select");
    if (picker) {
      picker.disabled = pending;
      picker.onchange = () => { if (!pending) { this.actorId = picker.value; this.render(); } };
    }
  }
  _onFirstRender() {
    // Les médias n'interviennent ni dans le premier affichage ni dans les clics suivants.
    const ready = () => this.rendered && WarpApp.instance === this;
    if (setting("catalogueArt")) ensureVisuals().then(() => { if (ready() && !pending) this.render(); });
    if (!catDB() && catApi()?.loadBase) catApi().loadBase().then(() => { if (ready()) this.render(); }).catch(e => console.warn(MOD, e));
    BGM.start();
  }
  _onClose() {
    clearTimeout(this.availabilityTimer);
    if (WarpApp.instance !== this) return;
    if (this.waitingForRoom) Lobby.current?.close(false);
    closeVolume(this.element);
    BGM.stop(); this.cache = null; WarpApp.instance = null;
  }
  onFsMinimize(min) { if (min) BGM.duck(true); else if (!Scene.current) BGM.duck(false); }
  async minimize() { await super.minimize(); BGM.duck(true); }
  async maximize() { await super.maximize(); if (!Scene.current) BGM.duck(false); }
  async act(action, el) {
    if (action === "sel") {
      if (this.sel === el.dataset.id) return;
      this.sel = el.dataset.id;
      return this.render();
    }
    if (action === "history") return HistoryApp.open();
    if (action === "prefs") {
      const current = setting("sceneMode");
      await preferences();
      if (this.rendered && current !== setting("sceneMode")) { BGM.stop(); BGM.start(); this.render(); }
      return;
    }
    if (action === "preview") return previewTravel(bannerById(this.sel));
    if (action === "vol") return volPop(el);
    if (action === "prize") return prizeDialog(itemById(el.dataset.id));
    if (action === "shop") return this.openShop();
    if (game.user.isGM && action === "edit") return (await import("./editor.js")).EditorApp.open(this.sel);
    if (game.user.isGM && action === "demo") return demoMenu();
    const b = bannerById(this.sel);
    if (game.user.isGM && action === "gmtools") return gmTools(b);
    if (!b) return;
    if (action === "details") return detailsDialog(b, this.actor, this.cache?.pool);
    if (action === "pay") {
      this.pay = el.dataset.v;
      this.element.querySelector(".gw-bar").innerHTML = payment(b, this.actor, this.pay, this.available, false);
      this.element.querySelector(`[data-v="${this.pay}"]`)?.focus({ preventScroll: true });
    }
    if (action === "pull") return this.pull(Number(el.dataset.n), Number(el.dataset.cost));
  }
  async openShop() {
    const { ShopApp } = await import("./shop.js"), { whenRendered } = await import("./main.js");
    const opts = { banner: this.sel, actor: this.actorId }, pos = { ...this.position };
    if (!globalThis.MANHWA?.attachBack) return ShopApp.open(this.actorId);
    const back = this._msBack, fromMenu = this._msFromMenu;
    await this.close({ animate: false });
    const shop = await whenRendered(ShopApp.open(opts.actor));
    shop.setPosition(pos); shop._msFromMenu = fromMenu;
    globalThis.MANHWA.attachBack(shop, async () => {
      const w = await whenRendered(WarpApp.open(opts));
      w.setPosition({ ...shop.position }); w._msFromMenu = fromMenu;
      if (back) globalThis.MANHWA.attachBack(w, back, "Menu");
    }, "Appel des Étoiles");
  }
  async pull(n, displayedCost, previous) {
    if (pending || Scene.current || Lobby.current || ![1,10].includes(n)) return;
    if (!previous && Date.now() - (this._lastPull || 0) < 500) return;
    const b = bannerById(this.sel), actor = this.actor;
    if (!actor || !b || (!game.user.isGM && !bannerLive(b))) return ui.notifications.warn("Bannière ou personnage indisponible.");
    const pay = b.tickets?.length && this.pay === "ticket" ? "ticket" : "gold";
    if ((previous && (previous.actor !== actor.id || previous.banner !== b.id || previous.pay !== pay))
        || (pay === "gold" && displayedCost !== costOf(b, n))) {
      this.render();
      return ui.notifications.warn("La sélection ou le coût a changé. Vérifie la bannière.");
    }
    if (pay === "gold" && goldOf(actor) < displayedCost) return ui.notifications.warn("Gold insuffisant.");
    if (pay === "ticket" && !canPayTickets(actor, b, n)) return ui.notifications.warn("Il faut des tickets correspondant exactement au nombre de tirages.");
    if (setting("sceneMode") === "express") prepareExpress();
    pending = true; this._lastPull = Date.now();
    const solo = setting("lobbyAccept") === "solo";
    let lobby, launched = false;
    try {
      this.element?.querySelectorAll('button[data-a], [data-k="actor"]').forEach(el => { el.disabled = true; });
      if (setting("lobbyOn") && !solo && game.users.find(u => u.active && u.id !== game.user.id)) {
        this.waitingForRoom = true; BGM.duck(true);
        lobby = await Lobby.host({ banner: b, actor, n });
        this.waitingForRoom = false;
        if (!lobby || !this.rendered) return;
      }
      playOnce(pay === "ticket" ? "stamp" : "pay", .8);
      const show = await gmDo("pull", { banner: b.id, actor: actor.uuid, count: n, pay, expectedCost: displayedCost,
        lid: lobby?.lid || null, members: lobby?.members || [], solo });
      if (!show) return;
      BGM.duck(true);
      Scene.play(show, { pay, startAt: show.at, members: show.members,
        onAgain: k => this.rendered && this.pull(k, costOf(b, k), { actor: actor.id, banner: b.id, pay })
          .catch(e => { console.error(MOD, e); ui.notifications.error("Relance interrompue. Vérifie l’historique."); }),
        onStart: () => { if (lobby) Lobby.current?.close(); } });
      launched = true;
    } finally {
      this.waitingForRoom = false;
      pending = false;
      if (!launched) { if (lobby) Lobby.current?.close(false); if (this.rendered) BGM.duck(false); }
      if (WarpApp.instance?.rendered) WarpApp.instance.render();
    }
  }
}

function invalidate() {
  const w = WarpApp.instance;
  if (!w) return;
  w.cache = null;
  if (w.rendered && !pending) w.render();
}
for (const hook of ["updateSetting", "createSetting", "deleteSetting"]) Hooks.on(hook, st => {
  const key = String(st.key || "");
  if (key === `${MOD}.history`) foundry.applications.instances.get("gm-history")?.render();
  if (key === `${MOD}.catalogueArt`) ensureVisuals().then(invalidate);
  if (key === `${MOD}.banners` || [".delta", ".season", ".picPath"].some(k => key === CAT + k)) invalidate();
  if (key === CAT + ".shop" && WarpApp.instance && bannerById(WarpApp.instance.sel)?.pool?.blocks?.length) invalidate();
});
Hooks.on("manhwaSeason", invalidate);
function actorChanged(actor) {
  const w = WarpApp.instance;
  if (!w?.rendered || pending || w.actorId !== actor?.id || w.refreshQueued) return;
  w.refreshQueued = true;
  queueMicrotask(() => { w.refreshQueued = false; if (w.rendered && !pending) w.render(); });
}
Hooks.on("updateActor", (a, change) => {
  if (change.system?.resources || change.flags?.[MOD] || change.name || change.ownership
      || Object.keys(change).some(k => k.startsWith("system.resources.") || k.startsWith(`flags.${MOD}.`))) actorChanged(a);
});
for (const hook of ["createItem", "updateItem", "deleteItem"]) Hooks.on(hook, item => {
  if (item.parent && WarpApp.instance) actorChanged(item.parent);
});


export function detailsDialog(b, actor, pool = poolOf(b)) {
  const ranks = eligible(b, pool), st = stateOf(b, actor);
  const rates = effectiveRates(b, st, pool);
  const rows = [...rankList()].reverse().map(r => `<tr><td>${badge(r)}</td>
    <td class="n">${percent(b.rates?.[r])}</td><td class="n">${percent(rates[r])}</td><td>${fmt(pool[r]?.length)}</td></tr>`).join("");
  const features = new Set(b.featured || []);
  const featured = ranks.flatMap(r => pool[r].filter(e => features.has(e.id)));
  const rules = [
    `Un tirage coûte ${fmt(b.cost?.x1)} Gold et dix tirages coûtent ${fmt(b.cost?.x10)} Gold.`,
    ...(b.tickets || []).map(t => `${esc(itemById(t.ref)?.n || t.ref)} · ${Number(t.pulls) || 1} tirage(s) par ticket.`),
    b.pity?.on && ranks.length && `Rang ${esc(minimum(pityRank(b), ranks))} ou mieux garanti au ${Number(b.pity.hard) || 90}ᵉ tirage. Hausse de ${Number(b.pity.step) || 0} points par tirage dès le ${Number(b.pity.soft || b.pity.hard) || 90}ᵉ. ${b.group ? `Compteur partagé avec les bannières du groupe « ${esc(b.group)} ».` : ""}`,
    b.g10?.on && ranks.length && `Rang ${esc(minimum(b.g10.min || "B", ranks))} ou mieux au moins une fois en dix tirages, même à l’unité.`,
    b.dup === "stack" ? "Les doublons cumulables s’ajoutent à la pile." : `Les doublons donnent des fragments à échanger en Boutique stellaire.`,
    b.end && `Fin le ${new Date(b.end).toLocaleString("fr-FR")}.`,
    b.season && `Saison requise · ${esc(b.season)}`
  ];
  return DialogV2.prompt({
    window: { title: `${b.name} — Taux et détails` }, classes: ["gm-app", "gm-dialog"], position: { width: 580 },
    content: `<div class="gm-details"><p class="lore">${esc(b.lore)}</p>
      <table><thead><tr><th>Rang</th><th>Taux de base</th><th>Prochain tirage</th><th>Lots</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="rule">Le prochain tirage tient compte des garanties. Si un rang est vide, son taux revient au rang disponible le plus proche dont le taux est positif.</p>
      ${featured.length ? `<h4>À l’affiche</h4><ul class="feats">${featured.map(e => `<li>${badge(e.rang,"sm")} ${esc(e.n)}</li>`).join("")}</ul>
      <p>Pour un rang qui contient aussi des lots ordinaires, la chance de tirer la sélection est de ${percent(b.featRate ?? 50)}. ${b.featGuarantee ? "Après un échec, la prochaine occasion est garantie." : ""}</p>` : ""}
      <h4>Règles</h4><ul>${rules.filter(Boolean).map(rule => `<li>${rule}</li>`).join("")}</ul></div>`,
    ok: { label: "Fermer" }, rejectClose: false
  });
}

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });
export class HistoryApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "gm-history", classes: ["gm-app", "gm-history"],
    window: { title: "Historique des synthèses", icon: "fa-solid fa-clock-rotate-left", resizable: true }, position: { width: 850, height: 600 } };
  static open() {
    const app = foundry.applications.instances.get("gm-history") || new HistoryApp();
    app.render({ force: true });
    return app;
  }
  user = game.user.id;
  banner = "";
  rank = "";
  page = 0;
  async _renderHTML() {
    const all = setting("history") || {};
    const users = game.users.filter(u => all[u.id]?.length || u.id === game.user.id);
    if (!users.some(u => u.id === this.user)) this.user = game.user.id;
    const history = all[this.user] || [];
    const names = new Map(), ranks = new Set(), rows = [];
    for (const rec of history) {
      names.set(rec.b, rec.bn);
      for (const item of rec.res || []) {
        ranks.add(item.r);
        if ((!this.banner || this.banner === rec.b) && (!this.rank || this.rank === item.r)) rows.push([rec, item]);
      }
    }
    const size = 40, pages = Math.max(1, Math.ceil(rows.length / size));
    this.page = Math.min(this.page, pages - 1);
    const option = (k, id, label) => `<option value="${esc(id)}"${id === this[k] ? " selected" : ""}>${esc(label)}</option>`;
    const visible = rows.slice(this.page * size, (this.page + 1) * size).map(([r, x]) => {
      const gain = x.frag ? `+${fmt(x.frag.n)} ${frIcon(x.frag.c)}` : x.dup ? "Doublon" : "";
      return `<tr><td>${badge(x.r)} ${esc(x.n)} ${x.feat ? icon("star") : ""} <small>${gain}</small></td>
        <td>${esc(r.bn)}</td><td>${esc(r.a)}</td><td>${Number.isFinite(+new Date(r.t)) ? dateFormat.format(new Date(r.t)) : "—"}</td></tr>`;
    });
    return `<div class="gh"><div class="gh-bar">
      <select aria-label="Joueur" data-k="user">${users.map(u => option("user", u.id, u.name)).join("")}</select>
      <select aria-label="Bannière" data-k="banner"><option value="">Toutes les bannières</option>${[...names].map(([id,n]) => option("banner", id, n)).join("")}</select>
      <select aria-label="Rang" data-k="rank"><option value="">Tous les rangs</option>${[...ranks].map(r => option("rank",r,r)).join("")}</select>
      ${game.user.isGM ? `<button data-a="clear" title="Effacer tout l’historique de ce joueur">${icon("trash")}</button>` : ""}</div>
      <div class="gh-scroll"><table><thead><tr><th>Objet</th><th>Bannière</th><th>Personnage</th><th>Date</th></tr></thead><tbody>
      ${visible.join("") || '<tr><td colspan="4">Aucun tirage pour cette sélection.</td></tr>'}</tbody></table></div>
      <div class="gh-foot">${fmt(rows.length)} tirage(s)<button data-a="prev" ${this.page ? "" : "disabled"}>‹</button>${this.page + 1} / ${pages}
      <button data-a="next" ${this.page + 1 < pages ? "" : "disabled"}>›</button></div></div>`;
  }
  _replaceHTML(html, content) {
    bindSounds(this.element);
    content.innerHTML = html;
    const root = content.querySelector(".gh");
    root.onchange = ({ target }) => {
      const k = target.dataset.k;
      if (!["user", "banner", "rank"].includes(k)) return;
      if (k === "user") this.rank = this.banner = "";
      this[k] = target.value; this.page = 0; this.render();
    };
    root.onclick = async ev => {
      const action = ev.target.closest("button")?.dataset.a;
      if (!action) return;
      if (action === "prev") this.page = Math.max(0, this.page - 1);
      if (action === "next") this.page++;
      if (action === "clear" && game.user.isGM) {
        const user = this.user;
        const ok = await DialogV2.confirm({ window: { title: "Effacer l’historique" }, classes: ["gm-app", "gm-dialog"],
          content: `<p>Effacer tout l’historique de ${esc(game.users.get(user)?.name)}, toutes bannières confondues ?</p>`, rejectClose: false });
        if (!ok) return;
        await gmDo("clearHistory", { user });
        this.banner = this.rank = "";
      }
      this.render();
    };
  }
}

/* ── invitation à regarder l'invocation d'un autre joueur ── */
onBroadcast("show", (show, from) => {
  if (!show || show.user === game.user.id || Scene.current) return;
  if (show.lid) { const L = Lobby.current; if (L && !L.isHost && L.st.lid === show.lid && (show.members || []).some(m => m.user === game.user.id)) { Scene.play(show, { observer: true, startAt: show.at, members: show.members, onStart: () => L.close() }); } else if (L && L.st.lid === show.lid) L.close(); return; }
  const mode = setting("watch"); if (mode === "never" || Lobby.current) return;
  if (mode === "always") return Scene.play(show, { observer: true });
  const box = document.getElementById("gm-invites") || Object.assign(document.body.appendChild(document.createElement("div")), { id: "gm-invites" });
  const el = document.createElement("div"); el.className = `gm-invite t-${show.best}`; el.style.setProperty("--b1", show.banner?.color || "#6f8cff");
  el.innerHTML = `${gi("fa-wand-magic-sparkles", "icAnnounce", "inv")}<div><b>${esc(show.actor?.name)}</b> lance une synthèse ×${show.n}<small>${esc(show.banner?.name)}</small></div><button data-w>Regarder</button><button data-x title="Ignorer"><i class="fa-solid fa-xmark"></i></button>`;
  box.appendChild(el); const kill = () => { el.classList.add("out"); setTimeout(() => el.remove(), 300); };
  el.querySelector("[data-w]").onclick = () => { kill(); if (!Scene.current && !Lobby.current) Scene.play(show, { observer: true }); }; el.querySelector("[data-x]").onclick = kill; setTimeout(kill, 14000);
});

/* ── aperçu des animations (MJ) ── */
/** outils du MJ : offrir des Tickets Orbis, imposer le prochain résultat d'un personnage */
export async function gmTools(b) {
  const chars = game.actors.filter(a => a.type === "character" && a.hasPlayerOwner); if (!chars.length) return ui.notifications.warn("Aucun personnage de joueur.");
  const opts = chars.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
  const what = await DialogV2.wait({ window: { title: "Outils du MJ", icon: "fa-solid fa-crown" }, classes: ["gm-app", "gm-dialog"], content: `<p>Que veux-tu faire ?</p>`, buttons: [{ action: "gift", label: "Offrir des tirages", icon: "fa-solid fa-gift", default: true }, { action: "force", label: "Forcer un résultat", icon: "fa-solid fa-wand-magic" }, { action: "unforce", label: "Annuler un résultat forcé", icon: "fa-solid fa-xmark" }], rejectClose: false });
  if (what === "gift") {
    const r = await DialogV2.wait({ window: { title: "Offrir des tirages", icon: "fa-solid fa-gift" }, classes: ["gm-app", "gm-dialog"], content: `<div class="gm-form"><label>Personnages <select name="who" multiple size="${Math.min(6, chars.length)}">${opts}</select></label><label>Ticket <select name="tk">${Object.values(TICKETS).map(t => `<option value="${t.id}">${esc(t.n)}</option>`).join("")}</select></label><label>Nombre <input type="number" name="q" min="1" max="999" value="10"></label><label>Message (chat) <input type="text" name="msg" placeholder="Récompense de fin de mission…"></label></div>`,
      buttons: [{ action: "ok", label: "Offrir", default: true, callback: (ev, btn) => ({ who: [...btn.form.who.selectedOptions].map(o => o.value), tk: btn.form.tk.value, q: Number(btn.form.q.value) || 1, msg: btn.form.msg.value }) }, { action: "cancel", label: "Annuler" }], rejectClose: false });
    if (!r || r === "cancel" || !r.who.length) return; const { giveTickets } = await import("./engine.js"); const tk = TICKETS[r.tk];
    for (const id of r.who) await giveTickets(game.actors.get(id), r.tk, r.q);
    const names = r.who.map(id => game.actors.get(id)?.name).filter(Boolean);
    ChatMessage.create({ content: `<div class="gm-chat gift"><header><i class="fa-solid fa-gift"></i><div><small>ORBIS ASTRA</small><b>${esc(tk.n)} ×${r.q}</b></div></header><p>${esc(names.join(", "))}${r.msg ? ` — ${esc(r.msg)}` : ""}</p></div>` });
    return ui.notifications.info(`${tk.n} ×${r.q} → ${names.join(", ")}`);
  }
  if (what === "force" || what === "unforce") {
    const L = banners(); const r = await DialogV2.wait({ window: { title: what === "force" ? "Forcer un résultat" : "Annuler un résultat forcé", icon: "fa-solid fa-wand-magic" }, classes: ["gm-app", "gm-dialog"], content: `<div class="gm-form"><label>Personnage <select name="who">${chars.map(c => `<option value="${c.id}">${esc(c.name)}${c.flags?.[MOD]?.force ? " ★ (déjà forcé)" : ""}</option>`).join("")}</select></label>${what === "force" ? `<label>Bannière <select name="b"><option value="">N'importe laquelle</option>${L.map(x => `<option value="${x.id}"${x.id === b?.id ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label><p class="hint">À la prochaine synthèse de ce personnage (sur cette bannière), un des tirages donnera l'objet choisi. Rien ne l'indique aux joueurs.</p>` : ""}</div>`,
      buttons: [{ action: "ok", label: what === "force" ? "Choisir l'objet…" : "Annuler le forçage", default: true, callback: (ev, btn) => ({ who: btn.form.who.value, b: btn.form.b?.value || "" }) }, { action: "cancel", label: "Fermer" }], rejectClose: false });
    if (!r || r === "cancel") return; const actor = game.actors.get(r.who);
    if (what === "unforce") { await actor.unsetFlag(MOD, "force"); return ui.notifications.info(`Plus de résultat forcé pour ${actor.name}.`); }
    const { catSearch } = await import("./editor.js"); const ids = await catSearch({ title: `Objet imposé à ${actor.name}`, multi: false }); const id = Array.isArray(ids) ? ids[0] : ids; if (!id) return;
    await actor.setFlag(MOD, "force", { id, banner: r.b, t: Date.now() }); return ui.notifications.info(`${actor.name} obtiendra « ${itemById(id)?.n || id} » à sa prochaine synthèse.`);
  }
}
// L’essai utilise le brouillon de la bannière et des objets fictifs. Aucun appel au MJ.
export function previewTravel(banner, tier = "SSS") {
  if (pending || Scene.current || Lobby.current) return;
  prepareExpress();
  const show = demoShow(tier, null, { sampleCatalogue: false });
  if (banner) show.banner = foundry.utils.deepClone(banner);
  BGM.duck(true);
  return Scene.play(show, { mode: "express" });
}

export async function demoMenu() {
  if (setting("sceneMode") === "express") prepareExpress();
  let fake = false; const cb = (ev, btn) => { fake = !!btn.form?.fake?.checked; return btn.dataset.action; };
  const t = await DialogV2.wait({ window: { title: "Tester les animations", icon: "fa-solid fa-clapperboard" }, classes: ["gm-app", "gm-dialog"], content: `<p>Rejoue une synthèse ×10 fictive (aucun objet créé, rien n'est dépensé) avec, au milieu, un objet du palier choisi.</p><label class="gm-check"><input type="checkbox" name="fake"> Fausse alerte de rareté (rangs S, SS, SSS)</label>`,
    buttons: [{ action: "low", label: "Commun", callback: cb }, { action: "mid", label: "A / B", callback: cb }, { action: "S", label: "Rang S", callback: cb }, { action: "SS", label: "Rang SS", callback: cb }, { action: "SSS", label: "Rang SSS", default: true, callback: cb }], rejectClose: false });
  if (!t) return; const lower = { S: "mid", SS: "S", SSS: "SS" }; const show = demoShow(t, fake && lower[t] ? lower[t] : null);
  const banner = bannerById(WarpApp.instance?.sel);
  if (banner) show.banner = banner;
  BGM.duck(true);
  Scene.play(show, {});
}
