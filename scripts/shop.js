/* Boutique stellaire. Les offres restent dans le réglage shop et les compteurs sur la fiche. */
import {
  MOD, CAT, esc, absUrl, img, setting, shopCfg, catApi, catDB, catTypes, itemById, itemResolver, itemPic, ensureVisuals, TICKETS, rankColor, rarColor, catBgOf,
  walletOf, goldOf, fragName, fmt, fmtS, myCharacters, catIconPath, uid,
  boughtOf, resetOf, resetIn, cosmetics, cosGid, SHOP_GREETING
} from "./data.js";
import { gmDo } from "./engine.js";
import { bindSounds, playOnce } from "./audio.js";

const { ApplicationV2, DialogV2 } = foundry.applications.api;
const PAGE_SIZE = 24;
const CURRENCIES = ["stellar", "astral", "gold"];
const ICONS = [
  "star", "gem", "sun", "moon", "bolt", "fire", "crown", "ticket", "coins", "gift", "shield-halved",
  "khanda", "wand-magic-sparkles", "flask", "scroll", "book", "rocket", "satellite", "meteor",
  "dragon", "heart", "leaf", "snowflake", "mobile-screen", "thumbs-up", "store",
  "bag-shopping", "cube", "atom", "hourglass-half", "scale-balanced", "dice"
].map(name => "fa-" + name);
const DIALOG = ["gm-app", "gm-dialog", "gms-dialog"];
const CANCEL = { action: "cancel", label: "Annuler" };
const icon = name => `<i class="fa-solid ${esc(name)}" aria-hidden="true"></i>`;
const option = (k, name, selected) => `<option value="${esc(k)}"${k === selected ? " selected" : ""}>${esc(name)}</option>`;
const normalize = text => String(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const money = c => c === "gold" ? "Gold" : fragName(c);
const funds = a => ({ ...walletOf(a), gold: goldOf(a) });
const currency = (s, o) => o?.currency || s.currency || "stellar";
const moneyOptions = c => CURRENCIES.map(k => option(k, money(k), c)).join("");
const amounts = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 8 });
const amountText = n => amounts.format(Number(n || 0));
const amount = (c, n) => `<span class="gms-money ${esc(c)}" title="${esc(money(c))} · ${amountText(n)}" aria-label="${amountText(n)} ${esc(money(c))}">
  ${c === "gold" ? icon("fa-coins") : `<i class="fr ${esc(c)}" aria-hidden="true"></i>`}${Number.isInteger(Number(n)) ? fmtS(n) : amountText(n)}</span>`;
const image = (url, cls = "") => `<img class="${cls}" loading="lazy" decoding="async" alt="" src="${esc(url)}">`;
const sectionIcon = k => !k || /^fa-[\w-]+$/.test(k) ? icon(k || "fa-star") : image(k);
const sectionArt = s => {
  const defaults = {
    reco: ["fa-thumbs-up", "embExchange"], stellar: ["fa-star", "fragS"], astral: ["fa-sun", "fragA"]
  };
  const entry = defaults[s.id];
  const src = document.body.classList.contains("gm-img") && entry && s.icon === entry[0] && img(entry[1]);
  return src ? image(absUrl(src)) : sectionIcon(s.icon);
};
const owns = (a, e) => a && e.cosm && globalThis.MANHWA?.cosmetics?.owns?.(a, e.gid ?? e.cosm);

// Une seule carte du ciel statique par fenêtre. Pas de canvas ni de boucle de rendu.
const SKY = `<svg class="gms-sky" viewBox="0 0 1200 700" preserveAspectRatio="xMinYMax slice" aria-hidden="true">
  <defs>
    <radialGradient id="gms-planet" cx=".62" cy=".03" r=".72">
      <stop stop-color="#b1edff"/><stop offset=".18" stop-color="#5a90dc"/><stop offset=".58" stop-color="#283d75"/><stop offset="1" stop-color="#091328"/>
    </radialGradient>
    <pattern id="gms-stars" width="360" height="261" patternUnits="userSpaceOnUse">
      <path d="M37 9h1M90 148h1M52 167h1M226 112h1M326 69h1M291 199h1M138 240h1M344 231h1M160 35h1M6 203h1M233 206h1M207 58h1M180 169h1M295 34h1M19 54h1M119 85h1M12 108h1M34 238h1M128 150h1M290 130h1M212 6h1M91 195h1" stroke="#bfd3ff" stroke-width="1.2"/>
      <circle cx="67" cy="68" r="1.4" fill="white"/><circle cx="223" cy="172" r="1.2" fill="#bedaee"/>
      <path d="M319 84l1 5 5 1-5 1-1 5-1-5-5-1 5-1Z" fill="#fff3cd"/>
    </pattern>
  </defs>
  <path fill="url(#gms-stars)" d="M0 0h1200v700H0z"/>
  <g stroke="#92b9e8" fill="none" stroke-opacity=".44">
    <path d="m-20 447 80-84 68 19 47-49 64 18m-111 31 16 79-32 58m756-380 120-57 71 33 44-48 109 88"/>
    <path d="m75 527 174-98M42 533l92-52m655-358L988 6m-20 129L1129 41" stroke-width="1.5"/>
    <g fill="#e1eeff" stroke-width="4">
      <circle cx="60" cy="363" r="2"/><circle cx="128" cy="382" r="2.4"/><circle cx="175" cy="333" r="2"/><circle cx="144" cy="461" r="2"/>
      <circle cx="988" cy="82" r="2"/><circle cx="1059" cy="115" r="2"/><circle cx="1103" cy="67" r="2"/>
    </g>
    <g transform="translate(24 732) rotate(-23)">
      <circle r="160" fill="url(#gms-planet)" stroke="#d7efff" stroke-width="4"/>
      <path d="M-145-26a263 32 0 1 0 290 0" stroke-width="9"/>
      <path d="M-150-31a304 35 0 1 0 300 0M-157-16a244 28 0 1 0 314 0"/>
    </g>
  </g></svg>`;
