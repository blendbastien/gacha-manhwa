import { test } from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

globalThis.Hooks = { on() {} };
globalThis.foundry = { utils: { getRoute: p => "/forge/" + p, deepClone: structuredClone } };
globalThis.game = { settings: { get() {} }, modules: new Map() };
const { routeFor, rarest, revealProfiles, revealSounds, doorState, kinematics, DURATION } = await import("../scripts/journey.js");

test("un seul B déclenche sa comète en tirage simple et parmi les rangs supérieurs", () => {
  const b = { id: "ancien", r: "B", rar: "Très rare", dup: true, frag: { c: "stellar", n: 3 } };
  const [solo] = revealProfiles([b], null);
  assert.deepEqual(solo, { special: "B", color: "#8b5cf6", level: 1, delay: 330, duration: 1020 });
  const results = ["SSS", "E", "A", "S", "F", "D", "SS", "C", "F"].map(r => ({ r, rar: "Commun" }));
  results.splice(5, 0, b);
  const profiles = revealProfiles(results, null);
  assert.deepEqual(profiles[5], solo);
  assert.deepEqual(profiles.map(p => p.special), ["SSS", "", "A", "S", "", "B", "", "SS", "", ""]);
});

test("deux B perdent la comète mais gardent leur rareté, même si le second est converti en fragments", () => {
  const b = { id: "lame", r: "B", rar: "Très rare" };
  const repeated = revealProfiles([b, { ...b, dup: true, frag: { c: "stellar", n: 3 } }], null);
  for (const p of repeated) {
    assert.deepEqual(p, { special: "", color: "#8b5cf6", level: 1, delay: 165, duration: 710 });
    assert.deepEqual(revealSounds(p).map(c => c.key), ["rare"]);
  }
  const pair = revealProfiles([b, { id: "livre", r: "B", rar: "Artefact" }], null);
  assert.deepEqual(pair.map(p => [p.special, p.color]), [["", "#8b5cf6"], ["", "#f1f5f9"]]);
  assert.equal(revealSounds(pair[1])[0].key, "mythic");
});

test("chaque A, S, SS et SSS a sa propre durée, y compris les exemplaires répétés", () => {
  const ranks = ["A", "S", "SS", "SSS"];
  const results = ranks.flatMap(r => [{ r, rar: "Commun" }, { r, rar: "Commun", dup: true }]);
  const profiles = revealProfiles(results, null);
  const times = [[510,1310], [810,1710], [1200,2180], [1680,2840]];
  ranks.forEach((special, i) => {
    const [delay, duration] = times[i];
    assert.deepEqual(profiles[2*i], { special, level: 0, color: "#9ca3af", delay, duration });
    assert.deepEqual(profiles[2*i+1], profiles[2*i]);
  });
});

test("les cinq intensités suivent la liste et les couleurs du Catalogue, indépendamment du rang", () => {
  const rars = ["Brume", "Perle", "Écho", "Éclat", "Étoile"].map((name, i) => ({ name, color: "#184AC" + i }));
  const results = ["Brume", "Perle", " ECHO ", "Éclat", "Étoile"].map(rar => ({ r: "F", rar }));
  const profiles = revealProfiles(results, { rars });
  assert.deepEqual(profiles.map(p => p.level), [0,1,2,3,4]);
  assert.deepEqual(profiles.map(p => p.color), rars.map(r => r.color));
  assert.deepEqual(profiles.map(p => [p.delay, p.duration]), [[120,600],[165,710],[230,870],[280,960],[340,1120]]);
  assert.deepEqual(profiles.map(p => revealSounds(p)[0].key), ["reveal","rare","rare","mythic","mythic"]);
});

test("les raretés absentes ou inconnues utilisent la couleur de rang sans inventer de palier", () => {
  const db = { ranks: [{ id: "S", color: "#5ba112" }], rars: [{ name: "Unique", color: "red" }] };
  const profiles = revealProfiles([{ r: "S" }, { r: "S", rar: "Inconnue" }, { r: "S", rar: "Unique" }], db);
  for (const p of profiles) {
    assert.deepEqual(p, { special: "S", color: "#5ba112", level: 0, delay: 810, duration: 1710 });
  }
  const [custom] = revealProfiles([{ r: "X" }], null);
  assert.deepEqual(custom, { special: "", level: 0, color: "#c8ced8", delay: 120, duration: 600 });
  assert.deepEqual(revealProfiles([], db), []);
});

