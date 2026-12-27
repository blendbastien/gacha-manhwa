import { test } from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

globalThis.Hooks = { on() {} };
globalThis.foundry = { utils: { getRoute: p => "/forge/" + p, deepClone: structuredClone } };
globalThis.game = { settings: { get() {} }, modules: new Map() };
const { routeFor, rarest, doorState, kinematics, DURATION } = await import("../scripts/journey.js");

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