const ORBIT = `<svg class="gms-orbit" viewBox="-200 -200 400 400" aria-hidden="true" fill="none" stroke="currentColor">
  <circle r="156"/><circle r="150" stroke-dasharray="1 9" stroke-width="4"/>
  <circle r="121" opacity=".65"/><path d="M0-166 166 0 0 166-166 0Z" opacity=".45"/>
  <ellipse rx="197" ry="62" transform="rotate(-20)"/>
  <path d="M0-174 5-156 0-138-5-156ZM0 174 5 156 0 138-5 156Z" fill="currentColor"/>
  <circle cx="119" cy="-101" r="5"/><circle cx="-128" cy="90" r="4" fill="currentColor"/>
  <path d="m-150-72 3 12 12 3-12 3-3 12-3-12-12-3 12-3Zm306 54 3 15 15 3-15 3-3 15-3-15-15-3 15-3Z" fill="#fff"/>
</svg>`;

// Le billet reste identifiable sans pack de médias, y compris si un fichier manque sur Forge.
function pass(premium) {
  return `<svg aria-hidden="true" class="gms-pass${premium ? " premium" : ""}" viewBox="0 0 174 106">
    <path d="M6 4H168V42a11 11 0 0 0 0 22v38H6V64a11 11 0 0 0 0-22Z" fill="#121e38" stroke="currentColor" stroke-width="2"/>
    <path d="M13 11H161V37l-9 9v14l9 9v26H13V69l9-9V46l-9-9Z" stroke="currentColor" fill="currentColor" fill-opacity=".12"/>
    <path d="M127 4V102 M134 26h20M134 30h20M134 36h20M134 70h20M134 77h20M134 81h20" stroke="currentColor" stroke-dasharray="3 3"/>
    <g transform="translate(71 53)" fill="none" stroke="currentColor">
      <circle r="29"/><circle r="33" stroke-dasharray="2 5"/>
      <ellipse rx="48" ry="15" transform="rotate(-23)"/>
      <path d="M0-24 6-6 22 0 6 6 0 24-6 6-22 0-6-6Z" fill="currentColor"/>
      <path d="M0-11 3 0 0 11-3 0Z" fill="#141d33"/><circle cx="73" r="4" fill="currentColor"/>
    </g></svg>`;
}

function artwork(e, large = false, status = "") {
  const bg = catBgOf(e);
  const ticket = Object.hasOwn(TICKETS, e.id);
  const src = ticket || e.cosm ? itemPic(e) : catIconPath(e);
  const fallback = ticket ? pass(e.id === "gm-orbis-p")
    : e.ccss ? `<span class="gms-swatch" style="background:${esc(e.ccss)}"></span>`
    : icon(e.cosm && (e.cicon || e.icon) || "fa-cube");
  const svg = src && src.includes(`modules/${CAT}/icons/`) ? "gms-mask" : "";
  const art = src || (ticket ? absUrl(`modules/${MOD}/assets/ticket-${e.id === "gm-orbis-p" ? "premium" : "standard"}.webp`) : "");
  return `<span class="gms-art${ticket ? " gms-ticket" : ""}${e.id === "gm-orbis-p" ? " gms-premium" : ""}" style="--rar:${esc(e.rar ? rarColor(e.rar) : rankColor(e.rang))}">
    <span class="gms-bg ${esc(bg?.cls)}" style="${esc(bg?.style)}"></span>
    ${large ? ORBIT : ""}
    <span class="gms-object" style="color:${esc(e.ccol || "var(--rank)")}">${art ? image(art, svg) : ""}${fallback}</span>
    ${e.rang ? `<b class="gms-rank" title="Rang ${esc(e.rang)}">${esc(e.rang)}</b>` : ""}
    ${e.rar ? `<span class="gms-rarity">${esc(e.rar)}</span>` : ""}
    ${status ? `<span class="gms-status">${status}</span>` : ""}
  </span>`;
}
function handleImageFailure(ev) {
  if (ev.target.matches(".gms-object img")) ev.target.remove();
  else if (ev.target.matches(".gms-nav img")) ev.target.outerHTML = icon("fa-star");
}

