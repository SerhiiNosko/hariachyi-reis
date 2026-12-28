import test from 'node:test'; import assert from 'node:assert/strict';
import { createTrafficSim, createReferee, idm, KINDS, lightAt, LANE_C } from '../src/traffic/sim.js';
// Спрощена дорога: коло завдовжки 6 км; село на 1000…1400 м, світлофор на 3000 м
const L = 6000, R = L / 2 / Math.PI;
const net = { length: L, controls: [{ id: 'a', s: 3000, kind: 'light', half: 8 }],
  at(s, o) { s = ((s % L) + L) % L; const a = s / R; o.x = R * Math.cos(a); o.z = -R * Math.sin(a); o.y = 0; o.heading = a; o.k = 1 / R; o.village = s > 1000 && s < 1400; o.limitKmh = o.village ? 50 : 90; return o; } };
const run = (sim, sec, pl, focus = () => 3000, each) => { for (let t = 0; t < sec; t += 1 / 60) { const p = pl?.(t) ?? null; sim.update(1 / 60, p?.s ?? focus(t), p); each?.(t, p); } };
const overlaps = (sim, a, b) => a.active && b.active && Math.abs(sim.wrap(a.s - b.s)) < a.k.hl + b.k.hl - 0.05 && Math.abs(a.lat - b.lat) < a.k.hw + b.k.hw - 0.05;

