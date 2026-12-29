// Запобіжник від глухих кутів (src/traffic/unjam.js): через потік гравець не стоїть довше за 45 с. Довгий прогін: node dev/audit/dead.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { createUnjam, UNJAM } from '../src/traffic/unjam.js'; import { ASIDE, KINDS, LANE_C, SLOW_ONES, createTrafficSim, idm } from '../src/traffic/sim.js'; import { obbHit } from '../src/truck/collide.js'; import { net, parked, terrain } from '../dev/audit/ride.mjs';
const H = 1 / 30, EYE = { x: 0, z: 0, heading: 0 };   // кабіна дивиться в бік −z
const car = (id, o = {}) => ({ id, active: true, kind: 'car', mode: 'lane', v: 0, s: 100 + id * 10, x: 0, z: -10 - id * 10, k: KINDS.car, ...o });
/** Стоять sec секунд: коли хто дістав дозвіл, кого прибрано */
function wait(cars, sec, me = {}) { const gone = [], U = createUnjam({ cars, remove: c => { c.active = false; gone.push(c.id); } }), first = {}; let t = 0; for (; t < sec; t += H) { U.update(H, t, { v: 0, s: 0, first: cars[0], red: false, eye: EYE, ...me }); for (const c of cars) if (c.must > t) first[c.id] ??= t; } return { U, gone, first, cars }; }

test('двоє чекають одне на одного: через 15 с дозвіл дістає той, хто через гравця стоїть, а не раніше', () => {
  const r = wait([car(0, { why: 'player' })], 20); assert.ok(r.first[0] > UNJAM.go - 0.1 && r.first[0] < UNJAM.go + 0.5, `на ${r.first[0]}`); assert.equal(r.U.count, 1); assert.equal(r.gone.length, 0);
});
test('ланцюжок: дозвіл дістають усі до першого, коло з трьох теж розв\'язується', () => {
  const a = car(0), b = car(1), c = car(2, { mode: 'join' }); a.why = b; b.why = c; c.deny = a; const r = wait([a, b, c], 20); for (const i of [0, 1, 2]) assert.ok(r.first[i] < 16, `машина ${i}`); assert.equal(r.U.count, 1);
});
test('не спрацьовує: перший стоїть на червоне, хтось їде, гравець на червоному чи у дворі, машина після удару', () => {
  const red = [car(0), car(1, { red: true })]; red[0].why = red[1]; const go = [car(0), car(1, { v: 3 })]; go[0].why = go[1];
  for (const [who, cars, me] of [['червоне', red], ['потік їде', go], ['гравець на червоному', [car(0)], { red: true }], ['двір', [car(0)], { first: null }], ['після удару', [car(0, { body: {} })]], ['з аварійкою', [car(0, { mode: 'park' })]], ['гравець їде', [car(0)], { v: 3 }]]) { const r = wait(cars, 60, me); assert.equal(r.U.log.length, 0, who); assert.deepEqual(r.first, {}, who); assert.equal(r.gone.length, 0, who); }
});
test('через 30 с зникає лише той, кого з кабіни не видно; хто на видноті, звільняє смугу', () => {
  const a = car(0), b = car(1, { z: -120 }), c = car(2, { z: -230 }), d = car(3, { z: 90 }); a.why = b; b.why = c; c.why = d; const r = wait([a, b, c, d], 40); assert.deepEqual(r.gone.sort(), [2, 3]); assert.ok(b.shoo > UNJAM.clear, 'перший на видноті не з\'їжджає'); assert.equal(a.shoo, undefined);
});

