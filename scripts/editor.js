/* Édition MJ et sélection des objets du Catalogue. */
import { absUrl, itemResolver, bannerLive, worldEvent, MOD, CAT, esc, ensureVisuals, setting, asset, localAsset, ASSETS, TICKETS, DEFAULT_CLIMAX, climaxOf, banners, newBanner, poolOf, rankList, rankColor, catDB, catTypes, catTree, catWorlds, itemById, catIconPath, DEFAULT_RATES, DEFAULT_FRAG, fragName, uid, itemPic, RATE_PRESETS, shopBlocks } from "./data.js";
import { previewTravel, bgOf, thumbOf, bannerMainHTML } from "./warp.js";
import { universe, lookFor, planetById, galaxyOf, GALAXY_PRESETS, PLANET_PRESETS, skinChoices, DEFAULT_UNIVERSE, tramColors, TRAM_COLOR_DEFAULTS } from "./universe.js";
import { effectiveRates } from "./engine.js";
import { bindSounds } from "./audio.js";
import { routeFor, RARITIES } from "./journey.js";
const { ApplicationV2, DialogV2 } = foundry.applications.api;
const FP = () => foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;

/** choix d'objets dans le Catalogue → liste d'identifiants. Filtres type / catégorie / rang / texte, images, « tout cocher ». */
export async function catSearch({ title = "Choisir dans le Catalogue", multi = true, selected = [] } = {}) {
  const capi = game.modules.get(CAT)?.api; if (capi?.pick) return capi.pick({ title, multi, selected });   /* 1.21 : sélecteur visuel du Catalogue */
  const db = catDB(); if (!db) { ui.notifications.warn("Le Catalogue n'est pas actif."); return null; }
  const items = db.items || []; const picked = new Set(selected || []); const tree = catTree();
  const thumb = e => { const p = itemPic(e); return p ? `<img src="${esc(p)}" alt="" loading="lazy">` : `<i class="ico" style="--ico:url('${esc(catIconPath(e))}')"></i>`; };
  const row = e => `<label class="cs-row" style="--rc:${rankColor(e.rang)}"><input type="checkbox" value="${esc(e.id)}"${picked.has(e.id) ? " checked" : ""}><span class="th">${thumb(e)}</span><b class="rk">${esc(e.rang)}</b><span class="tx">${esc(e.n)}<small>${esc(e.cat || "")}${e.sub ? " › " + esc(e.sub) : ""} · ${esc(e.id)}</small></span></label>`;
  return DialogV2.wait({ window: { title, icon: "fa-solid fa-magnifying-glass" }, classes: ["gm-app", "gm-dialog", "gm-search"], position: { width: 720 },
    content: `<div class="cs"><div class="cs-bar"><input type="search" name="q" placeholder="Nom ou identifiant…" autofocus><select name="t"><option value="">Tous les types</option>${tree.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join("")}</select><select name="c" disabled><option value="">Toutes catégories</option></select><select name="r"><option value="">Tous rangs</option>${rankList().map(r => `<option>${r}</option>`).join("")}</select></div>
      <div class="cs-tools"><span class="cs-n"></span>${multi ? `<a data-cs="all"><i class="fa-solid fa-check-double"></i> Tout cocher</a><a data-cs="none"><i class="fa-solid fa-xmark"></i> Tout décocher</a>` : ""}</div>
      <div class="cs-list"><p class="hint">Choisis un type, une catégorie ou un rang, ou tape un nom, parmi ${items.length.toLocaleString("fr-FR")} objets.</p></div><div class="cs-sel">${picked.size} sélectionné(s)</div></div>`,
    render: (ev, dlg) => { const root = dlg.element; const q = root.querySelector('[name="q"]'), T = root.querySelector('[name="t"]'), C = root.querySelector('[name="c"]'), r = root.querySelector('[name="r"]'), list = root.querySelector(".cs-list"), sel = root.querySelector(".cs-sel"), nEl = root.querySelector(".cs-n"); let cur = [];
      const upd = () => { sel.textContent = `${picked.size} sélectionné(s)`; };
      const cats = () => { const t = tree.find(x => x.id === T.value); C.disabled = !t; C.innerHTML = `<option value="">Toutes catégories</option>` + (t ? t.cats.map(c => `<option value="${esc(c.name)}">${esc(c.name)}</option>${c.subs.map(x => `<option value="${esc(c.name + "|" + x)}">&nbsp;&nbsp;› ${esc(x)}</option>`).join("")}`).join("") : ""); };
      const run = () => { const txt = q.value.trim().toLowerCase(); if (txt.length < 2 && !T.value && !r.value) { cur = []; nEl.textContent = ""; list.innerHTML = `<p class="hint">Choisis un type, une catégorie ou un rang, ou tape au moins 2 lettres.</p>`; return; }
        const [cn, sb] = C.value.split("|");
        const all = items.filter(e => (!T.value || e.t === T.value) && (!cn || e.cat === cn) && (!sb || e.sub === sb) && (!r.value || e.rang === r.value) && (!txt || (e.n + " " + e.id).toLowerCase().includes(txt)));
        cur = all.slice(0, 300); nEl.textContent = `${all.length.toLocaleString("fr-FR")} objet(s)${all.length > cur.length ? ` · ${cur.length} affichés` : ""}`;
        list.innerHTML = cur.map(row).join("") || `<p class="hint">Aucun résultat.</p>`; };
      q.addEventListener("input", foundry.utils.debounce(run, 180)); T.addEventListener("change", () => { cats(); run(); }); C.addEventListener("change", run); r.addEventListener("change", run);
      list.addEventListener("change", e => { const c = e.target; if (c.type !== "checkbox") return; if (!multi) { picked.clear(); list.querySelectorAll("input").forEach(x => { if (x !== c) x.checked = false; }); } c.checked ? picked.add(c.value) : picked.delete(c.value); upd(); });
      root.querySelectorAll("[data-cs]").forEach(a => a.addEventListener("click", ev2 => { ev2.preventDefault(); const on = a.dataset.cs === "all"; for (const e of cur) on ? picked.add(e.id) : picked.delete(e.id); list.querySelectorAll("input[type=checkbox]").forEach(x => { x.checked = picked.has(x.value); }); upd(); })); },
    buttons: [{ action: "ok", label: multi ? "Valider" : "Choisir", icon: "fa-solid fa-check", default: true, callback: () => [...picked] }, { action: "cancel", label: "Annuler" }], rejectClose: false }).then(r => Array.isArray(r) ? r : null);
}

const TABS = [
  ["look", "Bannière", "image"], ["voyage", "Voyage", "train"],
  ["pool", "Lots", "box-open"], ["rates", "Taux", "percent"],
  ["cost", "Coûts", "ticket"], ["rules", "Règles", "shield-halved"]
];
const COMMON = [["univ", "Univers", "earth-europe"], ["gen", "Réglages", "gear"]];
const SCENES = [
  ["auto", "Automatique", "wand-magic-sparkles"], ["planet", "Planète", "earth-americas"],
  ["galaxy", "Galaxie", "meteor"], ["city", "Ville", "city"], ["custom", "Image", "folder-open"]
];
const get = (o, key) => foundry.utils.getProperty(o, key);
const set = (o, key, value) => foundry.utils.setProperty(o, key, value);
const clone = o => foundry.utils.deepClone(o);
const number = n => Number(n || 0).toLocaleString("fr-FR", { maximumFractionDigits: 5 });
const icon = name => `<i class="fa-solid fa-${name}" aria-hidden="true"></i>`;
const option = (k, name, value) => `<option value="${esc(k)}"${k === value ? " selected" : ""}>${esc(name)}</option>`;
const options = (entries, value) => entries.map(([k, name]) => option(k, name, value)).join("");
const pressed = value => `aria-pressed="${!!value}"`;
const checked = value => value ? " checked" : "";
const disabled = value => value ? " disabled" : "";
const tagged = (title, hint = "") => `<div class="ge-title"><h3>${title}</h3>${hint ? `<p>${hint}</p>` : ""}</div>`;
const label = (title, inner, hint = "", cls = "") => `<label class="ge-field ${cls}"><span>${title}</span>${inner}${hint ? `<small>${hint}</small>` : ""}</label>`;
const toggle = (title, attr, state, hint = "") => `<label class="ge-toggle">
    <input type="checkbox" ${attr}${checked(state)}><i aria-hidden="true"></i>
    <span>${title}${hint ? `<small>${hint}</small>` : ""}</span></label>`;
const tool = (action, symbol, hint, attrs = "") => `<button type="button" class="ge-tool" data-a="${action}" title="${hint}" aria-label="${hint}" ${attrs}>${icon(symbol)}</button>`;
const btn = (action, symbol, title, attrs = "") => `<button type="button" class="ge-btn" data-a="${action}" ${attrs}>${icon(symbol)}${title}</button>`;
const rank = r => `<b class="ge-rank" style="--rank:${esc(rankColor(r))}">${esc(r)}</b>`;
const fieldValue = el => el.type === "checkbox" ? el.checked : ["range", "number"].includes(el.type) ? Number(el.value) : el.value;
const previewButton = () => btn("travel", "circle-play", "Essai gratuit", 'title="Jouer le voyage sans enregistrer ni rien dépenser"');
const visibility = b => !b.on ? "Désactivée" : bannerLive(b) ? "En ligne" : Date.parse(b.end) < Date.now() ? "Terminée" : "En attente";
const scenes = Object.fromEntries(SCENES.map(([key, name]) => [key, name]));
const modeOf = b => Object.hasOwn(scenes, b.trip?.backdrop) ? b.trip.backdrop : "auto";
const arrayAt = (o, key) => {
  const value = get(o, key);
  return Array.isArray(value) ? value : String(value || "").split(",").map(x => x.trim()).filter(Boolean);
};