function stock(o, actor, detailed = false) {
  if (!o.limit) return "";
  const left = Math.max(0, o.limit - boughtOf(actor, o));
  const reset = resetOf(o);
  const label = reset === "month" ? "mois" : reset === "week" ? "semaine" : "";
  const tip = label ? "Renouvellement dans " + resetIn(reset) : "Limite définitive par personnage";
  return `<span class="gms-stock" title="${tip}">
    ${detailed ? "Restant " : ""}<b>${fmt(left)} / ${fmt(o.limit)}</b>
    ${detailed ? `<span>${icon(label ? "fa-clock" : "fa-lock")}${tip}</span>` : label ? " · " + label : ""}</span>`;
}

function card({ o, e }, { sec, actor, balance, edit }, large) {
  if (!e) return `<article class="gms-card gms-missing">${icon("fa-box-open")}<b>Objet introuvable</b>
    <small>${esc(o.id)}</small>${edit ? `<button data-shop="remove" data-key="${esc(o.key)}">Retirer</button>` : ""}</article>`;
  const c = currency(sec, o);
  const unavailable = !edit && (owns(actor, e) ? "Débloqué" : o.limit && boughtOf(actor, o) >= o.limit ? "Épuisé" : "");
  const short = !edit && balance[c] < o.price;
  const status = unavailable || (short ? "Solde insuffisant" : "");
  return `<button type="button" class="gms-card${unavailable ? " gms-out" : ""}" style="--rank:${esc(rankColor(e.rang))}"
      data-shop="${edit ? "offer" : "buy"}" data-key="${esc(o.key)}" title="${esc(e.n)} · ${amountText(o.price)} ${esc(money(c))}">
    ${artwork(e, large, large ? status : "")}
    <span class="gms-text"><b>${esc(e.n)}</b>
      ${large && e.desc ? `<span class="gms-desc">${esc(e.desc)}</span>` : ""}
      <span class="gms-info">${stock(o, actor, large) || `<span>${esc(e.cat || e.sub || "")}</span>`}
        ${status && !large ? `<span class="gms-status">${status}</span>` : ""}</span>
      <span class="gms-price${short ? " gms-short" : ""}">${amount(c, o.price)}
        ${large ? `<span class="gms-currency">${esc(money(c))}</span>
          <span class="gms-cta">${icon(edit ? "fa-pen" : unavailable ? "fa-lock" : status ? "fa-circle-info" : "fa-bag-shopping")}${edit ? "Modifier" : status ? "Détails" : "Acheter"}</span>`
          : icon(edit ? "fa-pen" : unavailable ? "fa-lock" : "fa-chevron-right")}</span>
    </span>
  </button>`;
}

export class ShopApp extends ApplicationV2 {
  static MIN_SIZE = { w: 480, h: 400 };
  static DEFAULT_OPTIONS = {
    id: "gm-shop", classes: ["gm-app", "gm-shop", "ms-fsable"],
    window: { title: "Boutique stellaire", icon: "fa-solid fa-store", resizable: true },
    position: { width: 1180, height: 720 }
  };
  static open(actorId) {
    const app = foundry.applications.instances.get("gm-shop") || ShopApp.instance || new ShopApp();
    ShopApp.instance = app;
    if (actorId) app.actorId = actorId;
    app.render({ force: true });
    return app;
  }

  sec = null;
  actorId = null;
  edit = false;
  query = "";
  ftype = "";
  page = 0;
  revision = 0;
  busy = false;

  get actor() { return game.actors.get(this.actorId) ?? null; }

  _onClose() {
    clearTimeout(this.searchTimer);
    clearTimeout(this.refreshTimer);
    if (ShopApp.instance === this) ShopApp.instance = null;
    this.root = this.cache = this.view = null;
  }

  // Les filtres et les mises à jour de la fiche réutilisent l'index de la section.
  index(sec) {
    if (this.cache?.id === sec.id) return this.cache;
    const entries = [], types = new Set(), resolve = itemResolver();
    for (const o of sec.offers || []) {
      const e = resolve(o.id);
      if (!e && !game.user.isGM) continue;
      if (e?.t) types.add(e.t);
      entries.push({ o, e });
    }
    return this.cache = { id: sec.id, entries, types, indexed: 0 };
  }

