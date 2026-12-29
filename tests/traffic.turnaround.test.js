// Розворот автопоїзда серед потоку: колом (sim.around) і на бічному плечі (sim.hold з arm). Розвороти на кишенях і справжнє кермо – dev/turns/backs.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { net } from '../dev/audit/ride.mjs'; import { createTrafficSim } from '../src/traffic/sim.js'; import { readPlayer } from '../src/traffic/player.js';
const H = 1 / 30, node = id => net.junctions.find(j => j.id === id), L = net.length, mod = s => ((s % L) + L) % L;

/** Автопоїзд повільно їде повним колом назад у своє плече: тягач і причіп лежать на шляху, хвіст за 17 м від носа. Повертає дотики й те, чи бачив його потік увесь час */
function circle(id, dir, seed, flag) {
  const j = node(id), sim = createTrafficSim(net, { count: 28, seed }), J = sim.nodes.list.find(N => N.j.id === id).J, arm = j.arms.find(a => a.ring === (dir > 0 ? 'in' : 'out')).id, p = J.path(arm, arm), pl = {}, start = p.stop - 70, s0 = mod(j.s - dir * 90);
  for (let t = 0; t < 40; t += H) sim.update(H, s0, null); for (const c of sim.cars) if (c.active && Math.abs(sim.wrap(c.s - s0)) < 60) c.active = false;
  const at = d => J.place(p, d, {}), o0 = at(start - 14); let ax = o0.x, az = o0.z, d = start, v = 4, hits = 0, blind = 0, n = 0, at0 = '';   // ax, az – вісь причепа: її тягне шворінь, тож на дузі вона йде всередину, як у справжнього
  for (let t = 0; t < 200 && d < p.out + 40; t += H) {
    const q = at(d - 3), b = { x: q.x, z: q.z, heading: q.heading, hw: 1.27, hl: 3 }, kx = q.x + Math.sin(q.heading) * 0.6, kz = q.z + Math.cos(q.heading) * 0.6, l = Math.hypot(kx - ax, kz - az), fx = (kx - ax) / l, fz = (kz - az) / l; ax = kx - fx * 8; az = kz - fz * 8; const tb = { x: kx - fx * 6.8, z: kz - fz * 6.8, heading: Math.atan2(-fx, -fz), hw: 1.27, hl: 6.8 }; b.speed = v; readPlayer(net, b, tb, pl); pl.mass = 29700; if (flag) sim.around = d > p.stop - 60 && d < p.out + 12 ? id : null; sim.update(H, s0, pl);
    const g = sim.gate(), far = Math.min(d < p.stop && g?.stop != null ? g.stop - 0.5 : 99, g?.leader ? g.leader.gap - 2.5 : 99); v = Math.max(0, Math.min(4, v + 0.6 * H, Math.max(v - 2.5 * H, Math.sqrt(Math.max(0, 2 * 1.5 * far))))); d += v * H;
    if (d > p.stop + 2 && d < p.out - 2) { n++; if (!g?.inside) blind++; } for (const k of sim.knocks) if (!k.light) { hits++; at0 ||= `${t.toFixed(0)} с, ${(d - p.stop).toFixed(0)} м за лінією`; }
  }
  sim.around = null; return { done: d >= p.out + 40, hits, blind: blind / Math.max(1, n), at: at0 };
}
test('розворот колом: потік бачить автопоїзд до самого виїзду й не виїжджає перед ним', () => {
  for (const [id, dir, seed] of [['kolo_poltava', -1, 11], ['kolo_poltava', -1, 2], ['kolo_dnipro', 1, 5], ['kolo_dnipro', -1, 1]]) { const r = circle(id, dir, seed, true); assert.ok(r.done, `${id} ${dir} #${seed}: не завершив`); assert.equal(r.hits, 0, `${id} ${dir} #${seed}: удар, ${r.at}`); assert.equal(r.blind, 0, `${id} ${dir} #${seed}: ${(r.blind * 100).toFixed(0)} % кола потік його не бачить`); }
});
test('розворот на бічному плечі: з обох боків стають спокійно, місце вільне, потім їдуть далі', () => {
  const b = 130, half = 27, stop = 3; let stood = 0; for (const [id, arm] of [['x_berestyn', 'x_berestyn:ahead'], ['x_tsarychanka', 'x_tsarychanka:back'], ['kolo_dnipro', 'dnipro_port']]) for (const snow of [false, true]) {
    const j = node(id), a = j.arms.find(a => a.id === arm), sim = createTrafficSim(net, { count: 28, seed: 2 }), s0 = mod(j.s - 150), y = c => (c.path.from === arm ? a.len - c.d : a.len - c.path.len + c.d), on = () => sim.cars.filter(c => c.active && c.mode === 'cross' && (c.path.from === arm || c.path.to === arm && c.d > c.path.out)); sim.snow = snow;
    const inside = c => { const nose = y(c), tail = nose + (c.path.from === arm ? 2 : -2) * c.k.hl; return Math.max(nose, tail) > b - half && Math.min(nose, tail) < b + half; }; for (let t = 0; t < 60; t += H) sim.update(H, s0, null);
    sim.hold = { on: true, arm, b, half, stop }; const seen = new Map(), was = new Set(); let hard = 0; for (let t = 0; t < 70; t += H) { sim.update(H, s0, null); for (const c of on()) { const w = seen.get(c.id); if (w && w[1] === c.path && c.d >= w[2] && was.has(c.id)) hard = Math.max(hard, (w[0] - c.v) / H); seen.set(c.id, [c.v, c.path, c.d]); if (c.halts > 0) was.add(c.id); if (t > 25) assert.ok(!inside(c), `${arm}: ${c.kind} у відрізку на ${t.toFixed(0)} с`); } }
    const wait = on().filter(c => c.v < 0.5).map(c => [c, c.d]); stood += wait.length; assert.ok(hard < (snow ? 1.6 : 3), `${arm}: гальмо ${hard.toFixed(1)}`); sim.hold = null; for (let t = 0; t < 25; t += H) sim.update(H, s0, null); for (const [c, d] of wait) assert.ok(!c.active || c.mode !== 'cross' || c.d < d || c.d - d > 15, `${arm}: ${c.kind} не рушив`);
  }
  assert.ok(stood >= 6, `стало лише ${stood}`);
});
