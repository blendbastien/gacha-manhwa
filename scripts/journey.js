/* Le même itinéraire alimente Édition, la démonstration et la synthèse. */
import { absUrl, MOD, catDB, RANK_COLORS, RANKS } from "./data.js";
import { lookFor } from "./universe.js";

export const DURATION = 10.8;
export function ramp(t, a, b) { return Math.min(1, Math.max(0, (t - a) / (b - a))); }
export function ease(t, a, b) {
  const x = ramp(t, a, b);
  return x * x * (3 - 2 * x);
}

export function doorState(t, soft = false) {
  const open = ease(t, 9.15, 10.38);
  const u = ramp(t, 8.25, 10.8);
  return {
    zoom: 1 + (soft ? .08 : .25) * ease(t, 8.25, 9.66) + (soft ? .04 : 2.85) * u ** 6,
    open, light: ease(t, 8.10, 9.02)
  };
}

const clean = str => String(str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const scenery = ["planet", "galaxy", "city"];
export function routeFor(b = {}, itemOrigin = "") {
  const trip = b.trip || {};
  const { planet, galaxy, skin } = lookFor(b);
  const worlds = b.pool?.worlds;
  const list = (Array.isArray(worlds) ? worlds : String(worlds || "").split(",")).map(s => String(s).trim()).filter(Boolean);
  const world = list.find(s => clean(s) === clean(itemOrigin)) || list[0];
  const originName = String(trip.from || "").trim() || world || (!b.planet && !trip.to && itemOrigin);
  const from = originName || (b.planet && trip.galaxy !== false && galaxy?.name) || "Orbis Astra";
  const to = String(trip.to || (b.planet && planet?.name) || b.name || "Méridien");
  const selected = trip.backdrop;
  const custom = selected === "custom" && String(trip.background || "").trim();
  let kind = custom ? "custom" : scenery.includes(selected) ? selected : "";
  const origin = clean(originName || trip.to);
  if (!kind) {
    if (/astropolis|ville|cite|metropole|urbain|capitale|millionbell|castleblack|orion|arcway|whiteharp|district|station|seoul|tokyo|paris|lyon|new york|^nova$|nova astra|city|academie|inertia|clockwork/.test(origin)) kind = "city";
    else if (/galax|nebuleuse|constellation|cosmos|voie |astral|abime|espace|univers|andromed|triangulum|reseau/.test(origin)) kind = "galaxy";
    else if (/planete|eos|terre|lune|soleil|monde|glacia|aurum|pyros|solheim|cordelia|eryndor|holstein|hyperion|sigma/.test(origin) || b.planet) kind = "planet";
    else if (origin) {
      // Un nom libre reste associé au même décor à chaque tirage.
      let h = 0;
      for (const c of origin) h = (Math.imul(h, 31) + c.codePointAt(0)) >>> 0;
      kind = scenery[h % scenery.length];
    } else kind = b.kind === "limited" ? "planet" : "galaxy";
  }
  const warm = (b.planet && (planet?.kind === 2 || ["aurum","desert"].includes(planet?.preset))) ||
    /solaire|soleil|pyros|vulcan|aurum|hyperion|sigma/.test(origin) || (!b.planet && !origin && b.kind === "limited");
  const plate = kind === "planet" && warm ? "solar" : kind;
  const src = absUrl(custom || `modules/${MOD}/assets/travel/${plate}.webp`);
  return { kind, src, from, to, skin, planet, galaxy };
}

// Les raretés du Catalogue et les rangs de la bannière sont deux échelles indépendantes.
const RARITIES = [
  ["Ordinaire","#6b7280"], ["Commun","#9ca3af"], ["Commun+","#22c55e"], ["Peu Commun","#3b82f6"],
  ["Rare","#06b6d4"], ["Très Rare","#8b5cf6"], ["Épique","#ec4899"], ["Légendaire","#f59e0b"],
  ["Mythique","#ef4444"], ["Proto","#f0abfc"], ["Codex","#fde68a"], ["Nihil","#cbd5f5"],
  ["Oméga","#ff6b6b"], ["Artefact","#f1f5f9"]
].map(([name, color]) => ({ name, color }));
const validColor = color => /^#[0-9a-f]{6}$/i.test(color);
export function rarest(results, db = catDB()) {
  const rars = db?.rars?.length ? db.rars : RARITIES;
  const ranks = db?.ranks?.length ? db.ranks : RANKS.map(id => ({ id, color: RANK_COLORS[id] }));
  let top = -1, high = -1, source, fallback;
  for (const item of results) {
    const ri = rars.findIndex(r => clean(r.name) === clean(item.rar));
    const level = ranks.findIndex(r => r.id === item.r);
    if (ri > top) { top = ri; source = item; }
    if (level > high) { high = level; fallback = item; }
  }
  const best = rars[top], rank = ranks[high];
  const color = [best?.color, rank?.color, RANK_COLORS[rank?.id]].find(validColor) || "#c8ced8";
  return { color, name: best?.name || rank?.id || "", origin: (source || fallback)?.origin || "" };
}

// Les rails défilent en coordonnées locales du train. Le mouvement est continu
// entre le passage à vitesse de croisière et le freinage jusqu'au quai.
export function kinematics(t) {
  const v = 74, brake = 5.7, stop = 8;
  const left = 1 - ramp(t, brake, stop);
  const remaining = v * ((stop - brake) * left * left * .5 + Math.max(0, brake - t));
  return { speed: v * left, distance: v * (brake + stop) * .5 - remaining, remaining };
}