// Préserver les très faibles taux et absorber l’écart d’arrondi sur le poids le plus élevé.
function normalize(b) {
  const ranks = rankList();
  const values = ranks.map(r => Math.max(0, Number(b.rates[r]) || 0));
  const sum = values.reduce((a, n) => a + n, 0);
  if (!sum || !Number.isFinite(sum)) return false;
  const percentages = values.map(v => Math.round(v / sum * 1e7));
  percentages[values.indexOf(Math.max(...values))] += 1e7 - percentages.reduce((a, n) => a + n, 0);
  for (const [i, r] of ranks.entries()) b.rates[r] = percentages[i] / 1e5;
  return true;
}

export class EditorApp extends ApplicationV2 {
  static MIN_SIZE = { w: 420, h: 370 };
  static DEFAULT_OPTIONS = {
    id: "gm-editor", classes: ["gm-app", "gm-editor"],
    window: { title: "Édition", icon: "fa-solid fa-pen-nib", resizable: true },
    position: { width: 1260, height: 760 }
  };
  static open(sel) {
    if (!game.user.isGM) return null;
    const app = foundry.applications.instances.get("gm-editor") || new EditorApp();
    if (sel && app.list.some(b => b.id === sel)) app.sel = sel;
    app.render({ force: true });
    return app;
  }

  constructor(opts) {
    super(opts);
    this.source = JSON.stringify(setting("banners"));
    this.list = clone(banners());
    this.sel = this.list[0]?.id || null;
    this.tab = "look";
    this.dirty = false;
    this.tier = "SSS";
    this.rarity = "";
    this.folds = new Set();
    this.openTypes = new Set();
    this.previewSeq = 0;
    this.settingsQueue = Promise.resolve();
  }
  get b() { return this.list.find(x => x.id === this.sel) || null; }
  get common() { return COMMON.some(([key]) => key === this.tab); }

  _onFirstRender() {
    if (setting("catalogueArt")) ensureVisuals().then(() => { if (this.rendered) this.refreshPreview(); });
  }
  async saveBanners() {
    if (!game.user.isGM) return false;
    if (!this.dirty) return true;
    if (this.saving) return this.saving;
    if (JSON.stringify(setting("banners")) !== this.source) {
      ui.notifications.warn("Un autre MJ a modifié les bannières. Copie tes changements puis rouvre Édition pour récupérer sa version.");
      return false;
    }
    const copy = clone(this.list);
    this.saving = Promise.resolve().then(async () => {
      try {
        await game.settings.set(MOD, "banners", copy);
        this.source = JSON.stringify(setting("banners"));
        this.dirty = JSON.stringify(copy) !== JSON.stringify(this.list);
        return !this.dirty;
      } catch (error) {
        this.report(error);
        return false;
      } finally {
        this.saving = null;
        this.syncStatus();
      }
    });
    this.syncStatus();
    return this.saving;
  }
  report(error) {
    console.error(MOD, error);
    ui.notifications.error("L’action a échoué. Vérifie les réglages avant de réessayer.");
  }

  // Les objets du monde (fragments, couleurs…) sont relus à chaque écriture. Deux
  // champs modifiés très vite ne peuvent plus s’écraser depuis ce poste.
  write(key, update) {
    const operation = this.settingsQueue.then(async () => {
      if (!game.user.isGM) return;
      const value = typeof update === "function" ? update(clone(setting(key) || {})) : update;
      await game.settings.set(MOD, key, value);
    });
    this.settingsQueue = operation.catch(error => this.report(error));
    return this.settingsQueue;
  }
  poolFor(b) {
    const db = catDB(), season = worldEvent();
    if (!this.cached || this.cached.banner !== b || this.cached.db !== db || this.cached.season !== season) {
      this.cached = { banner: b, db, season, pool: poolOf(b) };
    }
    return this.cached.pool;
  }
  syncStatus() {
    const status = this.element?.querySelector(".ge-status");
    if (!status) return;
    status.classList.toggle("edited", this.dirty);
    status.textContent = this.saving ? "Enregistrement…" : this.dirty ? "Brouillon modifié" : "Enregistré";
    const save = this.element.querySelector('[data-a="save"]');
    if (save) save.disabled = !this.dirty || !!this.saving;
  }
  touch(rerender = true) {
    this.dirty = true;
    this.syncStatus();
    if (rerender && this.rendered) return this.render();
  }

  nav([key, name, symbol]) {
    return `<button type="button" data-a="tab" data-t="${key}" ${pressed(this.tab === key)}>${icon(symbol)}<span>${name}</span></button>`;
  }
  sidebar() {
    const cards = this.list.map(x => `<button type="button" class="ge-banner" data-a="sel" data-id="${esc(x.id)}"
      ${pressed(!this.common && x.id === this.sel)} style="--thumb:${thumbOf(x)}">
      <small><i class="ge-dot" data-live="${bannerLive(x)}" title="${visibility(x)}"></i>${x.kind === "limited" ? "Limitée" : "Permanente"}</small>
      <b>${esc(x.name || "Sans titre")}</b>
    </button>`).join("");
    return `<aside class="ge-list">
      <div class="ge-listtitle"><h3>Bannières</h3>
        <select data-k="switch" aria-label="Bannière active">${options(this.list.map(b => [b.id, b.name || "Sans titre"]), this.sel)}</select>
        ${tool("add", "plus", "Nouvelle bannière")}</div>
      <div class="ge-banners">${cards}</div>
      <nav aria-label="Paramètres du monde">${COMMON.map(t => this.nav(t)).join("")}</nav>
    </aside>`;
  }
  tools(b) {
    const i = this.list.indexOf(b);
    const controls = [
      ["up", "arrow-up", "Monter", !i], ["down", "arrow-down", "Descendre", i === this.list.length - 1],
      ["dup", "clone", "Dupliquer"], ["del", "trash-can", "Supprimer"]
    ];
    return `<div class="ge-tools">${controls.map(([action, symbol, hint, off]) =>
      tool(action, symbol, hint + " la bannière", `data-id="${esc(b.id)}"${disabled(off)}`)).join("")}</div>`;
  }
  async _renderHTML() {
    const b = this.b;
    const scope = this.common
      ? `<nav class="ge-tabs ge-commons">${btn("tab", "arrow-left", "Bannières", 'data-t="look"')}<span>${icon("globe")} Paramètres communs · sauvegarde automatique</span></nav>`
      : `<nav class="ge-tabs" aria-label="Modifier la bannière">${TABS.map(t => this.nav(t)).join("")}</nav>`;
    const body = this.common || b ? this[this.tab](b)
      : `<div class="ge-empty">${tagged("Aucune bannière")}${btn("add", "plus", "Créer une bannière")}</div>`;
    return `<div class="ge">
      <header class="ge-header">
        <h2><i class="ge-mark">${icon("pen-nib")}</i>Édition</h2>
        <div class="ge-actions">
          <span class="ge-status edited" role="status"></span>
          ${b ? btn("open", "arrow-up-right-from-square", "Voir la page", 'title="Enregistrer puis ouvrir le synthétiseur"') : ""}
          ${btn("save", "check", "Enregistrer", disabled(!this.dirty))}
        </div>
      </header>
      ${this.sidebar()}
      <main class="ge-main">${scope}<section class="ge-body ge-t-${this.tab}">${body}</section></main>
    </div>`;
  }

