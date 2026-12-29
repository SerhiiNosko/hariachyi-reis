import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, placeSim, stepSim, toggleCruise, setUpgrades, tractorBox, trailerBox, engineTorque, ratioOf, STEP, totalMass } from '../src/truck/physics.js';
import { DIM, ENGINE, TRACTOR_BOX, TRAILER_BOX } from '../src/truck/config.js';

const flat = (o = {}) => ({ heightAt: () => 0, surfaceAt: () => 'asphalt', wetness: 0, colliders: [], nColliders: 0, ...o });
const IN = o => ({ throttle: 0, brake: 0, steer: 0, handbrake: false, ...o });
function make(env, cargoKg = 0) { const s = createSim(); s.cargoKg = cargoKg; placeSim(s, 0, 0, 0, env); return s; }
function run(s, env, input, sec, each) { for (let t = 0; t < sec - 1e-9; t += STEP) { stepSim(s, typeof input === 'function' ? input(t, s) : input, env); if (each?.(t, s) === false) return t; } return sec; }
const kmh = v => v / 3.6;
function accelTime(cargo, env = flat()) { const s = make(env, cargo); return run(s, env, IN({ throttle: 1 }), 200, (t, s) => s.v < kmh(80)); }
function stopDist(cargo, wetness) {
  const env = flat({ wetness }), s = make(env, cargo); s.v = kmh(80); s.gear = 12; const d0 = s.dist;
  run(s, env, IN({ brake: 1 }), 30, (t, s) => s.v > 0); return s.dist - d0;
}
const corners = b => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => [b.x + Math.cos(b.heading) * b.hw * i - Math.sin(b.heading) * b.hl * j, b.z - Math.sin(b.heading) * b.hw * i - Math.cos(b.heading) * b.hl * j]);

test('габарит автопоїзда 16,5 м, крок передач рівний', () => {
  const s = make(flat()), a = tractorBox(s, {}), b = trailerBox(s, {});
  const front = a.z - a.hl, rear = b.z + b.hl;
  assert.ok(Math.abs(rear - front - 16.5) < 0.01, `${rear - front}`);
  assert.ok(Math.abs(a.x) < 1e-9 && Math.abs(a.z) < 1e-9, 'reset ставить центр тягача в точку');
  for (let g = 1; g < 12; g++) assert.ok(Math.abs(ratioOf(g) / ratioOf(g + 1) - 1.28) < 1e-9);
  assert.equal(engineTorque(1200), 2550); assert.equal(engineTorque(ENGINE.max), 0);
});

test('розгін 0–80 км/год: порожній помітно швидший, ніж із 24 т', () => {
  const empty = accelTime(0), full = accelTime(24000);
  assert.ok(empty > 12 && empty < 30, `порожній ${empty.toFixed(1)} с`);
  assert.ok(full > 32 && full < 75, `24 т ${full.toFixed(1)} с`);
  assert.ok(full > empty * 1.8);
});

test('гальмівний шлях із 80 км/год: розумний, більший із вантажем і на мокрому', () => {
  const e = stopDist(0, 0), f = stopDist(24000, 0), fw = stopDist(24000, 1), ew = stopDist(0, 1);
  assert.ok(e > 35 && e < 60, `порожній сухо ${e.toFixed(1)}`); assert.ok(f > 45 && f < 75, `24 т сухо ${f.toFixed(1)}`);
  assert.ok(f > e + 2 && fw > f + 4 && ew > e + 8, `${e} ${f} ${ew} ${fw}`); assert.ok(fw < 95, `24 т мокро ${fw.toFixed(1)}`);
});

test('на прямій не складається ні під час розгону, ні під час гальмування', () => {
  for (const wetness of [0, 1]) {
    const env = flat({ wetness }), s = make(env, 24000); s.psiT = 0.01; let worst = 0;
    run(s, env, IN({ throttle: 1 }), 40); run(s, env, IN({ brake: 1 }), 15, (t, s) => { worst = Math.max(worst, Math.abs(s.psi - s.psiT)); });
    assert.ok(worst < 0.01, `${worst}`); assert.ok(Math.abs(s.rx) < 0.2);
  }
});

test('обмежувач тримає 90 км/год, коробка доходить до 12-ї', () => {
  const env = flat(), s = make(env, 10000); run(s, env, IN({ throttle: 1 }), 120);
  assert.equal(s.gear, 12); assert.ok(s.v > kmh(86) && s.v < kmh(92), `${s.v * 3.6}`); assert.ok(s.rpm > 1000 && s.rpm < 1500);
});

