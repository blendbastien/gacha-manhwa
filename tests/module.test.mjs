import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

const settings = new Map(), values = new Map(), hooks = new Map(), apps = new Map();
const key = (m, k) => m + "." + k;
const collect = map => Object.assign(map, {
  filter: fn => [...map.values()].filter(fn), find: fn => [...map.values()].find(fn)
});
globalThis.Hooks = {
  on(name, fn) { if (!hooks.has(name)) hooks.set(name, []); hooks.get(name).push(fn); },
  once(name, fn) { this.on(name, fn); },
  async emit(name, ...args) { for (const fn of hooks.get(name) || []) await fn(...args); }
};
let pulls = 0, id = 0;
const gm = { id: "g", name: "MJ", isGM: true, active: true };
const player = { id: "p", name: "Joueur", isGM: false, active: true };
const actor = { id: "a", type: "character", name: "Élyas", items: collect(new Map()), hasPlayerOwner: true,
  system: { resources: { gold: 2500 } }, testUserPermission: () => true };
const items = Array.from({ length: 15000 }, (_, i) => ({ id: "x" + i, rang: "E", t: "item", cat: "B", n: "Objet " + i }));
const cat = { active: true, api: {
  dbKey: () => 1, getDB: () => { pulls++; return { items }; },
  blockList: () => [{ id: "choix", ids: ["x14999","x1252","x14999"] }]
} };
const modules = new Map([["gacha-manhwa", {}], ["last-horizon-catalogue", cat]]);
globalThis.game = {
  modules, user: gm, actors: collect(new Map([["a",actor]])), users: collect(new Map([["g",gm],["p",player]])),
  socket: { on() {} },
  settings: {
    storage: new Map(), settings,
    register(m,k,r) { settings.set(key(m,k),r); if (!values.has(key(m,k))) values.set(key(m,k),r.default); },
    registerMenu() {},
    get: (m,k) => values.get(key(m,k)),
    set: async (m,k,v) => { values.set(key(m,k), v); await Hooks.emit("updateSetting", { key: key(m,k) }); }
  }
};
game.users.activeGM = gm;
globalThis.document = { addEventListener(type) { assert.notEqual(type,"pointermove"); }, body: { classList: { contains: () => false } } };
globalThis.foundry = { applications: { api: { ApplicationV2: class {} }, instances: apps }, utils: {
  deepClone: structuredClone, escapeHTML: String, getRoute: p => "/" + p, randomID: () => String(++id),
  mergeObject: (base, over) => structuredClone({ ...base, ...over })
} };
globalThis.ui = { notifications: { warn() {} } };
globalThis.fetch = () => { throw new Error("Un média a été chargé au démarrage"); };
await import("../scripts/main.js");
const { MOD,CAT,newBanner,banners,poolOf,catDB } = await import("../scripts/data.js");
const { WarpApp, showcaseOf } = await import("../scripts/warp.js");
const { EditorApp } = await import("../scripts/editor.js");
const original = newBanner({ id:"historic",name:"Bannière du MJ",legacyField:"préservé" });
values.set(MOD + ".banners", [original]);
values.set(MOD + ".migV", 130);
values.set(MOD + ".assetPath", "");
await Hooks.emit("init");
await Hooks.emit("ready");

test("v1.27, les bannières existantes ne sont pas remplacées si le marqueur d’initialisation manque", () => {
  assert.deepEqual(banners(), [original]);
  assert.equal(pulls, 0);
  assert.equal(values.get(MOD + ".sceneMode"), "express");
  assert.equal(settings.get(MOD + ".watch").scope, "user");
  for (const name of ["open","editor","shop","history","demo","pull","resetLimits","catalogueUsers","setCatalogueUsers","assetPath"]) {
    assert.equal(typeof modules.get(MOD).api[name], "function");
  }
});