  text(title, key, placeholder = "", hint = "") {
    return label(title, `<input type="text" data-p="${key}" value="${esc(get(this.b, key) || "")}" placeholder="${esc(placeholder)}">`, hint);
  }
  numeric(title, key, attrs, hint = "") {
    return label(title, `<input type="number" data-p="${key}" value="${esc(get(this.b, key) ?? 0)}" ${attrs}>`, hint);
  }
  flag(title, key, hint = "", fallback = false) {
    return toggle(title, `data-p="${key}"`, get(this.b, key) ?? fallback, hint);
  }
  fold(key, title, content, count = "") {
    return `<details class="ge-fold" data-fold="${key}"${this.folds.has(key) ? " open" : ""}>
      <summary>${title}${count !== "" ? `<small>${esc(count)}</small>` : ""}${icon("chevron-down")}</summary>
      <div class="ge-stack">${content}</div>
    </details>`;
  }
  imgSlot(key, name, hint) {
    const value = get(this.b, key) || "";
    return `<div class="ge-file">
      <label class="ge-field"><span>${name}</span>
        <input type="text" data-p="${key}" value="${esc(value)}" placeholder="${hint}"></label>
      ${tool("pick", "folder-open", "Choisir une image", `data-p="${key}"`)}
      ${tool("clr", "xmark", "Effacer l’image", `data-p="${key}"${disabled(!value)}`)}
    </div>`;
  }
  look(b) {
    const pool = this.poolFor(b);
    return `<div class="ge-split">
      <div class="ge-stack">
        <div class="ge-heading">${tagged("Présentation")}${this.tools(b)}</div>
        ${this.text("Nom de la bannière", "name", "Nom affiché")}
        <div class="ge-pair">
          ${label("Type", `<select data-p="kind">${options([["standard","Permanente"], ["limited","Limitée"]], b.kind)}</select>`)}
          ${this.text("Étiquette", "tag", "Synthèse permanente")}
        </div>
        ${this.text("Sous-titre", "sub", "Accroche sous le titre")}
        ${label("Texte d’ambiance", `<textarea data-p="lore" rows="3" placeholder="Visible dans les détails de la bannière">${esc(b.lore)}</textarea>`)}
        ${this.fold("images", "Images et cadrage", `
          ${this.imgSlot("img.bg", "Fond", "Paysage 16:9")}
          ${this.imgSlot("img.art", "Illustration à placer", "Personnage ou objet détouré")}
          <div class="ge-trio">${[["x","Horizontal"],["y","Vertical"],["scale","Taille"]].map(([key, name]) =>
            label(name, `<input type="range" min="${key === "scale" ? 30 : 0}" max="${key === "scale" ? 220 : 100}" data-p="art.${key}" value="${Number(b.art[key])}">`)).join("")}</div>
          ${this.imgSlot("img.thumb", "Vignette", "Dans la liste des bannières")}
          ${this.imgSlot("img.logo", "Emblème", "En haut à droite")}
        `)}
        ${this.fold("colors", "Couleurs", `<div class="ge-pair">${[["color","Fond"],["color2","Accent"]].map(([key, title]) =>
          label(title, `<input type="color" data-p="${key}" value="${esc(b[key])}">`)).join("")}</div>`)}
      </div>
      <aside class="ge-preview">
        <div class="ge-heading">${tagged("Aperçu")}${this.flag("Active", "on")}</div>
        <div class="ge-frame"><div class="ge-stage">
          <section class="gw-main" style="--b1:${esc(b.color)};--b2:${esc(b.color2)};--bg:${bgOf(b)}">${bannerMainHTML(b, { ph: true, pool })}</section>
        </div></div>
        <small class="ge-art-tip"${b.img?.art ? "" : " hidden"}>${icon("hand-pointer")} Déplace l’illustration et règle sa taille à la molette.</small>
        <div class="ge-stats">${[["1 tirage", `${number(b.cost.x1)} Gold`, "cost"], ["10 tirages", `${number(b.cost.x10)} Gold`, "cost"], ["Lots disponibles", number(Object.values(pool).reduce((a,v) => a + v.length, 0)), "pool"]].map(([key, value, tab]) =>
          `<button type="button" data-a="tab" data-t="${tab}"><small>${key}</small><b>${value}</b></button>`).join("")}</div>
        <div class="ge-launch">${previewButton()}${btn("tab", "train", "Régler le voyage", 'data-t="voyage"')}</div>
      </aside>
    </div>`;
  }


  panorama(b) {
    const { src, kind, from, to } = routeFor(b);
    return `<img src="${esc(src)}" alt="">
      <span class="ge-scene">${icon("panorama")} ${esc(scenes[kind])}</span>
      ${b.trip?.on === false ? "" : `<div><small>${esc(b.trip?.label || "Destination")}</small>
        <strong>${esc(from)} ${icon("arrow-right-long")} ${esc(to)}</strong></div>`}`;
  }
  view3d(planet, train) {
    return `<div class="ge-models">
      ${btn("preview3d", "cube", "Aperçu 3D", 'aria-expanded="false"')}
      <div hidden>
        ${planet ? '<canvas class="ge-pv" aria-label="Planète et galaxie"></canvas>' : ""}
        ${train ? '<canvas class="ge-tv" aria-label="Habillage du train"></canvas>' : ""}
      </div>
    </div>`;
  }
  voyage(b) {
    const u = universe(), p = planetById(b.planet, u);
    const groups = u.galaxies.map(g => `<optgroup label="${esc(g.name)}">${
      options(u.planets.filter(x => x.galaxy === g.id).map(x => [x.id, x.name]), b.planet)
    }</optgroup>`).join("");
    const mode = modeOf(b);
    const hints = {
      auto: "Le décor suit le départ, le monde filtré ou la destination. Si rien n’est défini, il suit le lot le plus rare.",
      planet: "Le train file au-dessus de l’horizon planétaire.",
      galaxy: "Le train traverse une nébuleuse.",
      city: "Le train survole Astropolis.",
      custom: "Choisis une image panoramique. Sans image, le décor reste automatique."
    };
    return `<div class="ge-split">
      <div class="ge-stack">
        ${tagged("Itinéraire")}
        ${this.text("Départ", "trip.from", "Ex. Gare de Séoul")}
        ${label("Planète", `<select data-p="planet">${option("", "Par défaut", b.planet || "")}${groups}</select>`)}
        ${this.text("Arrivée", "trip.to", (b.planet && p?.name) || b.name)}
        ${tagged("Décor", hints[mode])}
        <div class="ge-scenes">${SCENES.map(([key, name, symbol]) =>
          `<button type="button" data-a="backdrop" data-v="${key}" ${pressed(key === mode)}>${icon(symbol)}${name}</button>`).join("")}</div>
        ${mode === "custom" ? this.imgSlot("trip.background", "Image personnelle", "Image au format paysage") : ""}
        ${this.fold("dest", "Panneau de destination", `
          ${this.flag("Afficher le panneau", "trip.on", "", true)}
          ${this.text("Titre du panneau", "trip.label", "Destination")}
          ${this.flag("Afficher la galaxie", "trip.galaxy", "", true)}
        `)}
        ${label("Habillage du train", `<select data-p="skin">${options([["", "Réglage général"], ...skinChoices()], b.skin || "")}</select>`)}
        ${this.view3d(true, true)}
      </div>
      <aside class="ge-preview">
        ${tagged("Aperçu du voyage")}
        <div class="ge-panorama">${this.panorama(b)}</div>
        <div class="ge-pair">
          ${label("Rang de l’essai", `<select data-k="tier">${options(["C","B","A","S","SS","SSS"].map(r => [r,r]), this.tier)}</select>`)}
          ${label("Rareté", `<select data-k="rarity">${options([["","Selon le rang"], ...RARITIES.map(({name}) => [name,name])], this.rarity)}</select>`)}
        </div>
        <div class="ge-launch">
          ${previewButton()}
          ${btn("reveal", "wand-magic-sparkles", "Révélation seule")}
        </div>
        <small>Les portes prennent la couleur du lot le plus rare. L’essai montre un objet fictif sans consommer de ticket ni modifier les compteurs.</small>
      </aside>
    </div>`;
  }

