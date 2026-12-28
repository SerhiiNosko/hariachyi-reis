// Моделі машин потоку: габарити, ліміти трикутників, справні числа й нормалі, лампи, колеса на землі, чисті зазори.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SIZE, VEHICLES, BUDGET, WHEEL_R, buildVehicle, buildShadow, buildWheel, wheelsFor } from '../src/traffic/vehicles.js';
import { KINDS, TRACTOR } from '../src/traffic/sim.js';
import { rgb } from '../src/traffic/models/soup.js';

const LEVELS = ['near', 'hi', 'lo'], built = new Map(), get = (k, d) => built.get(k + d) ?? built.set(k + d, buildVehicle(k, d)).get(k + d), parts = g => ['paint', 'rest', 'glass'].map(p => g[p]).filter(Boolean), wheelTris = (k, d) => wheelsFor(k).reduce((s, w) => s + buildWheel(w.type, d).index.count / 3, 0);
const each = (g, fn) => { for (const p of parts(g)) { const a = p.attributes.position.array; for (let i = 0; i < a.length; i += 3) fn(a[i], a[i + 1], a[i + 2]); } };

test('набір моделей той самий, що й типів у грі', () => { assert.deepEqual(VEHICLES, ['car', 'car2', 'van', 'bus', 'truck', 'tractor', 'combine', 'old']); });

test('габарити моделей відповідають SIZE, від яких залежать зіткнення', () => {
  for (const k of VEHICLES) for (const d of LEVELS) {
    const [L, W, H] = SIZE[k]; let z0 = 9e9, z1 = -9e9, y1 = -9e9, x1 = 0, body = 0; each(get(k, d), (x, y, z) => { z0 = Math.min(z0, z); z1 = Math.max(z1, z); y1 = Math.max(y1, y); x1 = Math.max(x1, Math.abs(x)); }); const p = get(k, d).paint.attributes.position.array; for (let i = 0; i < p.length; i += 3) if (p[i + 1] < 1.1 * (H / 1.5) * 0.5) body = Math.max(body, Math.abs(p[i]));
    assert.ok(Math.abs(z1 - z0 - L) < 0.12, `${k} ${d}: довжина ${(z1 - z0).toFixed(2)} замість ${L}`); assert.ok(Math.abs(z0 + L / 2) < 0.1, `${k} ${d}: ніс не на −L/2`);
    assert.ok(y1 < H + 0.13 && y1 > H - 0.08, `${k} ${d}: висота ${y1.toFixed(2)} замість ${H}`);   // антена фургона вища за дах
    assert.ok(Math.abs(body * 2 - W) < 0.1, `${k} ${d}: ширина кузова ${(body * 2).toFixed(2)} замість ${W}`); assert.ok(x1 < W / 2 + 0.3, `${k} ${d}: дзеркала надто широкі`);
  }
});

test('габарити збігаються з півширинами й півдовжинами у sim.js', () => {
  for (const [k, q] of Object.entries({ ...KINDS, tractor: TRACTOR })) { const [L, W] = SIZE[k]; assert.ok(Math.abs(q.hl * 2 - L) < 0.01, `${k}: довжина`); assert.ok(Math.abs(q.hw * 2 - W) < 0.01, `${k}: ширина`); }
});

test('трикутники: near ≤ 14 000, hi ≤ 4000, lo ≤ 400 разом із колесами', () => { for (const k of VEHICLES) for (const d of LEVELS) { const n = get(k, d).tris + wheelTris(k, d); assert.ok(n <= BUDGET[d], `${k} ${d}: ${n}`); } });

