// Споруди з Blender на карті: стоять на землі, далеко від смуг, написи лягають в атлас, зупинки розписом назустріч, майданчик «Галушки» рівний.
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync } from 'node:fs';
import { createLayout } from '../src/world/layout.js'; import { createTerrain } from '../src/world/terrain.js'; import { buildRoadGeometries } from '../src/world/roadMesh.js';
import { cellKey, cellSize, packLabels, temperature } from '../src/world/labels.js';
const R = createLayout('east').roads, T = createTerrain(R), dir = new URL('../src/world/landmarks/', import.meta.url), mods = new Map();
for (const id of new Set(R.map.places.filter(p => p.at && !p.own).map(p => p.id))) if (existsSync(new URL(id + '.js', dir))) mods.set(id, await import(new URL(id + '.js', dir)));
const PACKED = ['kharkiv_stele', 'poltava_panel', 'berestyn_stele', 'tsarychanka_stele', 'petrykivka_arch', 'cossack_cross', 'dnipro_circus', 'grain_elevator', 'poltava_halushka'], placed = R.map.places.filter(p => PACKED.includes(p.id));
const frame = p => { const [x, z] = p.at, h = Math.atan2(x - p.face[0], z - p.face[1]), c = Math.cos(h), s = Math.sin(h); return (a, b) => [x + c * a + s * b, z - s * a + c * b]; };

test('усі нові споруди на місцях: стели на обох в\'їздах, хрест, цирк, елеватори, «Галушка»', () => {
  const n = id => placed.filter(p => p.id === id).length; for (const id of PACKED) assert.ok(mods.has(id), id); for (const id of ['kharkiv_stele', 'poltava_panel', 'berestyn_stele', 'tsarychanka_stele', 'grain_elevator']) assert.equal(n(id), 2, id); for (const id of ['petrykivka_arch', 'cossack_cross', 'dnipro_circus', 'poltava_halushka']) assert.equal(n(id), 1, id);
});
// шатро й курган круглі: кути прямокутника не рахуємо
test('під цоколем немає щілин, і земля не засипає споруду', () => {
  for (const p of placed) { const g = mods.get(p.id).build('hi'), W = frame(p), y = T.heightAt(...p.at); g.computeBoundingBox(); const b = g.boundingBox; let lo = 1e9, hi = -1e9; for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) { if (/circus|cross/.test(p.id) && Math.hypot(i - 5, j - 5) > 5) continue; const d = T.heightAt(...W(b.min.x + (b.max.x - b.min.x) * i / 10, b.min.z + (b.max.z - b.min.z) * j / 10)) - y; lo = Math.min(lo, d); hi = Math.max(hi, d); } assert.ok(lo > b.min.y - 0.02 && hi < 0.35, `${p.id} ${p.at}: земля ${lo.toFixed(2)}…${hi.toFixed(2)}, низ моделі ${b.min.y.toFixed(2)}`); }
});
test('споруда не ближче 12 м до осі, на майбутніх 2 + 2 смугах – 14 м; бічні дороги вільні', () => {
  for (const p of placed) for (const q of mods.get(p.id).solids()) { const W = frame(p), r = Math.hypot(q.hw, q.hl); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = Math.cos(q.a), s = Math.sin(q.a), [x, z] = W(q.x + c * a * q.hw + s * b * q.hl, q.z - s * a * q.hw + c * b * q.hl), n = R.nearestRing(x, z, 60); assert.ok(!n || n.dist >= (R.widen(n.s) ? 14 : 12) - 0.01, `${p.id}: ${n?.dist.toFixed(1)} м`); for (const f of R.sides) { const { u, b: e } = R.local(f, x, z); assert.ok(e < 0 || e > f.len + 1 || Math.abs(u) > 6.2, `${p.id} на дорозі ${f.id}`); } } assert.ok(r > 0); }
});
test('стела дивиться на того, хто під\'їжджає: до лицьового боку повернуто не більш як на 35°', () => {
  for (const p of placed.filter(q => /stele|panel/.test(q.id))) { const n = { ...R.nearestRing(...p.at, 60) }, d = Math.sign(n.lat), e = R.at(n.s - d * 60, 1.9 * d, {}), h = Math.atan2(p.at[0] - p.face[0], p.at[1] - p.face[1]), nx = -Math.sin(h), nz = -Math.cos(h), vx = e.x - p.at[0], vz = e.z - p.at[1]; assert.ok((nx * vx + nz * vz) / Math.hypot(vx, vz) > Math.cos(35 * Math.PI / 180), p.id); }
});
test('написи: усі влазять в атлас, однаковий текст – одна клітинка, клітинки не перетинаються', () => {
  const all = placed.flatMap(p => mods.get(p.id).INFO.labels), { cells, H } = packLabels(all), c = [...cells.values()]; assert.ok(all.length >= 14 && H <= 1024, `${all.length} написів, ${H} пікселів`); assert.equal(cells.size, new Set(all.map(cellKey)).size); assert.ok(cells.size < all.length);
  for (const a of c) { assert.ok(a.x > 0 && a.x + a.w < 1024 && a.y + a.h < H); for (const b of c) assert.ok(a === b || a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y); } assert.deepEqual(cellSize({ w: 6, h: 1.5 }), [512, 128]);
});
test('температура на табло: улітку вдень тепло, вночі прохолодніше, у сніг мороз', () => {
  assert.equal(temperature('clear', 15), '+28'); assert.equal(temperature('clear', 3), '+16'); assert.equal(temperature('snow', 15), '−4'); assert.equal(temperature('rain', 15), '+17');
});
test('майданчик «Галушки» рівний, асфальт малюється рівно там, де каже heightAt', () => {
  const f = R.sides.find(q => q.lot), P = []; for (const g of buildRoadGeometries(R)) { const p = g.attributes.position.array, ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = [0, 1, 2].flatMap(k => [p[3 * ix[i + k]], p[3 * ix[i + k] + 1], p[3 * ix[i + k] + 2]]), l = R.local(f, t[0], t[2]); if (Math.abs(l.u) < 90 && Math.abs(l.b) < 110) P.push(t); } }
  const top = (x, z) => { let y = T.gridHeight(x, z); for (const t of P) { const d = (t[5] - t[8]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[2] - t[8]); if (Math.abs(d) < 1e-9) continue; const u = ((t[5] - t[8]) * (x - t[6]) + (t[6] - t[3]) * (z - t[8])) / d, v = ((t[8] - t[2]) * (x - t[6]) + (t[0] - t[6]) * (z - t[8])) / d; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) y = Math.max(y, u * t[1] + v * t[4] + (1 - u - v) * t[7]); } return y; };
  for (let u = -63; u <= 0; u += 2.3) for (let b = 21; b <= 67; b += 2.1) { const w = f.world(u, b), h = T.heightAt(w.x, w.z); assert.ok(Math.abs(top(w.x, w.z) - h) < 0.12, `u ${u} b ${b}: ${(top(w.x, w.z) - h).toFixed(2)}`); if (R.lotEdge(f, u, b) < -0.5) { assert.ok(Math.abs(h - f.y) < 0.02); assert.equal(R.surfaceKind(w.x, w.z), 'asphalt'); } }
  assert.equal(R.network.park.length, 6); for (const q of R.network.park) assert.equal(R.surfaceKind(q.x, q.z), 'asphalt');
});