  async _renderHTML() {
    const { sections } = shopCfg();
    const sec = sections.find(s => s.id === this.sec) || sections.find(s => s.offers?.length) || sections[0];
    if (this.sec !== sec.id) this.resetFilters();
    this.sec = sec.id;
    this.edit = Boolean(this.edit && game.user.isGM);
    const chars = myCharacters();
    const actor = chars.find(a => a.id === this.actorId) || chars[0];
    this.actorId = actor?.id || null;
    const balance = funds(actor);
    const index = this.index(sec);
    const { types, entries } = index;
    if (!types.has(this.ftype)) this.ftype = "";
    this.view = { actor, balance, sec, index, edit: this.edit, revision: this.revision };
    const labels = new Map(catTypes().map(t => [t.id, t.name]));
    labels.set("phone", "Téléphone");
    labels.set("cosm", "Cosmétiques");
    const filters = entries.length > 2 || types.size > 1 || this.query || this.ftype;
    return `<div class="gms">${SKY}
      <header class="gms-top">
        <strong title="${esc(SHOP_GREETING)}"><span class="gms-seal">${icon("fa-store")}</span>Boutique stellaire</strong>
        ${chars.length > 1 ? `<select data-field="actor" aria-label="Personnage">${chars.map(c => option(c.id, c.name, this.actorId)).join("")}</select>`
          : `<span class="gms-character">${esc(actor?.name || "Aucun personnage")}</span>`}
        <div class="gms-wallet">${["gold", "stellar", "astral"].map(c => amount(c, balance[c])).join("")}</div>
        ${game.user.isGM ? `<button data-shop="edit" aria-pressed="${this.edit}">${this.edit ? icon("fa-check") + "Terminer" : icon("fa-pen") + "Gérer"}</button>` : ""}
      </header>
      <nav class="gms-nav" aria-label="Sections">
        ${sections.map(s => `<button data-shop="section" data-id="${esc(s.id)}" aria-pressed="${s.id === this.sec}">
          ${sectionArt(s)}<span>${esc(s.name)}</span></button>`).join("")}
        ${this.edit ? `<button data-shop="newSection">${icon("fa-plus")}Nouvelle section</button>` : ""}
      </nav>
      <section class="gms-main">
        <div class="gms-tools">
          <strong title="${esc(sec.name)}">${esc(sec.name)}</strong>
          <select data-field="section" aria-label="Section">${sections.map(s => option(s.id, s.name, this.sec)).join("")}</select>
          ${this.edit ? `<button data-shop="newSection" title="Nouvelle section" aria-label="Nouvelle section">${icon("fa-plus")}</button>` : ""}
          ${filters ? `<input type="search" data-field="search" placeholder="Rechercher…" aria-label="Rechercher une offre" value="${esc(this.query)}">
            <select data-field="type" aria-label="Type d'objet">${option("", "Tous les types", this.ftype)}
              ${[...types].map(t => option(t, labels.get(t) || t, this.ftype)).join("")}</select>` : ""}
        </div>
        <div class="gms-scroll">
          ${this.edit ? `<div class="gms-manage">
            <button data-shop="addOffer">${icon("fa-plus")}Objets</button>
            <button data-shop="addTicket">${icon("fa-ticket")}Ticket Orbis</button>
            <button data-shop="addCosm">${icon("fa-wand-magic-sparkles")}Cosmétiques</button>
            <button data-shop="settings">${icon("fa-sliders")}Section</button>
            <button data-shop="delSection" class="gms-danger" title="Supprimer la section" aria-label="Supprimer la section">${icon("fa-trash")}</button>
          </div>` : ""}
          <div class="gms-list"></div>
        </div>
        <div class="gms-pages"></div>
      </section>
    </div>`;
  }

  _replaceHTML(html, content) {
    bindSounds(this.element);
    const old = content.querySelector(".gms-scroll")?.scrollTop || 0;
    const top = content.querySelector(".gms-nav")?.scrollTop || 0;
    content.innerHTML = html;
    const root = this.root = content.querySelector(".gms");
    this.showPage();
    if (!this.visualsReady) {
      this.visualsReady = true;
      // Les illustrations locales sont déjà résolues. Aucun second rendu dans ce mode.
      if (setting("catalogueArt")) ensureVisuals().then(() => {
        if (!this.root?.isConnected) return;
        const scroll = this.root.querySelector(".gms-scroll");
        const y = scroll.scrollTop;
        this.showPage();
        scroll.scrollTop = y;
      });
      const api = catApi();
      if (api?.loadBase && !catDB()) Promise.resolve(api.loadBase()).then(() => {
        if (!this.root?.isConnected) return;
        this.cache = null;
        this.invalidate();
      }).catch(e => console.warn(MOD, "Catalogue indisponible", e));
    }
    if (!this.resetScroll) root.querySelector(".gms-scroll").scrollTop = old;
    this.resetScroll = false;
    const nav = root.querySelector(".gms-nav");
    nav.scrollTop = top;
    const field = name => root.querySelector(`[data-field="${name}"]`);
    root.addEventListener("error", handleImageFailure, true);
    field("search")?.addEventListener("input", ev => {
      this.query = ev.target.value;
      this.page = 0;
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(() => { if (root.isConnected) this.showPage(); }, 75);
    });
    field("actor")?.addEventListener("change", ev => {
      this.actorId = ev.target.value;
      this.render();
    });
    field("type")?.addEventListener("change", ev => {
      this.ftype = ev.target.value;
      this.page = 0;
      this.showPage();
    });
    root.addEventListener("keydown", ev => {
      if (ev.key === "Enter" && ev.target.dataset.field === "page") {
        ev.preventDefault();
        ev.target.blur();
      }
    });
    root.addEventListener("change", ev => {
      if (ev.target.dataset.field === "page" && Number.isInteger(ev.target.valueAsNumber)) {
        this.page = ev.target.valueAsNumber - 1;
        this.showPage();
      }
    });
    field("section").addEventListener("change", ev => this.selectSection(ev.target.value));
    root.addEventListener("click", ev => {
      const button = ev.target.closest("[data-shop]");
      if (!button || button.disabled || this.busy) return;
      ev.stopPropagation();
      const { shop, id, key } = button.dataset;
      if (shop === "section") return this.selectSection(id);
      if (shop === "prev" || shop === "next") {
        this.page += shop === "next" ? 1 : -1;
        return this.showPage();
      }
      if (shop === "edit" && game.user.isGM) {
        this.edit = !this.edit;
        return this.render();
      }
      this.act(shop, key);
    });
  }

