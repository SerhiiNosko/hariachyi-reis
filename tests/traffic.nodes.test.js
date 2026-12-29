// Перехрестя й кола в потоці (src/traffic/nodes.js) на справжніх дорогах. Поки network.junctions немає, перевіряти нічого.
import test from 'node:test'; import assert from 'node:assert/strict';
import { net } from '../dev/audit/ride.mjs'; import { createTrafficSim, KINDS, SLOW_ONES, LANE_C } from '../src/traffic/sim.js'; import { obbHit } from '../src/truck/collide.js'; import { axes, createJunction } from '../src/traffic/junction.js'; import { createCrossflow } from '../src/traffic/crossflow.js';
const J = net.junctions ?? [], skip = !J.length && 'у цьому світі немає перехресть', box = (c, o) => { const k = c.body ?? c.k; return Object.assign(o, { x: c.x, z: c.z, heading: c.heading, hw: k.hw, hl: k.hl }); };
const free = sim => { for (const c of sim.cars) if (c.mode !== 'cross') { c.active = false; c.rest = 1e9; } };
test('на кожному вузлі машини розминаються без дотиків і їдуть з бічних плечей', { skip }, () => {
  for (const j of J) for (const snow of [false, true]) {
    const sim = createTrafficSim(net, { count: 28, seed: 3 }), A = {}, B = {}, H = {}, side = new Set(); sim.snow = snow; let worst = 0, who = '';
    for (let i = 0; i < 90 * 30; i++) { sim.update(1 / 30, j.s, null); if (i % 6) continue; const a = sim.cars.filter(c => c.active && (c.x - j.x) ** 2 + (c.z - j.z) ** 2 < 200 ** 2); for (const c of a) if (c.id >= 28) side.add(c.id); for (let p = 0; p < a.length; p++) for (let q = p + 1; q < a.length; q++) if ((a[p].x - a[q].x) ** 2 + (a[p].z - a[q].z) ** 2 < 200 && obbHit(box(a[p], A), box(a[q], B), H) && H.depth > worst) { worst = H.depth; who = `${a[p].kind} ${a[p].mode} і ${a[q].kind} ${a[q].mode}, ${(i / 30).toFixed(0)} с`; } }
    assert.equal(worst, 0, `${j.id} ${snow ? 'сніг' : 'сухо'}: ${who}`); assert.ok(side.size >= 3, `${j.id}: з бічних плечей ${side.size}`);
  }
});
const near = (d, extra) => {   // автопоїзд за d метрів до центра кола, смугою
  const j = J.find(q => q.kind === 'round'), sim = createTrafficSim(net, { count: 28, seed: 5, tractors: 1 }); sim.update(1 / 30, j.s, null); free(sim); const s = j.s - d, at = q => { const o = net.at(s + q, {}); return { x: o.x + Math.cos(o.heading) * LANE_C, z: o.z - Math.sin(o.heading) * LANE_C, heading: o.heading }; };
  const pl = { on: true, s, lat: LANE_C, tail: LANE_C, dir: 1, v: 0, front: 3, rear: 13, hw: 1.27, cross: false, gateS: null, parts: [{ ...at(0), hw: 1.27, hl: 3 }, { ...at(-7), hw: 1.27, hl: 6.2 }] }, c = sim.cars.find(c => c.role === 'tractor'); Object.assign(c, { active: true, dir: 1, v: 0, ps: s + extra.d, s: s + extra.d, pl: extra.lat, lat: extra.lat, dwell: 9, at: s + extra.d, over: null, body: null, stuck: 0, queue: 0, rest: 0, ...extra.o }); sim.update(1 / 30, s, pl); return sim.gate();
};
test('трактор, що став на узбіччя пропустити гравця, не попереду нього: інакше обидва чекали б вічно', { skip }, () => { for (const far of [200, 170]) for (const [kind, lat] of [['tractor', 4.95], ['combine', 5.2]]) for (const d of [2, 14]) { const g = near(far, { d, lat, o: { kind, k: SLOW_ONES[kind], mode: 'halt' } }); assert.ok(g, 'коло поруч'); assert.ok(!g.leader || g.leader.gap > 30, `${kind} за ${d} м, ${JSON.stringify(g)}`); } });
test('хто стоїть у смузі гравця перед колом – попереду', { skip }, () => { const g = near(170, { d: 14, lat: 0.6, o: { kind: 'car', k: KINDS.car, mode: 'abort' } }); assert.ok(g?.leader && g.leader.gap > 5 && g.leader.gap < 12, JSON.stringify(g)); });
// Куди їде автопоїзд: pl.to – плече з маршруту. Кузов ставимо просто на шлях вузла: d м від його початку
const lit = J.filter(j => j.light).flatMap(j => { const X = createJunction(j), id = r => j.arms.find(a => a.ring === r).id; return j.arms.filter(a => !a.ring).flatMap(a => [['in', 'out', 1], ['out', 'in', -1]].map(([r, o, dir]) => ({ j, a, dir, side: X.path(id(r), a.id), main: X.path(id(r), id(o)), who: `${j.id}: ${r} → ${a.id}` }))); });
const stand = () => { const pl = { on: false, parts: [] }; return { pl, at(sim, j, p, d, { on = true, dir = 1, to = null, back = false } = {}) {
  const body = q => { const i = Math.max(1, Math.min(p.n - 1, Math.round(q))), h = Math.atan2(p.xs[i - 1] - p.xs[i], p.zs[i - 1] - p.zs[i]) + (back ? Math.PI : 0); return { x: p.xs[i], z: p.zs[i], heading: h, hw: 1.27, speed: 4 }; };
  Object.assign(pl, { on, dir, to, s: j.s, lat: LANE_C * dir, tail: LANE_C * dir, v: 4, front: 3, rear: 13, hw: 1.27, cross: false, gateS: null, parts: [{ ...body(d - 3), hl: 3 }, { ...body(d - 10), hl: 6.2 }] }); sim.update(1 / 30, j.s, pl); return sim.gate(); } }; };
