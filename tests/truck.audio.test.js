import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudio } from '../src/truck/audio.js';
import { createSim, placeSim, stepSim } from '../src/truck/physics.js';

// Маленький WebAudio для Node: рахує той самий граф блоками по 128 відліків. Події (вузли, створені вже під час руху) не звучать – перевіряється лише безперервний звук.
const Q = 128, SR = 48000;
class Param {
  constructor(v) { this.v = v; this.ev = []; } get value() { return this.v; } set value(v) { this.v = v; this.ev = []; }
  setTargetAtTime(g, t, tau) { assert.ok(Number.isFinite(g) && tau > 0, `ціль ${g}, стала ${tau}`); this.ev.push([t, g, tau]); return this; }
  setValueAtTime(v) { assert.ok(Number.isFinite(v)); return this; } linearRampToValueAtTime(v) { assert.ok(Number.isFinite(v)); return this; } exponentialRampToValueAtTime(v) { assert.ok(v > 0); return this; }
  cancelScheduledValues(t) { this.ev = this.ev.filter(e => e[0] < t); return this; }
  step(t) { const E = this.ev; while (E.length > 1 && E[1][0] <= t) E.shift(); if (E.length && E[0][0] <= t) this.v += (E[0][1] - this.v) * (1 - Math.exp(-Q / SR / E[0][2])); return this.v; }
}
class Node {
  constructor(c) { this.c = c; this.ins = []; this.at = -1; this.buf = new Float32Array(Q); this.mix = new Float32Array(Q); this.dead = c.sealed; c.nodes++; }
  connect(d) { if (!this.dead && !d.dead) d.ins.push(this); return d; } disconnect() { this.off = true; } start() {} stop() {}
  sum(b) { this.mix.fill(0); for (const n of this.ins) if (!n.off) { const y = n.pull(b); for (let i = 0; i < Q; i++) this.mix[i] += y[i]; } return this.mix; }
  pull(b) { if (this.at !== b) { this.at = b; this.run(b); } return this.buf; } run(b) { this.buf.set(this.sum(b)); }
}
class Gain extends Node { constructor(c) { super(c); this.gain = new Param(1); } run(b) { const a = this.gain.v, x = this.sum(b), g = this.gain.step(this.c.currentTime); for (let i = 0; i < Q; i++) this.buf[i] = x[i] * (a + (g - a) * (i + 1) / Q); } }
class Biquad extends Node {
  constructor(c) { super(c); this.type = 'lowpass'; this.frequency = new Param(350); this.Q = new Param(1); this.s = [0, 0, 0, 0]; }
  run(b) {
    const x = this.sum(b), w = 2 * Math.PI * this.frequency.step(this.c.currentTime) / SR, cs = Math.cos(w), T = this.type, al = Math.sin(w) / (2 * (T === 'bandpass' ? this.Q.v : 10 ** (this.Q.v / 20))), a0 = 1 + al;
    const [b0, b1, b2] = T === 'lowpass' ? [(1 - cs) / 2, 1 - cs, (1 - cs) / 2] : T === 'highpass' ? [(1 + cs) / 2, -1 - cs, (1 + cs) / 2] : [al, 0, -al]; let [x1, x2, y1, y2] = this.s;
    for (let i = 0; i < Q; i++) { const y = (b0 * x[i] + b1 * x1 + b2 * x2 + 2 * cs * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; this.buf[i] = y; } this.s = [x1, x2, y1, y2];
  }
}
class Source extends Node { constructor(c) { super(c); this.playbackRate = new Param(1); this.p = 0; } start(t, from = 0) { this.p = from * SR; } run() { const d = this.buffer.d, n = d.length, r = this.playbackRate.step(this.c.currentTime); let p = this.p; for (let i = 0; i < Q; i++) { const k = p | 0, f = p - k; this.buf[i] = d[k] * (1 - f) + d[k + 1 < n ? k + 1 : 0] * f; p += r; if (p >= n) p -= n; } this.p = p; } }
class Osc extends Node { constructor(c) { super(c); this.type = 'sine'; this.frequency = new Param(440); this.p = 0; } run() { const f = this.frequency.step(this.c.currentTime) / SR; for (let i = 0; i < Q; i++) { this.buf[i] = this.type === 'sine' ? Math.sin(2 * Math.PI * this.p) : this.p < 0.5 ? 1 : -1; this.p = (this.p + f) % 1; } } }
class Pass extends Node { constructor(c) { super(c); this.threshold = new Param(0); this.ratio = new Param(1); } }
function lite() {
  const c = { sampleRate: SR, currentTime: 0, state: 'running', nodes: 0, sealed: false, srcs: [], oscs: [], filters: [] }; c.destination = new Node(c); c.nodes = 0; const keep = (l, n) => { if (!c.sealed) l.push(n); return n; };
  c.createGain = () => new Gain(c); c.createBiquadFilter = () => keep(c.filters, new Biquad(c)); c.createBufferSource = () => keep(c.srcs, new Source(c)); c.createOscillator = () => keep(c.oscs, new Osc(c)); c.createDynamicsCompressor = () => new Pass(c); c.createWaveShaper = () => (c.shaper = new Pass(c));
  c.createBuffer = (_, n) => { const d = new Float32Array(n); return { d, getChannelData: () => d }; };
  c.render = (sec, hz, tick) => { c.sealed = true; const n = Math.round(sec * SR / Q), o = new Float32Array(n * Q); let k = 0; for (let b = 0; b < n; b++) { c.currentTime = b * Q / SR; if (c.currentTime >= k / hz) tick(k++); o.set(c.destination.pull(b), b * Q); } return o; }; return c;
}
const dB = x => 20 * Math.log10(x + 1e-9), rms = (b, p = 1.5, q = b.length / SR) => { let e = 0; for (let i = p * SR | 0; i < q * SR; i++) e += b[i] * b[i]; return dB(Math.sqrt(e / ((q - p) * SR))); };
/** Рівень вище за f Гц: два прості зрізи по 6 дБ на октаву */
const above = (b, f) => { const h = 1 - Math.exp(-6.283 * f / SR), y = new Float32Array(b.length); let p = 0, q = 0; for (let i = 0; i < b.length; i++) { p += h * (b[i] - p); const u = b[i] - p; q += h * (u - q); y[i] = u - q; } return rms(y); };
// перші три петлі – двигун; без них і без генераторів лишаються вітер, шини й дощ
function rig(part) { const c = lite(), a = createAudio(c); if (part === 'engine') for (const s of c.srcs.slice(3)) s.off = true; if (part === 'road') for (const s of [...c.srcs.slice(0, 3), ...c.oscs]) s.off = true; return [c, a]; }
const CTX = { camera: 'cabin', blink: 0, wetness: 0, snow: 0 }, state = (kmh, rpm, load, o = {}) => Object.assign(createSim(), { v: kmh / 3.6, rpm, load, boost: 0, gear: 12, abs: 0, cargoKg: 12000 }, o);
function steady(part, sim, ctx = {}, sec = 4) { const [c, a] = rig(part), x = { ...CTX, ...ctx }; return c.render(sec, 30, () => a.update(1 / 30, sim, {}, x)); }

test('без AudioContext усе мовчить і не падає', () => {
  const a = createAudio(null); a.update(0.016, state(50, 1200, 0.5), {}, CTX); a.impact(5, 'car'); a.bump(1, 'front', true, 'coils'); a.horn(); a.setVolume(0.5); a.dispose();
});

test('двигун: на накаті тихіший на 4–7 дБ і темніший, ніж під тягою', () => {
  const pull = steady('engine', state(85, 1190, 1)), cruise = steady('engine', state(85, 1190, 0.38)), coast = steady('engine', state(85, 1190, 0)), d = rms(pull) - rms(coast);
  assert.ok(d > 4 && d < 7, `різниця ${d.toFixed(1)} дБ`); assert.ok(rms(cruise) > rms(coast) + 1 && rms(cruise) < rms(pull) - 1, 'рівний хід – між ними');
  assert.ok(above(pull, 1000) - above(coast, 1000) > d + 4, 'дзенькіт стихає сильніше, ніж бас');
});

test('вітер і шини: 85 км/год гучніше за 50 на 3–6 дБ, без шипіння і без гулу', () => {
  const a = steady('road', state(50, 1147, 0.18), {}, 8), b = steady('road', state(85, 1190, 0.38), {}, 8), d = rms(b) - rms(a); assert.ok(d > 3 && d < 6, `різниця ${d.toFixed(1)} дБ`);
  assert.ok(above(b, 2000) < rms(b) - 12, `вище 2 кГц ${(above(b, 2000) - rms(b)).toFixed(1)} дБ`); assert.ok(above(b, 100) > rms(b) - 3, 'низ не переважає');
  assert.ok(rms(steady('road', state(85, 1190, 0.38), { camera: 'chase' }, 8)) > rms(b) + 1, 'зовні гучніше, ніж у кабіні'); assert.ok(rms(steady('road', state(50, 1147, 0.18, { snow: 1 }), { snow: 1 }, 8)) < rms(a) - 1, 'сніг глушить');
  assert.ok(rms(steady('road', state(0, 560, 0))) < -100, 'на місці тихо');
});

test('шум дороги не повторюється: довга петля, вітер і шини йдуть із різною швидкістю', () => {
  const [c] = rig(), long = c.srcs.filter(s => s.buffer.d.length > 10 * SR); assert.equal(long.length, 2); assert.equal(long[0].buffer, long[1].buffer); assert.notEqual(long[0].playbackRate.value, long[1].playbackRate.value);
});

test('розгін із перемиканнями й накат: без стрибків гучності, тон на перемиканні просідає м’яко', () => {
  const env = { heightAt: () => 0, surfaceAt: () => 'asphalt', wetness: 0, colliders: [], nColliders: 0 }, [c, a] = rig(), s = createSim(); s.cargoKg = 12000; placeSim(s, 0, 0, 0, env); s.v = 26 / 3.6; s.gear = 6; s.rpm = 1560; s.abs = 0;
  let g = s.gear; const shifts = [], b = c.render(12, 60, i => { for (let j = 0; j < 2; j++) stepSim(s, { throttle: i < 510 ? 1 : 0, brake: 0, steer: 0 }, env); if (s.gear !== g) { g = s.gear; shifts.push(i / 60); } a.update(1 / 60, s, {}, CTX); });
  const L = []; for (let t = 1; t < 11.85; t += 0.01) L.push(rms(b, t, t + 0.1)); let jump = 0; for (let i = 0; i + 5 < L.length; i++) jump = Math.max(jump, Math.abs(L[i + 5] - L[i])); assert.ok(jump < 3, `стрибок ${jump.toFixed(1)} дБ за 50 мс`);
  const mid = shifts.filter(t => t > 1.5 && t < 7.5); assert.ok(mid.length >= 1, `перемикання: ${shifts}`);
  for (const t of mid) { const was = rms(b, t - 0.5, t), low = Math.min(...[0.2, 0.3, 0.4, 0.5].map(q => rms(b, t + q, t + q + 0.2))), after = rms(b, t + 1.2, t + 1.7); assert.ok(was - low > 0.7 && was - low < 4.5, `просідання ${(was - low).toFixed(1)} дБ`); assert.ok(Math.abs(after - was) < 2, 'відновився'); }
});

test('скінченні числа в крайніх станах, події не падають, вузлів не більшає, обмежувач тримає 0,98', () => {
  const [c, a] = rig(), S = [state(0, 560, 0), state(-8, 900, 0.4, { dir: -1, gear: -1 }), state(30, 1127, 0.1, { surface: 'grass', wheelSlip: 1 }), state(30, 1127, 0.1, { surface: 'shoulder' }), state(95, 2100, 1, { boost: 1, shiftT: 0.4 }), state(50, 1147, 0.2, { snow: 0.6 })];
  assert.ok(c.nodes <= 44, `вузлів ${c.nodes}`); assert.ok(Math.max(...c.shaper.curve) <= 0.98 && Math.min(...c.shaper.curve) >= -0.98);
  const b = c.render(3, 60, i => { a.update(1 / 60, S[i / 30 | 0], {}, { ...CTX, camera: i % 60 < 30 ? 'cabin' : 'chase', wetness: i > 90 ? 1 : 0, snow: i > 150 ? 1 : 0 }); if (i === 60) { a.impact(14, 'building', { level: 3, broke: ['lampR', 'bumper', 'radiator', 'glass'] }); a.bump(1, 'trailer', false, 'bars'); a.horn(); a.setVolume(0.8); } });
  assert.ok(b.every(Number.isFinite)); a.dispose();
});