test("l’éditeur refuse les joueurs et détecte une édition concurrente", async () => {
  game.user = player;
  assert.equal(modules.get(MOD).api.editor(), null);
  game.user = gm;
  const editor = new EditorApp();
  editor.list[0].tickets.push({ref:"ticket", pulls:1});
  assert.equal(original.tickets.length, 0);
  editor.dirty = true;
  await game.settings.set(MOD, "banners", [{ ...original, name: "Autre MJ" }]);
  assert.equal(await editor.saveBanners(), false);
  assert.equal(banners()[0].name,"Autre MJ");
  await game.settings.set(MOD, "banners", [original]);
});

test("blocs supprimés, exclusions et ajouts directs ne rouvrent pas le catalogue entier", () => {
  const b = newBanner();
  b.pool.blocks = ["supprimé"];
  assert.equal(poolOf(b).E.length,0);
  b.pool.blocks = ["choix"];
  b.pool.include = ["x12","x1252"];
  b.pool.exclude = ["x1252"];
  assert.deepEqual(poolOf(b).E.map(e => e.id), ["x12", "x14999"]);
});

test("15 000 lots, six aperçus et une seule lecture pour une même révision", async () => {
  const app = new WarpApp();
  const html = await app._renderHTML();
  assert.equal((html.match(/data-a="prize"/g) || []).length,6);
  assert.match(html,/data-a="pull" data-n="10"[^>]+disabled/);
  assert.doesNotMatch(html,/<video|<canvas/);
  const old = pulls;
  await Hooks.emit("updateSetting",{ key: CAT + ".shopLog" });
  await app._renderHTML();
  assert.equal(pulls, old);
  await Hooks.emit("updateSetting",{ key: CAT + ".delta" });
  catDB();
  assert.equal(pulls, old + 1);
});

test("une vitrine ne promet ni objet exclu ni rang impossible", () => {
  const b = newBanner({showcase:["x1","x2"]});
  b.pool.exclude = ["x1"];
  assert.deepEqual(showcaseOf(b).map(e => e.id),["x2"]);
  b.rates.E = 0;
  assert.deepEqual(showcaseOf(b),[]);
});

test("manifestes et fichiers d’interface présents pour Foundry 13", async () => {
  const m = JSON.parse(await readFile(new URL("../module.json",import.meta.url)));
  assert.equal(m.id,MOD);
  assert.equal(m.compatibility.verified,"13");
  assert.equal(m.download, m.url + "/releases/download/v" + m.version + "/" + MOD + ".zip");
  assert.equal(m.manifest, m.url + "/releases/latest/download/module.json");
  for (const path of [...m.styles, ...m.esmodules, ...["createur","souverain"].flatMap(n => ["","-mini"].map(k => "assets/" + n + k + ".webp"))]) {
    await access(new URL("../" + path, import.meta.url));
  }
});

test("Express visible en mouvements réduits et aperçu indépendant du tirage payé", async () => {
  const { Scene, demoShow } = await import("../scripts/scene.js");
  const saved = globalThis.window;
  const before = pulls;
  try {
    globalThis.window = { matchMedia: () => ({ matches: true }) };
    const show = demoShow("SSS", null, { sampleCatalogue: false });
    assert.equal(show.results.length, 10);
    assert.ok(show.results.every(x => x.pic.startsWith("/modules/" + MOD + "/assets/lots/")));
    const preview = new Scene(show);
    assert.equal(preview.mode, "express");
    assert.equal(preview.reduced, true);
    assert.equal(pulls, before);
    values.set(MOD + ".sceneMode", "instant");
    assert.equal(new Scene(show).mode, "instant");
    assert.equal(new Scene(show, { mode: "express" }).mode, "express");
    assert.equal(new Scene({ ...show, pid: "paid" }, { mode: "express" }).mode, "instant");
  } finally {
    globalThis.window = saved;
    values.set(MOD + ".sceneMode", "express");
  }
});

