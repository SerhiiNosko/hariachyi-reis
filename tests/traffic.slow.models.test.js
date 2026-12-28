// Комбайн і старий седан (models/slow.js): ті самі вимоги, що й до решти машин у traffic.models.test.js і traffic.seams.test.js. Моделі будуються напряму, тож тест не залежить від підключення до vehicles.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCombine, combineShadow, combineWheels, buildOldCar, oldCarShadow, oldCarWheels, buildSteelWheel } from '../src/traffic/models/slow.js';
import { buildWheel as commonWheel } from '../src/traffic/models/parts.js';
import { rgb } from '../src/traffic/models/soup.js';

const SIZE = { combine: [8.2, 3, 3.9], old: [4.1, 1.62, 1.44] }, BUDGET = { near: 14000, hi: 4000, lo: 400 }, WHEEL_R = { farm: 0.85, steel: 0.295 }, KINDS = Object.keys(SIZE), LEVELS = ['near', 'hi', 'lo'];
const KIT = { combine: [buildCombine, combineShadow, combineWheels], old: [buildOldCar, oldCarShadow, oldCarWheels] }, wheel = (t, d) => (t === 'steel' ? buildSteelWheel(d) : commonWheel(t, d)), built = new Map();
const make = (k, d) => { const s = KIT[k][0](k, d); if (d !== 'lo') s.seal(); return { paint: s.geometry('paint'), rest: s.geometry('rest'), glass: s.geometry('glass'), tris: s.tris }; }, get = (k, d) => built.get(k + d) ?? built.set(k + d, make(k, d)).get(k + d), shadow = k => KIT[k][1](), wheelsFor = k => KIT[k][2];
const parts = g => ['paint', 'rest', 'glass'].map(p => g[p]).filter(Boolean), each = (g, fn) => { for (const p of parts(g)) { const a = p.attributes.position.array; for (let i = 0; i < a.length; i += 3) fn(a[i], a[i + 1], a[i + 2]); } };
/** Обійти трикутники: fn(індекси, нормаль грані, площа) */
const faces = (g, fn) => { const P = g.attributes.position, I = g.index; for (let t = 0; t < I.count; t += 3) { const T = [0, 1, 2].map(q => I.getX(t + q)), [a, b, c] = T.map(i => [P.getX(i), P.getY(i), P.getZ(i)]), u = b.map((q, i) => q - a[i]), w = c.map((q, i) => q - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n); if (l > 1e-9) fn(T, n.map(v => v / l), l / 2); } };

test('габарити', () => {
  for (const k of KINDS) for (const d of LEVELS) {
    const [L, W, H] = SIZE[k]; let z0 = 9e9, z1 = -9e9, y0 = 9e9, y1 = -9e9, x1 = 0, body = 0; each(get(k, d), (x, y, z) => { z0 = Math.min(z0, z); z1 = Math.max(z1, z); y0 = Math.min(y0, y); y1 = Math.max(y1, y); x1 = Math.max(x1, Math.abs(x)); }); const p = get(k, d).paint.attributes.position.array; for (let i = 0; i < p.length; i += 3) if (p[i + 1] < 1.1 * (H / 1.5) * 0.5) body = Math.max(body, Math.abs(p[i]));
    assert.ok(Math.abs(z1 - z0 - L) < 0.12, `${k} ${d}: довжина ${(z1 - z0).toFixed(2)} замість ${L}`); assert.ok(Math.abs(z0 + L / 2) < 0.1, `${k} ${d}: ніс не на −L/2 (${(z0 + L / 2).toFixed(2)})`); assert.ok(y1 < H + 0.13 && y1 > H - 0.08, `${k} ${d}: висота ${y1.toFixed(2)} замість ${H}`); assert.ok(y0 > 0.1, `${k} ${d}: кліренс ${y0.toFixed(2)}`);
    assert.ok(Math.abs(body * 2 - W) < 0.1, `${k} ${d}: ширина кузова ${(body * 2).toFixed(2)} замість ${W}`); assert.ok(x1 < W / 2 + 0.3, `${k} ${d}: дзеркала надто широкі`);
  }
});

test('трикутники: near ≤ 14 000, hi ≤ 4000, lo ≤ 400 разом із колесами', () => { for (const k of KINDS) for (const d of LEVELS) { const n = get(k, d).tris + wheelsFor(k).reduce((s, w) => s + wheel(w.type, d).index.count / 3, 0); assert.ok(n <= BUDGET[d], `${k} ${d}: ${n}`); } });