  resetFilters() {
    this.ftype = this.query = "";
    this.page = 0;
    this.resetScroll = true;
  }
  selectSection(id) {
    if (id === this.sec) return;
    this.sec = id;
    this.resetFilters();
    this.render();
  }

  showPage() {
    clearTimeout(this.searchTimer);
    const { index } = this.view;
    const { entries } = index;
    const list = this.root.querySelector(".gms-list");
    const text = normalize(this.query);
    // Index textuel à la première recherche seulement. Laisser la main entre les lots.
    if (text && index.indexed < entries.length) {
      const deadline = performance.now() + 5;
      while (index.indexed < entries.length) {
        const { e, o } = entries[index.indexed];
        entries[index.indexed++].match = normalize([e?.n, e?.cat, e?.sub, e?.rang, e?.rar, o.id].join(" "));
        if (index.indexed % 128 === 0 && performance.now() > deadline) {
          list.inert = true;
          list.setAttribute("aria-busy", "true");
          this.searchTimer = setTimeout(() => { if (this.root?.isConnected) this.showPage(); }, 0);
          return;
        }
      }
    }
    list.inert = false;
    list.removeAttribute("aria-busy");
    if (index.text !== text || index.type !== this.ftype) {
      index.type = this.ftype;
      index.text = text;
      index.matches = !this.ftype && !text ? entries : entries.filter(x =>
        (!this.ftype || x.e?.t === this.ftype) && (!text || x.match.includes(text)));
    }
    const items = index.matches;
    const pages = Math.ceil(items.length / PAGE_SIZE);
    this.page = Math.max(0, Math.min(this.page, pages - 1));
    const start = this.page * PAGE_SIZE;
    this.root.querySelector(".gms-scroll").scrollTop = 0;
    const large = entries.length <= 2;
    list.classList.toggle("gms-featured", large);
    list.innerHTML = items.slice(start, start + PAGE_SIZE).map(x => card(x, this.view, large)).join("") ||
      `<div class="gms-empty">${icon("fa-box-open")}${entries.length ? "Aucune offre ne correspond à la recherche." :
        this.edit ? "Ajoute un objet, un ticket ou un cosmétique à cette section." : "Aucune offre dans cette section."}</div>`;
    this.root.querySelector(".gms-pages").innerHTML = pages > 1 ? `
      <span>${fmt(start + 1)} – ${fmt(Math.min(start + PAGE_SIZE, items.length))} sur ${fmt(items.length)}</span>
      <button data-shop="prev" aria-label="Page précédente"${this.page ? "" : " disabled"}>${icon("fa-chevron-left")}</button>
      <label><input data-field="page" type="number" min="1" max="${pages}" value="${this.page + 1}" aria-label="Aller à la page"> / ${pages}</label>
      <button data-shop="next" aria-label="Page suivante"${this.page + 1 < pages ? "" : " disabled"}>${icon("fa-chevron-right")}</button>` : "";
  }

  // Une seule confirmation à la fois. Si un autre MJ modifie la boutique, son réglage est prioritaire.
  async act(action, key) {
    if (this.busy) return;
    this.busy = true;
    const rev = this.revision;
    const { sec, actor } = this.view;
    const o = key && sec.offers?.find(x => x.key === key);
    try {
      if (action === "buy" && !this.edit) {
        if (!actor) return ui.notifications.warn("Choisis un personnage pour acheter.");
        const ok = await buy(sec, o, actor);
        if (ok) { this.dirty = true; playOnce("coin", 0.9); }
        return;
      }
      if (!game.user.isGM || !this.edit) return;
      if (this.view.revision !== rev) { this.dirty = true; return; }
      const cfg = shopCfg();
      const apply = await change(action, sec, o, cfg);
      if (!apply) return;
      if (!this.rendered || this.view === null) return;
      if (rev !== this.revision) return ui.notifications.warn("La boutique a changé pendant la modification. Vérifie les offres avant de réessayer.");
      const next = foundry.utils.deepClone(cfg);
      const focus = apply(next, next.sections.find(s => s.id === sec.id));
      await game.settings.set(MOD, "shop", next);
      if (focus !== undefined) {
        this.sec = focus;
        this.resetFilters();
        if (action.startsWith("add")) this.page = Math.floor((sec.offers?.length || 0) / PAGE_SIZE);
      }
      this.cache = null;
      this.dirty = true;
    } catch (error) {
      console.error(MOD, "Boutique stellaire", error);
      ui.notifications.error("Boutique stellaire — " + error.message);
    } finally {
      this.busy = false;
      if (this.dirty && this.rendered) {
        clearTimeout(this.refreshTimer);
        this.dirty = false;
        this.render();
      }
    }
  }

