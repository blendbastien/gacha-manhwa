/* Gacha Manhwa — éditeur des bannières (MJ) + réglages généraux + recherche dans le Catalogue. */
import { MOD, CAT, esc, ensureVisuals, setting, asset, ASSETS, TICKETS, DEFAULT_CLIMAX, climaxOf, banners, newBanner, poolOf, rankList, rankColor, catDB, catTypes, catTree, catWorlds, itemById, catIconPath, DEFAULT_RATES, DEFAULT_FRAG, fragName, uid, itemPic, RATE_PRESETS, pityRank, shopBlocks } from "./data.js";
import { bgOf, thumbOf, bannerMainHTML } from "./warp.js";
import { universe, lookFor, planetById, galaxyOf, GALAXY_PRESETS, PLANET_PRESETS, skinChoices, DEFAULT_UNIVERSE, tramColors, TRAM_COLOR_DEFAULTS } from "./universe.js";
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

const H4_ICON = { "Emplacements d'images": "fa-images", "Tirés du Catalogue": "fa-book-open", "Préréglages de difficulté": "fa-gauge-high", "Tickets acceptés par cette bannière": "fa-ticket", "Garantie (pitié)": "fa-shield-heart", "Minimum garanti sur 10 tirages": "fa-medal",
  "Doublons et annonces": "fa-clone", "Fichiers (sons et vidéos)": "fa-photo-film", "Fragments": "fa-gem", "Annonces": "fa-bullhorn", "Climax des musiques de révélation": "fa-music", "Habillage du train": "fa-train-subway", "Couleurs du tram": "fa-palette", "Menu de la fiche Manhwa": "fa-bars" };
const TABS = [["look", "Apparence", "fa-palette"], ["pool", "Contenu", "fa-boxes-stacked"], ["rates", "Taux", "fa-percent"], ["cost", "Coûts & tickets", "fa-coins"], ["rules", "Règles", "fa-scale-balanced"], ["univ", "Univers", "fa-earth-americas"], ["gen", "Réglages généraux", "fa-gear"]];
const get = (o, p) => foundry.utils.getProperty(o, p);