  choice(key, value, text, active) {
    return `<button type="button" data-a="tog" data-p="${key}" data-v="${esc(value)}" ${pressed(active)}>${text}</button>`;
  }
  choices(key, list, hint) {
    const selected = new Set(arrayAt(this.b, key));
    const known = new Set(list.map(([id]) => id));
    // Les entrées absentes du Catalogue restent visibles et peuvent être retirées.
    for (const id of selected) if (!known.has(id)) list.push([id, `${esc(id)} · indisponible`]);
    return `<div class="ge-choices">${list.map(([id, name]) =>
      this.choice(key, id, name, selected.has(id))).join("") || `<small>${hint}</small>`}</div>`;
  }
  tree(b) {
    const selected = new Set(arrayAt(b, "pool.cats")), types = new Set(b.pool.types);
    const q = (this.catQ || "").trim().toLowerCase();
    const matches = term => term.toLowerCase().includes(q);
    const html = catTree().filter(t => !types.size || types.has(t.id)).map(t => {
      const categories = t.cats.filter(c => !q || matches(c.name) || c.subs.some(matches));
      if (!categories.length) return "";
      const open = !!q || this.openTypes.has(t.id);
      const rows = open ? categories.map(c => {
        const key = `${t.id}|${c.name}`;
        const subs = c.subs.filter(x => !q || matches(x) || matches(c.name)).map(x =>
          this.choice("pool.cats", `${key}|${x}`, esc(x), selected.has(`${key}|${x}`)));
        return `<div class="ge-choices">${this.choice("pool.cats", key, `<b>${esc(c.name)}</b>`, selected.has(key))}${subs.join("")}</div>`;
      }).join("") : "";
      return `<button type="button" class="ge-branch" data-a="branch" data-v="${esc(t.id)}" aria-expanded="${open}"${disabled(!!q)}>
        ${icon(open ? "chevron-down" : "chevron-right")} ${esc(t.name)} <small>${categories.length}</small></button>${rows}`;
    }).join("");
    return html || "<small>Aucune catégorie correspondante.</small>";
  }
  pool(b) {
    const pool = this.poolFor(b);
    const total = Object.values(pool).reduce((a, v) => a + v.length, 0);
    const choices = arrayAt(b, "pool.cats");
    const filters = ["types", "rangs", "worlds", "cats"].some(key => arrayAt(b, "pool." + key).length);
    const source = filters ? "Les filtres se combinent entre eux." : b.pool.include?.length || b.pool.blocks?.length ?
      "Sans filtre, seuls les blocs et les objets choisis entrent dans le tirage." : "Sans filtre, bloc ni ajout manuel, tous les objets de saison sont disponibles.";
    const resolve = itemResolver();
    const ids = (key, name, hint) => {
      const list = arrayAt(b, key);
      const chips = list.slice(0, 60).map(id => {
        const e = resolve(id), pic = e && itemPic(e);
        return `<button type="button" data-a="rmId" data-p="${key}" data-id="${esc(id)}" title="Retirer ${esc(e?.n || id)}">
          ${pic ? `<img loading="lazy" src="${esc(pic)}" alt="">` : ""}
          ${rank(e?.rang || "?")}${esc(e?.n || id)} ${icon("xmark")}</button>`;
      }).join("");
      return `<div class="ge-group">
        <div class="ge-heading">${tagged(name + (list.length ? ` · ${list.length}` : ""), hint)}
          <div class="ge-tools">${tool("addIds", "plus", "Choisir dans le Catalogue", `data-p="${key}"`)}
            ${list.length ? tool("clrIds", "trash-can", "Tout retirer", `data-p="${key}"`) : ""}</div></div>
        ${chips ? `<div class="ge-choices">${chips}</div>` : ""}
        ${list.length > 60 ? "<small>60 objets affichés. Ouvre le Catalogue pour les voir tous.</small>" : ""}
      </div>`;
    };
    return `<div class="ge-stack">
      <div class="ge-totals"><b>${number(total)} lots</b>${rankList().slice().reverse().map(r =>
        `<span>${rank(r)} ${number(pool[r]?.length)}</span>`).join("")}</div>
      <div class="ge-split"><div class="ge-stack">
        ${tagged("Filtres du Catalogue", source)}
        <div class="ge-group"><b>Types</b>${this.choices("pool.types", catTypes().map(t => [t.id, esc(t.name)]), "Aucun type dans le Catalogue.")}</div>
        <div class="ge-group"><b>Rangs</b>${this.choices("pool.rangs", rankList().map(r => [r, rank(r)]))}</div>
        ${this.fold("cats", "Catégories", `
          <div class="ge-tools"><input type="search" data-k="catQ" value="${esc(this.catQ || "")}" placeholder="Chercher une catégorie…">
            ${tool("catClr", "trash-can", "Effacer le filtre", disabled(!choices.length))}</div>
          <small>Choisir une catégorie ajoute aussi toutes ses sous-catégories.</small>
          <div class="ge-choices">${choices.map(id => this.choice("pool.cats", id, `${esc(id.split("|").slice(-2).join(" › "))} ${icon("xmark")}`, true)).join("")}</div>
          <div class="ge-tree">${this.folds.has("cats") ? this.tree(b) : ""}</div>
        `, choices.length)}
        ${this.fold("worlds", "Mondes d’origine", this.choices("pool.worlds", catWorlds().map(w => [w.name, esc(w.name)]), "Aucun monde dans le Catalogue."), arrayAt(b, "pool.worlds").length)}
        ${this.fold("blocks", "Blocs de la Boutique", `<small>Les objets de ces blocs s’ajoutent aux lots et suivent les changements de la Boutique.</small>${this.choices("pool.blocks", shopBlocks().map(k => [k.id, `${esc(k.name)} · ${k.ids.length}`]), "Aucun bloc dans la Boutique.")}`, arrayAt(b, "pool.blocks").length)}
      </div><div class="ge-stack">
        ${ids("showcase", "Vitrine", "Inclus dans le tirage. Les six premiers sont visibles sur la bannière.")}
        ${ids("featured", "À l’affiche", "Inclus avec une chance renforcée quand leur rang sort.")}
        <div class="ge-pair">${this.numeric("Chance à l’affiche (%)", "featRate", 'min="0" max="100" step="any"')}${this.flag("Garantie après un échec", "featGuarantee")}</div>
        ${ids("pool.include", "Ajouts manuels", "Inclus sans apparaître en vitrine.")}
        ${ids("pool.exclude", "Exclusions", "Ces objets sont toujours retirés du tirage.")}
      </div></div>
    </div>`;
  }


  rates(b) {
    return `<div class="ge-split"><div class="ge-stack">
      ${tagged("Chances de tirage", "La chance réelle du premier tirage tient compte des lots disponibles. Le poids d’un rang vide passe au rang admissible le plus proche.")}
      <div class="ge-rates">
        <div><small>Rang</small><small>Poids</small><small>Lots</small><small>Chance réelle</small></div>
        ${rankList().slice().reverse().map(r => `<div>
          ${rank(r)}<input type="number" step="any" min="0" data-p="rates.${esc(r)}" value="${esc(b.rates[r] ?? 0)}" aria-label="Poids du rang ${esc(r)}">
          <span>${number(this.poolFor(b)[r]?.length)}</span><b data-rate="${esc(r)}"></b>
        </div>`).join("")}
      </div>
      <div class="ge-heading"><b class="ge-sum"></b>${btn("rNorm", "scale-balanced", "Ramener à 100 %")}</div>
    </div><aside class="ge-stack">
      ${tagged("Préréglages", "Ces choix remplacent les taux, la garantie de rang et le minimum sur dix tirages.")}
      <div class="ge-presets">${Object.entries(RATE_PRESETS).map(([k, p]) =>
        `<button type="button" data-a="preset" data-k="${esc(k)}"><b>${esc(p.name)}</b><small>${esc(p.hint)}</small></button>`).join("")}</div>
      ${btn("rDef", "rotate-left", "Restaurer les taux par défaut")}
    </aside></div>`;
  }
  syncRates() {
    const b = this.b, summary = this.element?.querySelector(".ge-sum");
    if (!b || !summary) return;
    const rates = effectiveRates(b, {}, this.poolFor(b));
    const sum = rankList().reduce((s, r) => s + Math.max(0, Number(b.rates[r]) || 0), 0);
    summary.textContent = Object.values(rates).some(x => x > 0) ? `Total · ${number(sum)}` : "Aucun lot admissible";
    summary.classList.toggle("warn", !Object.values(rates).some(x => x > 0));
    this.element.querySelectorAll("[data-rate]").forEach(el => {
      const rate = rates[el.dataset.rate] || 0;
      el.textContent = rate > 0 && rate < .00001 ? "< 0,00001 %" : `${number(rate)} %`;
      el.style.setProperty("--rate", rate + "%");
    });
  }
  cost(b) {
    const resolve = itemResolver(), tickets = b.tickets || [];
    const refs = new Set(tickets.map(t => t.ref));
    const suggested = [...Object.values(TICKETS)];
    let count = 0;
    for (const e of catDB()?.items || []) {
      if (/ticket|parchemin d'invocation|sceau d'invocation/i.test(`${e.n} ${e.cat || ""} ${e.sub || ""}`)) {
        suggested.push(e);
        if (++count === 24) break;
      }
    }
    const pic = e => {
      const src = e && itemPic(e);
      return src ? `<img src="${esc(src)}" loading="lazy" alt="">` : icon("ticket");
    };
    return `<div class="ge-split"><div class="ge-stack">
      ${tagged("Prix en Gold")}
      <div class="ge-pair">${this.numeric("Un tirage", "cost.x1", 'min="0"')}${this.numeric("Dix tirages", "cost.x10", 'min="0"')}</div>
      ${tagged("Tickets acceptés", "Choisis le nombre de tirages que paie chaque ticket.")}
      <div class="ge-tickets">${tickets.map((t, i) => {
        const e = resolve(t.ref);
        return `<div class="ge-ticket">${pic(e)}
          <div>${e
            ? `<b>${esc(e.n)}</b><small>${e.virtual ? "Orbis Astra" : esc(e.id)}</small>`
            : `<input type="text" data-p="tickets.${i}.ref" value="${esc(t.ref)}" placeholder="Nom exact de l’objet">`}</div>
          <div class="ge-choice">${[1, 10].map(v => `<button type="button" data-a="tkVal" data-i="${i}" data-v="${v}" ${pressed((Number(t.pulls) === 10 ? 10 : 1) === v)}>×${v}</button>`).join("")}</div>
          ${tool("tkDel", "trash-can", "Retirer le ticket", `data-i="${i}"`)}
        </div>`;
      }).join("") || "<small>Aucun ticket accepté. Paiement en Gold uniquement.</small>"}</div>
      <div class="ge-actions">${btn("tkAdd", "magnifying-glass", "Catalogue")}${btn("tkName", "plus", "Ajouter par nom")}</div>
      <small>Un objet marqué <code>flags.${MOD}.ticket</code> peut également servir de ticket.</small>
    </div>
    <aside class="ge-stack">${tagged("Tickets suggérés", "Sélectionne un ticket pour l’ajouter ou le retirer de cette bannière.")}
      <div class="ge-choices ge-suggest">${suggested.map(e =>
        `<button type="button" data-a="tkSug" data-v="${esc(e.id)}" ${pressed(refs.has(e.id))}>${pic(e)}${esc(e.n)}</button>`).join("")}</div>
    </aside></div>`;
  }
  rules(b) {
    const seasons = (catDB()?.seasons || []).map(s => s.name || s);
    if (b.season && !seasons.includes(b.season)) seasons.push(b.season);
    const ranks = rankList().map(r => [r, r]);
    return `<div class="ge-split"><div class="ge-stack">
      <div class="ge-heading">${tagged("Disponibilité")}${this.flag("Active", "on")}</div>
      ${label("Type", `<select data-p="kind">${options([["standard","Permanente"], ["limited","Limitée"]], b.kind)}</select>`)}
      <div class="ge-pair">${[["start", "Début", "Vide pour commencer maintenant."], ["end", "Fin", "Vide pour laisser ouvert."]].map(([key, title, hint]) =>
        label(title, `<input type="datetime-local" data-p="${key}" value="${esc(b[key])}">`, hint)).join("")}</div>
      ${label("Événement", `<select data-p="season">${options([["", "Aucun"], ...seasons.map(s => [s,s])], b.season)}</select>`, "Si choisi, la bannière suit la saison du monde dans Manhwa Sheet.")}
      <div class="ge-actions">${btn("rerun", "rotate", "Rouvrir la bannière")}<small>${b.reruns ? `Rouverte ${number(b.reruns)} fois` : "Choisis une nouvelle durée."}</small></div>
      ${tagged("Doublons et annonces")}
      ${label("Objet déjà possédé", `<select data-p="dup">${options([["fragments", "Convertir en fragments"], ["stack", "Ajouter à la pile"]], b.dup)}</select>`)}
      ${this.flag("Grande annonce pour les objets très rares", "announce")}
    </div><div class="ge-stack">
      ${tagged("Compteurs")}
      ${this.text("Groupe partagé", "group", "Ex. limited", "Les bannières du même groupe partagent leurs compteurs et garanties.")}
      ${this.flag("Garantie de rang", "pity.on", "Le compteur repart à zéro dès qu’un lot atteint le rang indiqué.")}
      <div class="ge-pair">
        ${label("Rang ou mieux", `<select data-p="pity.rank">${options([["", `${ranks[Math.max(0, ranks.length - 3)][0]} par défaut`], ...ranks], b.pity.rank)}</select>`)}
        ${this.numeric("Garanti au tirage", "pity.hard", 'min="1"')}
        ${this.numeric("Bonus dès le tirage", "pity.soft", 'min="1"')}
        ${this.numeric("Bonus par tirage (%)", "pity.step", 'min="0" step="any"')}
      </div>
      <div class="ge-pair">${this.flag("Minimum sur 10 tirages", "g10.on")}
        ${label("Rang minimum", `<select data-p="g10.min">${options(ranks, b.g10.min)}</select>`)}</div>
    </div></div>`;
  }