  invalidate() {
    this.dirty = true;
    clearTimeout(this.refreshTimer);
    if (!this.busy) this.refreshTimer = setTimeout(() => {
      if (!this.rendered || this.busy || !this.dirty) return;
      this.dirty = false;
      this.render();
    }, 100);
  }
}

for (const hook of ["updateSetting", "createSetting"]) Hooks.on(hook, s => {
  const app = foundry.applications.instances.get("gm-shop");
  if (!app?.rendered) return;
  if (s.key === MOD + ".shop") app.revision++;
  else if (s.key === MOD + ".catalogueArt") app.visualsReady = false;
  else if (![".delta", ".picPath", ".season"].some(k => s.key === CAT + k) && !["fragNames", "goldKey", "assetPath", "hdIcons"].some(k => s.key === MOD + "." + k)) return;
  app.cache = null;
  app.invalidate();
});
Hooks.on("updateActor", (actor, changes) => {
  const app = foundry.applications.instances.get("gm-shop");
  if (!app?.rendered || actor.id !== app.actorId) return;
  if (!changes || changes.flags || changes.system?.resources || changes.name || changes.ownership ||
      Object.keys(changes).some(k => k.startsWith("flags.") || k.startsWith("system.resources."))) app.invalidate();
});

async function buy(sec, o, actor) {
  const e = o && itemById(o.id);
  if (!e) { ui.notifications.warn("Cette offre n’est plus disponible."); return false; }
  const cur = currency(sec, o), unit = Number(o.price ?? 0), have = funds(actor)[cur];
  const left = o.limit ? Math.max(0, o.limit - boughtOf(actor, o)) : 99;
  const maxQty = Math.min(e.cosm ? 1 : 99, left, unit ? Math.floor(have / unit) : 99);
  const reason = owns(actor, e) ? "Déjà débloqué." : !left ? "Limite atteinte pour ce personnage."
    : !Number.isFinite(unit) || unit < 0 || !CURRENCIES.includes(cur) ? "Offre invalide. Préviens le MJ."
    : maxQty < 1 ? "Solde insuffisant." : "";
  const quantity = e.cosm
    ? `<span>${String(e.gid ?? e.cosm).startsWith("phone:") ? "Téléphone" : "Carte du joueur"}</span>`
    : `<div class="gms-counter" role="group" aria-label="Quantité">
        <button type="button" data-qty="-1" aria-label="Retirer une unité">${icon("fa-minus")}</button>
        <input aria-label="Quantité" type="number" name="qty" value="1" min="1" max="${maxQty}" required>
        <button type="button" data-qty="1" aria-label="Ajouter une unité">${icon("fa-plus")}</button>
        <button type="button" data-qty="max" title="Quantité maximale">Max</button>
      </div>`;
  const result = await DialogV2.wait({
    window: { title: "Boutique stellaire" }, classes: DIALOG, position: { width: 568 }, rejectClose: false,
    content: `<div class="gms-purchase" style="--rank:${esc(rankColor(e.rang))}">${artwork(e, true)}
      <div><strong>${esc(e.n)}</strong><p>${esc(e.desc)}</p>${stock(o, actor, true)}</div>
      <div class="gms-unit"><span>${esc(actor.name)}</span><b>${amountText(unit)} ${esc(money(cur))} / unité</b></div>
      ${reason ? `<p class="gms-blocked">${reason} Solde actuel · ${amountText(have)} ${esc(money(cur))}</p>` :
        `<div class="gms-total">${quantity}<div aria-live="polite"><b data-total></b><small data-after></small></div></div>`}
    </div>`,
    render: (ev, dlg) => {
      const root = dlg.element;
      root.addEventListener("error", handleImageFailure, true);
      if (reason) return;
      const input = root.querySelector('[name="qty"]');
      const controls = root.querySelectorAll("[data-qty]");
      const update = () => {
        const qty = input ? input.valueAsNumber : 1;
        const valid = Number.isSafeInteger(qty) && qty >= 1 && qty <= maxQty;
        const total = unit * qty;
        for (const btn of controls) btn.disabled = valid && (btn.dataset.qty === "-1" ? qty === 1 : qty === maxQty);
        root.querySelector("[data-total]").textContent = valid ? `Total · ${amountText(total)} ${money(cur)}` : `Entre 1 et ${maxQty}`;
        root.querySelector("[data-after]").textContent = valid ? `Solde après achat · ${amountText(have - total)}` : "";
        const submit = root.querySelector('[data-action="ok"]');
        if (submit) submit.disabled = !valid;
      };
      for (const btn of controls) btn.addEventListener("click", () => {
        const step = btn.dataset.qty;
        const next = step === "max" ? maxQty : Math.round(input.valueAsNumber || 0) + Number(step);
        input.value = Math.max(1, Math.min(next, maxQty));
        update();
      });
      input?.addEventListener("input", update);
      update();
    },
    buttons: reason ? [{ action: "close", label: "Fermer" }] : [
      { action: "ok", label: "Acheter", default: true, callback: (ev, btn) =>
        e.cosm ? 1 : btn.form.elements.namedItem("qty").valueAsNumber }, CANCEL
    ]
  });
  if (reason || !Number.isSafeInteger(result) || result < 1 || result > maxQty) return false;
  return gmDo("buy", { section: sec.id, offer: o.key, actor: actor.uuid, qty: result,
    expectedId: o.id, expectedPrice: unit, expectedCurrency: cur });
}