test('числа скінченні, нормалі одиничні, індекси в межах', () => {
  const check = (g, name) => { for (const [n, a] of Object.entries(g.attributes)) for (const v of a.array) if (!Number.isFinite(v)) assert.fail(`${name}: ${n}`); const N = g.attributes.normal.array; for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]); if (Math.abs(l - 1) > 0.02) assert.fail(`${name}: нормаль ${l}`); } const m = g.attributes.position.count; for (const i of g.index.array) if (i >= m) assert.fail(`${name}: індекс`); };
  for (const k of VEHICLES) { for (const d of LEVELS) for (const p of parts(get(k, d))) check(p, `${k} ${d}`); check(buildShadow(k), `${k} тінь`); } for (const t in WHEEL_R) for (const d of LEVELS) check(buildWheel(t, d), `колесо ${t} ${d}`);
});

test('лампи: фари спереду, стоп ззаду, лівий покажчик ліворуч, правий праворуч', () => {
  for (const k of VEHICLES) for (const d of LEVELS) {
    const g = get(k, d).rest, l = g.attributes.lamp?.array, p = g.attributes.position.array, half = SIZE[k][0] / 2; assert.ok(l && l.length === g.attributes.position.count, `${k} ${d}: немає lamp`); const n = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (let i = 0; i < l.length; i++) { const c = l[i], x = p[i * 3], z = p[i * 3 + 2]; if (c === 1) { n[1]++; assert.ok(z < -half + 1.3, `${k} ${d}: фара не спереду`); } if (c === 2) { n[2]++; assert.ok(z > half - 1.3, `${k} ${d}: стоп не ззаду (${z.toFixed(2)})`); } if (c === 3) { n[3]++; assert.ok(x < 0, `${k} ${d}: лівий покажчик праворуч`); } if (c === 4) { n[4]++; assert.ok(x > 0, `${k} ${d}: правий покажчик ліворуч`); } }
    for (const c in n) assert.ok(n[c] > 0, `${k} ${d}: немає лампи ${c}`);
  }
});

test('колеса стоять на землі, не вужче й не ширше за кузов, керовані – спереду', () => {
  for (const k of VEHICLES) { const W = wheelsFor(k); assert.ok(W.length >= 4 && W.length % 2 === 0); for (const w of W) { assert.ok(Math.abs(w.y - w.r) < 1e-9, `${k}: колесо не на землі`); assert.ok(Math.abs(w.x) > SIZE[k][1] * (k === 'tractor' ? 0.34 : 0.4) && Math.abs(w.x) < SIZE[k][1] / 2, k); assert.ok(Math.abs(w.z) + w.r < SIZE[k][0] / 2, k); if (w.front) assert.ok(w.z < 0, k); } assert.equal(W.filter(w => w.front).length, 2); }
  for (const t in WHEEL_R) for (const d of LEVELS) { const p = buildWheel(t, d).attributes.position.array; let m = 9; for (let i = 1; i < p.length; i += 3) m = Math.min(m, p[i]); assert.ok(Math.abs(m + WHEEL_R[t]) < WHEEL_R[t] * 0.08, `${t} ${d}: низ шини ${m}`); }
  for (const k of VEHICLES) { let m = 9; const p = buildShadow(k).attributes.position.array; for (let i = 1; i < p.length; i += 3) m = Math.min(m, p[i]); assert.ok(Math.abs(m) < 0.03, `${k}: тінь не від землі (${m})`); }
});

test('зазори панелей: жодної суцільно чорної латки лаку', () => {
  for (const k of VEHICLES) for (const d of ['near', 'hi']) { const g = get(k, d).paint, s = g.attributes.surf.array, p = g.attributes.position.array, I = g.index.array; let area = 0; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]]; if (s[a * 2] > 0.0024 || s[b * 2] > 0.0024 || s[c * 2] > 0.0024) continue; const u = [0, 1, 2].map(q => p[b * 3 + q] - p[a * 3 + q]), v = [0, 1, 2].map(q => p[c * 3 + q] - p[a * 3 + q]); area += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } assert.ok(area < 0.005, `${k} ${d}: ${(area * 1e4).toFixed(0)} см²`); }
});

