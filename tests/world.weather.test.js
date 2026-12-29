import test from 'node:test';
import assert from 'node:assert/strict';
import { createLayout } from '../src/world/layout.js';
import { TRACK_GL, createTracks, snowTrack } from '../src/world/tracks.js';
import { FOG, createWeather } from '../src/world/weather.js';
import { fogPlaces } from '../src/world/fogplaces.js';
import { VEIL, seen } from '../src/world/veil.js';
import * as THREE from 'three';
const run = (w, t, dt = 1 / 60) => { for (let i = 0; i < t / dt; i++) w.step(dt); return w; };

test('дощ наростає поступово і так само стихає, земля сохне довше', () => {
  const w = createWeather(); w.set('rain'); run(w, 1); assert.ok(w.rain > 0.15 && w.rain < 0.25); run(w, 60); assert.equal(w.rain, 1); assert.ok(w.wet > 0.95); assert.equal(w.snow, 0); assert.ok(w.settled());
  w.set('clear'); run(w, 6); assert.equal(w.rain, 0); assert.ok(w.wet > 0.5);
});
test('сніг лягає одразу, небо похмуре, пластівці з\'являються за кілька секунд, дороги не рахуємо мокрими', () => {
  const w = createWeather(); w.set('rain'); run(w, 30); w.set('snow'); assert.equal(w.snow, 1); assert.ok(w.jump); assert.equal(w.wet, 0); assert.ok(w.gloom > 0.7 && w.gloom < 1); assert.equal(w.fall, 0);
  run(w, 5); assert.equal(w.fall, 1); assert.equal(w.rain, 0); assert.equal(w.wet, 0);
});
test('після снігу все повертається, повторна команда нічого не смикає', () => {
  const w = createWeather(); w.set('snow'); w.jump = false; w.set('snow'); assert.equal(w.jump, false); run(w, 5); w.set('clear'); assert.ok(w.jump); assert.equal(w.snow, 0); assert.equal(w.fall, 0); run(w, 1); assert.equal(w.gloom, 0); assert.ok(w.settled());
  w.set('град'); assert.equal(w.kind, 'clear');
});
test('туман міняється за пройденими метрами, а не за часом, і розходиться сам', () => {
  const w = createWeather(); w.set('fog'); run(w, 60); assert.equal(w.fog, 0); assert.equal(w.kind, 'fog'); let max = 0, m = 0, prev = 0; while (w.kind === 'fog') { w.travel(5); m += 5; assert.ok(Math.abs(w.fog - prev) <= 5 / Math.min(FOG.in, FOG.out - FOG.hold) + 1e-9); prev = w.fog; max = Math.max(max, w.fog); assert.ok(m < 1e4); }
  assert.equal(max, 1); assert.equal(w.kind, 'clear'); assert.equal(w.fog, 0); assert.ok(Math.abs(m - FOG.out) < 10); assert.equal(w.jump, false); w.travel(500); assert.equal(w.fog, 0);
});
test('дощ розганяє туман поступово, сніг прибирає одразу, повторна команда нічого не скидає', () => {
  const w = createWeather(); w.set('fog'); w.travel(FOG.in); assert.equal(w.fog, 1); w.set('fog'); w.travel(1); assert.equal(w.fog, 1); w.set('rain'); assert.equal(w.kind, 'rain'); assert.equal(w.fog, 1); w.travel((FOG.out - FOG.hold) / 4); assert.ok(w.fog > 0.5 && w.fog < 1); w.travel(FOG.out); assert.equal(w.fog, 0); assert.equal(w.kind, 'rain');
  w.set('fog'); w.travel(FOG.in); w.set('snow'); assert.equal(w.fog, 0); w.travel(100); assert.equal(w.fog, 0);
});
test('туман чекає місця: поки не можна, метри не рахуються; now – густий одразу', () => {
  const w = createWeather(); w.set('fog'); assert.ok(w.waiting()); w.travel(5000, false); assert.equal(w.fog, 0); assert.equal(w.kind, 'fog'); assert.ok(w.waiting()); w.travel(10, true); assert.ok(w.fog > 0 && !w.waiting()); w.travel(FOG.in, false); assert.equal(w.fog, 1, 'почався – далі місце не питають');
  const v = createWeather(); v.set('fog', true); assert.equal(v.fog, 1); v.travel(FOG.out); assert.equal(v.fog, 0); assert.equal(v.kind, 'clear'); assert.ok(FOG.out <= 1500, 'не довше півтора кілометра');
});
test('місця для туману: на кожній карті в обидва боки, уся стрічка поза великим містом, найгустіша частина – поза селом', () => {
  for (const id of ['east', 'kremenchuk', 'kyiv']) {
    const { roads: Q } = createLayout(id), open = fogPlaces(Q), town = Q.zones.filter(z => z.kind === 'town'), own = new Set((Q.map.villages ?? []).map(v => v.name.uk)), inside = (s, list) => list.some(z => Math.abs(Q.wrapD(((s % Q.L) + Q.L) % Q.L, z.s)) < z.half - 45);
    for (const dir of [1, -1]) { let n = 0; for (let s = 0; s < Q.L; s += 10) if (open(s, dir)) { n++; for (let d = 0; d <= FOG.out; d += 20) assert.ok(!inside(s + dir * d, town.filter(z => !own.has(z.name.uk) || d <= FOG.hold)), `${id} ${dir}: ${s} + ${d}`); } assert.ok(n >= 3, `${id} ${dir}: ${n}`); }
  }
});
test('завіса: поруч чисто, далечінь зникає поступово, і всі матеріали мають ту саму формулу', () => {
  assert.ok(seen(10) > 0.9 && seen(25) > 0.7 && seen(60) > 0.3 && seen(60) < 0.5 && seen(120) < 0.15 && seen(180) < 0.03); assert.equal(seen(500, 0), 1);
  const K = THREE.ShaderChunk; assert.ok(K.opaque_fragment.includes('veilT') && K.fog_vertex.includes('vVeil')); for (const k of ['standard', 'basic', 'lambert', 'physical', 'points', 'sprite']) { const u = THREE.UniformsUtils.clone(THREE.ShaderLib[k].uniforms); for (const q in VEIL) assert.equal(u[q].value, VEIL[q].value, `${k}: ${q}`); }
});
const { roads: R } = createLayout('east'), trackAt = createTracks(R), at = (s, lat) => { const p = R.at(s, lat, {}); return trackAt(p.x, p.z); };
test('колія на снігу: по дві в кожній смузі, між ними, на осі й на узбіччі – сніг', () => {
  for (let s = 300; s < R.L; s += 487) for (const side of [1, -1]) {
    if (R.hubAt(s) || R.pocketAt(s) || R.branches.some(f => Math.abs(R.wrapD(f.s, s)) < R.fc)) continue;            // перехрестя посипано, на з'їздах своя колія
    let inTrack = 0, best = [0, 0]; for (let l = 0; l < 4.2; l += 0.05) { const k = at(s, side * l); assert.ok(k >= 0 && k <= 1); if (k > 0.5) inTrack += 0.05; if (l < 1.875) best[0] = Math.max(best[0], k); else best[1] = Math.max(best[1], k); }
    assert.ok(best[0] > 0.99 && best[1] > 0.99, `s ${s}: ${best}`); assert.ok(inTrack > 1.6 && inTrack < 2.2, `s ${s}: ширина колій ${inTrack.toFixed(2)} м`);
    assert.equal(at(s, side * 5.2), 0); assert.ok(at(s, side * 0.02) < 0.2); assert.ok(at(s, side * 1.875) < 0.35);
  }
});
test('колеса фури (±1 м) по середині смуги їдуть коліями, а не кашею', () => { let k = 0, n = 0; for (let s = 0; s < R.L; s += 13) for (const w of [-1, 1]) { k += at(s, 1.875 + w); n++; } assert.ok(k / n > 0.9, (k / n).toFixed(2)); });
test('двір: біля дока розчищено, у далекому куті сніг; під\'їзд має колії', () => {
  for (const t of R.sites.filter(q => q.yard)) { assert.ok(trackAt(t.dock.x, t.dock.z) > 0.9, t.id); const w = t.world(28, 196); assert.equal(trackAt(w.x, w.z), 0); let best = 0; for (let u = 0; u < 4; u += 0.1) { const p = t.world(u, 50); best = Math.max(best, trackAt(p.x, p.z)); } assert.ok(best > 0.95, t.id); }
});
test('числа в шейдері ті самі, що й у фізиці', () => { const [, o] = TRACK_GL.match(/float o=(.*?);/), f = new Function('s', 'ld', 'sin', 'return ' + o.replace(/(\d)\.(?!\d)/g, '$1')); for (const s of [10, 1234, 9876]) { const off = f(s, 1, Math.sin); assert.ok(snowTrack(s, 1.875 - off + 0.9) > 0.999); assert.ok(snowTrack(s, 1.875 - off - 0.9) > 0.999); } });