async function change(action, sec, o, cfg) {
  if (action === "delSection") {
    if (cfg.sections.length < 2) { ui.notifications.warn("Conserve au moins une section."); return; }
    const ok = await confirmRemoval(`la section « ${esc(sec.name)} » et toutes ses offres`);
    if (ok) return next => {
      next.sections = next.sections.filter(s => s.id !== sec.id);
      return next.sections[0].id;
    };
    return;
  }
  if (action === "newSection" || action === "settings") {
    const create = action === "newSection";
    const result = await editSection(create ? { name: "", icon: "fa-gem" } : sec, cfg.customIcons);
    if (!result) return;
    return (next, s) => {
      next.customIcons = result.custom;
      if (create) {
        const id = uid();
        next.sections.push({ id, ...result.fields, offers: [] });
        return id;
      }
      Object.assign(s, result.fields);
    };
  }
  if (action === "offer" || action === "remove") {
    if (!o) return;
    const name = itemById(o.id)?.n || o.id;
    const result = action === "remove" ? "remove" : await editOffer(sec, o, name);
    if (result === "remove") {
      const ok = await confirmRemoval(`l’offre « ${esc(name)} » de cette section`);
      if (ok) return (_, s) => { s.offers = s.offers.filter(x => x.key !== o.key); };
    } else if (result && typeof result === "object") {
      return (_, s) => {
        const target = s.offers.find(x => x.key === o.key);
        Object.assign(target, result);
        if (!result.currency) delete target.currency;
      };
    }
    return;
  }
  const additions = await addOffers(action, sec);
  if (additions?.length) return (_, s) => {
    (s.offers ||= []).push(...additions);
    return s.id;
  };
}

function confirmRemoval(label) {
  return DialogV2.confirm({ window: { title: "Confirmer la suppression" }, classes: DIALOG,
    content: `<p>Supprimer ${label} ?</p>`, rejectClose: false });
}

async function editOffer(sec, o, name) {
  const reset = resetOf({ ...o, limit: o.limit || 1 });
  return DialogV2.wait({
    window: { title: "Modifier une offre" }, classes: DIALOG, position: { width: 520 }, rejectClose: false,
    content: `<strong>${esc(name)}</strong><div class="gms-form">
      <label>Prix unitaire<input type="number" name="price" value="${esc(o.price)}" min="0" step="any" required></label>
      <label>Monnaie<select name="currency">${option("", "Section · " + money(currency(sec)), o.currency || "")}${moneyOptions(o.currency)}</select></label>
      <label>Limite par personnage<input type="number" name="limit" value="${esc(o.limit || 0)}" min="0" required><small>0 pour un stock illimité</small></label>
      <label>Renouvellement<select name="period">${option("month", "Chaque mois", reset)}
        ${option("week", "Chaque semaine", reset)}${option("none", "Jamais", reset)}</select></label>
    </div>`,
    buttons: [
      { action: "ok", label: "Enregistrer", default: true, callback: (ev, btn) => {
        const values = new FormData(btn.form);
        const price = Number(values.get("price")), limit = Number(values.get("limit"));
        if (!Number.isFinite(price) || price < 0 || !Number.isSafeInteger(limit) || limit < 0) {
          ui.notifications.warn("Vérifie le prix et la limite par personnage.");
          return false;
        }
        return { price, limit, currency: values.get("currency"), reset: values.get("period") };
      } }, { action: "remove", label: "Retirer" }, CANCEL
    ]
  });
}