  univ() {
    const u = this.uni ||= clone(universe());
    const p = u.planets.find(x => x.id === this.pvSel) || planetById(this.b?.planet, u) || u.planets[0];
    const g = u.galaxies.find(x => x.id === this.galSel) || galaxyOf(p, u) || u.galaxies[0];
    this.pvSel = p.id;
    this.galSel = g.id;
    const i = u.planets.indexOf(p), j = u.galaxies.indexOf(g);
    const picker = (k, index, list, selected, title) => `<div class="ge-tools">
      <select aria-label="${title}" data-k="${k === "p" ? "planetPicker" : "galaxyPicker"}">${options(list.map(x => [x.id,x.name]), selected)}</select>
      ${tool("uAdd", "plus", "Ajouter une " + title, `data-k="${k}"`)}
      ${tool("uDel", "trash-can", "Supprimer cette " + title, `data-k="${k}" data-i="${index}"${disabled(list.length < 2)}`)}
    </div>`;
    const field = (k, key, title, type = "color", attrs = "") => {
      const src = k === "p" ? p : g;
      return label(title, `<input type="${type}" data-u="${k}.${k === "p" ? i : j}.${key}" value="${esc(src[key] ?? "")}" ${attrs}>`);
    };
    return `<div class="ge-split"><div class="ge-stack">
      ${tagged("Planètes", "Dans le voyage classique, la planète utilise le ciel de sa galaxie.")}
      ${picker("p", i, u.planets, p.id, "planète")}
      <div class="ge-pair">
        ${field("p", "name", "Nom", "text")}
        ${label("Galaxie associée", `<select data-u="p.${i}.galaxy">${options(u.galaxies.map(x => [x.id,x.name]), p.galaxy)}</select>`)}
      </div>
      ${label("Modèle de planète", `<select data-u="p.${i}.preset">${options(Object.entries(PLANET_PRESETS).map(([k,x]) => [k,x.label]), p.preset)}</select>`)}
      <div class="ge-trio">${["c1", "c2", "c3"].map((key,n) => field("p", key, `Couleur ${n+1}`)).join("")}
        ${field("p", "atm", "Atmosphère")}
        ${field("p", "clouds", "Nuages", "range", 'min="0" max="1" step=".05"')}
        ${field("p", "size", "Taille", "range", 'min=".5" max="1.8" step=".05"')}
        ${toggle("Lune", `data-u="p.${i}.moon"`, p.moon)}
        ${toggle("Anneau", `data-u="p.${i}.ring"`, p.ring)}
        ${field("p", "ringColor", "Teinte")}
      </div>
      <div class="ge-file">${field("p", "img", "Carte de surface", "text", 'placeholder="Image 2:1, facultative"')}
        ${tool("uImg", "folder-open", "Choisir la carte", `data-i="${i}"`)}</div>
      ${this.view3d(true, false)}
    </div><div class="ge-stack">
      ${tagged("Galaxies", "Modifier une galaxie change toutes les planètes associées.")}
      ${picker("g", j, u.galaxies, g.id, "galaxie")}
      <div class="ge-pair">${field("g", "name", "Nom", "text")}
        ${label("Modèle de ciel", `<select data-u="g.${j}.preset">${options(Object.entries(GALAXY_PRESETS).map(([k,x]) => [k,x.name]), g.preset)}</select>`)}
      </div>
      <div class="ge-trio">
        ${[["a","Nébuleuse 1"],["b","Nébuleuse 2"],["c","Cœur"],["band","Voie lactée"],["metal","Métal"]].map(([key,name]) => field("g",key,name)).join("")}
        ${field("g", "stars", "Étoiles", "range", 'min="0" max="2" step=".05"')}
      </div>
      <small>${u.planets.filter(x => x.galaxy === g.id).map(x => esc(x.name)).join(" · ") || "Aucune planète associée"}</small>
      ${btn("uReset", "rotate-left", "Rétablir l’univers d’origine")}
    </div></div>`;
  }
  saveUni(render = false) {
    clearTimeout(this._uT);
    this._uT = setTimeout(() => this.flushUni(), 350);
    this.pvUpdate();
    if (render) return this.render();
  }
  async flushUni() {
    if (!this._uT) return this.settingsQueue;
    clearTimeout(this._uT);
    this._uT = null;
    return this.write("universe", clone(this.uni));
  }
  pvLook() { if (this.tab === "univ") { const u = this.uni || universe(); const p = u.planets.find(x => x.id === this.pvSel) || u.planets[0]; return { planet: p, galaxy: galaxyOf(p, u) }; } return lookFor(this.b); }
  stopPreviews() {
    this.previewOn = false;
    this.previewSeq = (this.previewSeq || 0) + 1;
    this.pv?.destroy(); this.pv = null;
    this.tv?.destroy(); this.tv = null;
  }
  async pvMount(c) {
    const seq = this.previewSeq;
    const { PlanetPreview, TrainPreview } = await import("./hyper3d.js");
    for (const [key, Preview] of [["pv", PlanetPreview], ["tv", TrainPreview]]) {
      const canvas = c.querySelector("canvas.ge-" + key);
      if (seq !== this.previewSeq || !canvas?.isConnected) continue;
      const preview = await Preview.create(canvas, key === "pv" ? this.pvLook() : this.tvSkin());
      if (seq !== this.previewSeq || !canvas.isConnected) { preview?.destroy(); return; }
      this[key] = preview;
      if (!preview) ui.notifications.warn("Aperçu 3D indisponible sur cet appareil.");
    }
  }
  pvUpdate() { this.pv?.set(this.pvLook()); this.tv?.set(this.tvSkin()); }
  /** habillage à montrer dans l'aperçu du train : celui de la bannière (onglet Voyage) ou celui du formulaire (Réglages) */
  tvSkin(form = null) { if (this.tab === "gen") { const c = { ...tramColors(), ...(form || {}) }; const base = lookFor(null).skin; return c.mode === "custom" ? { ...(base || {}), hull: c.hull, hullK: Number(c.hullK) || 0, trim: c.trim, lights: c.lights, glass: c.glass, frost: Number(c.frost) || 0 } : base; } return lookFor(this.b).skin; }

