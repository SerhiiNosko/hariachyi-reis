// Зчеплення на снігу: 0,3 від сухого асфальту, у накатаній колії 0,45. Сухий і мокрий асфальт – як були
import test from 'node:test'; import assert from 'node:assert/strict';
import { createSim, placeSim, stepSim, snowGrip, grip, STEP } from '../src/truck/physics.js'; import { SURFACES } from '../src/truck/config.js';
import { snowTrack } from '../src/world/tracks.js';
const env = o => ({ heightAt: () => 0, surfaceAt: () => 'asphalt', wetness: 0, snow: 0, colliders: [], nColliders: 0, ...o });
function make(e, cargo = 15000, x = 0) { const s = createSim(); s.cargoKg = cargo; placeSim(s, x, 0, 0, e); return s; }
function stop(e, kmh = 50, x = 0, steer = 0) { const s = make(e, 15000, x); s.v = kmh / 3.6; s.gear = 10; const d = s.dist; for (let i = 0; i < 6000 && s.v > 0; i++) stepSim(s, { throttle: 0, brake: 1, steer }, e); assert.ok(s.v <= 0); return s.dist - d; }
const near = (v, want, part = 0.1) => assert.ok(Math.abs(v - want) <= want * part, `${v.toFixed(1)} м замість ${want}`);

test('гальмівний шлях із 50 км/год: 46 м на снігу, 32 м у колії', () => {
  near(stop(env({ snow: 1, trackAt: () => 0 })), 46); near(stop(env({ snow: 1, trackAt: () => 1 })), 32); near(stop(env({ snow: 1 })), 46);
});
test('сухий і мокрий асфальт не змінилися', () => {
  near(stop(env()), 19, 0.05); near(stop(env({ wetness: 1 })), 24.4, 0.05); assert.equal(grip('asphalt', 0), 0.78); assert.equal(grip('asphalt', 1), 0.50);
  const s = make(env({ trackAt: () => 1 })); assert.equal(s.snow, 0);
});
test('частки 0,30 і 0,45 від сухого; під снігом байдуже, яке покриття', () => {
  assert.ok(Math.abs(snowGrip(0) / SURFACES.asphalt.dry - 0.30) < 1e-9 && Math.abs(snowGrip(1) / SURFACES.asphalt.dry - 0.45) < 1e-9); assert.ok(snowGrip(0.5) > snowGrip(0) && snowGrip(0.5) < snowGrip(1));
  const a = make(env({ snow: 1 })), b = make(env({ snow: 1, surfaceAt: () => 'grass' })); for (const [s, on] of [[a, 'asphalt'], [b, 'grass']]) stepSim(s, { throttle: 0, brake: 0, steer: 0 }, env({ snow: 1, surfaceAt: () => on })); assert.equal(a.mu, b.mu); assert.ok(b.cr > a.cr);
});
test('справжні колії: посеред смуги зчеплення колії, хоча під віссю машини сніг; зсунувся на метр – сніг', () => {
  const lane = -1.875, e = env({ snow: 1, trackAt: (x, z) => snowTrack(-z, x) }), mu = x => { let sum = 0, n = 0; const s = make(e, 15000, x); s.v = 14; for (let i = 0; i < 1200; i++) { stepSim(s, { throttle: 0.3, brake: 0, steer: 0 }, e); sum += s.mu; n++; } return sum / n / SURFACES.asphalt.dry; };
  const mid = mu(lane), off = mu(lane - 1); assert.ok(mid > 0.42, `у колії ${mid.toFixed(3)}`); assert.ok(off < 0.39 && off >= 0.30, `збоку ${off.toFixed(3)}`);
});
test('на снігу рушає вгору на найкрутішому узвозі гри (7,6 %) і не їде назад', () => {
  const e = env({ snow: 1, heightAt: (x, z) => -z * 0.076 }), s = make(e, 24000); for (let i = 0; i < 60 / STEP; i++) stepSim(s, { throttle: 1, brake: 0, steer: 0 }, e); assert.ok(s.v > 1 && s.rz < -40, `${s.v.toFixed(1)} м/с, ${(-s.rz).toFixed(0)} м`);
});
test('у повороті на снігу бокове прискорення не більше за зчеплення, а гальма в дузі слабші', () => {
  const e = env({ snow: 1 }), s = make(e); s.v = 16; let top = 0; for (let i = 0; i < 480; i++) { stepSim(s, { throttle: 0.3, brake: 0, steer: 1 }, e); top = Math.max(top, Math.abs(s.ay)); } assert.ok(top < 0.234 * 9.81, `${top.toFixed(2)} м/с²`); assert.ok(s.slip > 0);
  assert.ok(stop(e, 50, 0, 1) > stop(e, 50, 0, 0));
});