test('IDM: вільна дорога – розгін, близька перешкода – гальмування, рівновага – дистанція росте зі швидкістю', () => {
  const k = KINDS.car; assert.ok(idm(10, 25, 1e9, 0, k) > 1); assert.ok(idm(20, 25, 10, 20, k) <= -7);
  const eq = v => { let g = 1; while (idm(v, 40, g, 0, k) < 0) g += 0.1; return g; }; assert.ok(eq(25) > eq(10) + 10);
});
test('10 хвилин руху без жодного зіткнення між машинами', () => {
  for (const seed of [1, 2, 3, 4]) { const sim = createTrafficSim(net, { count: 14, seed }); let bad = 0;
    run(sim, 600, null, t => 3000 + t * 12, () => { for (let i = 0; i < 14; i++) for (let j = i + 1; j < 14; j++) if (overlaps(sim, sim.cars[i], sim.cars[j])) bad++; }); assert.equal(bad, 0, `сід ${seed}: ${bad}`); }
});
test('на червоне ніхто не проїжджає стоп-лінію', () => {
  const sim = createTrafficSim(net, { count: 14, seed: 5 }), prev = new Map(); let ran = 0, passed = 0;
  run(sim, 600, null, () => 3000, () => { const l = sim.lights[0]; for (const c of sim.cars) { if (!c.active) { prev.delete(c.id); continue; } const d = sim.wrap(l.s - c.s) * c.dir - l.half - c.k.hl, p = prev.get(c.id); if (p !== undefined && p > 0 && d <= 0 && p < 5) { passed++; if (l.state === 'red') ran++; } prev.set(c.id, d); } });
  assert.ok(passed > 20, `проїхало ${passed}`); assert.equal(ran, 0);
});
const slow = v => t => ({ on: true, s: (3300 + v * t) % L, lat: LANE_C, dir: 1, v, front: 4, rear: 12.5, hw: 1.27, honk: false });
test('повільну вантажівку гравця обганяють і не зачіпають; за нерухомою зупиняються', () => {
  const sim = createTrafficSim(net, { count: 12, seed: 9 }); let hits = 0, passes = 0; const was = new Map();
  run(sim, 420, slow(12), null, (t, p) => { for (const c of sim.cars) { if (!c.active) { was.delete(c.id); continue; } const d = sim.wrap(c.s - p.s); if (d < c.k.hl + 4 && d > -(c.k.hl + 12.5) && Math.abs(c.lat - p.lat) < c.k.hw + 1.2) hits++; if (c.dir === 1) { if (was.get(c.id) < -20 && d > 10 && d < 60) passes++; if (d < -20 || d > 10) was.set(c.id, d); } } });
  assert.equal(hits, 0); assert.ok(passes >= 2, `обгонів ${passes}`);
  const st = createTrafficSim(net, { count: 12, seed: 11 }); let h2 = 0; run(st, 200, slow(0), null, (t, p) => { for (const c of st.cars) if (c.active && t > 3) { const d = st.wrap(c.s - p.s); if (d < c.k.hl + 4 && d > -(c.k.hl + 12.5) && Math.abs(c.lat - p.lat) < c.k.hw + 1.2) h2++; } }); assert.equal(h2, 0);
});
test('гравець на зустрічній: водій гальмує й блимає', () => {
  const sim = createTrafficSim(net, { count: 12, seed: 3 }); let flashed = false; run(sim, 240, t => ({ on: true, s: (3300 + 10 * t) % L, lat: -LANE_C, dir: 1, v: 10, front: 4, rear: 12.5, hw: 1.27 }), null, () => { if (sim.cars.some(c => c.active && c.flash > 0 && c.dir === -1)) flashed = true; }); assert.ok(flashed);
});
test('детермінізм: той самий сід – той самий рух', () => { const f = () => { const s = createTrafficSim(net, { count: 8, seed: 42 }); run(s, 120); return s.cars.map(c => [c.s, c.v, c.lat]); }; assert.deepEqual(f(), f()); });
test('порушення: червоне, швидкість, зустрічна в селі; правильна їзда – без штрафів', () => {
  const sim = createTrafficSim(net, { count: 0 }); const judge = () => createReferee(net, sim), go = (s, v, lat, dir = 1) => ({ on: true, s, lat, dir, v, front: 4, rear: 12.5, hw: 1.27 });
  let j = judge(), all = []; sim.lights[0].state = 'red'; for (let s = 2960, t = 0; s < 3030; s += 1.5, t += 0.1) all.push(...j(go(s, 15, LANE_C), t)); assert.deepEqual(all, ['red']);
  sim.lights[0].state = 'green'; j = judge(); all = []; for (let s = 2960, t = 0; s < 3030; s += 1.5, t += 0.1) all.push(...j(go(s, 15, LANE_C), t)); assert.deepEqual(all, []);
  j = judge(); all = []; for (let t = 0; t < 3; t += 0.1) all.push(...j(go(2000 + t * 32, 32, LANE_C), t)); assert.deepEqual(all, ['speed']); j = judge(); all = []; for (let t = 0; t < 1.2; t += 0.1) all.push(...j(go(2000 + t * 32, 32, LANE_C), t)); assert.deepEqual(all, [], 'коротке перевищення – без штрафу'); j = judge(); all = []; for (let t = 0; t < 4; t += 0.1) all.push(...j(go(1100 + t * 10, 10, -LANE_C), t)); assert.deepEqual(all, ['oncoming']);
  // ворожі випадки: частота викликів не важить; об'їзд машини, що стоїть; задній хід; пауза
  for (const dt of [0.017, 0.1, 0.4]) { j = judge(); all = []; for (let t = 0; t < 1.2; t += dt) all.push(...j(go(1100 + t * 10, 10, -LANE_C), t)); assert.deepEqual(all, [], `dt ${dt}: 1,2 с – ще не порушення`); for (let t = 1.2; t < 3; t += dt) all.push(...j(go(1100 + t * 10, 10, -LANE_C), t)); assert.deepEqual(all, ['oncoming'], `dt ${dt}`); }
  { const one = createTrafficSim(net, { count: 1 }); one.update(1 / 30, 1150, null); Object.assign(one.cars[0], { active: true, kind: 'car', k: KINDS.car, dir: 1, s: 1125, lat: LANE_C, v: 0, mode: 'lane', stunned: 9 }); const jj = createReferee(net, one); all = []; for (let t = 0; t < 4; t += 0.1) all.push(...jj(go(1100 + t * 10, 10, -LANE_C), t)); assert.deepEqual(all, [], 'об’їзд нерухомої машини'); }
  j = judge(); all = []; for (let t = 0; t < 3; t += 0.1) all.push(...j(go(1100 + t * 10, 10, -LANE_C), 1)); assert.deepEqual(all, [], 'на паузі час не йде');
  assert.equal(lightAt(0), 'green'); assert.equal(lightAt(25), 'yellow'); assert.equal(lightAt(30), 'red');
});

test('гравець став посеред смуги: машини об’їжджають, а не стоять вічно', () => {
  const sim = createTrafficSim(net, { count: 12, seed: 11 }), was = new Map(); let around = 0, hits = 0;
  run(sim, 400, slow(0), null, (t, p) => { for (const c of sim.cars) { if (!c.active) { was.delete(c.id); continue; } const d = sim.wrap(c.s - p.s); if (c.dir === 1) { if (was.get(c.id) < -14 && d > 8 && d < 80) around++; if (d < -14 || d > 8) was.set(c.id, d); } if (t > 3 && d < c.k.hl + 4 && d > -(c.k.hl + 12.5) && Math.abs(c.lat - p.lat) < c.k.hw + 1.2) hits++; } });
  assert.equal(hits, 0); assert.ok(around >= 3, `об’їхало ${around}`);
});