test("les sons d’impact et leurs préambules sont synchronisés avec les cinq révélations", async () => {
  const { localAsset } = await import("../scripts/data.js");
  const keys = {
    B: ["rare", "switch"], A: ["rare", "shimmer"], S: ["mythic", "resonance"],
    SS: ["mythic", "resonance", "switch"], SSS: ["mythic", "resonance", "shimmer"]
  };
  const profiles = revealProfiles(Object.keys(keys).map(r => ({ r, rar: "Commun" })), null);
  for (const p of profiles) {
    const cues = revealSounds(p);
    assert.deepEqual(cues.map(c => c.key), keys[p.special]);
    assert.equal(cues[0].delay, p.delay / 1000);
    for (const c of cues) {
      assert.ok(c.vol > 0 && c.vol <= 1);
      assert.ok(c.at === 0 && c.delay >= 0 && c.delay <= cues[0].delay);
      if (c.key === "resonance") assert.equal(Math.round(c.delay * 1000) + 782, p.delay);
    }
    assert.deepEqual(revealSounds(p, true), [{ ...cues[0], delay: 0 }]);
  }
  for (const key of new Set(Object.values(keys).flat())) {
    await access(new URL("../" + localAsset(key).split("gacha-manhwa/")[1], import.meta.url));
  }
});

test("le lot de plus haute rareté détermine la couleur et l’origine, même en cas de doublon", () => {
  const high = { r: "SSS", rar: "Commun", origin: "Réseau" };
  const rare = { r: "C", rar: "TRÈS RARE", origin: "Éos", dup: true };
  for (const list of [[high,rare],[rare,high]]) {
    const best = rarest(list, null);
    assert.deepEqual(best, { name: "Très Rare", color: "#8b5cf6", origin: "Éos" });
    assert.equal(routeFor({}, best.origin).kind, "planet");
  }
  assert.equal(rarest([{ r: "F" },{ r: "SS" }],null).color, "#ff8a3c");
});

test("l’ordre et les couleurs personnalisés du Catalogue sont prioritaires", () => {
  const db = { rars: [{ name: "Artefact", color: "#112233" }, { name: "Unique", color: "#445566" }] };
  assert.equal(rarest([{ r: "S", rar: "Unique" },{ r: "SS", rar: "Artefact" }],db).color,"#445566");
  assert.match(rarest([{ r: "C", rar: "inconnue" }],db).color,/^#[a-f0-9]{6}$/i);
});

test("quatre panoramas livrés et résolus avec le préfixe de Forge", async () => {
  const names = new Set();
  for (const from of ["Astropolis", "Voie astrale", "Éos", "Pyros"]) {
    const route = routeFor({ trip: { from } });
    assert.match(route.src,/^\/forge\/modules\/gacha-manhwa\/assets\/travel\//);
    names.add(route.src);
    await access(new URL("../" + route.src.split("/gacha-manhwa/")[1],import.meta.url));
  }
  assert.equal(names.size,4);
  assert.match(routeFor({planet:"p-pyros"}).src,/solar.webp$/);
  assert.match(routeFor({kind:"limited"}).src,/solar.webp$/);
  assert.match(routeFor({}).src,/galaxy.webp$/);
});

test("priorité du décor manuel, du départ et des mondes sélectionnés sur les lots", () => {
  const b = { trip: { from: "Séoul", backdrop:"galaxy" }, pool:{ worlds: ["Éos","Réseau"] } };
  assert.equal(routeFor(b,"Nova").kind,"galaxy");
  b.trip.backdrop="auto";
  assert.equal(routeFor(b,"Réseau").kind,"city");
  b.trip.from="";
  assert.equal(routeFor(b,"Réseau").kind,"galaxy");
  assert.equal(routeFor(b,"Nova").kind,"planet");
  assert.equal(routeFor({pool:{worlds:"Éos, Nova"}},"Nova").kind,"city");
  assert.equal(routeFor({ trip:{ backdrop:"custom",background:"worlds/ciel.webp" } }).src,"/forge/worlds/ciel.webp");
  assert.equal(routeFor({ trip:{ backdrop:"custom",background:" " } },"Nova").kind,"city");
});

test("la rame ralentit, se centre à huit secondes et ne repart plus pendant l’ouverture", () => {
  let prev = kinematics(5.7);
  for (let i=571;i<=1080;i++) {
    const t=i/100, k=kinematics(t);
    assert.ok(k.remaining<=prev.remaining && k.speed<=prev.speed && k.distance>=prev.distance);
    assert.ok(Math.abs((k.distance-prev.distance)*100-(prev.speed+k.speed)*.5)<1e-8);
    if (t>=8) assert.equal(k.remaining+k.speed,0);
    if (t<8) assert.equal(doorState(t).light,0);
    if (t<=9.15) assert.equal(doorState(t).open,0);
    if (t>9.15) assert.equal(doorState(t).light,1);
    prev=k;
  }
  assert.equal(doorState(10.38).open,1);
  assert.equal(doorState(DURATION,true).open,1);
  assert.ok(doorState(DURATION,true).zoom<1.2);
});

test("la piste du voyage couvre exactement le trajet et le franchissement des portes", async () => {
  const { localAsset } = await import("../scripts/data.js");
  const file = await readFile(new URL("../"+localAsset("express").split("gacha-manhwa/")[1],import.meta.url));
  const rate = file.readUInt32LE(file.indexOf("vorbis")+11);
  const frames = file.readBigUInt64LE(file.lastIndexOf("OggS")+6);
  assert.ok(Math.abs(Number(frames)/rate-DURATION)<.001);
});
