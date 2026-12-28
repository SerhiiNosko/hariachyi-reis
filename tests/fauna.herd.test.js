// Череда: коли й де переходить дорогу; ніколи не з'являється зблизька, ніколи не перетинається з автопоїздом, завжди звільняє дорогу
import test from 'node:test'; import assert from 'node:assert/strict'; import { createLayout } from '../src/world/layout.js';
import { createHerd, crossings, crossingOk, PLACES, RULE } from '../src/fauna/herd.js';
const { roads } = createLayout('east'), net = roads.network, L = net.length, C = crossings(net), wrap = d => { d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; }, F = 1 / 30;

/** Автопоїзд їде до переїзду. brake – водій гальмує перед чередою. Повертає все, що варто перевірити */
function ride({ seed = 1, v0 = 22, brake = true, dir = 1, weave = 0, from = 900, hours = 12, max = 150, call = true, stopAt = null }) {
  const h = createHerd({ network: net, seed, places: C, soon: 0 }), p = C[seed % C.length], cab = { x: 0, z: 0, heading: 0, hw: 1.25, hl: 3, speed: 0 }, tail = { ...cab, hl: 6.6 }, me = { on: true, s: p.s - dir * from, lat: 1.875 * dir, tail: 1.875 * dir, dir, v: v0, front: 3, rear: 15.2, hw: 1.25, parts: [cab, tail] }, A = {}, out = { hit: 0, first: null, dur: 0, long: 0, born: null, cows: 0, jump: 0, u: 0, half: 0 }; if (call) h.call(p.id, dir);
  let t = 0, run = 0; const was = new Map();
  for (; t < max; t += F) {
    const g = wrap(h.s - me.s) * dir - me.front - h.gate.half - h.gate.stop; let a = me.v < v0 ? 1 : 0; if (brake && h.gate.on && g > -3 && g < 200) { const n = me.v ** 2 / (2 * Math.max(0.5, g)); a = n > 1.3 ? -Math.min(6, n * 1.05) : me.v < 1 ? -3 * me.v : 0; if (g < 1.5) a = -4; } if (stopAt !== null && wrap(h.s - me.s) * dir < stopAt) { me.v = 0; a = 0; }
    me.v = Math.max(0, me.v + a * F); me.s = (((me.s + me.v * dir * F) % L) + L) % L; me.lat = 1.875 * dir + weave * Math.sin(t * 1.1 + seed); me.tail = 1.875 * dir + weave * Math.sin(t * 1.1 + seed - 0.6);
    for (const [b, back, lat] of [[cab, 0, me.lat], [tail, 8.6, (me.lat + me.tail) / 2]]) { net.at(me.s - dir * back, A); b.x = A.x + Math.cos(A.heading) * lat; b.z = A.z - Math.sin(A.heading) * lat; b.heading = A.heading + (dir < 0 ? Math.PI : 0) + (b === tail ? Math.atan2(me.tail - me.lat, 14) * dir : 0); b.speed = me.v; }
    const none = h.phase === 'none'; h.update(F, me, { hours }); if (none && h.phase !== 'none') out.born = wrap(h.s - me.s) * dir;
    const blocks = h.blocks(); out.cows = Math.max(out.cows, h.list.filter(c => c.kind === 'cow').length); if (blocks.length) { out.first ??= wrap(h.s - me.s) * dir - me.front; run += F; out.long = Math.max(out.long, run); out.dur += F; } else run = 0; for (const b of blocks) out.half = Math.max(out.half, Math.abs(wrap(b.s0 - h.s)), Math.abs(wrap(b.s1 - h.s)));
    for (const c of h.list) {
      const eu = c.long * Math.abs(Math.cos(c.dir)) + 0.33 * Math.abs(Math.sin(c.dir)), eq = c.long * Math.abs(Math.sin(c.dir)) + 0.33 * Math.abs(Math.cos(c.dir)), ds = wrap(c.s - me.s) * dir; if (ds < me.front + eq && ds > -me.rear - eq && Math.abs(c.lat - (me.lat + me.tail) / 2) < me.hw + eu + Math.abs(me.lat - me.tail) / 2 - (weave ? Math.abs(me.lat - me.tail) + 0.35 : 0)) out.hit++;
      const w = was.get(c.id); if (w) out.jump = Math.max(out.jump, Math.hypot(c.x - w[0], c.z - w[1]) / F); was.set(c.id, [c.x, c.z]);
    }
  }
  return Object.assign(out, { phase: h.phase, wait: h.wait, h, me });
}

