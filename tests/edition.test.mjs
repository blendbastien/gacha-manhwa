import { test } from "node:test";
import assert from "node:assert/strict";

const settings = new Map(), writes = [];
let id = 0, choice = "back";
globalThis.Hooks = { on() {}, once() {} };
globalThis.document = { addEventListener() {} };
globalThis.ui = { notifications: { info() {}, warn() {} } };
globalThis.game = {
  user: { isGM: true }, users: [], modules: new Map(),
  settings: {
    get: (m, k) => settings.get(k),
    async set(m, k, v) {
      // La copie locale des réglages n'est actualisée qu'après la réponse du serveur.
      await Promise.resolve();
      settings.set(k, structuredClone(v));
      writes.push(k);
    }
  }
};
globalThis.foundry = {
  applications: { api: {
    ApplicationV2: class {
      element = { querySelectorAll: () => [], querySelector: () => null };
      render() { this.rendered = true; }
      close() { this.rendered = false; }
    },
    DialogV2: { wait: async () => choice }
  }, instances: new Map() },
  utils: {
    deepClone: structuredClone, escapeHTML: s => String(s).replaceAll("<", "&lt;"),
    getRoute: s => "/" + s, randomID: () => String(++id),
    mergeObject: (base, over) => structuredClone({ ...base, ...over }),
    getProperty: (obj, path) => path.split(".").reduce((o, k) => o?.[k], obj),
    setProperty(obj, path, value) {
      const keys = path.split("."), last = keys.pop();
      for (const k of keys) obj = obj[k] ??= {};
      obj[last] = value;
    }
  }
};

const { newBanner } = await import("../scripts/data.js");
const { EditorApp } = await import("../scripts/editor.js");
const { routeFor } = await import("../scripts/journey.js");

const start = () => {
  settings.clear();
  writes.length = 0;
  settings.set("banners", [
    newBanner({ id: "ancien", name: "Ancienne", trip: { on: false, extra: "conserver" }, legacy: 1 }),
    newBanner({ id: "autre", name: "Autre" })
  ]);
  const app = new EditorApp();
  app.render();
  return app;
};

test("Édition garde les champs historiques et les décors dans le brouillon de chaque bannière", async () => {
  const app = start();
  assert.equal(EditorApp.DEFAULT_OPTIONS.window.title, "Édition");
  await app.act("tab", { dataset: { t: "voyage" } });
  assert.match(await app._renderHTML(), /Essai gratuit/);
  await app.edit({ type: "text", dataset: { p: "trip.from" }, value: "Séoul" }, "input");
  assert.equal(routeFor(app.b).kind, "city");
  await app.act("backdrop", { dataset: { v: "custom" } });
  await app.edit({ type: "text", closest: () => ({ querySelector: () => ({}) }), dataset: { p: "trip.background" }, value: "worlds/sky.webp" }, "input");
  assert.equal(routeFor(app.b).src, "/worlds/sky.webp");
  await app.select("autre");
  assert.equal(app.b.trip, undefined);
  assert.deepEqual(writes, []);
  await app.select("ancien");
  assert.equal(app.b.trip.on, false);
  assert.equal(app.b.trip.extra, "conserver");
  assert.equal(await app.saveBanners(), true);
  assert.equal(settings.get("banners")[0].legacy, 1);
  assert.equal(settings.get("banners")[0].trip.background, "worlds/sky.webp");
  assert.deepEqual(writes, ["banners"]);
  await app._onClose();
});

test("l’enregistrement simultané n’envoie qu’une copie et conserve les nouvelles modifications", async () => {
  const app = start();
  app.b.name = "À enregistrer";
  app.touch(false);
  const a = app.saveBanners(), b = app.saveBanners();
  app.b.name = "Encore en saisie";
  app.touch(false);
  assert.deepEqual(await Promise.all([a,b]), [false,false]);
  assert.deepEqual(writes, ["banners"]);
  assert.equal(app.dirty, true);
  assert.equal(settings.get("banners")[0].name, "À enregistrer");
  choice = "back";
  await app.close();
  assert.equal(app.rendered, true);
  choice = "save";
  await app.close();
  assert.equal(app.rendered, false);
  assert.equal(settings.get("banners")[0].name, "Encore en saisie");
});

test("abandonner les bannières conserve les réglages communs et la dernière saisie de l’univers", async () => {
  const app = start();
  app.b.name = "Modifiée";
  app.touch(false);
  await app.act("tab", { dataset: { t: "univ" } });
  await app._renderHTML();
  await app.edit({ dataset: { u: "p.0.name" }, type: "text", value: "Nouveau nom" }, "input");
  const fragment = (key, value) => app.edit({ dataset: { gn: key }, type: "text", value }, "change");
  await Promise.all([fragment("astral", "Or"), fragment("stellar", "Argent")]);
  choice = "discard";
  await app.close();
  assert.equal(settings.get("banners")[0].name, "Ancienne");
  assert.equal(settings.get("universe").planets[0].name, "Nouveau nom");
  assert.deepEqual(settings.get("fragNames"), { stellar: "Argent", astral: "Or" });
  assert.equal(writes.filter(k => k === "universe").length, 1);
});

test("les poids normalisés gardent les faibles probabilités et ne changent pas les garanties", async () => {
  const app = start();
  const pity = structuredClone(app.b.pity);
  app.b.rates.SSS = .00135;
  app.b.rates.E = 14.23456;
  await app.act("rNorm", { dataset: {} });
  assert.ok(app.b.rates.SSS > .001);
  assert.ok(Math.abs(Object.values(app.b.rates).reduce((a,b) => a+b, 0) - 100) < 1e-10);
  assert.deepEqual(app.b.pity, pity);
  assert.deepEqual(writes, []);
});