test('автопоїзд звертає на бічне плече: потік знає про це з pl.to, і далі, коли тягач уже не на трасі', { skip }, () => {
  for (const { j, a, dir, side, main, who } of lit) { const sim = createTrafficSim(net, { count: 1, seed: 2 }), T = stand(), far = side.stop - 25;
    assert.equal(T.at(sim, j, main, far, { dir }).to, main.to, `${who}: без маршруту – далі трасою`); assert.equal(T.at(sim, j, side, far, { dir, to: a.id }).to, a.id, `${who}: з маршруту`); assert.equal(T.at(sim, j, main, far, { dir, to: 'немає такого' }).to, main.to, `${who}: чуже плече не рахується`);
    const g = T.at(sim, j, side, side.out - 3, { on: false, to: a.id }); assert.equal(g?.to, a.id, `${who}: тягач уже на плечі`); assert.equal(g.inside, true);
  }
});
test('без маршруту намір видно з того, куди повернуто тягач; хто їде плечем назустріч – не учасник', { skip }, () => {
  for (const { j, a, dir, side, main, who } of lit) { const sim = createTrafficSim(net, { count: 1, seed: 2 }), T = stand(); T.at(sim, j, main, side.stop - 25, { dir }); assert.equal(T.at(sim, j, side, side.out - 3, { on: false })?.to, a.id, `${who}: повертає сам`);
    const T2 = stand(), s2 = createTrafficSim(net, { count: 1, seed: 2 }); assert.equal(T2.at(s2, j, side, side.out - 3, { on: false }), null, `${who}: під'їхав не трасою`);
    const T3 = stand(), s3 = createTrafficSim(net, { count: 1, seed: 2 }); T3.at(s3, j, main, side.stop - 25, { dir }); assert.equal(T3.at(s3, j, side, side.out + 20, { on: false, to: a.id, back: true }), null, `${who}: назустріч`);
  }
});
// Дві фази: зелене разом мають лише плечі одне навпроти одного. g – фаза плеча, при off = 0 її зелене починається на 25·g с
const greenOf = (j, id) => axes(j).get(id) * 25 + 6;
test('на своє зелене прямо й праворуч автопоїзд їде одразу, ліворуч пропускає зустрічного; сусідні вулиці стоять на червоному', { skip }, () => {
  let n = 0, left = 0, red = 0; for (const j of J.filter(j => j.light)) { const X = createJunction({ ...j, off: 0 }), G = axes(j);
    for (const mine of j.arms) for (const to of j.arms) for (const his of j.arms) for (const go of j.arms) { if (to === mine || his === mine || go === his) continue; const p = X.path(mine.id, to.id), q = X.path(his.id, go.id); if (!X.clash(q, p)) continue; const t = greenOf(j, mine.id), same = G.get(mine.id) === G.get(his.id), who = `${p.id} проти ${q.id}`;
      const me = { id: 'player', firm: true, path: p, d: p.stop - 0.5, v: 0, len: 16, w: 2.5, a: 0.5, side: 1.1, held: 0 }, c = { id: 3, path: q, d: q.stop - 0.5, v: 0, len: 4.4, w: 1.8, a: 1.6, side: 1.6, held: 0 }, all = [me, c], mineGo = X.gate(me, all, t);
      if (!same) { assert.notEqual(X.gate(c, all, t), null, `${who}: у нього червоне`); assert.equal(mineGo, null, `${who}: гравець не чекає того, хто на червоному`); red++; }
      else if (p.left && !q.left) { let held = 0; for (let far = 5; far <= 150; far += 5) { me.go = c.go = false; Object.assign(c, { d: q.stop - far, v: 10 }); if (X.gate(me, all, t) !== null) held++; } assert.ok(held >= 4, `${who}: ліворуч пропускає зустрічного, зупинив ${held} разів`); left++; } else { assert.equal(mineGo, null, `${who}: гравець їде`); n++; } } }
  assert.ok(n >= 5 && left >= 5 && red >= 20, `їде ${n}, пропускає ${left}, червоних ${red}`);
});
test('автопоїзд на бічному плечі – учасник: потік знає, звідки й куди він їде', { skip }, () => {
  for (const { j, a } of lit) { const X = createJunction(j); for (const r of j.arms.filter(q => q.id !== a.id)) { const p = X.path(a.id, r.id), sim = createTrafficSim(net, { count: 1, seed: 2 }), T = stand(); T.pl.via = { from: a.id, to: r.id }; const g = T.at(sim, j, p, p.stop - 12, { on: false }); assert.equal(g?.from, a.id); assert.equal(g.to, r.id); assert.equal(g.inside, false); assert.equal(T.at(sim, j, p, p.stop + 3, { on: false }).inside, true);
    const T2 = stand(), g2 = T2.at(createTrafficSim(net, { count: 1, seed: 2 }), j, p, p.stop - 12, { on: false }); assert.equal(g2?.from, a.id, `${p.id}: без via`); } }
});
test('гравець стоїть біля лінії й не рушає: за кілька секунд право проїзду минає, і решта їде', { skip }, () => {
  const j = J.find(q => q.light), sim = createTrafficSim(net, { count: 28, seed: 4 }), T = stand(), a = j.arms.find(q => !q.ring), p = createJunction(j).path(a.id, j.arms.find(q => q.ring === 'out').id); let passed = new Set();
  T.at(sim, j, p, p.stop - 0.5, { on: false }); for (const q of T.pl.parts) q.speed = 0; for (let i = 0; i < 150 * 30; i++) { T.pl.on = false; sim.update(1 / 30, j.s, T.pl); for (const c of sim.cars) if (c.active && c.mode === 'cross' && c.path.from !== a.id && !c.path.along && c.d > c.path.out) passed.add(c.id + c.path.id); }
  assert.ok(passed.size >= 3, `проїхало з бічних ${passed.size}`);
});
test('фургон не рушає з плеча, доки на нього повертає автопоїзд: причіп замітає ширше за шлях тягача', { skip }, () => {
  let n = 0; for (const { j, a, side } of lit) if (!side.straight) { const X = createJunction({ ...j, off: 0 }), go = j.arms.find(q => q.ring && q.id !== side.from), p = X.path(a.id, go.id), c = { id: 3, path: p, d: p.stop - 0.5, v: 0, len: 5.8, w: 2, a: 1.4, side: 1.6, held: 0 }, me = { id: 'player', firm: true, path: side, d: side.out - 2, v: 4, len: 16, w: 2.5, a: 0.5, side: 1.1, go: true, held: 0 };
    assert.notEqual(X.gate(c, [me, c], greenOf(j, a.id)), null, `${p.id}: причіп ще на дузі`); Object.assign(me, { d: side.out + 40 }); c.go = false; assert.equal(X.gate(c, [me, c], greenOf(j, a.id)), null, `${p.id}: хвіст минув`); n++; }
  assert.ok(n >= 8, `випадків ${n}`);
});
test('у смугу, якою до вузла мчить обгінник, з плеча не виїжджають', { skip }, () => {
  const j = J.find(q => q.kind !== 'round' && !q.light), X = createCrossflow({ ...j, off: 0 }, { seed: 1, rate: 0 }), a = j.arms.find(q => !q.ring), out = j.arms.find(q => q.ring === 'out').id, c = X.add(a.id, out, 'car', X.J.path(a.id, out).stop - 30, 8);
  for (let i = 0; i < 300; i++) X.step(1 / 30, i / 30, [], { spawn: false, wrong: new Set([out]) }); assert.ok(c.d <= c.path.stop + 0.4 && c.v < 0.1, `стоїть: d ${c.d}, лінія ${c.path.stop}`); for (let i = 300; i < 600; i++) X.step(1 / 30, i / 30, [], { spawn: false }); assert.ok(c.d > c.path.out, 'поїхав, щойно смуга вільна');
});
test('на коло, яким без перерви їдуть, бічного впускають: чекає не довше 45 с', { skip }, () => {
  for (const j of J.filter(q => q.kind === 'round')) for (const a of j.arms.filter(q => !q.ring)) {
    const X = createCrossflow({ ...j, off: 0 }, { seed: 1, rate: 0, most: 99 }), id = r => j.arms.find(q => q.ring === r).id, main = X.J.path(id('in'), id('out')), c = X.add(a.id, id('out'), 'car', X.J.path(a.id, id('out')).stop - 1, 0); let t = 0, next = 0;
    for (; t < 90 && !c.go; t += 1 / 30) { if (t >= next && !X.cars.some(q => q.path === main && q.d < main.stop - 48)) { X.add(main.from, main.to, 'car', main.stop - 60, 6); next = t + 3.4; } X.step(1 / 30, t, [], { spawn: false }); } assert.ok(c.go && t < 45, `${j.id}, ${a.id}: ${t.toFixed(0)} с`);
  }
});
test('хто довго чекає, того пропускає потік, але гравець не поступається нікому', { skip }, () => {
  const wait = o => ({ v: 0, len: 4.4, w: 1.8, a: 1.5, side: 1.6, held: 35, stood: 35, wait: true, go: false, ...o }), run = (o) => ({ v: 7, len: 4.4, w: 1.8, a: 1.5, side: 1.6, held: 0, stood: 0, go: false, ...o }); let n = 0, waits = 0;
  for (const j of J) { const X = createJunction({ ...j, off: 0 }), id = r => j.arms.find(q => q.ring === r).id, main = X.path(id('in'), id('out')); if (j.light) continue;
    for (const a of j.arms.filter(q => !q.ring)) { const p = X.path(a.id, id('out')), b = wait({ id: 1, path: p, d: p.stop - 1 }); if (!X.clash(main, p)) continue;
      for (let d = 18; d <= 60; d += 3) { const car = run({ id: 2, path: main, d: main.stop - d }), me = run({ id: 'player', firm: true, path: main, d: main.stop - d }); b.go = false; assert.equal(X.gate(b, [car, b], 5), null, `${j.id} ${a.id}, ${d} м: машина пропускає`); b.go = false; if (X.gate(b, [me, b], 5) !== null) waits++; b.go = false; X.gate(me, [me, b], 5); assert.notEqual(me.by, b, `${j.id} ${a.id}, ${d} м: гравець їде`); } n++; } } assert.ok(waits > 5, `перед гравцем чекають: ${waits}`);
  assert.ok(n >= 6, `випадків ${n}`);
});
test('на спільному зеленому тому, хто повертає ліворуч і прочекав усю чергу, дає рушити зустрічний, який стоїть менше', { skip }, () => {
  let n = 0; for (const j of J.filter(q => q.light)) { const X = createJunction({ ...j, off: 0 }), G = axes(j); for (const u of j.arms) for (const to of j.arms) for (const v of j.arms) { if (to === u || v === u || G.get(u.id) !== G.get(v.id)) continue; const p = X.path(u.id, to.id), q = X.path(v.id, u.id); if (!p.left || !X.clash(q, p)) continue; const t = greenOf(j, u.id), car = (id, path, stood) => ({ id, path, d: path.stop - 1, v: 0, len: 4.4, a: 1.5, side: 1.6, held: stood, stood, wait: true, go: false });
      const old = car(1, p, 40), young = car(2, q, 20); assert.equal(X.gate(old, [old, young], t), null, `${p.id}: рушає той, хто чекав довше`); let held = 0; for (let far = 5; far <= 80; far += 5) { const fresh = car(1, p, 5); if (X.gate(fresh, [fresh, { ...car(2, q, 0), d: q.stop - far, v: 10, wait: false }], t) !== null) held++; } assert.ok(held >= 3, `${p.id}: щойно під'їхав – пропускає, стояв ${held} разів`); n++; } }
  assert.ok(n >= 8, `випадків ${n}`);
});
test('хто не встиг обігнати чергу й став на зустрічній, того впускають назад у смугу', { skip }, () => {
  const j = J.find(q => q.kind !== 'round'), id = r => j.arms.find(q => q.ring === r).id, X = createCrossflow({ ...j, off: 0 }, { seed: 1, rate: 0, most: 99 }), p = X.J.path(id('in'), id('out')), P = X.J.place(p, p.stop - 40, {}), c = X.add(p.from, p.to, 'car', p.stop - 75, 8), f = X.add(p.from, p.to, 'car', p.stop - 30, 6), hole = { x: P.x, z: P.z, heading: P.heading, hl: 6.2, hw: 0.9, v: 0, lets: true }, start = f.d;
  for (let t = 0; t < 15; t += 1 / 30) X.step(1 / 30, t, [], { spawn: false, blocks: [hole] }); assert.ok(c.v < 0.1 && c.d < p.stop - 46, `позаду став: ${(c.d - p.stop).toFixed(1)}`); assert.ok(f.d > start + 5, 'хто попереду, їде далі');
});
