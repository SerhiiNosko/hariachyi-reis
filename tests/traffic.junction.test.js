import test from 'node:test'; import assert from 'node:assert/strict';
import { createJunction, GAP, LIGHT, armLight, axes } from '../src/traffic/junction.js'; import { createCrossflow, TYPES } from '../src/traffic/crossflow.js'; import { REGIONS, createLayout } from '../src/world/layout.js';
const D = Math.PI / 180, DT = 1 / 30, arm = (id, deg, main = false, o = {}) => ({ id, a: deg * D, main, len: 130, limitKmh: 50, ...o });
// курс 0 – північ (−z), 90 – захід (−x), 270 – схід (+x), як у грі; головна з півдня повертає ліворуч на захід
const TURN = (o = {}) => ({ id: 'x', kind: 'X', x: 0, z: 0, r: 30, arms: [arm('S', 180, true), arm('W', 90, true), arm('N', 0), arm('E', 270)], ...o });
const TEE = (o = {}) => ({ id: 't', kind: 'T', x: 0, z: 0, r: 30, arms: [arm('S', 180, true), arm('W', 90, true), arm('N', 0)], ...o });
const PLAIN = (o = {}) => ({ id: 'p', kind: 'X', x: 0, z: 0, arms: [arm('S', 180, true), arm('N', 0, true), arm('W', 90), arm('E', 270)], ...o });
const ROUND = (o = {}) => ({ id: 'o', kind: 'round', x: 0, z: 0, r: 17, arms: [arm('S', 180, true), arm('N', 14, true), arm('W', 97), arm('E', 277)], ...o });
const p2 = (J, s) => J.path(...s.split('>'));
/** Кути кузова в плані; довгий гнеться за шляхом, тому – ланки по 4 м */
const links = (J, c) => { const n = Math.max(1, Math.round(c.len / 4)), l = c.len / n; return Array.from({ length: n }, (_, i) => ({ ...J.place(c.path, c.d - l * (i + 0.5), {}), hl: l / 2, hw: c.w / 2 })); };
const hit = (a, b) => { const ax = q => [[Math.sin(q.heading), Math.cos(q.heading)], [Math.cos(q.heading), -Math.sin(q.heading)]], A = ax(a), B = ax(b), dx = b.x - a.x, dz = b.z - a.z; for (const [ux, uz] of [...A, ...B]) { const r = (q, X) => q.hl * Math.abs(X[0][0] * ux + X[0][1] * uz) + q.hw * Math.abs(X[1][0] * ux + X[1][1] * uz); if (Math.abs(dx * ux + dz * uz) > r(a, A) + r(b, B)) return false; } return true; };
const touch = (J, p, q) => Math.hypot(p.x - q.x, p.z - q.z) < (p.len + q.len) / 2 + 3 && links(J, p).some(a => links(J, q).some(b => hit(a, b)));
/** Прогнати потік sec секунд і зібрати, що сталося */
function run(X, sec, { t0 = 0, spawn = true, snow = false, each = null, outer = [] } = {}) {
  const r = { hits: [], brake: 0, held: 0, ring: 99, done: 0, seen: new Set() }, J = X.J; for (let t = t0; t < t0 + sec; t += DT) {
    X.step(DT, t, outer, { snow, spawn }); const L = [...X.cars, ...outer]; for (const c of X.cars) { r.seen.add(c.id); if (c.v > 3.5) r.brake = Math.min(r.brake, c.acc); r.held = Math.max(r.held, c.held); if (J.round && c.d > c.path.stop + 12 && c.d < c.path.out) r.ring = Math.min(r.ring, c.v); }
    for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) if (L[i].path.from !== L[k].path.from && touch(J, L[i], L[k])) r.hits.push(`${L[i].path.id}#${L[i].id} і ${L[k].path.id}#${L[k].id} t ${t.toFixed(1)}`); each?.(t);
  } r.done = r.seen.size - X.cars.length; return r;
}
test('шляхи: праворуч від осі, без зламів; головна в повороті тримає радіус', () => {
  for (const [j, min] of [[TURN(), 6], [PLAIN(), 6], [ROUND(), 16]]) { const J = createJunction(j); for (const a of j.arms) for (const b of j.arms) { if (a === b && !J.round) continue; const p = J.path(a.id, b.id); assert.ok(p.stop > 60 && p.out > p.stop + 10 && p.out < p.n, p.id); for (let i = 0; i < p.n; i++) assert.ok(Math.abs(p.ks[i]) < 1 / min, `${p.id}: R ${(1 / Math.abs(p.ks[i])).toFixed(1)} на ${i} м`); } }
  const p = p2(createJunction(TURN()), 'S>W'); assert.ok(p.along && 1 / Math.max(...p.ks.map(Math.abs)) > 29);
});
test('сторона світу гри: їдуть праворуч від осі, кільцем – проти годинникової стрілки', () => {
  const o = {}, J = createJunction(PLAIN()), K = createJunction(ROUND()), n = J.place(p2(J, 'S>N'), 20, o); assert.ok(Math.abs(n.x - 1.875) < 0.01 && n.z > 60 && Math.abs(n.heading) < 0.01, 'на північ (−z) праворуч – схід (+x)');
  const p = p2(K, 'S>N'), a = K.place(p, p.stop + 20, {}), b = K.place(p, (p.stop + p.out) / 2, {}); assert.ok(b.x > 15 && Math.abs(b.z) < 5, `з півдня на північ – східним боком острівця: ${b.x.toFixed(1)}, ${b.z.toFixed(1)}`); assert.ok(a.x > 0 && a.z > b.z);
  assert.ok(p2(J, 'S>W').left && !p2(J, 'S>E').left);
});
test('черговість: головна, права рука, лівий поворот', () => {
  const J = createJunction(TURN()), P = createJunction(PLAIN()), yes = (K, a, b) => { assert.ok(K.first(p2(K, a), p2(K, b)), `${a} має їхати раніше за ${b}`); assert.ok(!K.first(p2(K, b), p2(K, a)), `${b} не має переваги над ${a}`); };
  yes(J, 'S>W', 'N>S'); yes(J, 'W>S', 'E>S'); yes(J, 'W>E', 'N>S');   // головна – перед бічними, навіть коли повертає
  yes(J, 'S>W', 'W>E'); yes(J, 'S>W', 'W>N');                         // обидва на головній: хто праворуч
  yes(J, 'N>S', 'E>W');                                               // обидва на бічних: хто праворуч
  yes(P, 'W>E', 'E>S'); yes(P, 'E>W', 'W>N'); yes(P, 'S>N', 'W>E');   // зустрічний прямо – перед тим, хто ліворуч
});
test('світлофор: сусідні плечі ніколи не мають зеленого разом, протилежні мають одне світло, між фазами всім червоне', () => {
  for (const j of [TURN({ light: true }), PLAIN({ light: true })]) { const g = axes(j), of = id => g.get(id); assert.equal(of('S'), of('N')); assert.equal(of('W'), of('E')); assert.notEqual(of('S'), of('W')); }
  let clear = 0; for (let t = 0; t < 50; t += 0.25) { const a = armLight(t, 0, 0), b = armLight(t, 0, 1); assert.ok(a === 'red' || b === 'red', `обидва не червоні на ${t}`); clear += a === b ? 0.25 : 0; }
  assert.equal(clear, 2 * LIGHT.clear); assert.equal(armLight(0, 0, 0), 'green'); assert.equal(armLight(0, 0, 1), 'red');
});
test('бічний чекає, доки головною хтось їде, і рушає, щойно вільно', () => {
  const X = createCrossflow(TURN()), side = X.add('N', 'S', 'car', 80, 8), main = X.add('S', 'W', 'car', 60, 11), c = X.J.clash(side.path, main.path); let first = ''; run(X, 30, { spawn: false, each: () => { if (first) return; if (side.d > c.a0) first = main.d - main.len > c.b1 ? 'main' : 'side'; } }); assert.equal(first, 'main'); assert.equal(X.cars.length, 0, 'хтось не проїхав');
});
for (const [name, j] of [['Т', TEE], ['Х із поворотом головної', TURN], ['Х прямо', PLAIN], ['Х зі світлофором', () => TURN({ light: true })], ['кільце', ROUND]]) for (const snow of [false, true]) test(`потік 4 хв, ${name}${snow ? ', сніг' : ''}: без дотиків і різких гальмувань, ніхто не застряг`, () => {
  for (const seed of [1, 2]) { const X = createCrossflow(j(), { seed, rate: 6, most: 12 }), J = X.J; let mt = 0, k = 0; const mains = j().arms.filter(a => a.main).map(a => a.id);
    const r = run(X, 240, { snow, each: () => { if (!J.round && (mt -= DT) <= 0) { const from = mains[k++ % 2]; mt = 4 + (k * 7919 % 5); if (!X.cars.some(c => c.path.from === from && c.d - c.len < 25)) X.add(from, k % 5 ? mains[k % 2] : j().arms.find(a => !a.main).id); } } });
    assert.deepEqual(r.hits, [], `сід ${seed}`); assert.ok(r.brake > (snow ? -3.05 : -4.5), `сід ${seed}: гальмували ${r.brake.toFixed(1)}`); assert.ok(r.held < (J.j.light ? 125 : 75), `сід ${seed}: чекали ${r.held.toFixed(0)} с`); assert.ok(r.done > 32, `сід ${seed}: проїхало ${r.done}`); }
});
test('кільце: хто на ньому, той не зупиняється', () => { for (const seed of [1, 2]) { const X = createCrossflow(ROUND(), { seed, rate: 11, most: 14 }), r = run(X, 400); assert.deepEqual(r.hits, []); assert.ok(r.ring > 2.2, `сід ${seed}: на кільці ${r.ring.toFixed(1)} м/с`); assert.ok(r.done > 120, `проїхало ${r.done}`); } });
test('кільце: виїзд зайнятий чергою – на нього не заїжджають, решта їде', () => {
  const X = createCrossflow(ROUND(), { seed: 5, rate: 8, most: 14 }), p = X.J.path('W', 'N'), plug = [{ id: 'x', path: p, d: p.out + 12, v: 0, len: 9, w: 2, a: 1, top: 10, go: true }]; const r = run(X, 60, { outer: plug }); assert.deepEqual(r.hits, []);
  for (const c of X.cars) if (c.d > c.path.stop + 3 && c.d < c.path.out) assert.notEqual(c.path.to, 'N', 'заїхав, хоча виїзд зайнятий');
});