test('підйом 5 % із 24 т: їде повільніше, але тягне й рушає з місця', () => {
  const env = flat({ heightAt: (x, z) => -z * 0.05 }), s = make(env, 24000); let shifts = 0, g = 0;
  run(s, env, IN({ throttle: 1 }), 90, (t, s) => { if (t > 60 && s.gear !== g) shifts++; g = s.gear; });
  assert.ok(s.v > kmh(35) && s.v < kmh(75), `${(s.v * 3.6).toFixed(1)} км/год`); assert.ok(shifts < 6, `перемикань ${shifts}`);
  run(s, env, IN({ brake: 1 }), 8, (t, s) => s.v > 0); const z = s.rz; run(s, env, IN(), 5); assert.ok(Math.abs(s.rz - z) < 0.05, 'не котиться назад');
});

test('на мокрій траві під узвіз не застрягає', () => {
  const env = flat({ heightAt: (x, z) => -z * 0.05, surfaceAt: () => 'grass', wetness: 1 }), s = make(env, 24000);
  run(s, env, IN({ throttle: 1 }), 20); assert.ok(s.v > 0.8, `${s.v}`);
});

test('детермінізм: однакові дії – однаковий стан', () => {
  const go = () => { const env = flat({ wetness: 0.4, colliders: [{ x: 8, z: -90, hw: 0.4, hl: 6, heading: 0.3, kind: 'barrier', speed: 0 }], nColliders: 1 }), s = make(env, 12000);
    run(s, env, t => IN({ throttle: t % 7 < 5 ? 1 : 0, brake: t % 7 > 6 ? 1 : 0, steer: Math.sin(t) }), 40); return JSON.stringify(s); };
  assert.equal(go(), go());
});

test('поворот: задні осі напівпричепа йдуть усередину, бокове прискорення обмежене', () => {
  const env = flat(), s = make(env, 24000); let ay = 0;
  run(s, env, IN({ throttle: 0.3 }), 6); run(s, env, (t, s) => IN({ throttle: s.v < 4 ? 0.5 : 0, steer: 1 }), 20, (t, s) => { ay = Math.max(ay, Math.abs(s.ay)); });
  const R = 1 / Math.abs(s.kappa), th = Math.abs(s.psi - s.psiT); assert.ok(s.kappa < 0, 'steer +1 – праворуч'); assert.ok(R > 3 && R < 9, `${R}`); assert.ok(th > 0.5 && th < 1.46, `${th}`); assert.ok(ay < 5);
  const f = make(env, 24000); f.v = kmh(80); f.gear = 12; let peak = 0; run(f, env, IN({ steer: 1, throttle: 0.5 }), 6, (t, s) => { peak = Math.max(peak, Math.abs(s.ay)); });
  assert.ok(peak > 2.5 && peak < 4.6, `${peak}`); assert.ok(f.stress > 0.05, 'різкий поворот шкодить вантажу');
});

test('плавна їзда не псує вантаж', () => {
  const env = flat(), s = make(env, 24000);
  run(s, env, IN({ throttle: 0.7 }), 40); run(s, env, t => IN({ throttle: 0.4, steer: 0.35 * Math.sin(t / 3) }), 20); run(s, env, t => IN({ brake: t % 1 < 0.35 ? 1 : 0 }), 14);
  assert.ok(s.stress < 0.03, `${s.stress}`);
});

