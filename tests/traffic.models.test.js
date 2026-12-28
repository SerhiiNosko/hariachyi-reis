// Моделі машин потоку: габарити, ліміти трикутників, справні числа й нормалі, лампи, колеса на землі, чисті зазори.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SIZE, VEHICLES, BUDGET, WHEEL_R, buildVehicle, buildShadow, buildWheel, wheelsFor } from '../src/traffic/vehicles.js';
import { KINDS, TRACTOR, PATROL } from '../src/traffic/sim.js';
import { rgb } from '../src/traffic/models/soup.js';
import { UV } from '../src/traffic/models/parts.js';
import { PAINT } from '../src/traffic/models/police.js';
import { MID_IN, MID_OUT, NEAR_IN, NEAR_OUT, isNear } from '../src/traffic/models/fleet.js';

const LEVELS = ['near', 'hi', 'lo'], built = new Map(), get = (k, d) => built.get(k + d) ?? built.set(k + d, buildVehicle(k, d)).get(k + d), parts = g => ['paint', 'rest', 'glass'].map(p => g[p]).filter(Boolean), wheelTris = (k, d) => wheelsFor(k).reduce((s, w) => s + buildWheel(w.type, d).index.count / 3, 0);
const each = (g, fn) => { for (const p of parts(g)) { const a = p.attributes.position.array; for (let i = 0; i < a.length; i += 3) fn(a[i], a[i + 1], a[i + 2]); } };

test('набір моделей той самий, що й типів у грі', () => { assert.deepEqual(VEHICLES, ['car', 'car2', 'van', 'bus', 'truck', 'tractor', 'combine', 'old', 'police']); });

test('габарити моделей відповідають SIZE, від яких залежать зіткнення', () => {
  for (const k of VEHICLES) for (const d of LEVELS) {
    const [L, W, H] = SIZE[k]; let z0 = 9e9, z1 = -9e9, y1 = -9e9, x1 = 0, body = 0; each(get(k, d), (x, y, z) => { z0 = Math.min(z0, z); z1 = Math.max(z1, z); y1 = Math.max(y1, y); x1 = Math.max(x1, Math.abs(x)); }); const p = get(k, d).paint.attributes.position.array; for (let i = 0; i < p.length; i += 3) if (p[i + 1] < 1.1 * (H / 1.5) * 0.5) body = Math.max(body, Math.abs(p[i]));
    assert.ok(Math.abs(z1 - z0 - L) < 0.12, `${k} ${d}: довжина ${(z1 - z0).toFixed(2)} замість ${L}`); assert.ok(Math.abs(z0 + L / 2) < 0.1, `${k} ${d}: ніс не на −L/2`);
    assert.ok(y1 < H + 0.13 && y1 > H - 0.08, `${k} ${d}: висота ${y1.toFixed(2)} замість ${H}`);   // антена фургона вища за дах
    assert.ok(Math.abs(body * 2 - W) < 0.1, `${k} ${d}: ширина кузова ${(body * 2).toFixed(2)} замість ${W}`); assert.ok(x1 < W / 2 + 0.3, `${k} ${d}: дзеркала надто широкі`);
  }
});

test('габарити збігаються з півширинами й півдовжинами у sim.js', () => {
  for (const [k, q] of Object.entries({ ...KINDS, tractor: TRACTOR, police: PATROL })) { const [L, W] = SIZE[k]; assert.ok(Math.abs(q.hl * 2 - L) < 0.01, `${k}: довжина`); assert.ok(Math.abs(q.hw * 2 - W) < 0.01, `${k}: ширина`); }
  assert.deepEqual(SIZE.police.slice(0, 2), SIZE.car.slice(0, 2), 'патрульний – той самий седан'); assert.deepEqual(wheelsFor('police'), wheelsFor('car')); assert.ok(SIZE.police[2] > SIZE.car[2] + 0.08 && SIZE.police[2] < SIZE.car[2] + 0.16, 'балка низька');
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
  const MIN = { car: [0.9, 0.4, 0.6], car2: [0.9, 0.6, 0.3], van: [1.7, 0.5, 0.6], bus: [3.4, 9, 1.1], truck: [1.6, 0.45, 0], tractor: [1.8, 1.2, 0.9], police: [0.9, 0.4, 0.6] };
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
  // балка патрульного: синій ковпак ліворуч (7.25), червоний праворуч (7.5), обидва над дахом; ніхто інший цих ламп не має
  for (const k of VEHICLES) for (const d of LEVELS) { const g = get(k, d).rest, l = g.attributes.lamp.array, p = g.attributes.position.array, c = g.attributes.color.array, n = { 7.25: 0, 7.5: 0 }; for (let i = 0; i < l.length; i++) { if (!(l[i] in n)) { assert.ok(l[i] < 6.5 || l[i] === 7 || l[i] > 8, `${k} ${d}: невідома лампа ${l[i]}`); continue; } n[l[i]]++; const blue = l[i] === 7.25; assert.ok(blue ? p[i * 3] <= 0 : p[i * 3] >= 0, `${k} ${d}: ковпак не з того боку`); assert.ok(p[i * 3 + 1] > 1.4, `${k} ${d}: ковпак не на даху`); assert.ok(c[i * 4 + (blue ? 2 : 0)] > 3 * c[i * 4 + (blue ? 0 : 2)], `${k} ${d}: колір ковпака`); } for (const q in n) assert.equal(n[q] > 0, k === 'police', `${k} ${d}: лампа ${q}`); }
  const signal = rgb(0xe8490f), half = SIZE.tractor[0] / 2; for (const d of LEVELS) { const g = get('tractor', d).rest, p = g.attributes.position.array, c = g.attributes.color.array; let n = 0; for (let i = 0; i < p.length / 3; i++) if ([0, 1, 2].every(q => Math.abs(c[i * 4 + q] - signal[q]) < 1e-5)) { n++; assert.ok(p[i * 3 + 2] > half - 0.12, `${d}: трикутник не на кормі`); } assert.ok(n >= 3, `${d}: немає трикутника`); }
  const W = wheelsFor('tractor'); assert.ok(W.find(w => w.type === 'farm' && !w.front).r > 1.5 * W.find(w => w.front).r);
});