async function editSection(sec, icons = []) {
  let selected = sec.icon || "fa-star";
  let custom = [...icons];
  const picker = () => `<div class="gms-icons">
    ${[...ICONS, ...custom].map(k => `<span><button type="button" data-icon="${esc(k)}" aria-label="${esc(k)}" aria-pressed="${selected === k}">
      ${sectionIcon(k)}</button>${custom.includes(k) ? `<button type="button" data-delete="${esc(k)}" title="Retirer de la liste">${icon("fa-xmark")}</button>` : ""}</span>`).join("")}
    <button type="button" data-add title="Ajouter une image" aria-label="Ajouter une image">${icon("fa-plus")}</button>
  </div>`;
  const result = await DialogV2.wait({
    window: { title: sec.id ? "Modifier la section" : "Nouvelle section" }, classes: DIALOG, position: { width: 520 }, rejectClose: false,
    content: `<div class="gms-form"><label>Nom<input name="sectionName" value="${esc(sec.name)}" required></label>
      <label>Monnaie par défaut<select name="currency">${moneyOptions(currency(sec))}</select></label></div>
      <b>Icône de section</b>${picker()}`,
    render: (ev, dlg) => {
      const root = dlg.element;
      const refresh = () => { const el = root.querySelector(".gms-icons"); if (el) el.outerHTML = picker(); };
      root.addEventListener("click", ev => {
        const button = ev.target.closest(".gms-icons button");
        if (!button) return;
        ev.preventDefault();
        if (button.hasAttribute("data-add")) {
          const FP = foundry.applications.apps.FilePicker.implementation;
          new FP({ type: "image", callback: path => {
            if (!custom.includes(path)) custom.push(path);
            selected = path;
            refresh();
          } }).render(true);
        } else if (button.dataset.delete) {
          custom = custom.filter(p => p !== button.dataset.delete);
          refresh();
        } else {
          selected = button.dataset.icon;
          root.querySelector('.gms-icons [aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
          button.setAttribute("aria-pressed", "true");
        }
      });
    },
    buttons: [{ action: "ok", label: "Enregistrer", default: true, callback: (ev, btn) => {
      const values = new FormData(btn.form);
      const name = values.get("sectionName")?.trim();
      if (!name) { ui.notifications.warn("Donne un nom à la section."); return false; }
      return { fields: { name, currency: values.get("currency"), icon: selected }, custom };
    } }, CANCEL]
  });
  return result?.fields ? result : null;
}

async function addOffers(action, sec) {
  if (action === "addOffer") {
    const { catSearch } = await import("./editor.js");
    const ids = await catSearch({ title: "Ajouter des objets à l’échange", multi: true });
    if (!Array.isArray(ids) || !ids.length) return;
    const resolve = itemResolver(), base = { stellar: 20, astral: 40, gold: 1000 }[currency(sec)];
    return ids.map(id => {
      const e = resolve(id);
      const mult = Math.max(1, ["F", "E", "D", "C", "B", "A", "S", "SS", "SSS"].indexOf(e?.rang) + 1);
      return { key: uid(), id, price: base * mult, limit: 0 };
    });
  }
  if (action === "addTicket") {
    const id = await DialogV2.wait({
      window: { title: "Ajouter un ticket" }, classes: DIALOG, rejectClose: false,
      content: `<p>Quel ticket proposer dans « ${esc(sec.name)} » ?</p>`,
      buttons: [...Object.values(TICKETS).map(t => ({ action: t.id, label: t.n })), CANCEL]
    });
    if (Object.hasOwn(TICKETS, id)) return [{ key: uid(), id, price: 20, limit: 5 }];
  }
  if (action !== "addCosm") return;
  const list = cosmetics();
  if (!list.length) { ui.notifications.warn("Cosmétiques indisponibles. Vérifie la version de Manhwa Sheet."); return; }
  const resolve = itemResolver();
  const have = new Set((sec.offers || []).map(x => cosGid(x.id) || resolve(x.id)?.cosm).filter(Boolean));
  const groups = new Map(), byId = new Map();
  for (const c of list) {
    const group = [c.family, c.kindName].filter(Boolean).join(" · ");
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(c);
    byId.set("cs:" + c.id, c);
  }
  const picked = await DialogV2.wait({
    window: { title: "Ajouter des cosmétiques" }, classes: DIALOG, position: { width: 600 }, rejectClose: false,
    content: `<div class="gms-cosm">${[...groups].map(([group, entries]) => `<strong>${esc(group)}</strong>
      ${entries.map(c => `<label>
        <input type="checkbox" name="cosmetic" value="cs:${esc(c.id)}"${have.has(c.id) ? " checked disabled" : ""}>
        ${icon(c.icon || "fa-star")}${esc(c.name)}<small>${esc(c.rarName)}</small></label>`).join("")}`).join("")}</div>`,
    buttons: [{ action: "ok", label: "Ajouter", default: true,
      callback: (ev, btn) => new FormData(btn.form).getAll("cosmetic") }, CANCEL]
  });
  if (!Array.isArray(picked)) return;
  const base = { stellar: 30, astral: 60, gold: 2000 }[currency(sec)];
  return picked.map(id => {
    const c = byId.get(id);
    const mult = { common: 1, rare: 2, epic: 4, legend: 8 }[c?.rar] || 1;
    const price = Math.round(base * mult * (["pack", "wallpack"].includes(c?.kind) ? 3 : 1));
    return { key: uid(), id, price, limit: 1, reset: "none" };
  });
}
