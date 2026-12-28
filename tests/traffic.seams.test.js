// Шви лаку: після удару сітка гнеться, тож довге ребро навпроти кількох коротких дало б чорну щілину. І номер: смугами, цілий, перед рамкою
import test from 'node:test'; import assert from 'node:assert/strict'; import { VEHICLES, buildVehicle } from '../src/traffic/vehicles.js';
/** Відкриті ребра від 2 см, уздовж яких лежать чужі вершини краю */
function open(g) {
  const p = g.attributes.position.array, ix = g.index.array, at = new Map(), P = [], T = Array.from(ix, i => { const v = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], k = v.map(e => Math.round(e * 1e4)).join(); if (!at.has(k)) { at.set(k, P.length); P.push(v); } return at.get(k); }), E = new Map();
  for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 3; k++) { const a = T[i + k], b = T[i + (k + 1) % 3], e = Math.min(a, b) + '_' + Math.max(a, b); if (a !== b) E.set(e, (E.get(e) ?? 0) + 1); }
  const rim = [...E].filter(([, n]) => n === 1).map(([e]) => e.split('_').map(Number)), on = [...new Set(rim.flat())], out = [];
  for (const [a, b] of rim) { const A = P[a], d = P[b].map((e, i) => e - A[i]), L = Math.hypot(...d); if (L < 0.02) continue; if (on.some(v => { if (v === a || v === b) return false; const r = P[v].map((e, i) => e - A[i]), t = (r[0] * d[0] + r[1] * d[1] + r[2] * d[2]) / L / L; return t > 0.02 && t < 0.98 && Math.hypot(...r.map((e, i) => e - t * d[i])) < Math.min(0.012, 0.002 + 0.04 * L); })) out.push(L); }
  return out;
}
test('лак зшитий: довгих розбіжних швів немає', () => { for (const k of VEHICLES) for (const d of ['near', 'hi']) { const bad = open(buildVehicle(k, d).paint); assert.ok(bad.length <= 8 && Math.max(0, ...bad) < 0.25, `${k} ${d}: ${bad.map(l => l.toFixed(2)).join(' ')}`); } });
test('номер складено зі смуг і має власні коди: 9 – табличка, 8.5 – рамка', () => {
  for (const k of ['car', 'car2', 'van', 'bus', 'truck']) { const l = [...buildVehicle(k, 'near').rest.attributes.lamp.array], n = v => l.filter(q => q === v).length / 4; assert.ok(n(9) >= 4, `${k}: смуг ${n(9)}`); assert.equal(n(9), n(8.5), `${k}: рамка`); }
});
