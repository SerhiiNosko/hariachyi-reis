// Обгін вантажівки назустріч гравцеві: або не починає, або довершує. Різко гальмувати й застрягати на зустрічній смузі не можна
import test from 'node:test'; import assert from 'node:assert/strict'; import { net } from '../dev/audit/ride.mjs'; import { createTrafficSim, KINDS } from '../src/traffic/sim.js';
const L = net.length, mod = s => ((s % L) + L) % L, H = 1 / 30;
/** Легковик їде за вантажівкою зі швидкістю vt, гравець за D м назустріч зі швидкістю vp і не гальмує */
function meet(s, D, vt, vp) {
  const sim = createTrafficSim(net, { count: 2, seed: 3 }), [a, b] = sim.cars, p = { on: true, s: mod(s + D), lat: -1.875, tail: -1.875, dir: -1, v: vp, front: 3, rear: 14, hw: 1.27, cross: false, gateS: null }, r = { on: false, gaveUp: false, gap: 999 };
  const put = (c, k, at) => Object.assign(c, { active: true, kind: k, k: KINDS[k], s: at, ps: at, lat: 1.875, pl: 1.875, dir: 1, v: vt, mode: 'lane', acc: 0, f: 1, passT: 0, yaw: 0, py: 0, stuck: 0, wait: 0, queue: 0, dwell: 0, over: null }); put(a, 'truck', mod(s + 25)); put(b, 'car', s);
  for (let t = 0; t < 40; t += H) { for (const c of sim.cars) if (c !== a && c !== b) c.active = false; a.v = Math.min(a.v, vt); sim.update(H, p.s, p); p.s = mod(p.s - vp * H); if (b.mode === 'pass') r.on = true; if (b.mode === 'abort') r.gaveUp = true; const d = sim.wrap(p.s - b.s) - 3 - b.k.hl; if (r.on && d > 0 && b.lat < 0.3) r.gap = Math.min(r.gap, d); if (d < -20) break; }
  return r;
}
test('обгін назустріч гравцеві: хто почав, той довершує й вертається у смугу щонайменше за 25 м', () => {
  let starts = 0, near = 0; const spots = []; for (let s = 0; s < L && spots.length < 4; s += 100) { let ok = true; for (let d = 0; d < 450; d += 25) { const q = net.at(mod(s + d), {}); if (q.noPass || q.village || q.limitKmh < 80) ok = false; } if (ok) spots.push(s); }
  for (const s of spots) for (let D = 250; D <= 900; D += 50) for (const [vt, vp] of [[12, 13.6], [15, 20]]) { const r = meet(s, D, vt, vp); if (!r.on) { if (D < 400) near++; continue; } starts++; assert.ok(!r.gaveUp, `s ${s}, ${D} м: почав обгін і покинув його на зустрічній`); assert.ok(r.gap > 25, `s ${s}, ${D} м: повернувся за ${r.gap.toFixed(0)} м до гравця`); }
  assert.ok(starts >= 8, `обгонів лише ${starts}`); assert.ok(near >= 8, 'коли гравець близько, обгону не починає');
});