/** Автопоїзд: веде себе сам за відповіддю gate, як автопілот: бік 1,1 м/с², спокійне гальмо */
const truck = (J, from, to, d, v = 8) => ({ id: 'T', path: J.path(from, to), d, v, len: 16.5, w: 2.55, a: 0.7, top: 13, side: 1.1, soft: 2.2, go: false, firm: true, held: 0, acc: 0 });
function haul(X, me, t, r) {
  const s = X.gate(me, t), J = X.J, cap = J.caps(me.path, 1.1, 16.5, 0.9)[Math.min(me.path.n - 1, Math.ceil(me.d))]; let a = Math.max(-1.5, Math.min(0.7, 0.8 * (Math.min(me.top, cap) - me.v)));
  if (s !== null) { const room = Math.max(0.05, s - 0.4), need = me.v * me.v / (2 * room); if (need > 0.7) a = -need; else a = Math.min(a, 0.3 * room - 0.3); r.most = Math.max(r.most, need > 0.7 ? need : 0); }
  if (r.was === null && s !== null && me.v * me.v / 2.2 > s + 0.5) r.flip = `t ${t.toFixed(1)}: ${s.toFixed(1)} м при ${me.v.toFixed(1)} м/с`; r.was = s; r.stop = s !== null && me.v < 0.1 ? r.stop + DT : 0; me.wait = s !== null && s < 4 && me.v < 0.5; me.stood = me.go ? 0 : (me.stood ?? 0) + (me.wait ? DT : 0);   // як у грі (nodes.js): за цим зустрічні бачать, що він довго чекає
   r.wait = Math.max(r.wait, r.stop); me.v = Math.max(0, me.v + a * DT); me.d += me.v * DT; me.acc = a;
}
for (const [name, j, from, to] of [['X, головною ліворуч', TURN, 'S', 'W'], ['X, головною праворуч', TURN, 'W', 'S'], ['X зі світлофором', () => TURN({ light: true }), 'S', 'W'], ['кільце прямо', ROUND, 'S', 'N'], ['кільце, розворот', ROUND, 'S', 'S']]) test(`автопоїзд: ${name} – без дотиків, відповідь стала, чекає недовго`, () => {
  for (let seed = 1; seed <= 6; seed++) { const X = createCrossflow(j(), { seed, rate: 8, most: 12 }); run(X, 25); const me = truck(X.J, from, to, 18), r = { was: undefined, most: 0, stop: 0, wait: 0, flip: '' }; let t = 25; const outer = [me], hits = [];
    for (; t < 200 && me.d < me.path.len - 2; t += DT) { X.step(DT, t, outer); haul(X, me, t, r); for (const c of X.cars) if (c.path.from !== from && touch(X.J, c, me)) hits.push(`${c.path.id}#${c.id} d${c.d.toFixed(0)} t ${t.toFixed(1)}`); }
    assert.deepEqual(hits, [], `сід ${seed}`); assert.equal(r.flip, '', `сід ${seed}: передумав`); assert.ok(r.most < 2.4, `сід ${seed}: гальмував ${r.most.toFixed(1)}`); assert.ok(r.wait < 45, `сід ${seed}: чекав ${r.wait.toFixed(0)} с`); assert.ok(me.d >= me.path.len - 2, `сід ${seed}: не доїхав`); }
});
test('автопоїзд на дузі головної: зустрічний чекає за 20 м до неї', () => {
  const X = createCrossflow(TURN()), J = X.J, me = truck(J, 'S', 'W', J.path('S', 'W').arc0 + 5, 5); me.go = true; const c = { id: 1, path: J.path('W', 'S'), d: 30, v: 10, len: 4.4, w: 1.8, a: 1.5, top: 13, go: false };
  X.step(DT, 0, [me, c], { spawn: false }); const s = X.gate(c, 0); assert.ok(Math.abs(c.d + s - (c.path.arc0 - 20)) < 0.5, `чекає за ${(c.path.arc0 - c.d - s).toFixed(1)} м`); me.d = me.path.arc1 + 20; X.step(DT, 1, [me, c], { spawn: false }); assert.equal(X.gate(c, 1), null);
});
test('автопоїзд на головній: бічний, що довго чекає, його не зупиняє', () => {
  const X = createCrossflow(TURN()), me = truck(X.J, 'S', 'W', 25), c = X.add('N', 'S', 'car', X.J.path('N', 'S').stop - 1.2, 0); c.held = 60; c.wait = true; X.step(DT, 0, [me], { spawn: false }); assert.equal(X.gate(me, 0), null);
});
test('дуга головної: довгий зустрічний уже гальмує, щоб пропустити автопоїзд гравця, – рішення не перекидається за крок до дуги', () => {
  const J = createJunction(TURN()), p = J.path('S', 'W'), o = J.path('W', 'S'), line = o.arc0 - GAP.keep; let blinks = 0, gave = 0;
  for (const side of [1.6, 0.8]) for (let late = 0; late < 1; late += 0.1) {   // побачив автопоїзд і гальмує рівно межею «ще встигає» або трохи м'якше
    const b = side < 1 ? 1 : 1.5, me = { firm: true, path: p, len: 17, v: 7, d: p.arc0 - 38, side }, bus = { id: 26, path: o, len: 13, w: 2.5, v: 8, d: 0, side, go: false }; bus.d = line - bus.v ** 2 / (2 * b) - 0.3;
    for (let t = 0; t < 6; t += DT) { const s = J.aside(me, [me, bus]); if (s !== null) blinks++; else if (bus.v < 6) gave++; bus.v = Math.max(0, bus.v - (b - late * 0.3) * DT); bus.d += bus.v * DT; me.d = Math.min(p.arc0 - 21, me.d + me.v * DT); if (bus.v < 0.2) break; }
  }
  assert.ok(gave > 100); assert.equal(blinks, 0, 'гравець починав гальмувати, хоч йому вже поступилися');
  const me = { firm: true, path: p, len: 17, v: 7, d: p.arc0 - 45 }, bus = { id: 26, path: o, len: 13, w: 2.5, v: 12, d: line - 20, go: false }; assert.ok(J.aside(me, [me, bus]) > 0, 'хто справді не встигне стати, того пропускають');
});
test('на своєму червоному місце, де чекати, не стрибає ближче, коли довгий назустріч рушає на своє зелене', () => {
  const j = TURN({ light: true }), J = createJunction(j), g = axes(j); let seen = 0;
  for (const [a, b] of [['S', 'W'], ['W', 'S']]) { const p = J.path(a, b), o = J.path(b, a); let t = 0; while (!(armLight(t, 0, g.get(a)) === 'red' && armLight(t, 0, g.get(b)) === 'green')) t += 0.25;
    for (const len of [12.5, 13, 16]) { const me = { id: 'player', firm: true, path: p, len: 17, v: 3, d: p.arc0 - 20 - 14 }, spot = v => { const s = J.aside(me, [me, { id: 26, path: o, len, w: 2.5, v, d: o.stop - 1, go: v > 0 }], t); return s === null ? 1e9 : s; }; const at = [0, 0.5, 1, 1.5, 2.5].map(spot); assert.ok(Math.max(...at) - Math.min(...at) < 0.1, `${p.id}: місце стрибає ${at.map(x => x.toFixed(0))}`); if (at[0] < 1e8) seen++; } }
  assert.ok(seen > 0, 'правило мало спрацювати');
});
test('машина повертає плавно: на кожному шляху кожного вузла кут змінюється не швидше, ніж вимагає дуга', () => {
  const at = {}, all = [TURN(), TEE(), PLAIN(), TURN({ light: true }), ROUND(), ...Object.keys(REGIONS).flatMap(id => createLayout(id).roads.network.junctions ?? [])]; let n = 0;
  for (const j of all) { const J = createJunction(j); for (const a of j.arms) for (const b of j.arms) { const p = a === b && j.kind !== 'round' ? null : J.path(a.id, b.id); if (!p) continue; n++; let was = null;
    for (let d = 0; d < p.len; d += 0.1) { const h = J.place(p, d, at).heading; if (was !== null) { const i = Math.floor(d), k = Math.max(...[-2, -1, 0, 1, 2, 3].map(q => Math.abs(p.ks[Math.min(p.n - 1, Math.max(0, i + q))]))), step = Math.abs(Math.atan2(Math.sin(h - was), Math.cos(h - was))); assert.ok(step < 0.1 * k * 1.5 + 0.002, `${j.id} ${p.id} за ${d.toFixed(1)} м: ${(step / D).toFixed(2)}° за 0,1 м при кривині ${k.toFixed(3)}`); } was = h; } } }
  assert.ok(n > 60);
});
test('кузов у потоці не смикається: ні на трасі, ні коли вузол бере машину з траси', async () => {
  const { createTrafficSim } = await import('../src/traffic/sim.js'); const T = a => Math.atan2(Math.sin(a), Math.cos(a)), dt = 1 / 60; let turned = 0, taken = 0;
  for (const [id, seed] of [['kolo_dnipro', 1], ['x_kharkiv', 2]]) { const net = createLayout('east').roads.network, j = net.junctions.find(q => q.id === id), sim = createTrafficSim(net, { count: 28, seed, tractors: 1, slow: ['tractor'], patrol: true }), mem = new Map(); for (let i = 0; i < 100 / dt; i++) { sim.update(dt, j.s, null); for (const c of sim.cars) { const m = mem.get(c); if (!c.active || c.body || c.v < 1) { mem.delete(c); continue; } if (m && Math.hypot(c.x - m.x, c.z - m.z) < 2) { const d = Math.abs(T(c.heading - m.h)) * 180 / Math.PI; assert.ok(d < 0.8, `${id}, ${c.kind} на ${(i * dt).toFixed(1)} с, ${m.mode} → ${c.mode}: ${d.toFixed(2)}° за кадр`); if (d > 0.2) turned++; if (m.mode === 'lane' && c.mode === 'cross') taken++; } mem.set(c, { x: c.x, z: c.z, h: c.heading, mode: c.mode }); } } }
  assert.ok(turned > 100 && taken > 10, `поворотів ${turned}, узято вузлом ${taken}`);
});
