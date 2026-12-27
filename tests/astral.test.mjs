import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../vendor/three-bundle.js";

globalThis.Hooks = { on() {} };
const { buildAurora } = await import("../scripts/aurora.js");
const { buildMist } = await import("../scripts/mist.js");
const { buildEmbers } = await import("../scripts/embers.js");
const { kinematics } = await import("../scripts/journey.js");
const { Voyage } = await import("../scripts/voyage.js");

function scene() {
  const effects = [buildAurora(T), buildMist(T), buildEmbers(T)];
  const group = new T.Group();
  group.add(...effects.map(o => o.root));
  function draw(t, color = "#8b5cf6") {
    const { distance, speed } = kinematics(t);
    for (const o of effects) o.update(t, distance, speed, color);
  }
  return {effects, group, draw};
}

test("Les trois effets réutilisent leurs tampons et respectent le nombre d’instances", () => {
  const {effects, draw} = scene();
  const buffers = effects.flatMap(o => Object.values(o.root.geometry.attributes));
  for (const {root} of effects) {
    assert.ok(root.isMesh && !root.children.length && !Array.isArray(root.material));
    const {index, attributes} = root.geometry;
    if (index) assert.ok(index.array.every(i => i < attributes.position.count));
  }
  const mist = effects[1].root.geometry, stars = effects[2].root.geometry;
  for (let frame=44; frame<=324; frame++) {
    draw(frame / 30);
    assert.ok(mist.instanceCount >= 0 && mist.instanceCount <= 78);
    assert.ok(stars.instanceCount <= stars.attributes.spark.count);
    for (const attr of Object.values(mist.attributes)) assert.ok(attr.array.every(Number.isFinite));
  }
  const after = effects.flatMap(o => Object.values(o.root.geometry.attributes));
  buffers.forEach((attr,i) => {
    assert.equal(after[i], attr);
    assert.ok(attr.array.every(Number.isFinite));
  });
  effects.forEach(o => o.dispose());
});

test("Au freinage, le temps suffit à retrouver la même vapeur et la couleur finale remplace le leurre", () => {
  const {effects, draw} = scene();
  const mist = effects[1].root.geometry;
  const snapshot = () => Object.values(mist.attributes)
    .filter(a => a.isInstancedBufferAttribute)
    .map(a => a.array.slice(0, mist.instanceCount * a.itemSize));
  draw(7.85);
  assert.ok(mist.instanceCount > 0);
  const reference = snapshot();
  draw(2.2);
  draw(7.85);
  assert.deepEqual(snapshot(), reference);
  draw(8.7, "#48b3fc");
  draw(9.16, "#fcab19");
  for (const {root} of effects) {
    assert.ok(root.visible);
    assert.equal(root.material.uniforms.tint.value.getHex(), 0xfcab19);
  }
  assert.equal(effects[0].root.material.uniforms.seal.value, 0);
  draw(10.1);
  assert.ok(effects.every(o => !o.root.visible));
  effects.forEach(o => o.dispose());
});

test("La fermeture libère les trois géométries, les matériaux et la carte de turbulence", () => {
  const {effects, group, draw} = scene();
  draw(4.5);
  const resources = effects.flatMap(({root}) => [root.geometry,root.material]);
  resources.push(effects[1].root.material.uniforms.gust.value);
  const released = [];
  for (const r of resources) r.addEventListener("dispose", () => released.push(r));
  effects.forEach(o => o.dispose());
  assert.equal(group.children.length, 0);
  assert.equal(released.length, resources.length);
  assert.ok(resources.every(r => released.includes(r)));
});

test("Un pic de compilation isolé conserve la 3D, un ralentissement durable active le dessin", () => {
  let next;
  globalThis.requestAnimationFrame = f => { next = f; return 1; };
  globalThis.addEventListener = () => {};
  const obj = {gpu:true, draw() {}};
  const start = performance.now();
  Voyage.prototype.start.call(obj, () => {});
  for (const ms of [1400, 1470, 1800, 1817, 1834, 1934, 2034]) next(start + ms);
  assert.ok(!obj.switchToDrawing);
  next(start + 2134);
  assert.ok(obj.switchToDrawing);
});