const road = { length: 1e5, controls: [], at: (s, o) => Object.assign(o, { x: 0, z: -s, y: 0, heading: 0, k: 0, limitKmh: 90 }) }, A = {}, B = {}, HIT = {}, box = (c, o) => Object.assign(o, { x: c.x, z: c.z, heading: c.heading, hw: c.k.hw, hl: c.k.hl });
test('невідома вада ввічливості: машина стала поперек правил і їде лише з дозволу запобіжника – гравець стоїть менше за 45 с, дотиків немає', () => {
  for (const kind of ['car', 'van', 'bus', 'truck', ...Object.keys(SLOW_ONES)]) for (const lat of [LANE_C, 3, 4.2]) for (const other of [null, 0.5, 6]) for (const deaf of [false, true]) {   // deaf – і на дозвіл не зважає: лишається тільки з'їзд на узбіччя
    const k = KINDS[kind] ?? SLOW_ONES[kind], sim = createTrafficSim(road, { count: 2, seed: 1 }), [c, v] = sim.cars, who = `${kind} lat ${lat}, попереду ${other}, ${deaf ? 'глуха' : ''}`, base = { active: true, dir: 1, v: 0, acc: 0, over: null, passT: 99, stuck: 0, flash: 0, wait: 0, queue: 0, rest: 1e9, stop: -1, f: 1, yaw: 0, py: 0, free: '', body: null, color: 0, blink: 0 };
    Object.assign(c, base, { kind, k, s: 1000, ps: 1000, lat, pl: lat, mode: 'halt', at: 1000, dwell: 1e9 }); if (other === null) v.active = false; else { const s = 1000 + k.hl + 3 + other; Object.assign(v, base, { kind: 'van', k: KINDS.van, s, ps: s, lat: ASIDE + 0.3, pl: ASIDE + 0.3, mode: 'park' }); }
    const pl = { on: true, s: 1000 - k.hl - 6, lat: LANE_C, tail: LANE_C, dir: 1, v: 0, front: 3.05, rear: 13, hw: 1.27, cross: false, gateS: null, parts: [{}, {}] }; let still = 0, max = 0; const own = new Set([c.id, v.id]);
    for (let t = 0; t < 100 && pl.s < 1080; t += H) {
      const free = c.shoo > sim.time || !deaf && c.must > sim.time; if (!free && c.s < 1003 && c.lat < 4.6) Object.assign(c, { mode: 'halt', at: c.s, dwell: 1e9, v: 0 }); else if (c.lat > 4.6 && c.mode === 'halt') c.dwell = 5; if (other === null) v.active = false;
      let gap = 99, vo = 0; for (const o of sim.cars) if (o.active && Math.abs(o.lat - pl.lat) < o.k.hw + 1.5) { const g = o.s - pl.s - 3.05 - o.k.hl; if (g > -2 && g < gap) { gap = g; vo = o.v; } }
      pl.v = Math.max(0, pl.v + idm(pl.v, 12, Math.max(0.1, gap), pl.v - vo, KINDS.truck) * H); pl.s += pl.v * H; pl.parts[0] = { x: LANE_C, z: -pl.s, heading: 0, hw: 1.27, hl: 3.05 }; pl.parts[1] = { x: LANE_C, z: -pl.s + 6.3, heading: 0, hw: 1.27, hl: 6.8 }; sim.update(H, pl.s, pl);
      still = pl.v < 0.2 ? still + H : 0; max = Math.max(max, still); assert.equal(sim.loose.length, 0, `${who}: удар на ${t.toFixed(0)} с`); if (other !== null && c.active && v.active) assert.ok(!obbHit(box(c, A), box(v, B), HIT) || HIT.depth < 0.02, `${who}: машини зачепилися`); assert.ok(c.active, `${who}: зник на очах`); assert.ok(own.has(c.id));
    }
    assert.ok(max < 45, `${who}: стояв ${max.toFixed(0)} с, ${c.mode} lat ${c.lat.toFixed(2)}`); assert.ok(pl.s >= 1080, `${who}: не проїхав, s ${pl.s.toFixed(0)}`);
  }
});
test('на кожному вузлі: ніхто не наважується їхати – черга з гравцем однаково рушає', { skip: !net.junctions?.length }, () => {
  for (const j of net.junctions) {
    const sim = createTrafficSim(net, { count: 28, seed: 4 }), N = sim.nodes.list.find(n => n.j === j), arm = r => j.arms.find(a => a.ring === r).id, p = N.J.path(arm('in'), arm('out')); let u = p.stop - 60, v = 6, still = 0, max = 0, t = 0; const gate = N.J.gate; N.J.gate = (me, all, now) => { const s = gate(me, all, now); return me.firm || me.go || me.d < p.stop - 30 ? s : Math.max(0, me.path.stop - me.d); };
    const pose = d => { const i = Math.max(1, Math.min(p.n - 1, Math.round(d))); return { x: p.xs[i], z: p.zs[i], heading: Math.atan2(p.xs[i - 1] - p.xs[i], p.zs[i - 1] - p.zs[i]), hw: 1.27 }; }, pl = { on: true, dir: 1, lat: LANE_C, tail: LANE_C, front: 3.05, rear: 13, hw: 1.27, cross: false, gateS: null };
    for (; t < 400 && u < p.out; t += H) {
      const q = net.project(pose(u - 3).x, pose(u - 3).z, {}); Object.assign(pl, { s: q.s, lat: N.J.round && u > p.stop ? LANE_C : q.lat, tail: LANE_C, v, parts: [{ ...pose(u - 3.05), hl: 3.05, speed: v }, { ...pose(u - 10), hl: 6.8 }] }); sim.update(H, j.s, pl); const g = sim.gate(), near = sim.before(pl, 0, null, 40), gap = Math.min(near?.gap ?? 99, g?.leader?.gap ?? 99), stop = g?.stop ?? null;
      let a = idm(v, 8, Math.max(0.1, gap), v - Math.min(near && near.gap <= gap ? near.v : 99, g?.leader && g.leader.gap <= gap ? g.leader.v : 99, 8), KINDS.truck); if (stop !== null) a = Math.min(a, idm(v, 8, stop + 1, v, KINDS.truck)); v = Math.max(0, v + a * H); u += v * H; still = v < 0.2 ? still + H : 0; max = Math.max(max, still);
    }
    assert.ok(u >= p.out - 1, `${j.id}: не проїхав, до лінії ${(p.stop - u).toFixed(0)} м, стояв ${max.toFixed(0)} с; ${JSON.stringify(sim.unjam.log.slice(-2))}`); assert.ok(max < 45 + (j.light ? 16 : 0), `${j.id}: стояв ${max.toFixed(0)} с; ${JSON.stringify(sim.unjam.log)}`);
  }
});

