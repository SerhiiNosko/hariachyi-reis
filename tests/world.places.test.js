import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoads } from '../src/world/roads.js';
import { createTerrain, hills } from '../src/world/terrain.js';
import { buildRoadGeometries } from '../src/world/roadMesh.js';
import { buildPlazaGeometry } from '../src/world/square.js';

const R = createRoads(hills), T = createTerrain(R), M = R.map, { shore } = R.rivers;

test('heightAt збігається з видимою сіткою до 3 см: полотно, укоси, береги тротуарів і зупинок (за краєм асфальту перехресть – до 8 см)', () => {
  const C = 10, cells = new Map(), P = [];
  for (const g of [...buildRoadGeometries(R), ...R.plazas.map(p => buildPlazaGeometry(R, p))]) { const p = g.attributes.position.array, ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = []; for (let k = 0; k < 3; k++) t.push(p[3 * ix[i + k]], p[3 * ix[i + k] + 1], p[3 * ix[i + k] + 2]); const q = P.push(t) - 1; for (let a = Math.floor(Math.min(t[0], t[3], t[6]) / C); a <= Math.max(t[0], t[3], t[6]) / C; a++) for (let b = Math.floor(Math.min(t[2], t[5], t[8]) / C); b <= Math.max(t[2], t[5], t[8]) / C; b++) { const k = a * 10000 + b; cells.has(k) ? cells.get(k).push(q) : cells.set(k, [q]); } } }
  const top = (x, z) => { let y = T.gridHeight(x, z); for (const q of cells.get(Math.floor(x / C) * 10000 + Math.floor(z / C)) ?? []) { const t = P[q], d = (t[5] - t[8]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[2] - t[8]); if (Math.abs(d) < 1e-9) continue; const u = ((t[5] - t[8]) * (x - t[6]) + (t[6] - t[3]) * (z - t[8])) / d, v = ((t[8] - t[2]) * (x - t[6]) + (t[0] - t[6]) * (z - t[8])) / d; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) y = Math.max(y, u * t[1] + v * t[4] + (1 - u - v) * t[7]); } return y; };
  const o = {}; let worst = 0, where = '';
  for (let s = 1; s < R.L; s += 3.7) for (const l of [-14, -12.3, -10.4, -8.2, -5.5, -2, 1.9, 5.5, 8.2, 10.4, 12.3, 14]) {
    if (R.bridgeAt(s) || R.walkAt(s, l)) continue; R.at(s, l, o); const h = R.hubs.find(h => h.inside(o.x, o.z)), slope = h && h.edge(o.x, o.z) > 0, e = Math.abs(top(o.x, o.z) - T.heightAt(o.x, o.z)) * (slope ? 3 / 8 : 1); if (e > worst) { worst = e; where = `s=${s.toFixed(0)} l=${l}`; }
  }
  assert.ok(worst < 0.03, `${(worst * 100).toFixed(1)} см, ${where}`);
});

test('узбічні майданчики: поза смугами, мостами, примиканнями й відбійниками', () => {
  assert.ok(R.wayside.filter(w => w.id === 'stop_mosaic').length >= 8); assert.equal(R.wayside.filter(w => w.id === 'stop_petrykivka').length, 3);
  assert.equal(R.wayside.length, 2 * R.zones.filter(z => z.kind === 'town' && !z.centre).length + M.places.filter(p => p.near).length + M.wayside.length, 'кожному знайшлося місце');
  for (const w of R.wayside) {
    assert.ok(w.lat > 8, w.id); assert.ok(!R.bridgeAt(w.s)); for (const f of R.branches) assert.ok(Math.abs(R.wrapD(w.s, f.s)) >= 45, `${w.id} біля ${f.id}`);
    for (const q of R.wayside) if (q !== w && q.side === w.side) assert.ok(Math.abs(R.wrapD(w.s, q.s)) > 12, `${w.id} і ${q.id} поруч, s=${w.s.toFixed(0)}`);
  }
});

test('майданчики споруд сухі й рівні: під усією спорудою ґрунт у межах цоколя (−2 м)', () => {
  const size = { shevchenko_island: [44, 30], samar_cathedral: [27, 26], derzhprom: [294, 118, 171], khpi_main: [97.2, 48, 18.3], ozerianska_church: [30, 45], poltava_monastery: [56, 64], bila_altanka: [21, 18], kytaihorod: [56, 16], mill: [20, 20], blahovishchenskyi_sobor: [36, 71], poltava_halushka: [45, 35], dnipro_circus: [64, 64], grain_elevator: [66, 32, -7] };
  for (const p of M.places.filter(q => q.at && size[q.id])) {
    const [x, z] = p.at, y = T.heightAt(x, z), h = Math.atan2(x - p.face[0], z - p.face[1]), c = Math.cos(h), s = Math.sin(h), [w, d, off = 0] = size[p.id]; let lo = 1e9, hi = -1e9;
    for (let a = -1; a <= 1; a += 0.1) for (let b = -1; b <= 1; b += 0.2) { const u = a * w / 2, v = off + b * d / 2, g = T.heightAt(x + c * u + s * v, z - s * u + c * v); lo = Math.min(lo, g - y); hi = Math.max(hi, g - y); }
    assert.ok(shore(x, z) > 5, p.id + ' у воді'); assert.ok(lo > -2 && hi < 0.6, `${p.id}: ${lo.toFixed(2)}…${hi.toFixed(2)} м`);
  }
});