// ── пішоходи ──
const walkNet = { ...net, controls: [{ id: 'w', s: 1200, kind: 'crosswalk', half: 2 }] };
const onLane = (sim, w, s, lat, hw, front, rear, dir) => { const d = sim.wrap(w.s - s) * dir; return w.ped.on && Math.abs(w.ped.u - lat) < hw + 0.25 && d < front + 0.3 && d > -rear - 0.3; };
test('пішоходи: машини пропускають, нікого не зачіпають, рух не завмирає', () => {
  for (const seed of [1, 2, 3]) { const sim = createTrafficSim(walkNet, { count: 14, seed }), w = sim.walks[0]; let hits = 0, crossed = 0, was = false, passed = 0; const prev = new Map();
    run(sim, 600, null, () => 1150, () => { if (was && !w.ped.on) crossed++; was = w.ped.on; for (const c of sim.cars) { if (!c.active) { prev.delete(c.id); continue; } const d = sim.wrap(w.s - c.s) * c.dir; if (prev.get(c.id) > 0 && d <= 0 && d > -5) passed++; prev.set(c.id, d); if (onLane(sim, w, c.s, c.lat, c.k.hw, c.k.hl, c.k.hl, c.dir)) hits++; } });
    assert.equal(hits, 0, `сід ${seed}`); assert.ok(crossed >= 8, `перейшло ${crossed}`); assert.ok(passed >= 25, `проїхало ${passed}`); }
});
test('гравець і пішохід: хто не пропустив – штраф 340 ₴, хто зупинився – ні; пішохід завжди цілий', () => {
  let fined = 0, clean = 0, hits = 0;
  for (let seed = 1; seed <= 30; seed++) for (const kind of [14, 25, 'stop']) {
    const sim = createTrafficSim(walkNet, { count: 0, seed }), judge = createReferee(walkNet, sim), w = sim.walks[0], got = []; let s = 1090 - seed * 5, v = kind === 'stop' ? 13 : kind;
    for (let t = 0; t < 90 && s < 1300; t += 1 / 60) {
      if (kind === 'stop') { const g = w.s - s - w.half - 4, need = w.busy && sim.inWay(w, 1) && g > -0.5; const a = need ? (g < 1 ? -6 : -(v * v) / (2 * Math.max(0.5, g - 0.8))) : 1.2; v = Math.max(0, Math.min(13, v + Math.max(-6, v * v / 2 / Math.max(1, g) < 1.6 && need && v > 3 ? 0 : a) / 60)); }
      s += v / 60; const p = { on: true, s, lat: LANE_C, dir: 1, v, front: 4, rear: 12.5, hw: 1.27 }; sim.update(1 / 60, s, p); got.push(...judge(p, t)); if (onLane(sim, w, s, LANE_C, 1.27, 4, 12.5, 1)) hits++;
    }
    if (kind === 'stop') { assert.ok(!got.includes('walk'), `сід ${seed}: штраф тому, хто пропустив`); if (s >= 1300) clean++; } else if (got.includes('walk')) fined++;
  }
  assert.equal(hits, 0); assert.ok(fined >= 3, `штрафів ${fined}`); assert.equal(clean, 30);
});
test('поворот у двір через зустрічну смугу – не порушення, а їзда зустрічною повз ворота – порушення', () => {
  const gate = { id: 'gate:test', s: 5000, kind: 'junction', half: 20 }, road = { ...net, controls: [...net.controls, gate] }, sim = createTrafficSim(road, { count: 0 });
  const pass = v => { const j = createReferee(road, sim), out = []; for (let s = gate.s - 60, t = 0; s < gate.s + 60; s += v * 0.1, t += 0.1) { const at = Math.abs(s - gate.s) < gate.half; out.push(...j({ on: true, s, lat: (v < 8 && !at ? 1 : -1) * LANE_C, dir: 1, v, front: 4, rear: 12.5, hw: 1.27 }, t)); } return out; };
  assert.deepEqual(pass(5), []); assert.deepEqual(pass(14), ['oncoming']);
});
