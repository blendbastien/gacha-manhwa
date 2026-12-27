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
export const RARITIES = [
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

// Les durées sont en millisecondes. L'impact intervient entre la silhouette
// et la découverte du nom. Seul B dépend du nombre d’objets de ce rang.
const STAGES = [[120,600],[165,710],[230,870],[280,960],[340,1120]];
const SIGNATURES = { B:[330,1020], A:[510,1310], S:[810,1710], SS:[1200,2180], SSS:[1680,2840] };

export function revealProfiles(results, db = catDB()) {
  const scale = db?.rars?.length ? db.rars : RARITIES;
  const singleB = results.filter(x => x.r === "B").length === 1;
  return results.map(x => {
    const index = scale.findIndex(r => clean(r.name) === clean(x.rar));
    const level = index < 0 ? 0 : Math.floor(4 * index / Math.max(1,scale.length-1));
    const special = Object.hasOwn(SIGNATURES,x.r) && (x.r !== "B" || singleB) ? x.r : "";
    const [delay,duration] = special ? SIGNATURES[special] : STAGES[level];
    const { color } = rarest([x],db);
    return { level, color, special, delay, duration };
  });
}

// Un souffle de verre précède les rangs élevés. Toutes les pistes sont
// raccrochées à la même horloge et annulées dès que l’on passe au lot suivant.
export function revealSounds({ level, special, delay }, reduced = false) {
  const hit = reduced ? 0 : delay/1000;
  const climax = ["S","SS","SSS"].includes(special);
  const channel = climax || level>=3 ? "mythic" : special || level>=1 ? "rare" : "reveal";
  const cues = [{ key:channel, delay:hit, at:0, vol:climax ? .76 : .85 }];
  if (!reduced && special) {
    if (climax) {
      cues.push({key:"resonance",delay:Math.max(0,hit-.782),at:0,vol:special==="SSS" ? .93 : .69});
      if (special==="SS") cues.push({key:"switch",delay:.21,at:0,vol:.61});
      if (special==="SSS") cues.push({key:"shimmer",delay:.02,at:0,vol:.72});
    } else cues.push({key:special==="B"?"switch":"shimmer",delay:0,at:0,vol:.58});
  }
  return cues;
}

// Les rails défilent en coordonnées locales du train. Le mouvement est continu
// entre le passage à vitesse de croisière et le freinage jusqu'au quai.
export function kinematics(t) {
  const v = 74, brake = 5.7, stop = 8;
  const left = 1 - ramp(t, brake, stop);
  const remaining = v * ((stop - brake) * left * left * .5 + Math.max(0, brake - t));
  return { speed: v * left, distance: v * (brake + stop) * .5 - remaining, remaining };
}