export class EditorApp extends ApplicationV2 {
  static MIN_SIZE = { w: 620, h: 420 }; /* taille minimale (appliquée par Manhwa Sheet) */
  static DEFAULT_OPTIONS = { id: "gm-editor", classes: ["gm-app", "gm-editor"], window: { title: "Appel des Étoiles — Éditeur des bannières", icon: "fa-solid fa-pen-ruler", resizable: true }, position: { width: 1360, height: 800 } };
  static open(sel) { if (!game.user.isGM) return null; const a = foundry.applications.instances.get("gm-editor") || new EditorApp(); if (sel) a.sel = sel; a.render({ force: true }); return a; }
  constructor(o) { super(o); this.source = JSON.stringify(setting("banners")); this.list = foundry.utils.deepClone(banners()); this.sel = this.list[0]?.id || null; this.tab = "look"; this.dirty = false; }
  _onFirstRender() {
    ensureVisuals().then(() => { if (this.rendered) this.refreshPreview(); });
  }
  async saveBanners() {
    if (!this.dirty) return true;
    if (JSON.stringify(setting("banners")) !== this.source) {
      ui.notifications.warn("Les bannières ont changé depuis l’ouverture. Copie tes modifications puis rouvre l’éditeur pour récupérer la dernière version.");
      return false;
    }
    const copy = foundry.utils.deepClone(this.list);
    await game.settings.set(MOD, "banners", copy);
    this.source = JSON.stringify(setting("banners"));
    this.dirty = JSON.stringify(copy) !== JSON.stringify(this.list);
    return !this.dirty;
  }
  get b() { return this.list.find(x => x.id === this.sel) || null; }
  async _renderHTML() {
    const b = this.b; const L = this.list;
    const side = `<aside class="ge-list">${L.map((x, i) => `<div class="it${x.id === this.sel ? " on" : ""}" data-a="sel" data-id="${x.id}" style="--b1:${esc(x.color)};--b2:${esc(x.color2)};--img:${thumbOf(x)}"><span class="nm">${esc(x.name)}</span><span class="st">${x.on ? (x.kind === "limited" ? "Limitée" : "Permanente") : "Désactivée"}</span><span class="ops"><i data-a="up" data-id="${x.id}" class="fa-solid fa-chevron-up" title="Monter"></i><i data-a="dup" data-id="${x.id}" class="fa-solid fa-clone" title="Dupliquer"></i><i data-a="del" data-id="${x.id}" class="fa-solid fa-trash" title="Supprimer"></i></span></div>`).join("")}
      <button data-a="add"><i class="fa-solid fa-plus"></i> Nouvelle bannière</button></aside>`;
    const foot = `<footer class="ge-foot"><span class="hint">${this.dirty ? "Modifications non enregistrées" : "Tout est enregistré"}</span><button data-a="open"><i class="fa-solid fa-eye"></i> Voir la page</button><button data-a="save" class="ok"${this.dirty ? "" : " disabled"}><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button></footer>`;
    const tabs = `<nav class="ge-tabs">${TABS.map(([k, n, ic]) => `<a data-a="tab" data-t="${k}" class="${this.tab === k ? "on" : ""}"><i class="fa-solid ${ic}"></i>${n}</a>`).join("")}</nav>`;
    let body = ""; if (this.tab === "gen") body = this.gen(); else if (this.tab === "univ") body = this.univ(); else if (!b) body = `<p class="hint big">Crée une bannière à gauche.</p>`; else body = this[this.tab](b);
    body = body.replace(/<h4>([^<]+)<\/h4>/g, (m, t) => `<h4><i class="fa-solid ${H4_ICON[t.trim()] || "fa-sliders"}"></i> ${t}</h4>`);
    return `<div class="ge">${side}<section class="ge-main">${tabs}<div class="ge-body ge-t-${this.tab}">${body}</div>${foot}</section></div>`;
  }
  f(label, inner, cls = "", hint = "") { if (/^\s*<input type="checkbox"/.test(inner)) return `<label class="fl fck ${cls}">${inner}<i class="tg"></i><span>${label}${hint ? `<em>${hint}</em>` : ""}</span></label>`;   /* 1.22 : une case = un interrupteur compact, plus une ligne entière */
    return `<label class="fl ${cls}"><span>${label}</span>${inner}${hint ? `<em>${hint}</em>` : ""}</label>`; }
  inp(p, type = "text", extra = "") { const v = get(this.b, p); return type === "checkbox" ? `<input type="checkbox" data-p="${p}"${v ? " checked" : ""} ${extra}>` : `<input type="${type}" data-p="${p}" value="${esc(v ?? "")}" ${extra}>`; }
  imgSlot(p, label, hint) { const v = get(this.b, p) || ""; return `<div class="slot"><div class="pv" style="${v ? `background-image:url('${esc(v)}')` : ""}">${v ? "" : '<i class="fa-regular fa-image"></i>'}</div><div class="in"><b>${label}</b><em>${hint}</em><div class="row"><input type="text" data-p="${p}" value="${esc(v)}" placeholder="chemin de l'image"><button data-a="pick" data-p="${p}" title="Parcourir"><i class="fa-solid fa-folder-open"></i></button>${v ? `<button data-a="clr" data-p="${p}" title="Vider"><i class="fa-solid fa-xmark"></i></button>` : ""}</div></div></div>`; }
  look(b) {
    return `<div class="ge-look"><div class="ge-form">
      <div class="grid2">${this.f("Nom", this.inp("name"))}${this.f("Étiquette", this.inp("tag"), "", "ex. Synthèse limitée, Collaboration…")}${this.f("Sous-titre", this.inp("sub"), "c2")}${this.f("Texte d'ambiance", `<textarea data-p="lore" rows="2">${esc(b.lore)}</textarea>`, "c2", "Visible dans les détails et sous le titre en l’absence de sous-titre.")}
      ${this.f("Couleur principale", this.inp("color", "color"))}${this.f("Couleur d'accent", this.inp("color2", "color"))}</div>
      <h4>Emplacements d'images</h4><div class="slots">${this.imgSlot("img.bg", "Fond", "Grande image de fond (paysage 16:9, 1920 × 1080).")}${this.imgSlot("img.art", "Illustration", "Personnage ou objet mis en avant (PNG détouré).")}${this.imgSlot("img.thumb", "Vignette", "Petite image de la liste à gauche (sinon le fond).")}${this.imgSlot("img.logo", "Logo", "Titre graphique ou emblème, en haut à droite.")}</div>
      <div class="grid3">${this.f("Illustration : horizontal (%)", this.inp("art.x", "range", 'min="0" max="100"'))}${this.f("Vertical (%)", this.inp("art.y", "range", 'min="0" max="100"'))}${this.f("Taille (%)", this.inp("art.scale", "range", 'min="30" max="220"'))}</div>
      ${this.voyage(b)}</div>
      <aside class="ge-side"><div class="ge-stagewrap"><div class="ge-stage"><section class="gw-main${b.img?.bg ? "" : " gen"}${b.kind === "limited" ? " lim" : ""}" style="--b1:${esc(b.color)};--b2:${esc(b.color2)};--bg:${bgOf(b)}">${bannerMainHTML(b, { ph: true })}</section></div><div class="ge-stagehint"><i class="fa-solid fa-hand-pointer"></i> ${b.img?.art ? 'Glisse l’illustration et règle sa taille à la molette.' : 'Aperçu de la bannière'}</div></div>
        <div class="ge-pvs"><div><canvas class="ge-pv" data-pv="banner"></canvas><small>Planète et galaxie de la bannière</small></div><div><canvas class="ge-tv" data-tv="banner"></canvas><small>Train avec son habillage</small></div></div></aside></div>`;
  }
  /* planète, habillage du train et panneau « Destination » de la bannière */
  voyage(b) {
    const u = universe(); const p = planetById(b.planet, u); const tp = b.trip || {};
    const opts = u.galaxies.map(g => `<optgroup label="${esc(g.name)}">${u.planets.filter(x => x.galaxy === g.id).map(x => `<option value="${esc(x.id)}"${x.id === p?.id ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</optgroup>`).join("");
    return `<h4><i class="fa-solid fa-earth-americas"></i> Voyage</h4><div class="ge-voy"><div class="grid2">
      ${this.f("Planète", `<select data-p="planet">${opts}</select>`, "", `galaxie : ${esc(galaxyOf(p, u)?.name || "—")} · planètes et galaxies dans l'onglet Univers`)}
      ${this.f("Habillage du train", `<select data-p="skin"><option value=""${!b.skin ? " selected" : ""}>Réglage général</option>${skinChoices().map(([k, n]) => `<option value="${esc(k)}"${b.skin === k ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>`, "", "la saison et l'événement viennent de Manhwa Sheet (Menu › Réglages)")}
      ${this.f("Panneau « Destination »", `<input type="checkbox" data-p="trip.on"${tp.on !== false ? " checked" : ""}>`, "", "affiché au départ du train")}${this.f("Galaxie sous la destination", `<input type="checkbox" data-p="trip.galaxy"${tp.galaxy !== false ? " checked" : ""}>`)}
      ${this.f("Titre", `<input type="text" data-p="trip.label" value="${esc(tp.label || "")}" placeholder="Destination">`)}${this.f("Départ", `<input type="text" data-p="trip.from" value="${esc(tp.from || "")}" placeholder="(icône de train)">`, "", "ex. Gare d'Orbis")}
      ${this.f("Arrivée", `<input type="text" data-p="trip.to" value="${esc(tp.to || "")}" placeholder="${esc(p?.name || "")}">`, "c2", "vide = nom de la planète")}</div></div>`;
  }
  pool(b) {
    const P = poolOf(b); const types = catTypes(); const tot = Object.values(P).reduce((s, l) => s + l.length, 0);
    const lst = (key, label, hint) => { const ids = get(b, key) || []; return `<div class="ids"><div class="h"><b>${label}</b><em>${hint}</em><button data-a="addIds" data-p="${key}"><i class="fa-solid fa-magnifying-glass"></i> Choisir dans le Catalogue</button>${ids.length ? `<button data-a="clrIds" data-p="${key}" class="ghost" title="Tout retirer"><i class="fa-solid fa-trash"></i></button>` : ""}</div><div class="chips">${ids.length > 60 ? `<span class="none">60 sur ${ids.length} · sélection complète dans le Catalogue</span>` : ""}${ids.slice(0, 60).map(id => { const e = itemById(id); const p = e ? itemPic(e) : ""; return `<span class="chip" style="--rc:${rankColor(e?.rang)}">${p ? `<img src="${esc(p)}" alt="">` : ""}<b>${esc(e?.rang || "?")}</b>${esc(e?.n || id)}<i data-a="rmId" data-p="${key}" data-id="${esc(id)}" class="fa-solid fa-xmark"></i></span>`; }).join("") || '<span class="none">aucun</span>'}</div></div>`; };
    return `<div class="counts">${rankList().slice().reverse().map(r => `<span style="--rc:${rankColor(r)}"><b>${r}</b>${(P[r] || []).length}</span>`).join("")}<span class="tot">${tot.toLocaleString("fr-FR")} lots</span></div>
      <h4>Tirés du Catalogue</h4><p class="hint">Sans aucun filtre et sans objet ajouté à la main, toute la boutique est dans la bannière.</p>
      <div class="fl"><span>Types</span><div class="checks">${types.map(t => `<label><input type="checkbox" data-arr="pool.types" value="${esc(t.id)}"${(b.pool.types || []).includes(t.id) ? " checked" : ""}>${esc(t.name)}</label>`).join("")}</div></div>
      <div class="fl"><span>Rangs</span><div class="checks">${rankList().map(r => `<label style="--rc:${rankColor(r)}"><input type="checkbox" data-arr="pool.rangs" value="${r}"${(b.pool.rangs || []).includes(r) ? " checked" : ""}><b class="rk">${r}</b></label>`).join("")}</div></div>
      ${this.catPicker(b)}
      <div class="fl"><span>Mondes d'origine</span><div class="tchips">${catWorlds().map(w => `<a data-a="tog" data-p="pool.worlds" data-v="${esc(w.name)}" class="${this.arr(b, "pool.worlds").includes(w.name) ? "on" : ""}" style="--c:${esc(w.color || "#9fd2ff")}">${esc(w.name)}</a>`).join("") || '<em>aucun monde dans le Catalogue</em>'}</div><em>aucun = tous les mondes</em></div>
      <div class="fl gm-blocks"><span><i class="fa-solid fa-cubes"></i> Blocs de la Boutique</span><div class="tchips">${shopBlocks().map(k => `<a data-a="tog" data-p="pool.blocks" data-v="${esc(k.id)}" class="${this.arr(b, "pool.blocks").includes(k.id) ? "on" : ""}" style="--c:#a46bff"><i class="fa-solid fa-cube"></i> ${esc(k.name)} <small>${k.ids.length}</small></a>`).join("") || '<em>aucun bloc dans la Boutique</em>'}</div><em>tout le contenu des blocs cochés entre dans la bannière (et la suit s'il change)</em></div>
      ${lst("showcase", "Vitrine de la bannière", "objets du Catalogue montrés sur la page (6 au plus) et toujours dans la bannière")}${lst("featured", "À l'affiche", "objets « rate-up » : quand leur rang sort, ils ont plus de chances d'être choisis")}${lst("pool.include", "Ajoutés à la main", "toujours dans la bannière, sans être montrés")}${lst("pool.exclude", "Exclus", "jamais tirés")}
      <div class="grid2">${this.f("Chance que l'objet du rang soit celui à l'affiche (%)", this.inp("featRate", "number", 'min="0" max="100"'))}${this.f("Garantie après un échec", this.inp("featGuarantee", "checkbox"))}</div>`;
  }
  arr(b, p) { const v = get(b, p); return Array.isArray(v) ? v : String(v || "").split(",").map(x => x.trim()).filter(Boolean); }
  catPicker(b) {
    const sel = new Set(this.arr(b, "pool.cats")); const types = new Set(b.pool.types || []); const q = (this.catQ || "").toLowerCase();
    const tree = catTree().filter(t => !types.size || types.has(t.id));
    const body = tree.map(t => { const cats = t.cats.filter(c => !q || c.name.toLowerCase().includes(q) || c.subs.some(x => x.toLowerCase().includes(q))); if (!cats.length) return ""; const nOn = cats.filter(c => sel.has(`${t.id}|${c.name}`) || c.subs.some(x => sel.has(`${t.id}|${c.name}|${x}`))).length; const open = q || (this.openT || new Set()).has(t.id);
      return `<details data-t="${esc(t.id)}"${open ? " open" : ""}><summary style="--c:${esc(t.color || "#9fd2ff")}"><b>${esc(t.name)}</b><em>${cats.length} catégories${nOn ? ` · <span>${nOn} choisie(s)</span>` : ""}</em></summary><div class="ccats">${cats.map(c => { const k = `${t.id}|${c.name}`; const subsOn = c.subs.filter(x => sel.has(`${k}|${x}`)); const on = sel.has(k);
        return `<div class="cc${on ? " on" : ""}${subsOn.length ? " part" : ""}"><a data-a="tog" data-p="pool.cats" data-v="${esc(k)}" class="cn">${esc(c.name)}</a>${c.subs.length ? `<div class="subs">${c.subs.filter(x => !q || x.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)).map(x => `<a data-a="tog" data-p="pool.cats" data-v="${esc(`${k}|${x}`)}" class="${sel.has(`${k}|${x}`) ? "on" : ""}">${esc(x)}</a>`).join("")}</div>` : ""}</div>`; }).join("")}</div></details>`; }).join("");
    return `<div class="fl"><span>Catégories et sous-catégories</span><div class="cpick"><div class="cbar"><input type="search" data-k="catQ" value="${esc(this.catQ || "")}" placeholder="Filtrer les catégories…"><span>${sel.size} choisie(s)</span>${sel.size ? '<a data-a="catClr">tout retirer</a>' : ""}</div><div class="ctree">${body || '<em class="none">Aucune catégorie.</em>'}</div></div><em>une catégorie choisie = toutes ses sous-catégories ; aucune = toutes</em></div>`;
  }
  rates(b) { const sum = rankList().reduce((s, r) => s + (Number(b.rates[r]) || 0), 0);
    return `<p class="hint">Chance de chaque rang à chaque tirage. Le total devrait faire 100 %.</p><div class="rates">${rankList().slice().reverse().map(r => `<label style="--rc:${rankColor(r)}"><b class="rk">${r}</b><input type="number" step="0.01" min="0" data-p="rates.${r}" value="${b.rates[r] ?? 0}"><span>%</span></label>`).join("")}</div>
      <div class="sum ${Math.abs(sum - 100) < 0.001 ? "ok" : "ko"}">Total : ${sum.toLocaleString("fr-FR", { maximumFractionDigits: 3 })} %</div><div class="row"><button data-a="rDef"><i class="fa-solid fa-rotate-left"></i> Taux par défaut</button><button data-a="rNorm"><i class="fa-solid fa-scale-balanced"></i> Ramener à 100 %</button></div>
      <h4>Préréglages de difficulté</h4><p class="hint">Remplacent les taux, la garantie (onglet Règles) et le minimum sur 10 tirages de cette bannière.</p><div class="presets">${Object.entries(RATE_PRESETS).map(([k, P]) => `<button data-a="preset" data-k="${k}"><b>${esc(P.name)}</b><small>${esc(P.hint)}</small></button>`).join("")}</div>`; }
  cost(b) {
    const db = catDB(); const sugg = [...Object.values(TICKETS), ...(db?.items || []).filter(e => /ticket|parchemin d'invocation|sceau d'invocation/i.test(`${e.n} ${e.cat || ""} ${e.sub || ""}`)).slice(0, 24)]; const refs = new Set((b.tickets || []).map(t => t.ref));
    return `<div class="grid2">${this.f("Tirage ×1 (Gold)", this.inp("cost.x1", "number", 'min="0"'))}${this.f("Tirage ×10 (Gold)", this.inp("cost.x10", "number", 'min="0"'))}</div>
      <h4>Tickets acceptés par cette bannière</h4><p class="hint">Chaque bannière a sa propre liste. Un ticket peut être un objet du Catalogue, un nom d'objet exact, ou un objet marqué <code>flags.${MOD}.ticket</code>. « Vaut » = nombre de tirages qu'un ticket paie.</p>
      <div class="tix2">${(b.tickets || []).map((t, i) => { const e = itemById(t.ref); return `<div class="tk2" style="--rc:${rankColor(e?.rang)}"><div class="pic">${e?.virtual ? `<img class="tkimg" src="${esc(catIconPath(e))}" alt="">` : e ? `<i class="ico" style="--ico:url('${esc(catIconPath(e))}')"></i>` : '<i class="fa-solid fa-ticket"></i>'}</div><div class="in"><b>${esc(e?.n || t.ref || "Ticket sans nom")}</b><small>${e?.virtual ? "Orbis Astra · ticket du module" : e ? `${esc(e.cat || "")}${e.sub ? " › " + esc(e.sub) : ""} · ${esc(e.id)}` : t.ref ? "nom d'objet exact" : "à définir"}</small>${e ? "" : `<input type="text" data-p="tickets.${i}.ref" value="${esc(t.ref)}" placeholder="nom exact de l'objet">`}</div><div class="val"><span>Vaut</span><a data-a="tkVal" data-i="${i}" data-v="1" class="${Number(t.pulls) === 10 ? "" : "on"}">×1</a><a data-a="tkVal" data-i="${i}" data-v="10" class="${Number(t.pulls) === 10 ? "on" : ""}">×10</a></div><button data-a="tkDel" data-i="${i}" title="Retirer"><i class="fa-solid fa-trash"></i></button></div>`; }).join("") || '<p class="none">Aucun ticket : cette bannière se paie seulement en Gold.</p>'}</div>
      <div class="row"><button data-a="tkAdd"><i class="fa-solid fa-magnifying-glass"></i> Choisir dans le Catalogue</button><button data-a="tkName"><i class="fa-solid fa-font"></i> Ajouter par nom</button></div>
      ${sugg.length ? `<div class="fl" style="margin-top:12px"><span>Tickets d'Orbis Astra et du Catalogue</span><div class="tchips">${sugg.map(e => `<a data-a="tkSug" data-v="${esc(e.id)}" class="${refs.has(e.id) ? "on" : ""}" style="--c:${rankColor(e.rang)}">${esc(e.n)}</a>`).join("")}</div></div>` : ""}`;
  }
  rules(b) {
    const seasons = (catDB()?.seasons || []).map(s => s.name || s);
    return `<div class="grid2">${this.f("Active", this.inp("on", "checkbox"))}${this.f("Type", `<select data-p="kind"><option value="standard"${b.kind === "standard" ? " selected" : ""}>Permanente</option><option value="limited"${b.kind === "limited" ? " selected" : ""}>Limitée</option></select>`)}
      ${this.f("Début", `<input type="datetime-local" data-p="start" value="${esc(b.start)}">`, "", "vide = tout de suite")}${this.f("Fin", `<input type="datetime-local" data-p="end" value="${esc(b.end)}">`, "", "vide = sans fin (compte à rebours affiché sinon)")}<div class="fl c2 rerun"><span>Rerun</span><div class="row"><button data-a="rerun"><i class="fa-solid fa-rotate"></i> Rouvrir la bannière</button><em>${b.reruns ? `déjà rouverte ${b.reruns} fois` : "rouvre maintenant une bannière terminée, pour la durée choisie"}</em></div></div>
      ${this.f("Événement", `<select data-p="season"><option value="">— toujours ouverte —</option>${seasons.map(s => `<option${s === b.season ? " selected" : ""}>${esc(s)}</option>`).join("")}</select>`, "", "ouverte seulement pendant cet événement (réglé dans Manhwa Sheet : Menu › Réglages › Saison du monde)")}${this.f("Groupe de compteurs", this.inp("group"), "", "les bannières d'un même groupe partagent pitié et garanties (ex. limited)")}</div>
      <h4>Garantie (pitié)</h4><div class="grid4">${this.f("Activée", this.inp("pity.on", "checkbox"))}${this.f("Rang garanti", `<select data-p="pity.rank"><option value=""${!b.pity.rank ? " selected" : ""}>${esc(rankList()[Math.max(0, rankList().length - 3)])} (par défaut)</option>${rankList().map(r => `<option${r === b.pity.rank ? " selected" : ""}>${r}</option>`).join("")}</select>`, "", "ce rang ou mieux est garanti")}${this.f("Pitié douce dès le tirage", this.inp("pity.soft", "number", 'min="1"'))}${this.f("+ % par tirage", this.inp("pity.step", "number", 'min="0" step="0.5"'))}${this.f("Garantie au tirage", this.inp("pity.hard", "number", 'min="1"'))}</div><p class="hint">Concerne les objets du rang garanti (${esc(pityRank(b))}) et au-dessus. Le compteur repart à zéro dès qu'un tel objet sort.</p>
      <h4>Minimum garanti sur 10 tirages</h4><div class="grid2">${this.f("Activé", this.inp("g10.on", "checkbox"))}${this.f("Rang minimum", `<select data-p="g10.min">${rankList().map(r => `<option${r === b.g10.min ? " selected" : ""}>${r}</option>`).join("")}</select>`)}</div>
      <h4>Doublons et annonces</h4><div class="grid2">${this.f("Objet déjà possédé", `<select data-p="dup"><option value="fragments"${b.dup !== "stack" ? " selected" : ""}>Converti en fragments</option><option value="stack"${b.dup === "stack" ? " selected" : ""}>Ajouté à la pile (consommables)</option></select>`)}${this.f("Grande annonce au centre pour les objets très rares", this.inp("announce", "checkbox"))}</div>`;
  }
  /* ── Univers : galaxies (ciel) et planètes, enregistré tout de suite ── */
  univ() {
    const u = this.uni ||= foundry.utils.deepClone(universe()); const sel = u.planets.find(x => x.id === this.pvSel) || u.planets[0]; this.pvSel = sel?.id;
    const col = (k, i, f, label) => `<label class="uc"><input type="color" data-u="${k}.${i}.${f}" value="${esc(u[k === "g" ? "galaxies" : "planets"][i][f] || "#000000")}"><span>${label}</span></label>`;
    const gal = u.galaxies.map((g, i) => `<div class="ucard" style="--a:${esc(g.a)};--b:${esc(g.b)};--c:${esc(g.c)}"><div class="uh"><i class="sw"></i><input type="text" data-u="g.${i}.name" value="${esc(g.name)}"><select data-u="g.${i}.preset" title="Modèle">${Object.entries(GALAXY_PRESETS).map(([k, x]) => `<option value="${k}"${g.preset === k ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select><button data-a="uDel" data-k="g" data-i="${i}" title="Supprimer"><i class="fa-solid fa-trash"></i></button></div>
      <div class="ucols">${col("g", i, "a", "Nébuleuse 1")}${col("g", i, "b", "Nébuleuse 2")}${col("g", i, "c", "Cœur")}${col("g", i, "band", "Voie lactée")}${col("g", i, "metal", "Bords métalliques")}<label class="ur"><span>Étoiles</span><input type="range" min="0" max="2" step="0.05" data-u="g.${i}.stars" value="${Number(g.stars ?? 1)}"></label></div>
      <small class="un">${u.planets.filter(p => p.galaxy === g.id).map(p => esc(p.name)).join(" · ") || "aucune planète"}</small></div>`).join("");
    const pl = u.planets.map((p, i) => `<div class="ucard pl${p.id === sel?.id ? " on" : ""}" style="--c1:${esc(p.c1)};--c2:${esc(p.c2)};--atm:${esc(p.atm)}"><div class="uh"><i class="ball" data-a="uPv" data-id="${esc(p.id)}" title="Aperçu"></i><input type="text" data-u="p.${i}.name" value="${esc(p.name)}"><select data-u="p.${i}.galaxy" title="Galaxie">${u.galaxies.map(g => `<option value="${esc(g.id)}"${p.galaxy === g.id ? " selected" : ""}>${esc(g.name)}</option>`).join("")}</select><select data-u="p.${i}.preset" title="Type">${Object.entries(PLANET_PRESETS).map(([k, x]) => `<option value="${k}"${p.preset === k ? " selected" : ""}>${esc(x.label)}</option>`).join("")}</select><button data-a="uPv" data-id="${esc(p.id)}" title="Aperçu"><i class="fa-solid fa-eye"></i></button><button data-a="uDel" data-k="p" data-i="${i}" title="Supprimer"><i class="fa-solid fa-trash"></i></button></div>
      <div class="ucols">${col("p", i, "c1", "Couleur 1")}${col("p", i, "c2", "Couleur 2")}${col("p", i, "c3", "Couleur 3")}${col("p", i, "atm", "Atmosphère")}<label class="uk"><input type="checkbox" data-u="p.${i}.ring"${p.ring ? " checked" : ""}> Anneau</label>${col("p", i, "ringColor", "Anneau")}<label class="uk"><input type="checkbox" data-u="p.${i}.moon"${p.moon ? " checked" : ""}> Lune</label>
        <label class="ur"><span>Nuages</span><input type="range" min="0" max="1" step="0.05" data-u="p.${i}.clouds" value="${Number(p.clouds) || 0}"></label><label class="ur"><span>Taille</span><input type="range" min="0.5" max="1.8" step="0.05" data-u="p.${i}.size" value="${Number(p.size) || 1}"></label></div>
      <div class="row uimg"><input type="text" data-u="p.${i}.img" value="${esc(p.img || "")}" placeholder="Image de la planète (carte plate 2:1, facultative)"><button data-a="uImg" data-i="${i}" title="Parcourir"><i class="fa-solid fa-folder-open"></i></button></div></div>`).join("");
    return `<p class="hint">Chaque bannière choisit une planète (onglet Apparence › Voyage) ; le ciel est celui de la galaxie de la planète. Deux planètes d'une même galaxie partagent le même ciel. Enregistré tout de suite.</p>
      <div class="ge-univ"><div class="upv"><canvas class="ge-pv big" data-pv="univ"></canvas><b>${esc(sel?.name || "")}</b><small>${esc(galaxyOf(sel, u)?.name || "")}</small></div>
      <div class="ucolm"><h4><i class="fa-solid fa-hurricane"></i> Galaxies <button data-a="uAdd" data-k="g"><i class="fa-solid fa-plus"></i> Galaxie</button></h4>${gal}
      <h4><i class="fa-solid fa-earth-europe"></i> Planètes <button data-a="uAdd" data-k="p"><i class="fa-solid fa-plus"></i> Planète</button><button data-a="uReset" class="ghost"><i class="fa-solid fa-rotate-left"></i> Univers d'origine</button></h4>${pl}</div></div>`;
  }
  async saveUni(render = false) { clearTimeout(this._uT); this._uT = setTimeout(async () => { await game.settings.set(MOD, "universe", this.uni); }, 300); this.pvUpdate(); if (render) { this._keepScroll = true; this.render(); } }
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
  /** habillage à montrer dans l'aperçu du train : celui de la bannière (onglet Apparence) ou celui du formulaire (Réglages) */
  tvSkin(form = null) { if (this.tab === "gen") { const c = { ...tramColors(), ...(form || {}) }; const base = lookFor(null).skin; return c.mode === "custom" ? { ...(base || {}), hull: c.hull, hullK: Number(c.hullK) || 0, trim: c.trim, lights: c.lights, glass: c.glass, frost: Number(c.frost) || 0 } : base; } return lookFor(this.b).skin; }
  gen() {
    const fv = setting("fragValues") || {}; const fn = setting("fragNames") || {};
    return `<p class="hint">Réglages communs à toutes les bannières (enregistrés tout de suite).</p>
      <h4>Fichiers (sons et vidéos)</h4><div class="grid2">${this.f("Dossier du pack d'assets", `<div class="row"><input type="text" data-g="assetPath" value="${esc(setting("assetPath"))}"><button data-a="pickDir"><i class="fa-solid fa-folder-open"></i></button><button data-a="check"><i class="fa-solid fa-stethoscope"></i> Vérifier</button></div>`, "c2", "Dossier de ta bibliothèque (Forge : Assets Library) qui contient snd/ et vid/.")}</div><div class="chk"></div>
      <h4>Fragments</h4><div class="grid2">${this.f("Nom des fragments des rangs bas", `<input type="text" data-gn="stellar" value="${esc(fn.stellar || fragName("stellar"))}">`)}${this.f("Nom des fragments des rangs élevés", `<input type="text" data-gn="astral" value="${esc(fn.astral || fragName("astral"))}">`)}</div>
      <div class="fv">${rankList().map(r => { const v = fv[r] || DEFAULT_FRAG[r] || ["stellar", 1]; return `<label style="--rc:${rankColor(r)}"><b class="rk">${r}</b><input type="number" min="0" data-fv="${r}" value="${v[1]}"><select data-fc="${r}"><option value="stellar"${v[0] === "stellar" ? " selected" : ""}>${esc(fragName("stellar"))}</option><option value="astral"${v[0] === "astral" ? " selected" : ""}>${esc(fragName("astral"))}</option></select></label>`; }).join("")}</div>
      <h4>Annonces</h4><div class="grid2">${this.f("Seuil de la grande annonce (taux en %)", `<input type="number" step="0.01" min="0" data-g="announceRate" value="${setting("announceRate")}">`, "", "un objet dont le rang a un taux inférieur ou égal déclenche l'annonce (module Notifications)")}${this.f("Message dans le chat à chaque synthèse", `<input type="checkbox" data-g="chat"${setting("chat") ? " checked" : ""}>`)}</div>
      <h4>Climax des musiques de révélation</h4><p class="hint">Seconde du fichier son où tombe le climax de chaque musique : la carte se retourne exactement à ce moment-là. Ajuste à l'oreille avec le bouton Animations de la page.</p>
      <div class="grid3">${["S", "SS", "SSS"].map(t => this.f(`Rang ${t}`, `<input type="number" step="0.01" min="0" max="12" data-cl="${t}" value="${climaxOf(t)}">`, "", `par défaut ${DEFAULT_CLIMAX[t]} s`)).join("")}</div>
      <h4>Habillage du train</h4><div class="grid2">${this.f("Habillage par défaut", `<select data-g="trainSkin">${skinChoices().map(([k, n]) => `<option value="${esc(k)}"${(setting("trainSkin") || "auto") === k ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>`, "c2", "Automatique : suit la saison et l'événement réglés dans Manhwa Sheet (Menu › Réglages › Saison du monde). Une bannière peut imposer le sien.")}</div>
      ${(() => { const tc = tramColors(); const cust = tc.mode === "custom"; const col = (k, lbl) => this.f(lbl, `<input type="color" data-tc="${k}" value="${esc(tc[k])}"${cust ? "" : " disabled"}>`); return `
      <h4>Couleurs du tram</h4><div class="grid2">${this.f("Couleurs", `<select data-tc="mode"><option value="skin"${cust ? "" : " selected"}>Celles de l'habillage (saison, événement)</option><option value="custom"${cust ? " selected" : ""}>Personnalisées</option></select>`, "c2", "Personnalisées : les couleurs ci-dessous remplacent celles de l'habillage ; la neige, les pétales… de la saison restent.")}
      ${col("hull", "Carrosserie")}${this.f("Intensité de la teinte", `<input type="range" min="0" max="100" step="5" data-tc="hullK" value="${Math.round((Number(tc.hullK) || 0) * 100)}"${cust ? "" : " disabled"}>`, "", "0 % = blanc d'origine, 100 % = couleur pleine")}
      ${col("trim", "Liserés")}${col("lights", "Phares et intérieur")}${col("glass", "Vitres")}${this.f("Givre", `<input type="range" min="0" max="100" step="5" data-tc="frost" value="${Math.round((Number(tc.frost) || 0) * 100)}"${cust ? "" : " disabled"}>`)}
      <div class="c2 row"><button data-a="tcReset"><i class="fa-solid fa-rotate-left"></i> Couleurs par défaut</button></div></div>
      <div class="ge-tvwrap"><canvas class="ge-tv" data-tv="gen"></canvas><small>Aperçu du tram (image fixe, mise à jour à chaque réglage)</small></div>`; })()}
      <h4>Menu de la fiche Manhwa</h4><div class="grid2">${this.f("Icônes du pack dans le Menu", `<input type="checkbox" data-g="menuIcons"${setting("menuIcons") ? " checked" : ""}>`, "", "Appel des Étoiles, Boutique stellaire, Catalogue, Annonces, Courrier, Amis, Messagerie, Groupe, Quêtes")}</div>
      ${game.modules.get("last-horizon-catalogue")?.active ? `<p class="hint"><i class="fa-solid fa-store"></i> Qui voit l'onglet « Catalogue » du Menu : réglé dans <a data-a="cuOpen" class="lnk">Gestion de la Boutique › Événement &amp; options</a>.</p>` : ""}
            ${game.modules.get("last-horizon-catalogue")?.active ? "" : this.f("Onglet Catalogue visible pour", `<div class="cu">${(() => { const C = setting("catalogueUsers") || {}; const all = C.all !== false; const L = C.ids || []; return `<label><input type="radio" name="cuMode" data-cum="all"${all ? " checked" : ""}> Tous les joueurs</label><label><input type="radio" name="cuMode" data-cum="list"${all ? "" : " checked"}> Seulement :</label>${globalThis.MANHWA?.pickers ? `<div class="cu-pick${all ? " off" : ""}" data-cupick>${globalThis.MANHWA.pickers.field({ mode: "user", name: "cuser", multi: true, selected: L, placeholder: "Pseudo d'un joueur ou nom de son personnage…" })}</div>` : game.users.filter(u => !u.isGM).map(u => `<label class="u"><input type="checkbox" data-cu="${u.id}"${all || L.includes(u.id) ? " checked" : ""}${all ? " disabled" : ""}> ${esc(u.name)}</label>`).join("")}`; })()}</div>`, "c2", "Le MJ le voit toujours. Tu peux aussi le désactiver pour tout le monde dans les réglages du Menu.")}`;
  }
  _replaceHTML(html, c) {
    const body0 = c.querySelector(".ge-body"); const same = this._lastTab === this.tab && this._lastB === this.sel; if (body0 && (this._keepScroll || same)) this._scroll = body0.scrollTop;   /* 1.22 : on reste au même endroit tant que l'onglet ne change pas */
    c.innerHTML = html; const body = c.querySelector(".ge-body"); if (body && (this._keepScroll || same)) body.scrollTop = this._scroll || 0; this._keepScroll = false; this._lastTab = this.tab; this._lastB = this.sel;
    c.querySelectorAll("details[data-t]").forEach(d => d.addEventListener("toggle", () => { (this.openT ||= new Set())[d.open ? "add" : "delete"](d.dataset.t); }));
    const cq = c.querySelector('[data-k="catQ"]'); if (cq) cq.addEventListener("input", foundry.utils.debounce(() => { this.catQ = cq.value; this._keepScroll = true; this.render().then(() => { const n = this.element.querySelector('[data-k="catQ"]'); n?.focus(); n?.setSelectionRange(n.value.length, n.value.length); }); }, 250));
    this._ro?.disconnect();
    this.bindStage(c);
    const previews = c.querySelectorAll("canvas.ge-pv, canvas.ge-tv");
    this.stopPreviews();
    if (previews.length) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "ge-preview-button";
      button.textContent = "Afficher l’aperçu 3D";
      const host = c.querySelector(".ge-pvs, .ge-tvwrap, .upv") || previews[0];
      if (host.matches(".upv")) host.prepend(button); else host.before(button);
      previews.forEach(node => node.hidden = true);
      button.onclick = async () => {
        if (this.previewOn) {
          this.stopPreviews();
          previews.forEach(node => node.hidden = true);
          button.textContent = "Afficher l’aperçu 3D";
          return;
        }
        this.previewOn = true;
        button.textContent = "Masquer l’aperçu 3D";
        previews.forEach(node => node.hidden = false);
        try { await this.pvMount(c); } catch (e) { console.warn(MOD, e); ui.notifications.warn("Aperçu 3D indisponible."); }
      };
    }
    c.querySelectorAll("[data-u]").forEach(el => el.addEventListener(el.type === "color" || el.type === "range" || el.type === "text" ? "input" : "change", () => {
      const [k, i, f] = el.dataset.u.split("."); const L = this.uni[k === "g" ? "galaxies" : "planets"]; const o = L[Number(i)]; if (!o) return; let v = el.type === "checkbox" ? el.checked : el.type === "range" ? Number(el.value) : el.value;
      if (f === "preset") { const P = k === "g" ? GALAXY_PRESETS[v] : PLANET_PRESETS[v]; if (P) { const { label, name, ...rest } = P; Object.assign(o, rest); } o.preset = v; return this.saveUni(true); }
      o[f] = v; if (el.type === "text" && f === "name") { clearTimeout(this._uT); this._uT = setTimeout(() => game.settings.set(MOD, "universe", this.uni), 600); return; } this.saveUni(f === "galaxy"); }));
    c.querySelectorAll("[data-a]").forEach(el => el.addEventListener("click", ev => { ev.stopPropagation(); this.act(el.dataset.a, el); }));
    c.querySelectorAll("[data-p]").forEach(el => { const live = this.tab === "look" && (el.type === "text" || el.type === "range" || el.type === "color" || el.tagName === "TEXTAREA"); el.addEventListener(live ? "input" : "change", () => { let v = el.type === "checkbox" ? el.checked : el.value; if (el.type === "number" || el.type === "range") v = Number(v); if (el.dataset.p.endsWith(".pulls")) v = Number(v); foundry.utils.setProperty(this.b, el.dataset.p, v); if (el.dataset.p === "planet" || el.dataset.p === "skin") { this.pvUpdate(); return this.touch(false); } this.touch(this.tab === "look"); }); });
    c.querySelectorAll("[data-arr]").forEach(el => el.addEventListener("change", () => { const p = el.dataset.arr; const s = new Set(get(this.b, p) || []); el.checked ? s.add(el.value) : s.delete(el.value); foundry.utils.setProperty(this.b, p, [...s]); this.touch(); }));
    c.querySelectorAll("[data-cl]").forEach(el => el.addEventListener("change", async () => { const v = { ...(setting("climax") || {}) }; v[el.dataset.cl] = Math.max(0, Number(el.value) || 0); await game.settings.set(MOD, "climax", v); ui.notifications.info("Climax enregistré."); }));
    globalThis.MANHWA?.pickers?.bind(c); c.querySelector("[data-cupick] .ms-rsel")?.addEventListener("change", () => saveCu()); c.querySelector("[data-cupick] .ms-rin")?.addEventListener("focus", () => { const r = c.querySelector('[data-cum="list"]'); if (r && !r.checked) { r.checked = true; c.querySelector("[data-cupick]")?.classList.remove("off"); } });
    const saveCu = async () => { const mode = c.querySelector("[data-cum]:checked")?.dataset.cum; const ids = [...c.querySelectorAll("[data-cu]:checked")].map(x => x.dataset.cu).concat([...c.querySelectorAll('[data-cupick] input[name="cuser"]')].map(x => x.value)); await game.settings.set(MOD, "catalogueUsers", { all: mode === "all", ids }); this._keepScroll = true; this.render(); };
    c.querySelectorAll("[data-cum], [data-cu]").forEach(el => el.addEventListener("change", saveCu));
    c.querySelectorAll("[data-g]").forEach(el => el.addEventListener("change", async () => { const k = el.dataset.g; await game.settings.set(MOD, k, el.type === "checkbox" ? el.checked : el.type === "number" ? Number(el.value) : el.value); ui.notifications.info("Réglage enregistré."); }));
    c.querySelectorAll("[data-tc]").forEach(el => el.addEventListener("input", () => { clearTimeout(this._tvT); this._tvT = setTimeout(() => { const f = {}; c.querySelectorAll("[data-tc]").forEach(x => { f[x.dataset.tc] = x.type === "range" ? Number(x.value) / 100 : x.value; }); this.tv?.set(this.tvSkin(f)); }, 60); }));
    c.querySelectorAll("[data-tc]").forEach(el => el.addEventListener("change", async () => { const k = el.dataset.tc, v = { ...tramColors() }; v[k] = el.type === "range" ? Number(el.value) / 100 : el.value; await game.settings.set(MOD, "tramColors", v); if (k === "mode") { this._keepScroll = true; this.render(); } else ui.notifications.info("Couleurs du tram enregistrées (visibles à la prochaine synthèse)."); }));
    c.querySelectorAll("[data-gn]").forEach(el => el.addEventListener("change", async () => { const n = foundry.utils.deepClone(setting("fragNames") || {}); n[el.dataset.gn] = el.value; await game.settings.set(MOD, "fragNames", n); this.render(); }));
    c.querySelectorAll("[data-fv],[data-fc]").forEach(el => el.addEventListener("change", async () => { const r = el.dataset.fv || el.dataset.fc; const t = foundry.utils.deepClone(setting("fragValues") || {}); const cur = t[r] || DEFAULT_FRAG[r]; t[r] = el.dataset.fv ? [cur[0], Number(el.value) || 0] : [el.value, cur[1]]; await game.settings.set(MOD, "fragValues", t); }));
  }
  touch(soft) { this.dirty = true; if (soft) { clearTimeout(this._rpT); this._rpT = setTimeout(() => this.refreshPreview(), 90); const h = this.element.querySelector(".ge-foot .hint"); if (h) h.textContent = "Modifications non enregistrées"; const sv = this.element.querySelector('[data-a="save"]'); if (sv) sv.disabled = false; return; } this._keepScroll = true; this.render(); }
  refreshPreview() { const st = this.element?.querySelector(".ge-stage"); const b = this.b; if (!st || !b) return; const m = st.querySelector(".gw-main"); m.className = `gw-main${b.img?.bg ? "" : " gen"}${b.kind === "limited" ? " lim" : ""}`; m.style.setProperty("--b1", b.color); m.style.setProperty("--b2", b.color2); m.style.setProperty("--bg", bgOf(b)); m.innerHTML = bannerMainHTML(b, { ph: true }); this.bindDrag(st); }
  bindStage(c) { const wrap = c.querySelector(".ge-stagewrap"), st = c.querySelector(".ge-stage"); if (!wrap || !st) return; const W = 1070, H = 730;
    const fit = () => { const k = Math.min(1, Math.max(10, wrap.clientWidth - 2) / W); st.style.transform = `scale(${k})`; st.style.marginLeft = "0px"; wrap.style.height = (H * k) + 30 + "px"; this._k = k; }; fit(); this._ro?.disconnect(); this._ro = new ResizeObserver(fit); this._ro.observe(wrap);
    this.bindDrag(st); }
  bindDrag(st) { const el = st.querySelector('[data-drag="art"]'); if (!el) return; const b = this.b; const W = 1070, H = 730;
    const sync = () => { el.style.left = b.art.x + "%"; el.style.top = b.art.y + "%"; el.style.setProperty("--sc", b.art.scale / 100); for (const k of ["x", "y", "scale"]) { const i = this.element.querySelector(`[data-p="art.${k}"]`); if (i) i.value = b.art[k]; } this.dirty = true; const sv = this.element.querySelector('[data-a="save"]'); if (sv) sv.disabled = false; };
    el.addEventListener("pointerdown", ev => { ev.preventDefault(); el.setPointerCapture(ev.pointerId); el.classList.add("drag"); const x0 = ev.clientX, y0 = ev.clientY, ax = Number(b.art.x), ay = Number(b.art.y), k = this._k || 1;
      const mv = e => { b.art.x = Math.round(Math.max(0, Math.min(100, ax + (e.clientX - x0) / k / W * 100))); b.art.y = Math.round(Math.max(0, Math.min(100, ay + (e.clientY - y0) / k / H * 100))); sync(); };
      const up = () => { el.classList.remove("drag"); el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); }; el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); });
    el.addEventListener("wheel", ev => { ev.preventDefault(); b.art.scale = Math.max(30, Math.min(220, Number(b.art.scale) + (ev.deltaY < 0 ? 4 : -4))); sync(); }, { passive: false }); }
  async close(options = {}) {
    if (this.dirty && this.rendered) {
      const keep = await DialogV2.wait({
        window: { title: "Modifications des bannières" }, classes: ["gm-app", "gm-dialog"],
        content: "<p>Enregistrer les modifications avant de fermer l’éditeur ?</p>",
        buttons: [{ action: "save", label: "Enregistrer", default: true }, { action: "discard", label: "Abandonner" },
          { action: "back", label: "Retour" }], rejectClose: false
      });
      if (keep !== "discard" && (keep !== "save" || !await this.saveBanners())) return this;
    }
    return super.close(options);
  }
  async _onClose() {
    this._ro?.disconnect(); this.stopPreviews();
    clearTimeout(this._rpT);
  }
  async act(a, el) {
    if (a === "cuOpen") return game.modules.get("last-horizon-catalogue")?.api?.admin?.("opts");
    if (a === "tcReset") { await game.settings.set(MOD, "tramColors", { ...TRAM_COLOR_DEFAULTS, mode: tramColors().mode }); this._keepScroll = true; return this.render(); }
    const b = this.b; const id = el.dataset.id;
    if (a === "tab") { this.tab = el.dataset.t; return this.render(); }
    if (a === "uPv") { this.pvSel = el.dataset.id; this.pvUpdate(); this.element.querySelectorAll(".ucard.pl").forEach(x => x.classList.toggle("on", x.querySelector(`[data-id="${el.dataset.id}"]`) != null)); const s = this.uni.planets.find(x => x.id === el.dataset.id); const pv = this.element.querySelector(".upv"); if (pv && s) { pv.querySelector("b").textContent = s.name; pv.querySelector("small").textContent = galaxyOf(s, this.uni)?.name || ""; } return; }
    if (a === "uAdd") { const u = this.uni; if (el.dataset.k === "g") u.galaxies.push({ id: "g-" + uid(), name: "Nouvelle galaxie", preset: "astrale", ...GALAXY_PRESETS.astrale, name: "Nouvelle galaxie" }); else { const { label, ...pp } = PLANET_PRESETS.geante; const id = "p-" + uid(); u.planets.push({ id, name: "Nouvelle planète", preset: "geante", galaxy: u.galaxies[0]?.id, size: 1, img: "", ...pp }); this.pvSel = id; } return this.saveUni(true); }
    if (a === "uDel") { const u = this.uni; const k = el.dataset.k === "g" ? "galaxies" : "planets"; if (u[k].length < 2) return ui.notifications.warn("Il en faut au moins une."); const it = u[k][Number(el.dataset.i)]; const ok = await DialogV2.confirm({ window: { title: "Supprimer" }, classes: ["gm-app", "gm-dialog"], content: `<p>Supprimer « ${esc(it.name)} » ?${k === "galaxies" ? " Ses planètes passeront dans la première galaxie restante." : " Les bannières qui l'utilisent prendront la première planète."}</p>` }); if (!ok) return;
      u[k].splice(Number(el.dataset.i), 1); if (k === "galaxies") for (const p of u.planets) if (p.galaxy === it.id) p.galaxy = u.galaxies[0].id; return this.saveUni(true); }
    if (a === "uReset") { const ok = await DialogV2.confirm({ window: { title: "Univers d'origine" }, classes: ["gm-app", "gm-dialog"], content: "<p>Remettre les 6 galaxies et 10 planètes d'origine ? Tes réglages de l'Univers seront perdus.</p>" }); if (!ok) return; this.uni = foundry.utils.deepClone(DEFAULT_UNIVERSE); this.pvSel = null; return this.saveUni(true); }
    if (a === "uImg") { const i = Number(el.dataset.i); const P = FP(); return new P({ type: "image", current: this.uni.planets[i]?.img || "", callback: path => { this.uni.planets[i].img = path; this.saveUni(true); } }).render(true); }
    if (a === "sel") { this.sel = id; return this.render(); }
    if (a === "add") { const nb = newBanner({ name: `Bannière ${this.list.length + 1}` }); this.list.push(nb); this.sel = nb.id; return this.touch(); }
    if (a === "rerun") { const r = await DialogV2.wait({ window: { title: `Rerun — ${b.name}`, icon: "fa-solid fa-rotate" }, classes: ["gm-app", "gm-dialog"], content: `<div class="gm-form"><label>Durée (jours) <input type="number" name="d" min="1" max="365" value="14"></label><label class="gm-check"><input type="checkbox" name="tag" checked> Étiquette « Rerun »</label></div>`,
        buttons: [{ action: "ok", label: "Rouvrir", default: true, callback: (ev, btn) => ({ d: Math.max(1, Number(btn.form.d.value) || 14), tag: btn.form.tag.checked }) }, { action: "cancel", label: "Annuler" }], rejectClose: false });
      if (!r || r === "cancel") return; const loc = t => { const z = new Date(t - new Date(t).getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 16); }; const now = Date.now();
      b.on = true; b.start = loc(now); b.end = loc(now + r.d * 864e5); b.reruns = (Number(b.reruns) || 0) + 1; if (r.tag) b.tag = "Rerun · " + (b.kind === "limited" ? "Synthèse limitée" : "Synthèse"); return this.touch(); }
    if (a === "dup") { const src = this.list.find(x => x.id === id); const nb = newBanner({ ...foundry.utils.deepClone(src), id: uid(), name: src.name + " (copie)" }); this.list.splice(this.list.indexOf(src) + 1, 0, nb); this.sel = nb.id; return this.touch(); }
    if (a === "up") { const i = this.list.findIndex(x => x.id === id); if (i > 0) [this.list[i - 1], this.list[i]] = [this.list[i], this.list[i - 1]]; return this.touch(); }
    if (a === "del") { const x = this.list.find(y => y.id === id); const ok = await DialogV2.confirm({ window: { title: "Supprimer la bannière" }, content: `<p>Supprimer « ${esc(x.name)} » ?</p>`, classes: ["gm-app", "gm-dialog"] }); if (!ok) return; this.list = this.list.filter(y => y !== x); if (this.sel === id) this.sel = this.list[0]?.id || null; return this.touch(); }
    if (a === "save") { if (!await this.saveBanners()) return; ui.notifications.info("Bannières enregistrées."); return this.render(); }
    if (a === "open") { if (!await this.saveBanners()) return; this.render(); return (await import("./warp.js")).WarpApp.open({ banner: this.sel }); }
    if (a === "pick") { const p = el.dataset.p; new (FP())({ type: "image", current: get(b, p) || "", callback: path => { foundry.utils.setProperty(b, p, path); this.touch(); } }).render(true); return; }
    if (a === "clr") { foundry.utils.setProperty(b, el.dataset.p, ""); return this.touch(); }
    if (a === "addIds") { const p = el.dataset.p; const ids = await catSearch({ title: { showcase: "Vitrine de la bannière", featured: "Objets à l'affiche", "pool.include": "Objets ajoutés à la bannière", "pool.exclude": "Objets exclus" }[p] || "Choisir dans le Catalogue", selected: get(b, p) || [] }); if (!ids) return; foundry.utils.setProperty(b, p, ids); return this.touch(); }
    if (a === "clrIds") { foundry.utils.setProperty(b, el.dataset.p, []); return this.touch(); }
    if (a === "preset") { const P = RATE_PRESETS[el.dataset.k]; if (!P) return; b.rates = { ...P.rates }; b.pity = { ...b.pity, ...P.pity }; b.g10 = { ...b.g10, ...P.g10 }; ui.notifications.info(`Préréglage « ${P.name} » appliqué (taux, garantie, minimum sur 10).`); return this.touch(); }
    if (a === "rmId") { const p = el.dataset.p; foundry.utils.setProperty(b, p, (get(b, p) || []).filter(i => i !== el.dataset.id)); return this.touch(); }
    if (a === "rDef") { b.rates = { ...DEFAULT_RATES }; return this.touch(); }
    if (a === "rNorm") { const s = rankList().reduce((t, r) => t + (Number(b.rates[r]) || 0), 0); if (s > 0) for (const r of rankList()) b.rates[r] = Math.round((Number(b.rates[r]) || 0) / s * 100 * 1000) / 1000; return this.touch(); }
    if (a === "tog") { const p = el.dataset.p, v = el.dataset.v; const set = new Set(this.arr(b, p)); set.has(v) ? set.delete(v) : set.add(v); foundry.utils.setProperty(b, p, [...set]); return this.touch(); }
    if (a === "catClr") { b.pool.cats = []; return this.touch(); }
    if (a === "tkAdd") { const ids = await catSearch({ title: "Tickets acceptés par cette bannière" }); if (!ids?.length) return; for (const id of ids) if (!(b.tickets ||= []).some(t => t.ref === id)) { const e = itemById(id); b.tickets.push({ ref: id, pulls: /[x×]\s?10\b/i.test(e?.n || "") ? 10 : 1 }); } return this.touch(); }
    if (a === "tkName") { (b.tickets ||= []).push({ ref: "", pulls: 1 }); return this.touch(); }
    if (a === "tkSug") { const id = el.dataset.v; const i = (b.tickets ||= []).findIndex(t => t.ref === id); if (i >= 0) b.tickets.splice(i, 1); else { const e = itemById(id); b.tickets.push({ ref: id, pulls: /[x×]\s?10\b/i.test(e?.n || "") ? 10 : 1 }); } return this.touch(); }
    if (a === "tkVal") { b.tickets[Number(el.dataset.i)].pulls = Number(el.dataset.v); return this.touch(); }
    if (a === "tkDel") { b.tickets.splice(Number(el.dataset.i), 1); return this.touch(); }
    if (a === "tkPick") { const ids = await catSearch({ title: "Choisir le ticket", multi: false }); if (!ids?.length) return; b.tickets[Number(el.dataset.i)].ref = ids[0]; return this.touch(); }
    if (a === "pickDir") { new (FP())({ type: "folder", current: setting("assetPath") || "", callback: async path => { await game.settings.set(MOD, "assetPath", path); this.render(); } }).render(true); return; }
    if (a === "check") { const box = this.element.querySelector(".chk"); box.innerHTML = "<p class='hint'>Vérification…</p>"; const res = await Promise.all(Object.keys(ASSETS).map(async k => { const src = asset(k); try { const r = await fetch(src, { method: "HEAD" }); return [k, r.ok]; } catch (e) { return [k, false]; } })); const ko = res.filter(x => !x[1]); box.innerHTML = ko.length ? `<p class="ko">${ko.length} fichier(s) introuvable(s) : ${ko.map(x => esc(ASSETS[x[0]])).join(", ")}</p>` : `<p class="ok">Les ${res.length} fichiers sont bien là.</p>`; return; }
  }
  async close(o) { if (this.dirty) { const ok = await DialogV2.confirm({ window: { title: "Modifications non enregistrées" }, content: "<p>Fermer sans enregistrer ?</p>", classes: ["gm-app", "gm-dialog"] }); if (!ok) return; } return super.close(o); }
}