  users() {
    if (game.modules.get(CAT)?.active) return btn("cuOpen", "store", "Gérer l’accès dans la Boutique");
    const { all = true, ids = [] } = setting("catalogueUsers") || {};
    const picker = globalThis.MANHWA?.pickers;
    const users = picker ? `<div data-cupick>${picker.field({
      mode: "user", name: "cuser", multi: true, selected: ids, placeholder: "Pseudo ou personnage…"
    })}</div>` : game.users.filter(u => !u.isGM).map(u =>
      toggle(esc(u.name), `data-cu="${esc(u.id)}"${disabled(all)}`, ids.includes(u.id))).join("");
    return `<b>Accès au Catalogue</b><div class="ge-actions">
      <label><input type="radio" name="cuMode" data-cum="all"${checked(all)}> Tous les joueurs</label>
      <label><input type="radio" name="cuMode" data-cum="list"${checked(!all)}> Sélection</label>
    </div>${users}<small>Le MJ voit toujours le Catalogue.</small>`;
  }
  gen() {
    const fv = setting("fragValues") || {}, names = setting("fragNames") || {};
    const tc = tramColors(), custom = tc.mode === "custom";
    return `<div class="ge-split"><div class="ge-stack">
      ${tagged("Train")}
      ${label("Habillage par défaut", `<select data-g="trainSkin">${options(skinChoices(), setting("trainSkin") || "auto")}</select>`, "Le mode automatique suit la saison du monde dans Manhwa Sheet.")}
      ${label("Couleurs", `<select data-tc="mode">${options([["skin","Selon l’habillage"],["custom","Personnalisées"]], custom ? "custom" : "skin")}</select>`)}
      ${custom ? `<div class="ge-trio">${[["hull","Carrosserie"],["trim","Liserés"],["glass","Vitres"],["lights","Éclairage"]].map(([key,title]) =>
        label(title, `<input type="color" data-tc="${key}" value="${esc(tc[key])}">`)).join("")}
        ${[["hullK","Intensité"],["frost","Givre"]].map(([key,title]) =>
          label(title, `<input type="range" min="0" max="100" step="5" data-tc="${key}" value="${Math.round((Number(tc[key]) || 0) * 100)}">`)).join("")}
        </div>${btn("tcReset", "rotate-left", "Couleurs par défaut")}` : ""}
      ${this.view3d(false, true)}
      ${tagged("Pack classique", "Dossier facultatif de la bibliothèque Forge contenant les répertoires snd/ et vid/.")}
      <div class="ge-tools"><input type="text" data-g="assetPath" aria-label="Dossier du pack" value="${esc(setting("assetPath"))}">
        ${tool("pickDir", "folder-open", "Choisir un dossier")}${btn("check", "stethoscope", "Vérifier")}</div>
      <div class="ge-check" role="status"></div>
      ${this.fold("sound", "Synchronisation musicale", `<small>Seconde de la musique où la carte se retourne.</small>
        <div class="ge-trio">${["S", "SS", "SSS"].map(t =>
          label(`Rang ${t}`, `<input type="number" step=".01" min="0" max="12" data-cl="${t}" value="${climaxOf(t)}">`, `Par défaut ${DEFAULT_CLIMAX[t]} s`)).join("")}</div>`)}
    </div><div class="ge-stack">
      ${tagged("Annonces")}
      ${label("Seuil de grande annonce (%)", `<input type="number" step=".01" min="0" data-g="announceRate" value="${esc(setting("announceRate"))}">`, "Notifications annonce les rangs dont le taux est inférieur ou égal au seuil.")}
      ${toggle("Afficher chaque synthèse dans le chat", 'data-g="chat"', setting("chat"))}
      ${this.fold("fragments", "Fragments", `<div class="ge-pair">${[["stellar", "Rangs bas"], ["astral", "Rangs élevés"]].map(([key, title]) =>
        label(title, `<input type="text" data-gn="${key}" value="${esc(names[key] || fragName(key))}">`)).join("")}</div>
        <div class="ge-frags">${rankList().map(r => {
          const [name, amount] = fv[r] || DEFAULT_FRAG[r] || ["stellar", 1];
          return `<div>${rank(r)}<input type="number" min="0" data-fv="${esc(r)}" value="${esc(amount)}" aria-label="Quantité ${esc(r)}">
            <select data-fc="${esc(r)}" aria-label="Fragment ${esc(r)}">${options([["stellar",fragName("stellar")],["astral",fragName("astral")]], name)}</select></div>`;
        }).join("")}</div>`)}
      ${this.fold("menu", "Menu de la fiche Manhwa", `
        ${toggle("Utiliser les icônes du pack", 'data-g="menuIcons"', setting("menuIcons"))}
        ${this.users()}`)}
    </div></div>`;
  }