test('розворот на 180° вміщується у двір 40 × 40 м', () => {
  const env = flat(), s = make(env, 24000); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  run(s, env, (t, s) => IN({ throttle: s.v < 3 ? 0.6 : 0, steer: 1 }), 60, (t, s) => {
    for (const b of [tractorBox(s, {}), trailerBox(s, {})]) for (const [x, z] of corners(b)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    return s.psiT > -Math.PI;
  });
  assert.ok(s.psiT <= -Math.PI, 'розвернувся'); assert.ok(x1 - x0 < 36 && z1 - z0 < 40, `${(x1 - x0).toFixed(1)} × ${(z1 - z0).toFixed(1)}`);
});

test('заднім ходом до дока: із зсувом 3 м стає рівно', () => {
  const env = flat(), s = make(env, 24000);                               // док позаду, вісь x = 3
  const end = run(s, env, (t, s) => {
    const b = trailerBox(s, {}), rx = b.x + Math.sin(s.psiT) * b.hl, rz = b.z + Math.cos(s.psiT) * b.hl;
    if (rz > 60) return IN({ throttle: 1 });
    const want = Math.max(-0.5, Math.min(0.5, (3 - rx) * 0.14));           // кут напівпричепа, що веде корму до осі
    return IN({ brake: s.v < -2 ? 0 : 1, steer: Math.max(-1, Math.min(1, (want - s.psiT) * 3)) });
  }, 90, (t, s) => { const b = trailerBox(s, {}); return b.z + b.hl < 60; });
  const b = trailerBox(s, {}); assert.ok(end < 60, `${end}`); assert.ok(Math.abs(b.x - 3) < 0.3 && Math.abs(s.psiT) < 0.06, `зсув ${(b.x - 3).toFixed(2)}, кут ${s.psiT.toFixed(3)}`);
});

test('стіна: не проїжджає крізь неї, швидкість не вибухає, є удар і пошкодження', () => {
  for (const [ang, v] of [[0, 22], [0.4, 22], [1.2, 15], [0, 3]]) for (const hw of [0.15, 6]) {
    const wall = { x: 0, z: -30 - hw, hw, hl: 400, heading: Math.PI / 2, kind: 'building', speed: 0 }, env = flat({ colliders: [wall], nColliders: 1 }), s = make(env, 24000);
    placeSim(s, 0, 0, ang, env); s.v = v; s.gear = 10; let ev = 0, vmax = 0, deep = 1e9;
    run(s, env, IN({ throttle: 1 }), 12, (t, s) => { ev += s.nEvents; s.nEvents = 0; vmax = Math.max(vmax, Math.abs(s.v)); for (const b of [tractorBox(s, {}), trailerBox(s, {})]) for (const c of corners(b)) deep = Math.min(deep, c[1]); assert.ok(Number.isFinite(s.v + s.rx + s.psi + s.psiT)); });
    assert.ok(deep > -30.4, `кут ${ang}, товщина ${hw}: заглибився до ${deep.toFixed(2)}`); assert.ok(vmax < 25.5, `${vmax}`); assert.ok(ev >= 1); assert.ok(s.damage > 0.002 && s.damage <= 1, `${s.damage}`);
  }
});

test('м\'який дотик кормою до дока не вважається ударом', () => {
  const dock = { x: 0, z: 40, hw: 6, hl: 5, heading: 0, kind: 'building', speed: 0 }, env = flat({ colliders: [dock], nColliders: 1 }), s = make(env, 24000); let ev = 0;
  run(s, env, (t, s) => IN({ brake: s.v > -0.5 ? 0.5 : 0 }), 60, () => { ev += s.nEvents; s.nEvents = 0; });
  const b = trailerBox(s, {}); assert.ok(b.z + b.hl < 35.2, `${b.z + b.hl}`); assert.equal(ev, 0); assert.equal(s.damage, 0);
});

test('пальне витрачається, порожній бак лишає аварійний хід', () => {
  const env = flat(), s = make(env, 24000); run(s, env, IN({ throttle: 1 }), 150); assert.ok(s.fuel > 0.85 && s.fuel < 0.98, `${s.fuel}`);
  s.fuel = 0; s.v = 0; run(s, env, IN({ throttle: 1 }), 40); assert.ok(s.v > 2 && s.v < 20, `${s.v}`); assert.ok(totalMass(s) > 38000);
});

test('удар об авто враховує його швидкість', () => {
  const crash = (carHeading, speed, sec = 8) => {
    const car = { x: 0, z: -40, hw: 0.9, hl: 2.2, heading: carHeading, kind: 'car', speed }, env = flat({ colliders: [car], nColliders: 1 }), s = make(env, 20000); s.v = 15; s.gear = 10; let imp = 0, vMin = 99, vMax = 0;
    run(s, env, IN({ throttle: sec > 8 ? 0.22 : 0.4 }), sec, () => { car.x -= Math.sin(carHeading) * car.speed * STEP; car.z -= Math.cos(carHeading) * car.speed * STEP; for (let i = 0; i < s.nEvents; i++) if (!imp) imp = s.events[i].impulse; s.nEvents = 0; vMin = Math.min(vMin, s.v); vMax = Math.max(vMax, s.v); }); return { imp, dmg: s.damage, vMin, vMax };
  };
  const still = crash(0, 0), headOn = crash(Math.PI, 14), same = crash(0, 13, 24), slower = crash(0, 9), faster = crash(0, 20);
  assert.ok(headOn.imp > still.imp * 1.6, `${headOn.imp} ${still.imp}`); assert.ok(headOn.dmg > still.dmg && still.dmg > same.dmg); assert.ok(same.imp > 0 && same.vMin > 7, `легко торкнувся попутного – сповільнюється до його ходу, а не до нуля: ${same.vMin}`); assert.equal(slower.vMin, 0, 'зближення понад 3 м/с – водій гальмує до зупинки');
  assert.equal(faster.imp, 0); assert.ok(headOn.vMax < 26);
});

test('клавіатура: підрулювання «0 або 1» тримає смугу й не псує вантаж, а ривки – псують', () => {
  const env = flat(), s = make(env, 24000); s.v = kmh(75); s.gear = 11; let worst = 0;
  // водій натискає A/D, щойно відхилився на 0,4 м, і відпускає, коли повертається
  run(s, env, (t, s) => { const x = s.rx + Math.sin(t * 0.21) * 1.2, aim = x + -Math.sin(s.psi) * s.v * 1.1; return IN({ throttle: s.v < kmh(75) ? 1 : 0, steer: aim > 0.4 ? -1 : aim < -0.4 ? 1 : 0 }); }, 180, (t, s) => { worst = Math.max(worst, Math.abs(s.rx + Math.sin(t * 0.21) * 1.2)); });
  assert.ok(worst < 1.6, `відхилення ${worst.toFixed(2)} м`); assert.ok(s.stress < 0.01, `підрулювання: ${s.stress.toFixed(4)}`);
  const stop = make(env, 24000); stop.v = kmh(80); stop.gear = 12; run(stop, env, IN({ brake: 1 }), 8); assert.ok(stop.stress > 0.04 && stop.stress < 0.25, `екстрене гальмування: ${stop.stress.toFixed(3)}`);
  const verge = make(flat({ surfaceAt: () => 'shoulder' }), 24000); verge.v = kmh(70); verge.gear = 11; run(verge, flat({ surfaceAt: () => 'shoulder' }), IN({ throttle: 0.8 }), 10); assert.ok(verge.stress > 0.03, `узбіччя: ${verge.stress.toFixed(3)}`);
});

test('поліпшення: рівень 0 – заводський, 1 і 2 – швидший розгін, коротший гальмівний шлях, міцніше кріплення', () => {
  const env = flat(), T = [], D = [], S = [];
  for (const n of [0, 1, 2]) {
    let s = make(env, 24000); setUpgrades(s, { engine: n, brakes: n, lashing: n }); T.push(run(s, env, IN({ throttle: 1 }), 200, (t, s) => s.v < kmh(80)));
    s.stress = 0; const d = s.dist; run(s, env, IN({ brake: 1 }), 30, (t, s) => s.v > 0); D.push(s.dist - d);
    s = make(env, 24000); setUpgrades(s, { lashing: n }); s.v = kmh(80); s.gear = 12; run(s, env, IN({ brake: 1 }), 8); S.push(s.stress);
  }
  assert.ok(Math.abs(T[0] - accelTime(24000)) < 0.02); assert.ok(T[0] > T[1] * 1.08 && T[1] > T[2] * 1.08, `${T}`); assert.ok(D[0] > D[1] + 2 && D[1] > D[2] + 2, `${D}`); assert.ok(S[0] > S[1] * 1.3 && S[1] > S[2] * 1.3, `${S}`);
  const s = make(env); setUpgrades(s, { engine: 9, brakes: -3, lashing: 'x' }); assert.deepEqual(s.up, { engine: 2, brakes: 0, lashing: 0 });
});

test('круїз тримає швидкість на рівному, підйомі й спуску, гальмо вимикає', () => {
  for (const g of [0, 0.02, -0.04]) {
    const env = flat({ heightAt: (x, z) => -z * g }), s = make(env, 15000); s.v = kmh(61); s.gear = 11; assert.equal(toggleCruise(s), 60); run(s, env, IN(), 60);
    assert.ok(Math.abs(s.v * 3.6 - 60) < 4, `ухил ${g}: ${(s.v * 3.6).toFixed(1)}`); run(s, env, IN({ brake: 0.3 }), 0.5); assert.equal(s.cruise, 0);
  }
  const s = make(flat()); assert.equal(toggleCruise(s), 0, 'на місці не вмикається');
});

test('до першого кроку фізики всі поля для звуку й приладів – числа (екрани від 144 Гц)', () => {
  const s = make(flat()); for (const k of ['rpm', 'v', 'load', 'boost', 'slip', 'abs', 'wheelSlip', 'pressure', 'stress', 'cargoKg', 'gear', 'dir', 'ax', 'ay']) assert.ok(Number.isFinite(s[k]), `${k} = ${s[k]}`);
});