test('числа скінченні, нормалі одиничні, індекси в межах', () => {
  const check = (g, name) => { for (const [n, a] of Object.entries(g.attributes)) for (const v of a.array) if (!Number.isFinite(v)) assert.fail(`${name}: ${n}`); const N = g.attributes.normal.array; for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]); if (Math.abs(l - 1) > 0.02) assert.fail(`${name}: нормаль ${l}`); } const m = g.attributes.position.count; for (const i of g.index.array) if (i >= m) assert.fail(`${name}: індекс`); };
  for (const k of KINDS) { for (const d of LEVELS) for (const p of parts(get(k, d))) check(p, `${k} ${d}`); check(shadow(k), `${k} тінь`); } for (const d of LEVELS) check(buildSteelWheel(d), `колесо ${d}`);
});

test('лампи: фари спереду, стоп ззаду, лівий покажчик ліворуч, правий праворуч', () => {
  for (const k of KINDS) for (const d of LEVELS) {
    const g = get(k, d).rest, l = g.attributes.lamp.array, p = g.attributes.position.array, half = SIZE[k][0] / 2, n = { 1: 0, 2: 0, 3: 0, 4: 0 }; assert.equal(l.length, g.attributes.position.count);
    for (let i = 0; i < l.length; i++) { const c = l[i], x = p[i * 3], z = p[i * 3 + 2]; if (c === 1) { n[1]++; assert.ok(z < -half + 1.3, `${k} ${d}: фара не спереду`); } if (c === 2) { n[2]++; assert.ok(z > half - 1.3, `${k} ${d}: стоп не ззаду (${z.toFixed(2)})`); } if (c === 3) { n[3]++; assert.ok(x < 0, `${k} ${d}: лівий покажчик праворуч`); } if (c === 4) { n[4]++; assert.ok(x > 0, `${k} ${d}: правий покажчик ліворуч`); } } for (const c in n) assert.ok(n[c] > 0, `${k} ${d}: немає лампи ${c}`);
  }
});

test('маячок (lamp 7) лише в комбайна, угорі й бурштиновий; трикутник тихохідного транспорту на кормі', () => {
  for (const k of KINDS) for (const d of LEVELS) { const g = get(k, d).rest, l = g.attributes.lamp.array, p = g.attributes.position.array, c = g.attributes.color.array; let n = 0; for (let i = 0; i < l.length; i++) if (l[i] === 7) { n++; assert.ok(p[i * 3 + 1] > 3.6, `${k} ${d}: маячок занизько`); assert.ok(c[i * 4] > 3 * c[i * 4 + 1] && c[i * 4 + 1] > 3 * c[i * 4 + 2], `${k} ${d}: маячок не бурштиновий`); } assert.equal(n > 0, k === 'combine', `${k} ${d}: маячок`); }
  const signal = rgb(0xe8490f), half = SIZE.combine[0] / 2; for (const d of LEVELS) { const g = get('combine', d).rest, p = g.attributes.position.array, c = g.attributes.color.array; let n = 0; for (let i = 0; i < p.length / 3; i++) if ([0, 1, 2].every(q => Math.abs(c[i * 4 + q] - signal[q]) < 1e-5)) { n++; assert.ok(p[i * 3 + 2] > half - 0.12, `${d}: трикутник не на кормі`); } assert.ok(n >= 3, `${d}: немає трикутника`); }
});

test('колеса стоять на землі й не виступають за борт; у комбайна великі спереду, керовані задні', () => {
  for (const k of KINDS) { const W = wheelsFor(k); assert.equal(W.length, 4); assert.equal(W.filter(w => w.front).length, 2); for (const w of W) { const half = (w.type === 'steel' ? 0.0825 : 0.23 * w.r / 0.85) * (w.w ?? 1); assert.ok(Math.abs(w.y - w.r) < 1e-9, `${k}: колесо не на землі`); assert.ok(Math.abs(w.x) > SIZE[k][1] * 0.4 && Math.abs(w.x) + half <= SIZE[k][1] / 2 + 0.005, `${k}: колесо ${(Math.abs(w.x) + half).toFixed(3)}`); assert.ok(Math.abs(w.z) + w.r < SIZE[k][0] / 2, k); if (w.front) assert.ok(w.z < 0, k); } }
  assert.ok(combineWheels.find(w => w.front).r > 1.5 * combineWheels.find(w => !w.front).r); assert.ok(combineWheels.every(w => w.steer === (w.front ? 0 : -1)));
  for (const d of LEVELS) { const p = buildSteelWheel(d).attributes.position.array; let m = 9; for (let i = 1; i < p.length; i += 3) m = Math.min(m, p[i]); assert.ok(Math.abs(m + WHEEL_R.steel) < WHEEL_R.steel * 0.08, `${d}: низ шини ${m}`); }
  for (const k of KINDS) { let m = 9; const p = shadow(k).attributes.position.array; for (let i = 1; i < p.length; i += 3) m = Math.min(m, p[i]); assert.ok(Math.abs(m) < 0.03, `${k}: тінь не від землі (${m})`); }
});

