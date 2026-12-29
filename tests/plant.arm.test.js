// Рука у воротах цеху мехатроніки: модель у межах бюджету, кивок – лише коли гравець постояв і рушив.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildArm, createGateArm, createNod, nodAt, CYCLE, NEAR, TURN } from '../src/plant/shops/line/gatearm.js';

const tris = g => g.attributes.position.count / 3, DT = 1 / 60;
/** Їхати s секунд зі швидкістю v від точки x; повертає найбільший нахил */
const drive = (n, p, v, s, d = 20) => { let top = 0; for (let i = 0; i < s * 60; i++) { p.x += v * DT; top = Math.max(top, n.step(DT, p.x, 0, d)); } return top; };

test('дві сітки, разом до 3 тисяч трикутників, вершини справні', () => {
  const g = buildArm(); assert.ok(tris(g.stand) + tris(g.head) <= 3000, `${tris(g.stand)} + ${tris(g.head)}`);
  for (const k of ['stand', 'head']) { for (const a of ['position', 'normal', 'color', 'glow']) assert.ok(g[k].attributes[a].array.every(Number.isFinite), `${k} ${a}`); const n = g[k].attributes.normal; for (let i = 0; i < n.count; i += 5) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, k); assert.ok(g[k].attributes.glow.array.every(v => v >= 0 && v <= 0.25)); }
  const b = g.stand.boundingBox; assert.ok(Math.abs(b.min.y) < 1e-6, 'стоїть на підлозі'); assert.ok(Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z) < 0.7, 'основа кругла, повертається на місці'); assert.ok(g.head.boundingBox.min.z < -1.8, 'голова дивиться в −Z');
});
test('кивок – два нахили, другий слабший, між кивками рука нерухома', () => {
  const y = Array.from({ length: 340 }, (_, i) => nodAt(i / 100)), tops = y.filter((v, i) => v > 0.1 && v >= (y[i - 1] ?? 0) && v > (y[i + 1] ?? 0)); assert.equal(tops.length, 2); assert.ok(tops[0] > 0.99 && tops[1] < 0.8 && tops[1] > 0.6); assert.equal(nodAt(0), 0); assert.equal(nodAt(CYCLE - 0.1), 0); assert.ok(y.every((v, i) => !i || Math.abs(v - y[i - 1]) < 0.05), 'без стрибків');
});
test('киває, коли гравець постояв і рушив; коли стоїть, проїжджає повз або далеко – ні', () => {
  const n = createNod(), p = { x: 0 }; assert.equal(drive(n, p, 5, 6), 0, 'проїзд без зупинки'); assert.equal(drive(n, p, 0, 5), 0, 'стоїть'); assert.equal(drive(n, p, 0.3, 1.3), 0, 'ледь зрушив'); assert.ok(drive(n, p, 3, 3) > 0.95, 'від\'їжджає');
  drive(n, p, 0, 4); assert.ok(!n.on, 'зупинився – перестав'); assert.ok(drive(n, p, 3, 3) > 0.95, 'рушив знову'); assert.equal(drive(n, p, 3, 1, NEAR + 1), 0); assert.ok(!n.on, 'далеко');
  drive(n, p, 0, 3); p.x += 500; assert.equal(drive(n, p, 0, 2), 0, 'машину переставили'); assert.ok(!n.on);
});
test('createGateArm: 0 – не малюється, 1 – стоїть, дивиться на вантажівку й киває вниз; далеко не малюється', () => {
  const a = createGateArm(), o = a.object3D, [stand, head] = o.children[0].children; let meshes = 0; o.traverse(m => { meshes += m.isMesh ? 1 : 0; }); assert.equal(meshes, 2); assert.equal(o.visible, false); a.update(DT, { x: 0, z: -10 }); assert.equal(o.visible, false);
  assert.equal(a.set(true), true); assert.equal(a.set(1), false); assert.equal(a.stage, 1); for (let i = 0; i < 300; i++) a.update(DT, { x: 6, z: -12 }); assert.ok(Math.abs(o.children[0].rotation.y + Math.atan2(6, 12)) < 0.02, 'поворот до вантажівки'); assert.equal(head.rotation.x + 0, 0);
  let low = 0; for (let i = 0; i < 180; i++) { a.update(DT, { x: 6 + i * 0.05, z: -12 }); low = Math.min(low, head.rotation.x); assert.ok(Math.abs(o.children[0].rotation.y) <= TURN); } assert.ok(low < -0.4, 'нахил ' + low);
  a.update(DT, { x: 0, z: -400 }); assert.equal(o.visible, false); a.update(DT, { x: 0, z: -20 }); assert.equal(o.visible, true); a.set(0); assert.equal(o.visible, false); assert.ok(stand.geometry); a.dispose();
});