/** Гравець на 45 км/год зачепив ряд припаркованих і став, ззаду за room м – черга з n машин. Повертає, коли за причепом з'явилося 7 м, найменшу відстань між машинами черги й чи звільнилася смуга, щойно гравець від'їхав назад */
function boxedIn(s0, dir, room, n, { node = true } = {}) {
  const L = net.length, w = d => { d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; }, P = {}, REAR = 14.2, lat = 3.36 * dir, rest = parked.map(c => ({ ...c })), sim = createTrafficSim(net, { count: 12, seed: 1, rest, ground: terrain.heightAt }), pose = (s, hl, v) => { net.at(((s % L) + L) % L, P); const h = P.heading + (dir > 0 ? 0 : Math.PI); return { x: P.x + Math.cos(P.heading) * lat, z: P.z - Math.sin(P.heading) * lat, heading: h, hw: 1.27, hl, w: 0, vx: -Math.sin(h) * v, vz: -Math.cos(h) * v, speed: v }; };
  let s = s0 - dir * 60, v = 12.5, hit = false, stood = 0, free = null, near = 99, clear = null, back = 0, knocked = false; const line = sim.cars.slice(0, n), put = c => { for (const o of sim.cars) if (!line.includes(o)) o.active = false; let at = s - dir * (REAR + room); for (const q of line) { Object.assign(q, { active: true, kind: 'van', k: KINDS.van, dir, s: at - dir * KINDS.van.hl, lat: LANE_C * dir, pl: LANE_C * dir, v: 0, f: 1, acc: 0, mode: 'lane', body: null, limp: false, free: '', role: null, over: null, passT: 99, stuck: 0, yaw: 0, py: 0, wait: 0, queue: 0, rest: 1e9, stop: -1 }); q.ps = q.s; at -= dir * (2 * KINDS.van.hl + 1.5); } };
  for (let t = 0; t < 200; t += H) {
    if (!hit && sim.loose.length) hit = true; if (hit && v > 0) { v = Math.max(0, v - 7 * H); if (v === 0) put(); } if (!hit || v === 0 && stood < 0.1) for (const o of sim.cars) if (!line.includes(o) || !hit) o.active = false;
    if (free !== null && back < 6) { back += 0.8 * H; v = -0.8; if (back >= 6) v = 0; } s += v * dir * H; if (hit && v <= 0) stood += H; for (const o of sim.cars) if (!line.includes(o)) o.active = false;
    sim.update(H, s, { on: true, s: ((s % L) + L) % L, lat, tail: lat, dir, v, front: 3.05, rear: REAR, hw: 1.27, cross: false, gateS: null, mass: 29700, parts: [{ ...pose(s, 3.05, v), m: 9000, I: 45000 }, { ...pose(s - dir * 7.4, 6.8, v), m: 20000, I: 320000 }] });
    if (stood > 0.1) { const g = w(s - line[0].s) * dir - REAR - KINDS.van.hl; if (back < 6) { near = Math.min(near, g); for (let i = 1; i < n; i++) near = Math.min(near, w(line[i - 1].s - line[i].s) * dir - 2 * KINDS.van.hl); } if (line.some(c => c.body)) knocked = true; if (free === null && g > 7) free = stood; if (clear === null && back >= 6 && !sim.loose.some(c => c.id >= 1000 && Math.abs(c.lat) - c.k.hw < 3.75 && w(c.s - s) * dir > 0)) clear = stood; }
  }
  return { hit, free, near, clear, knocked };
}
test('зачепив припаркованих і став, а ззаду впритул черга: вона здає назад, розбиті звільняють смугу', { skip: !net.junctions?.length }, () => {
  for (const [room, n] of [[1, 1], [2, 1], [1.5, 4]]) { const r = boxedIn(20844, -1, room, n), who = `за ${room} м, у черзі ${n}`; assert.ok(r.hit, `${who}: нікого не зачепив, перевірка нічого не варта`); assert.ok(r.free !== null && r.free < 45, `${who}: місця за причепом немає, ${r.free?.toFixed(0)} с`); assert.ok(!r.knocked, `${who}: машина з черги зачепила автопоїзд`); assert.ok(r.near > 0.4, `${who}: машини зійшлися до ${r.near.toFixed(2)} м`); assert.ok(r.clear !== null && r.clear < 130, `${who}: смугу попереду не звільнено, ${r.clear?.toFixed(0)} с`); }
});