test('зазори панелей: жодної суцільно чорної латки лаку', () => { for (const k of KINDS) for (const d of ['near', 'hi']) { const g = get(k, d).paint, s = g.attributes.surf.array; let area = 0; faces(g, (T, n, a) => { if (T.every(i => s[i * 2] <= 0.0024)) area += a; }); assert.ok(area < 0.005, `${k} ${d}: ${(area * 1e4).toFixed(0)} см²`); } });

test('скло є на кожному рівні: лобове, бічне, а в седана ще й заднє', () => {
  const MIN = { combine: [2.0, 1.8, 0], old: [0.7, 0.5, 0.4] };
  for (const k of KINDS) for (const d of LEVELS) {
    const A = [0, 0, 0]; for (const p of ['glass', 'rest']) { const g = get(k, d)[p]; if (g) faces(g, (T, n, s) => { if (p === 'rest' && T.some(i => g.attributes.color.getX(i) > 0.01 || g.attributes.rm.getX(i) > 0.2)) return; if (n[2] < -0.3) A[0] += s; else if (n[0] > 0.7) A[1] += s; else if (n[2] > 0.2) A[2] += s; }); }
    MIN[k].forEach((m, i) => assert.ok(A[i] >= m, `${k} ${d}: ${['лобове', 'бічне', 'заднє'][i]} скло ${A[i].toFixed(2)} м²`));
  }
});

test('грані не вивернуті: обхід вершин збігається з нормаллю, інакше крізь них видно наскрізь', () => {
  const bad = g => { const N = g.attributes.normal; let s = 0; faces(g, (T, n, a) => { const m = [0, 1, 2].map(q => T.reduce((v, i) => v + N.getComponent(i, q), 0)); if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < -0.2 * Math.hypot(...m)) s += a; }); return s; };
  for (const k of KINDS) for (const d of LEVELS) for (const p of ['paint', 'rest', 'glass']) { const g = get(k, d)[p]; if (g) assert.ok(bad(g) < 0.012, `${k} ${d} ${p}: ${bad(g).toFixed(3)} м²`); } for (const d of LEVELS) assert.ok(bad(buildSteelWheel(d)) < 0.002, `колесо ${d}`); for (const k of KINDS) assert.ok(bad(shadow(k)) < 0.02, `${k}: тінь ${bad(shadow(k)).toFixed(3)}`);
});

/** Відкриті ребра від 2 см, уздовж яких лежать чужі вершини краю */
function open(g) {
  const p = g.attributes.position.array, ix = g.index.array, at = new Map(), P = [], T = Array.from(ix, i => { const v = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], k = v.map(e => Math.round(e * 1e4)).join(); if (!at.has(k)) { at.set(k, P.length); P.push(v); } return at.get(k); }), E = new Map();
  for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 3; k++) { const a = T[i + k], b = T[i + (k + 1) % 3], e = Math.min(a, b) + '_' + Math.max(a, b); if (a !== b) E.set(e, (E.get(e) ?? 0) + 1); }
  const rim = [...E].filter(([, n]) => n === 1).map(([e]) => e.split('_').map(Number)), on = [...new Set(rim.flat())], out = [];
  for (const [a, b] of rim) { const A = P[a], d = P[b].map((e, i) => e - A[i]), L = Math.hypot(...d); if (L < 0.02) continue; if (on.some(v => { if (v === a || v === b) return false; const r = P[v].map((e, i) => e - A[i]), t = (r[0] * d[0] + r[1] * d[1] + r[2] * d[2]) / L / L; return t > 0.02 && t < 0.98 && Math.hypot(...r.map((e, i) => e - t * d[i])) < Math.min(0.012, 0.002 + 0.04 * L); })) out.push(L); }
  return out;
}
test('лак зшитий: довгих розбіжних швів немає', () => { for (const k of KINDS) for (const d of ['near', 'hi']) { const bad = open(get(k, d).paint); assert.ok(bad.length <= 8 && Math.max(0, ...bad) < 0.25, `${k} ${d}: ${bad.map(l => l.toFixed(2)).join(' ')}`); } });
test('номер складено зі смуг і має власні коди: 9 – табличка, 8.5 – рамка', () => { for (const k of KINDS) { const l = [...get(k, 'near').rest.attributes.lamp.array], n = v => l.filter(q => q === v).length / 4; assert.ok(n(9) >= 4, `${k}: смуг ${n(9)}`); assert.equal(n(9), n(8.5), `${k}: рамка`); } });