test('переїзди стоять поза містом, на прямій, далі 200 м від мостів, перехресть, дворів, зупинок і не там, де буде 2 + 2 смуги', () => {
  assert.equal(C.length, PLACES.length); const town = n => net.towns.find(t => t.name.uk.startsWith(n));
  for (const { s, id } of C) {
    assert.ok(crossingOk(net, s), id); for (const z of [...net.bridges, ...net.controls]) assert.ok(Math.abs(wrap(z.s - s)) - z.half >= 200, `${id}: ${z.kind ?? 'міст'}`); for (const z of net.stops) assert.ok(Math.abs(wrap(z.s - s)) >= 200, `${id}: зупинка`);
    for (const site of roads.sites ?? []) { const q = net.project(site.spawn?.x ?? 1e6, site.spawn?.z ?? 1e6, {}); if (q) assert.ok(Math.abs(wrap(q.s - s)) >= 200, `${id}: двір`); }
    assert.ok(s < town('Харків').s || s > town('Полтава').s, `${id}: Харків – Полтава – майбутні 2 + 2`); for (let d = -200; d <= 200; d += 20) assert.ok(!net.at(s + d, {}).village || Math.abs(d) > 80);
  }
});
test('водій гальмує: 5–9 корів, перехід триває 20–35 с, на дорозі нікого довше 40 с, перше копито – за 250 м і далі', () => {
  for (let seed = 1; seed <= 24; seed++) for (const dir of [1, -1]) { const r = ride({ seed, dir }), id = `зерно ${seed}, бік ${dir}: `; assert.equal(r.hit, 0, id + 'перетин'); assert.ok(r.cows >= 5 && r.cows <= 9, id + r.cows); assert.ok(r.first >= 250, id + 'перше копито за ' + r.first); assert.ok(r.dur >= 20 && r.dur <= 36, id + 'тривалість ' + r.dur.toFixed(1)); assert.ok(r.long <= 40); assert.ok(r.half <= RULE.half + 0.5, id + 'ширина ' + r.half.toFixed(1)); assert.ok(r.jump < 6, id + 'стрибок ' + r.jump.toFixed(1)); }
});
test('90 км/год без гальм: жодного перетину, череда розступається сама', () => {
  for (let seed = 1; seed <= 24; seed++) for (const dir of [1, -1]) { const r = ride({ seed, dir, v0: 25, brake: false }), id = `зерно ${seed}, бік ${dir}: `; assert.equal(r.hit, 0, id + 'перетин'); assert.ok(r.long <= 40, id + r.long.toFixed(1)); assert.ok(r.dur <= 45, id + r.dur.toFixed(1)); assert.ok(r.jump < 6, id + 'стрибок ' + r.jump.toFixed(1)); }
});
test('повільний наїзд, виляння між смугами, зупинка просто на переїзді – теж без перетину, і дорога звільняється', () => {
  for (const v0 of [2, 4, 7, 12, 17]) for (let seed = 1; seed <= 6; seed++) { const r = ride({ seed, v0, brake: false, from: 420, max: 260 }); assert.equal(r.hit, 0, `${v0} м/с, зерно ${seed}`); assert.ok(r.long <= 40, `${v0} м/с, зерно ${seed}: ${r.long.toFixed(1)} с`); }
  for (let seed = 1; seed <= 10; seed++) assert.equal(ride({ seed, v0: 25, brake: false, weave: 2.2 }).hit, 0, 'виляє, зерно ' + seed);
  for (const stopAt of [60, 25, 8, 2]) for (let seed = 1; seed <= 5; seed++) { const r = ride({ seed, brake: false, stopAt }); assert.equal(r.hit, 0, `став за ${stopAt} м, зерно ${seed}`); assert.ok(r.long <= 40, `став за ${stopAt} м, зерно ${seed}: ${r.long.toFixed(1)} с`); }
});
test('сама з\'являється лише за 600 м і далі, вдень і без снігу; не частіше ніж раз на 10 хвилин їзди', () => {
  const trip = ({ hours = 12, snow = 0, rain = 0, laps = 6, seed = 3 }) => {
    const h = createHerd({ network: net, seed, places: C }), me = { on: true, s: 100, lat: 1.875, tail: 1.875, dir: 1, v: 21, front: 3, rear: 15.2, hw: 1.25 }, at = []; let t = 0, was = 'none', near = 1e9, go = 0;
    for (; t < L * laps / 21; t += 0.1) { me.s = (me.s + 2.1) % L; h.update(0.1, me, { hours: typeof hours === 'function' ? hours(t) : hours, snow, rain }); if (h.phase !== was) { if (was === 'none') { at.push(t); near = Math.min(near, Math.abs(wrap(h.s - me.s))); } if (h.phase === 'go') go++; was = h.phase; } if (h.list.length) assert.equal(snow, 0); }
    return { at, near, go, t };
  };
  const day = trip({}); assert.ok(day.go >= 3, 'за шість кіл – хоч кілька разів: ' + day.go); assert.ok(day.near >= 600, 'поява за ' + day.near); assert.ok(day.at[0] >= 240); for (let i = 1; i < day.at.length; i++) assert.ok(day.at[i] - day.at[i - 1] >= 600, 'проміжок ' + (day.at[i] - day.at[i - 1]));
  for (const hours of [0, 5, 6.5, 17.9, 19, 20.5, 23]) assert.equal(trip({ hours }).at.length, 0, `${hours} год`); assert.equal(trip({ snow: 1 }).at.length, 0, 'зима'); let wet = 0, dry = 0; for (let seed = 1; seed <= 8; seed++) { wet += trip({ rain: 1, seed }).go; dry += trip({ seed }).go; } assert.ok(wet > 0 && wet < dry * 0.75, `дощ ${wet}, сухо ${dry}`);
});
test('у сутінках уже зібрана череда на дорогу не виходить; blocks() і free() збігаються', () => {
  const r = ride({ seed: 2, hours: 18.5 }); assert.equal(r.first, null);
  const h = createHerd({ network: net, seed: 5, places: C }), me = { on: true, s: C[1].s - 330, lat: 1.875, tail: 1.875, dir: 1, v: 20, front: 3, rear: 15.2, hw: 1.25 }; h.call(C[1].id, 1); let busy = 0;
  for (let t = 0; t < 40; t += F) { me.v = Math.max(0, me.v - 1.2 * F); me.s += me.v * F; h.update(F, me, { hours: 12 }); for (const b of h.blocks()) { assert.ok(b.lat0 < b.lat1 && Number.isFinite(b.s)); if (b.lat1 > -4 && b.lat0 < 4) { busy++; assert.equal(h.free(b.s), false); } } if (!h.blocks().length) assert.equal(h.free(h.s, -4, 4, 8), true); } assert.ok(busy > 100); assert.equal(h.free(h.s + 60), true);
});