  _replaceHTML(html, c) {
    const same = this._lastTab === this.tab && this._lastB === this.sel;
    const scroll = same && c.querySelector(".ge-body")?.scrollTop;
    const list = c.querySelector(".ge-banners")?.scrollTop;
    const tree = c.querySelector(".ge-tree")?.scrollTop;
    const tabs = c.querySelector(".ge-tabs")?.scrollLeft;
    this._ro?.disconnect();
    this.stopPreviews();
    clearTimeout(this._rpT);
    clearTimeout(this._catT);
    clearTimeout(this._tvT);
    this._check?.abort();
    c.innerHTML = html;
    const root = c.querySelector(".ge");
    bindSounds(this.element);
    this.syncStatus();
    if (this.tab === "rates") this.syncRates();
    if (this.tab === "look") this.bindStage(root);
    if (this.tab === "gen") this.bindPicker(root);
    root.addEventListener("toggle", event => {
      const details = event.target;
      if (!details.dataset.fold || !details.isConnected) return;
      this.folds[details.open ? "add" : "delete"](details.dataset.fold);
      if (details.open && details.dataset.fold === "cats" && !details.querySelector(".ge-tree").childElementCount)
        this.updateTree();
    }, true);
    root.addEventListener("click", ev => {
      const el = ev.target.closest("button[data-a]");
      if (!el || el.disabled || !root.contains(el)) return;
      ev.stopPropagation();
      this.act(el.dataset.a, el).catch(error => this.report(error));
    });
    for (const event of ["input", "change"]) root.addEventListener(event, ev => {
      const el = ev.target;
      if (!el.matches("input,textarea,select")) return;
      this.edit(el, event).catch(error => this.report(error));
    });
    if (scroll) root.querySelector(".ge-body").scrollTop = scroll;
    if (tree && root.querySelector(".ge-tree")) root.querySelector(".ge-tree").scrollTop = tree;
    if (list) root.querySelector(".ge-banners").scrollTop = list;
    if (tabs) root.querySelector(".ge-tabs").scrollLeft = tabs;
    if (this._lastB !== this.sel) root.querySelector('.ge-banner[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" });
    this._lastTab = this.tab;
    this._lastB = this.sel;
  }
  updateTree() {
    const tree = this.element?.querySelector(".ge-tree");
    if (tree && this.b) tree.innerHTML = this.tree(this.b);
  }
  bindPicker(c) {
    globalThis.MANHWA?.pickers?.bind(c);
    c.querySelector("[data-cupick] .ms-rsel")?.addEventListener("change", () => this.saveUsers(c));
    c.querySelector("[data-cupick] .ms-rin")?.addEventListener("focus", () => {
      const list = c.querySelector('[data-cum="list"]');
      if (list) list.checked = true;
    });
  }
  saveUsers(c) {
    const all = c.querySelector("[data-cum]:checked")?.dataset.cum === "all";
    const ids = [...c.querySelectorAll("[data-cu]:checked")].map(x => x.dataset.cu)
      .concat([...c.querySelectorAll('[data-cupick] input[name="cuser"]')].map(x => x.value));
    c.querySelectorAll("[data-cu]").forEach(el => { el.disabled = all; });
    return this.write("catalogueUsers", { all, ids });
  }
  async edit(el, event) {
    const d = el.dataset, key = d.p, value = fieldValue(el), live = event === "input";
    const continuous = ["text", "number", "textarea", "range", "color", "search"].includes(el.type);
    if (d.tc && live && this.tv) {
      clearTimeout(this._tvT);
      this._tvT = setTimeout(() => {
        const form = {};
        this.element.querySelectorAll("[data-tc]").forEach(x => { form[x.dataset.tc] = x.type === "range" ? Number(x.value) / 100 : x.value; });
        this.tv?.set(this.tvSkin(form));
      }, 65);
    }
    if (key || d.u || d.k) {
      if (live !== continuous) return;
      if (d.k === "switch") return this.select(value);
      if (d.k === "tier") { this.tier = value; return; }
      if (d.k === "rarity") { this.rarity = value; return; }
      if (d.k === "planetPicker") { this.pvSel = value; this.galSel = null; return this.render(); }
      if (d.k === "galaxyPicker") { this.galSel = value; return this.render(); }
      if (d.k === "catQ") {
        this.catQ = value;
        clearTimeout(this._catT);
        this._catT = setTimeout(() => this.updateTree(), 180);
        return;
      }
      if (d.u) {
        const [type, index, field] = d.u.split(".");
        const group = type === "g" ? "galaxies" : "planets";
        const item = this.uni[group][Number(index)];
        if (!item) return;
        if (field === "preset") {
          const preset = (type === "g" ? GALAXY_PRESETS : PLANET_PRESETS)[value];
          if (preset) { const { label, name, ...props } = preset; Object.assign(item, props); }
        }
        item[field] = value;
        if (field === "galaxy") this.galSel = value;
        if (field === "name") {
          const selector = type === "g" ? '[data-k="galaxyPicker"],[data-u$=".galaxy"]' : '[data-k="planetPicker"]';
          for (const select of this.element.querySelectorAll(selector)) {
            const option = [...select.options].find(x => x.value === item.id);
            if (option) option.textContent = value;
          }
        }
        return this.saveUni(["preset", "galaxy"].includes(field));
      }
      if (!key || !this.b) return;
      set(this.b, key, value);
      if (key === "season") this.cached = null;
      this.touch(false);
      if (this.tab === "rates") this.syncRates();
      if (key === "skin" || key === "planet") this.pvUpdate();
      if (key.startsWith("img.") || key === "trip.background") el.closest(".ge-file").querySelector('[data-a="clr"]').disabled = !value;
      if (this.tab === "look" || this.tab === "voyage" || this.tab === "rules") {
        clearTimeout(this._rpT);
        this._rpT = setTimeout(() => this.refreshPreview(), key.startsWith("art.") ? 20 : 100);
      }
      return;
    }
    if (live) return;
    if (d.cum || d.cu) return this.saveUsers(this.element);
    if (d.g) {
      await this.write(d.g, value);
      if (d.g === "trainSkin") this.pvUpdate();
    }
    if (d.tc) {
      await this.write("tramColors", colors => ({ ...tramColors(), ...colors, [d.tc]: el.type === "range" ? value / 100 : value }));
      if (d.tc === "mode" && this.rendered) return this.render();
    }
    if (d.cl) return this.write("climax", obj => ({ ...obj, [d.cl]: Math.max(0, Math.min(12, value)) }));
    if (d.gn) {
      await this.write("fragNames", obj => ({ ...obj, [d.gn]: value }));
      for (const option of this.element.querySelectorAll("[data-fc] option"))
        if (option.value === d.gn) option.textContent = fragName(d.gn);
    }
    const r = d.fv || d.fc;
    if (r) return this.write("fragValues", obj => {
      const [type, amount] = obj[r] || DEFAULT_FRAG[r] || ["stellar", 1];
      obj[r] = d.fv ? [type, Math.max(0, value)] : [value, amount];
      return obj;
    });
  }


  refreshPreview() {
    const b = this.b;
    if (!b || !this.element) return;
    const panorama = this.element.querySelector(".ge-panorama");
    if (panorama) panorama.innerHTML = this.panorama(b);
    const card = this.element.querySelector('.ge-banner[aria-pressed="true"]');
    if (card) {
      card.querySelector("b").textContent = b.name || "Sans titre";
      const small = card.querySelector("small");
      small.lastChild.textContent = b.kind === "limited" ? "Limitée" : "Permanente";
      const dot = small.querySelector(".ge-dot");
      dot.dataset.live = String(bannerLive(b));
      dot.title = visibility(b);
      card.style.setProperty("--thumb", thumbOf(b).replaceAll("&amp;", "&"));
    }
    const option = this.element.querySelector('[data-k="switch"]')?.selectedOptions?.[0];
    if (option) option.textContent = b.name || "Sans titre";
    const stage = this.element.querySelector(".ge-stage");
    if (!stage) return;
    this.element.querySelector(".ge-art-tip").hidden = !b.img?.art;
    const main = stage.querySelector(".gw-main");
    main.style.setProperty("--b1", b.color);
    main.style.setProperty("--b2", b.color2);
    main.style.setProperty("--bg", bgOf(b).replaceAll("&amp;", "&"));
    main.innerHTML = bannerMainHTML(b, { ph: true, pool: this.poolFor(b) });
    this.bindDrag(stage);
  }
  bindStage(c) {
    const wrap = c.querySelector(".ge-frame"), stage = c.querySelector(".ge-stage");
    if (!wrap || !stage) return;
    const fit = () => {
      this._k = Math.max(1, wrap.clientWidth) / 1070;
      stage.style.transform = `scale(${this._k})`;
    };
    fit();
    this._ro = new ResizeObserver(fit);
    this._ro.observe(wrap);
    this.bindDrag(stage);
  }
  bindDrag(st) { const el = st.querySelector('[data-drag="art"]'); if (!el) return; const b = this.b; const W = 1070, H = 625;
    const sync = () => { el.style.left = b.art.x + "%"; el.style.top = b.art.y + "%"; el.style.setProperty("--sc", b.art.scale / 100); for (const k of ["x", "y", "scale"]) { const i = this.element.querySelector(`[data-p="art.${k}"]`); if (i) i.value = b.art[k]; } this.touch(false); };
    el.addEventListener("pointerdown", ev => { ev.preventDefault(); el.setPointerCapture(ev.pointerId); el.classList.add("drag"); const x0 = ev.clientX, y0 = ev.clientY, ax = Number(b.art.x), ay = Number(b.art.y), k = this._k || 1;
      const mv = e => { b.art.x = Math.round(Math.max(0, Math.min(100, ax + (e.clientX - x0) / k / W * 100))); b.art.y = Math.round(Math.max(0, Math.min(100, ay + (e.clientY - y0) / k / H * 100))); sync(); };
      const up = () => { el.classList.remove("drag"); el.removeEventListener("pointermove", mv); el.removeEventListener("lostpointercapture", up); }; el.addEventListener("pointermove", mv); el.addEventListener("lostpointercapture", up); });
    el.addEventListener("wheel", ev => { ev.preventDefault(); b.art.scale = Math.max(30, Math.min(220, Number(b.art.scale) + (ev.deltaY < 0 ? 4 : -4))); sync(); }, { passive: false }); }

  async close(options = {}) {
    if (this.closing) return this;
    this.closing = true;
    try {
      if (this.saving) await this.saving;
      if (this.dirty && this.rendered) {
        const keep = await DialogV2.wait({
          window: { title: "Modifications des bannières" }, classes: ["gm-app", "gm-dialog"],
          content: "<p>Enregistrer les modifications avant de fermer Édition ?</p>",
          buttons: [{ action: "save", label: "Enregistrer", default: true }, { action: "discard", label: "Abandonner" },
            { action: "back", label: "Retour" }], rejectClose: false
        });
        if (keep !== "discard" && (keep !== "save" || !await this.saveBanners())) return this;
      }
      await this.flushUni();
      return await super.close(options);
    } finally { this.closing = false; }
  }
  async _onClose() {
    this._ro?.disconnect();
    this._check?.abort();
    this.stopPreviews();
    clearTimeout(this._rpT);
    clearTimeout(this._catT);
    clearTimeout(this._tvT);
  }
  async select(id) {
    if (this.common) { await this.flushUni(); this.tab = "look"; }
    this.sel = id;
    return this.render();
  }
  async checkAssets(el) {
    const box = this.element.querySelector(".ge-check");
    const controller = this._check = new AbortController();
    const files = Object.keys(ASSETS).filter(k => !localAsset(k));
    const total = files.length;
    const missing = [];
    el.disabled = true;
    box.textContent = "Vérification en cours…";
    await this.settingsQueue;
    if (!setting("assetPath")) {
      box.textContent = "Aucun dossier choisi. Le voyage Express fonctionne sans le pack classique.";
      el.disabled = false;
      return;
    }
    const run = async () => {
      while (files.length && !controller.signal.aborted) {
        const k = files.pop(), src = asset(k);
        try {
          if (src && (await fetch(absUrl(src), { method: "HEAD", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]) })).ok) continue;
        } catch { /* URL inaccessible ou échec de la requête HEAD sur le CDN. */ }
        missing.push(ASSETS[k]);
      }
    };
    await Promise.all(Array.from({ length: 4 }, run));
    if (controller.signal.aborted) return;
    el.disabled = false;
    box.textContent = missing.length ? `${missing.length} fichier(s) non vérifié(s) · ${missing.join(", ")}` : `${total} fichiers disponibles.`;
  }
  async act(a, el) {
    const b = this.b, { id, t, k, v } = el.dataset;
    if (a === "tab") {
      if (this.common) await this.flushUni();
      if (t === "univ" && this.tab !== "univ") this.uni = null;
      this.tab = t;
      this.cached = null;
      return this.render();
    }
    if (a === "sel") return this.select(id);
    if (a === "prize") { this.tab = "pool"; return this.render(); }
    if (a === "travel" || a === "reveal") return previewTravel(clone(b), { rank:this.tier, rarity:this.rarity, direct:a === "reveal" });
    if (a === "backdrop") {
      if (modeOf(b) === v) return;
      set(b, "trip.backdrop", v);
      return this.touch();
    }
    if (a === "preview3d") {
      const area = el.nextElementSibling;
      const show = area.hidden;
      area.hidden = !show;
      el.setAttribute("aria-expanded", String(show));
      if (!show) return this.stopPreviews();
      try { await this.pvMount(area); }
      catch (error) {
        console.warn(MOD, error);
        ui.notifications.warn("Aperçu 3D indisponible.");
      }
      return;
    }
    if (a === "branch") {
      if (!this.catQ?.trim()) {
        this.openTypes[this.openTypes.has(v) ? "delete" : "add"](v);
        this.updateTree();
      }
      return;
    }
    if (a === "check") return this.checkAssets(el);
    if (a === "tcReset") {
      await this.write("tramColors", { ...TRAM_COLOR_DEFAULTS, mode: tramColors().mode });
      return this.render();
    }
    if (a === "add") {
      if (this.common) await this.flushUni();
      const nb = newBanner({ name: `Bannière ${this.list.length + 1}` });
      this.list.push(nb);
      this.tab = "look";
      this.sel = nb.id;
      return this.touch();
    }
    if (a === "uAdd") {
      const u = this.uni;
      if (k === "g") {
        this.galSel = "g-" + uid();
        u.galaxies.push({ ...GALAXY_PRESETS.astrale, id: this.galSel, preset: "astrale", name: "Nouvelle galaxie" });
      } else {
        const { label, ...defaults } = PLANET_PRESETS.geante;
        this.pvSel = "p-" + uid();
        u.planets.push({ id: this.pvSel, name: "Nouvelle planète", preset: "geante", galaxy: this.galSel, size: 1, img: "", ...defaults });
      }
      return this.saveUni(true);
    }
    if (a === "up" || a === "down") {
      const i = this.list.findIndex(x => x.id === id), j = i + (a === "up" ? -1 : 1);
      if (!this.list[i] || !this.list[j]) return;
      [this.list[j], this.list[i]] = [this.list[i], this.list[j]];
      return this.touch();
    }
    if (a === "rNorm") {
      if (!normalize(b)) return ui.notifications.warn("Définis au moins un poids positif.");
      return this.touch();
    }
    if (["catClr", "addIds", "rmId", "clrIds", "tog"].includes(a)) this.cached = null;

    if (a === "cuOpen") return game.modules.get("last-horizon-catalogue")?.api?.admin?.("opts");
    if (a === "uDel") { const u = this.uni; const k = el.dataset.k === "g" ? "galaxies" : "planets"; if (u[k].length < 2) return ui.notifications.warn("Il en faut au moins une."); const it = u[k][Number(el.dataset.i)]; const ok = await DialogV2.confirm({ window: { title: "Supprimer" }, classes: ["gm-app", "gm-dialog"], content: `<p>Supprimer « ${esc(it.name)} » ?${k === "galaxies" ? " Ses planètes passeront dans la première galaxie restante." : " Les bannières qui l'utilisent prendront la première planète."}</p>` }); if (!ok) return;
      u[k].splice(Number(el.dataset.i), 1); if (k === "galaxies") for (const p of u.planets) if (p.galaxy === it.id) p.galaxy = u.galaxies[0].id; return this.saveUni(true); }
    if (a === "uReset") { const ok = await DialogV2.confirm({ window: { title: "Univers d'origine" }, classes: ["gm-app", "gm-dialog"], content: "<p>Remettre les 6 galaxies et 10 planètes d'origine ? Tes réglages de l'Univers seront perdus.</p>" }); if (!ok) return; this.uni = foundry.utils.deepClone(DEFAULT_UNIVERSE); this.pvSel = this.galSel = null; return this.saveUni(true); }
    if (a === "uImg") {
      const planet = this.uni.planets[Number(el.dataset.i)];
      return new (FP())({ type: "image", current: planet.img || "", callback: path => {
        if (!this.rendered || !this.uni?.planets.includes(planet)) return;
        planet.img = path;
        this.saveUni(true);
      } }).render(true);
    }
    if (a === "rerun") { const r = await DialogV2.wait({ window: { title: `Rerun — ${b.name}`, icon: "fa-solid fa-rotate" }, classes: ["gm-app", "gm-dialog"], content: `<div class="gm-form"><label>Durée (jours) <input type="number" name="d" min="1" max="365" value="14"></label><label class="gm-check"><input type="checkbox" name="tag" checked> Étiquette « Rerun »</label></div>`,
        buttons: [{ action: "ok", label: "Rouvrir", default: true, callback: (ev, btn) => ({ d: Math.max(1, Number(btn.form.d.value) || 14), tag: btn.form.tag.checked }) }, { action: "cancel", label: "Annuler" }], rejectClose: false });
      if (!r || r === "cancel") return; const loc = t => { const z = new Date(t - new Date(t).getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 16); }; const now = Date.now();
      b.on = true; b.start = loc(now); b.end = loc(now + r.d * 864e5); b.reruns = (Number(b.reruns) || 0) + 1; if (r.tag) b.tag = "Rerun · " + (b.kind === "limited" ? "Synthèse limitée" : "Synthèse"); return this.touch(); }
    if (a === "dup") { const src = this.list.find(x => x.id === id); const nb = newBanner({ ...foundry.utils.deepClone(src), id: uid(), name: src.name + " (copie)" }); this.list.splice(this.list.indexOf(src) + 1, 0, nb); this.sel = nb.id; return this.touch(); }
    if (a === "del") { const x = this.list.find(y => y.id === id); const ok = await DialogV2.confirm({ window: { title: "Supprimer la bannière" }, content: `<p>Supprimer « ${esc(x.name)} » ?</p>`, classes: ["gm-app", "gm-dialog"] }); if (!ok) return; this.list = this.list.filter(y => y !== x); if (this.sel === id) this.sel = this.list[0]?.id || null; return this.touch(); }
    if (a === "save") {
      if (await this.saveBanners()) ui.notifications.info("Bannières enregistrées.");
      return;
    }
    if (a === "open") {
      if (!await this.saveBanners()) return;
      await this.flushUni();
      return (await import("./warp.js")).WarpApp.open({ banner: this.sel });
    }
    if (a === "pick") { const p = el.dataset.p; new (FP())({ type: "image", current: get(b, p) || "", callback: path => { foundry.utils.setProperty(b, p, path); this.touch(); } }).render(true); return; }
    if (a === "clr") { foundry.utils.setProperty(b, el.dataset.p, ""); return this.touch(); }
    if (a === "addIds") { const p = el.dataset.p; const ids = await catSearch({ title: { showcase: "Vitrine de la bannière", featured: "Objets à l'affiche", "pool.include": "Objets ajoutés à la bannière", "pool.exclude": "Objets exclus" }[p] || "Choisir dans le Catalogue", selected: get(b, p) || [] }); if (!ids) return; foundry.utils.setProperty(b, p, ids); return this.touch(); }
    if (a === "clrIds") { foundry.utils.setProperty(b, el.dataset.p, []); return this.touch(); }
    if (a === "preset") { const P = RATE_PRESETS[el.dataset.k]; if (!P) return; b.rates = { ...P.rates }; b.pity = { ...b.pity, ...P.pity }; b.g10 = { ...b.g10, ...P.g10 }; ui.notifications.info(`Préréglage « ${P.name} » appliqué (taux, garantie, minimum sur 10).`); return this.touch(); }
    if (a === "rmId") { const p = el.dataset.p; foundry.utils.setProperty(b, p, (get(b, p) || []).filter(i => i !== el.dataset.id)); return this.touch(); }
    if (a === "rDef") { b.rates = { ...DEFAULT_RATES }; return this.touch(); }
    if (a === "tog") { const p = el.dataset.p, v = el.dataset.v; const set = new Set(arrayAt(b, p)); set.has(v) ? set.delete(v) : set.add(v); foundry.utils.setProperty(b, p, [...set]); return this.touch(); }
    if (a === "catClr") { b.pool.cats = []; return this.touch(); }
    if (a === "tkAdd") { const ids = await catSearch({ title: "Tickets acceptés par cette bannière" }); if (!ids?.length) return; for (const id of ids) if (!(b.tickets ||= []).some(t => t.ref === id)) { const e = itemById(id); b.tickets.push({ ref: id, pulls: /[x×]\s?10\b/i.test(e?.n || "") ? 10 : 1 }); } return this.touch(); }
    if (a === "tkName") { (b.tickets ||= []).push({ ref: "", pulls: 1 }); return this.touch(); }
    if (a === "tkSug") { const id = el.dataset.v; const i = (b.tickets ||= []).findIndex(t => t.ref === id); if (i >= 0) b.tickets.splice(i, 1); else { const e = itemById(id); b.tickets.push({ ref: id, pulls: /[x×]\s?10\b/i.test(e?.n || "") ? 10 : 1 }); } return this.touch(); }
    if (a === "tkVal") { b.tickets[Number(el.dataset.i)].pulls = Number(el.dataset.v); return this.touch(); }
    if (a === "tkDel") { b.tickets.splice(Number(el.dataset.i), 1); return this.touch(); }
    if (a === "tkPick") { const ids = await catSearch({ title: "Choisir le ticket", multi: false }); if (!ids?.length) return; b.tickets[Number(el.dataset.i)].ref = ids[0]; return this.touch(); }
    if (a === "pickDir") { new (FP())({ type: "folder", current: setting("assetPath") || "", callback: async path => { await this.write("assetPath", path); this.render(); } }).render(true); return; }
  }
}