test('патрульний: смуги з обох боків, напис читається прямо й зліва, і справа', () => {
  const near = (c, i, q) => [0, 1, 2].every(k => Math.abs(c[i * 4 + k] / (c[i * 4 + 2] || 1) - q[k] / q[2]) < 0.02);
  for (const d of LEVELS) {
    const g = get('police', d).paint, p = g.attributes.position.array, uv = g.attributes.uv?.array, c = g.attributes.color.array, I = g.index.array; assert.ok(uv, `${d}: лак без розгортки`);
    if (d !== 'lo') for (const m of [-1, 1]) for (const [name, q] of Object.entries(PAINT)) { let z0 = 9, z1 = -9; for (let i = 0; i < p.length / 3; i++) if (p[i * 3] * m > 0.5 && near(c, i, rgb(q))) { z0 = Math.min(z0, p[i * 3 + 2]); z1 = Math.max(z1, p[i * 3 + 2]); } assert.ok(z1 - z0 > (name === 'blue' ? 3 : 2.7), `${d}: ${name}, бік ${m}: ${(z1 - z0).toFixed(2)} м`); }
    // u росте праворуч для того, хто дивиться на борт: зліва це напрям до корми, справа – до носа. У lo обидва малюнки йдуть від носа, а слово на правому намальовано дзеркально (drawLivery)
    for (const m of [-1, 1]) { const [u0, v0, u1, v1] = d === 'lo' ? UV.police.side[m < 0 ? 0 : 1] : UV.police.door; let area = 0; for (let t = 0; t < I.length; t += 3) { const T = [I[t], I[t + 1], I[t + 2]]; if (!T.every(i => p[i * 3] * m > 0.7 && uv[i * 2] >= u0 - 0.004 && uv[i * 2] <= u1 + 0.004 && uv[i * 2 + 1] >= v0 - 0.004 && uv[i * 2 + 1] <= v1 + 0.004)) continue; const Z = T.map(i => p[i * 3 + 2]), Y = T.map(i => p[i * 3 + 1]), W = T.map(i => uv[i * 2 + 1]), A = T.map(i => uv[i * 2]), D = Math.abs((Z[1] - Z[0]) * (Y[2] - Y[0]) - (Z[2] - Z[0]) * (Y[1] - Y[0])) / 2, det = (a, b) => (a[1] - a[0]) * (b[2] - b[0]) - (a[2] - a[0]) * (b[1] - b[0]); if (D < 1e-5) continue; area += D; const s = Math.sign(det(A, Y) / det(Z, Y)); assert.equal(s, d === 'lo' ? 1 : -m, `${d}: напис дзеркальний, бік ${m}`); assert.ok(det(Z, W) / det(Z, Y) > 0, `${d}: напис догори дном`); } assert.ok(area > 0.17, `${d}: латка напису ${area.toFixed(3)} м²`); }
  }
});

test('рівень за відстанню: medium – hi до 60 м і lo від 70 м, high – near до 43 і hi від 48, low – завжди lo; між порогами рівень не змінюється', () => {
  assert.deepEqual([MID_IN, MID_OUT, NEAR_IN, NEAR_OUT], [60, 70, 43, 48]);
  for (const [id, a, b] of [['medium', MID_IN, MID_OUT], ['high', NEAR_IN, NEAR_OUT]]) {
    for (const was of [false, true]) { assert.equal(isNear(id, a - 0.01, was), true, id); assert.equal(isNear(id, b, was), false, id); assert.equal(isNear(id, (a + b) / 2, was), was, `${id}: між порогами – як було`); }
    let n = 0, was = false; for (let i = 0; i < 400; i++) { const v = isNear(id, (a + b) / 2 + (b - a) * 0.45 * Math.sin(i), was); if (v !== was) n++; was = v; } assert.equal(n, 0, `${id}: машина на межі блимає`);
    n = 0; for (let d = 200; d > 2; d -= 0.3) { const v = isNear(id, d, was); if (v !== was) n++; was = v; } for (let d = 2; d < 200; d += 0.3) { const v = isNear(id, d, was); if (v !== was) n++; was = v; } assert.equal(n, 2, `${id}: наблизилась і віддалилась – рівно дві заміни`);
  }
  for (const d of [0, 5, 59, 65, 300]) for (const was of [false, true]) { assert.equal(isNear('low', d, was), false); assert.equal(isNear('low', d, was, true), false); assert.equal(isNear('high', d, was, true), isNear('high', d, was)); assert.equal(isNear('medium', d, was, true), true, 'бита машина на medium – завжди hi'); }
  for (const k of VEHICLES) assert.ok(!get(k, 'lo').glass, `${k}: lo – одним викликом, без окремого скла`);
});