/** Обійти трикутники: fn(індекси, нормаль грані, площа) */
const faces = (g, fn) => { const P = g.attributes.position, I = g.index; for (let t = 0; t < I.count; t += 3) { const T = [0, 1, 2].map(q => I.getX(t + q)), [a, b, c] = T.map(i => [P.getX(i), P.getY(i), P.getZ(i)]), u = b.map((q, i) => q - a[i]), w = c.map((q, i) => q - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n); if (l > 1e-9) fn(T, n.map(v => v / l), l / 2); } };

test('скло є на кожному рівні: лобове, бічне, а в легкових ще й заднє', () => {
  const MIN = { car: [0.9, 0.4, 0.6], car2: [0.9, 0.6, 0.3], van: [1.7, 0.5, 0.6], bus: [3.4, 9, 1.1], truck: [1.6, 0.45, 0], tractor: [1.8, 1.2, 0.9] };
  for (const k of VEHICLES) for (const d of LEVELS) {
    const A = [0, 0, 0]; for (const p of ['glass', 'rest']) { const g = get(k, d)[p]; if (g) faces(g, (T, n, s) => { if (p === 'rest' && T.some(i => g.attributes.color.getX(i) > 0.01 || g.attributes.rm.getX(i) > 0.2)) return; if (n[2] < -0.3) A[0] += s; else if (n[0] > 0.7) A[1] += s; else if (n[2] > 0.2) A[2] += s; }); }
    (MIN[k] ?? []).forEach((m, i) => assert.ok(A[i] >= m, `${k} ${d}: ${['лобове', 'бічне', 'заднє'][i]} скло ${A[i].toFixed(2)} м²`));
  }
});

test('грані не вивернуті: обхід вершин збігається з нормаллю, інакше крізь них видно наскрізь', () => {
  const bad = g => { const N = g.attributes.normal; let s = 0; faces(g, (T, n, a) => { const m = [0, 1, 2].map(q => T.reduce((v, i) => v + N.getComponent(i, q), 0)); if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < -0.2 * Math.hypot(...m)) s += a; }); return s; };
  for (const k of VEHICLES) for (const d of LEVELS) for (const g of parts(get(k, d))) assert.ok(bad(g) < 0.012, `${k} ${d}: ${bad(g).toFixed(3)} м²`); for (const t in WHEEL_R) for (const d of LEVELS) assert.ok(bad(buildWheel(t, d)) < 0.002, `колесо ${t} ${d}`);
});

test('трактор: маячок лише в нього й комбайна, угорі й бурштиновий; трикутник тихохідного транспорту на кормі; задні колеса більші за передні', () => {
  for (const k of VEHICLES) for (const d of LEVELS) { const g = get(k, d).rest, l = g.attributes.lamp.array, p = g.attributes.position.array, c = g.attributes.color.array; let n = 0; for (let i = 0; i < l.length; i++) if (l[i] === 7) { n++; assert.ok(p[i * 3 + 1] > 2.8, `${k} ${d}: маячок занизько`); assert.ok(c[i * 4] > 3 * c[i * 4 + 1] && c[i * 4 + 1] > 3 * c[i * 4 + 2], `${k} ${d}: маячок не бурштиновий`); } assert.equal(n > 0, k === 'tractor' || k === 'combine', `${k} ${d}: маячок`); }
  const signal = rgb(0xe8490f), half = SIZE.tractor[0] / 2; for (const d of LEVELS) { const g = get('tractor', d).rest, p = g.attributes.position.array, c = g.attributes.color.array; let n = 0; for (let i = 0; i < p.length / 3; i++) if ([0, 1, 2].every(q => Math.abs(c[i * 4 + q] - signal[q]) < 1e-5)) { n++; assert.ok(p[i * 3 + 2] > half - 0.12, `${d}: трикутник не на кормі`); } assert.ok(n >= 3, `${d}: немає трикутника`); }
  const W = wheelsFor('tractor'); assert.ok(W.find(w => w.type === 'farm' && !w.front).r > 1.5 * W.find(w => w.front).r);
});