test("L’aperçu joueur présente les cinq effets et l’essai MJ isole un rang et une rareté", async () => {
  const { travelDemo } = await import("../scripts/scene.js");
  const before = pulls;
  const show = travelDemo();
  assert.equal(show.n, 10);
  assert.equal(show.results.length, show.n);
  assert.equal(show.results.filter(x => x.r === "B").length, 1);
  assert.deepEqual(show.results.slice(-5).map(x => x.r), ["B","A","S","SS","SSS"]);
  assert.equal(show.results.find(x => x.dup).frag.n, show.gain.stellar);
  for (const rank of ["C","B","A","S","SS","SSS"]) {
    const solo = travelDemo({ rank, rarity:"Codex", direct:true });
    assert.ok(solo.direct && solo.pid === "demo" && solo.n === 1);
    assert.equal(solo.results.length, 1);
    assert.equal(solo.results[0].r, rank);
    assert.equal(solo.results[0].rar, "Codex");
    assert.equal(solo.gain.stellar, 0);
    await access(new URL("../" + solo.results[0].pic.split("/" + MOD + "/")[1], import.meta.url));
  }
  assert.equal(pulls, before);
});

test("Les illustrations locales respectent les images personnalisées, les cosmétiques et les chemins Foundry", async () => {
  const { itemPic, ticketImg, TICKETS, img } = await import("../scripts/data.js");
  assert.equal(itemPic({ id: "VH-0044" }), "/modules/gacha-manhwa/assets/lots/legend-0.webp");
  assert.equal(itemPic({ id: "VH-0044", img: "mon-monde/voile.webp" }), "/mon-monde/voile.webp");
  assert.equal(itemPic({ virtual: true, cosm: { img: "mon-monde/test.webp" } }), "/mon-monde/test.webp");
  assert.equal(itemPic({ virtual: true, cosm: true, ccss: "red" }), "");
  for (const [id, suffix] of [["gm-orbis", "standard"], ["gm-orbis-p", "premium"]]) {
    const file = "modules/gacha-manhwa/assets/ticket-" + suffix + ".webp";
    assert.equal(ticketImg(TICKETS[id]), file);
    assert.equal(itemPic(TICKETS[id]), "/" + file);
    assert.equal(img(TICKETS[id].imgKey), file);
    await access(new URL("../assets/ticket-" + suffix + ".webp", import.meta.url));
  }
  await access(new URL("../assets/meridien.webp", import.meta.url));
});

test("Les onze bruitages et l’ambiance sont intégrés au module même sans pack externe", async () => {
  const { SFX, asset } = await import("../scripts/data.js");
  const sources = [...new Set(Object.values(SFX))];
  assert.equal(sources.length, 11);
  for (const key of [...sources, "meridien"]) {
    assert.ok(asset(key).startsWith("modules/gacha-manhwa/assets/"));
    const audio = await readFile(new URL("../" + asset(key).slice(("modules/" + MOD + "/").length), import.meta.url));
    assert.equal(audio.toString("ascii", 0, 4), "OggS");
  }
  assert.equal(asset("pay"), asset("coin"));
  assert.equal(asset("vBeam"), "");
});

test("Les clics ne multiplient pas les écouteurs ni les téléchargements de la même source", async () => {
  const { bindSounds, load, Voice } = await import("../scripts/audio.js");
  let clicks = 0, gets = 0, decodes = 0;
  const target = { addEventListener(type) { if (type === "click") clicks++; } };
  bindSounds(target); bindSounds(target);
  assert.equal(clicks, 1);
  const oldWindow = globalThis.window, oldFetch = globalThis.fetch;
  try {
    globalThis.window = { AudioContext: class {
      createGain() { return { gain: {}, connect() {} }; }
      async decodeAudioData() { decodes++; return { duration: .6 }; }
    } };
    globalThis.fetch = async url => {
      gets++;
      assert.equal(url, "/modules/gacha-manhwa/assets/sfx/coin.ogg");
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
    };
    values.set(MOD + ".muted", true);
    assert.equal(await new Voice().play("express"), null);
    assert.equal(gets, 0);
    values.set(MOD + ".muted", false);
    const [a, b] = await Promise.all([load("pay"), load("coin")]);
    assert.ok(a);
    assert.equal(a, b);
    assert.equal(gets, 1);
    assert.equal(decodes, 1);
  } finally {
    globalThis.window = oldWindow;
    globalThis.fetch = oldFetch;
    values.set(MOD + ".muted", false);
  }
});
