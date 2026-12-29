// Київ: репліки на своїх місцях справжньої карти, а на інших картах і без рейсу до Києва – жодної
import test from 'node:test'; import assert from 'node:assert/strict';
import { createLayout, REGIONS } from '../src/world/layout.js';
import { gatesOf, openGates } from '../src/core/exits.js';
import { ORDERS } from '../src/core/orders.js';
import { newSave } from '../src/core/save.js';
import { STORY, SECOND, KYIV, REJECTED } from '../src/story/script.js';
import { createRadio, createTour, createAround, stopLines, planLeg, episodeOf, townOf, GAP } from '../src/story/logic.js';
const { roads: R } = createLayout('kyiv'), W = { network: R.network, roads: R }, yard = R.sites[0].id, enter = gatesOf(R)[0].enter, mine = [...KYIV.ride, ...KYIV.road].map(l => l.id), ours = out => out.filter(g => mine.includes(g.id));
const grown = () => { const s = newSave(); s.done = [...STORY]; return s; }, by = id => REGIONS.kyiv.places.find(p => p.id === id).at;
/** Дороги того самого навігатора, що в грі: туди він веде Південним мостом, назад – найкоротшим шляхом, Північним */
const nav = openGates({ roads: R, sites: R.sites, route: R.route }), there = nav.route(enter, yard, 10).points, back = nav.route(yard, nav.exits[0].id, 10).points;
function drive(p, radio, c, { v = 15, world = W, roads = R, tour = false } = {}) {
  const n = p.length / 2, look = createAround(), out = [], d = i => Math.hypot(p[2 * i + 2] - p[2 * i], p[2 * i + 3] - p[2 * i + 1]); let all = 0, m = 0, t = 0; for (let i = 0; i + 1 < n; i++) all += d(i);
  for (let i = 0; i + 1 < n; i++) { const x = p[2 * i], z = p[2 * i + 1], at = { x, z, heading: Math.atan2(x - p[2 * i + 2], z - p[2 * i + 3]) }, dt = d(i) / v, q = { ep: 0, seed: 1, speed: v, quiet: false, left: all - m, m, hours: 12, dt, ...c, ...at, ...look(world, at, roads.nearestRoad(x, z)) }, r = tour ? radio.step(q) : radio.step(dt, q); m += d(i); t += dt; if (r) out.push({ id: r.line.id, side: r.side, t, ...at }); } return out;
}
const near = (g, id) => { const [x, z] = by(id); return Math.hypot(x - g.x, z - g.z); };
test('перший рейс до майстерні: в\'їзд у місто, далі не більше двох дорожніх, здача', () => {
  for (const v of [11, 15, 20]) { const s = grown(), got = ours(drive(there, createRadio(s), { leg: 'toCustomer', order: 'x', to: 'kyiv', region: 'kyiv' }, { v })); assert.equal(got[0].id, 'y2', `${v}`); assert.ok(near(got[0], 'kyiv_sign') > 60 && near(got[0], 'kyiv_sign') < 450); assert.ok(got.length >= 2 && got.length <= 3, got.map(g => g.id).join()); for (let i = 1; i < got.length; i++) assert.ok(got[i].t - got[i - 1].t >= GAP); }
  const s = grown(), c = { ep: 0, order: 'x', to: 'kyiv', accepted: true }; assert.deepEqual(['before', 'after', 'handover'].map(at => stopLines(at, c, s).map(l => l.id)), [[], [], ['y3']]); s.story.seen.push('y3'); assert.deepEqual(stopLines('handover', c, s), []); assert.deepEqual(stopLines('handover', { ...c, accepted: false }, s), [REJECTED.kyiv[0]]);
  assert.deepEqual(planLeg('toMetal', { ...c, seen: [] }).map(p => p.line.id), ['y1']); assert.deepEqual(planLeg('toForge', { ...c, seen: [] }).map(p => p.line.id), ['y1']); assert.deepEqual(planLeg('toForge', { ...c, seen: ['y1'] }), []);
  assert.ok(!drive(back, createRadio(grown()), { leg: 'toMetal', order: 'x', to: 'kyiv', region: 'kyiv' }).some(g => g.id === 'y1'), 'у самому Києві про дорогу до Києва мовчимо');
});
test('дорожні репліки: кожна колись звучить, і лише там, де місце видно', () => {
  const s = grown(), r = createRadio(s), all = []; for (let n = 1; n <= 24; n++) { const got = ours(drive(n % 2 ? there : back, r, { leg: n % 2 ? 'toCustomer' : 'toMetal', order: 'x', to: 'kyiv', region: 'kyiv', seed: n })); assert.ok(got.length <= 3, `${n}: ${got.map(g => g.id)}`); all.push(...got); }
  assert.deepEqual([...new Set(all.map(g => g.id))].filter(id => KYIV.road.some(l => l.id === id)).sort(), KYIV.road.map(l => l.id).sort());
  const shore = g => R.rivers.shore(g.x, g.z); for (const g of all) { if (g.id === 'y6') assert.ok(near(g, 'kyiv_south') > 250 && near(g, 'kyiv_south') < 700); if (g.id === 'y7') { assert.ok(near(g, 'kyiv_lavra') < 560); const [x, z] = by('kyiv_lavra'), right = (x - g.x) * Math.cos(g.heading) - (z - g.z) * Math.sin(g.heading) > 0; assert.equal(g.side, right ? 'right' : 'left'); } if (g.id === 'y8') assert.ok(shore(g) < 115, `${shore(g)}`); if (g.id === 'y4') assert.ok(g.z < -1440, `ще ліс: ${g.x | 0}, ${g.z | 0}`); }
  const free = ours(drive(there, createTour(grown()), { region: 'kyiv' }, { tour: true })); assert.ok(free.length >= 1 && free.length <= 3, 'і без вантажу теж');
});
test('на інших картах про Київ – ані слова, навіть у тих самих координатах', () => {
  assert.equal(REGIONS.kyiv.trial, true, 'коли Київ відкриють, перевірити цей тест'); for (const o of ORDERS) assert.notEqual(townOf(o.to), 'kyiv', o.id);
  for (const id of Object.keys(REGIONS).filter(q => q !== 'kyiv')) {
    const { roads } = createLayout(id), world = { network: roads.network, roads }, sites = roads.sites.map(q => q.id); let seed = 0;
    for (const a of sites) for (const b of sites) if (a !== b) { const p = roads.route(a, b, 12).points; for (const leg of ['toMetal', 'toForge', 'toCustomer']) { const s = grown(); s.done.push(...SECOND); assert.deepEqual(ours(drive(p, createRadio(s), { leg, order: 'washer45', to: townOf(b), region: id, seed: ++seed }, { world, roads })), [], `${a} – ${b} ${leg}`); } assert.deepEqual(ours(drive(p, createTour(grown()), { region: id, seed: ++seed }, { world, roads, tour: true })), []); }
  }
  for (const region of ['east', 'kremenchuk', undefined]) for (const p of [there, back]) { assert.deepEqual(ours(drive(p, createRadio(grown()), { leg: 'toCustomer', order: 'washer45', to: 'poltava', region })), []); assert.deepEqual(ours(drive(p, createTour(grown()), { region }, { tour: true })), []); }
  for (const o of ORDERS) for (const done of [[], STORY, [...STORY, ...SECOND]]) for (const at of ['before', 'after', 'handover']) { const s = newSave(); s.done = [...done]; assert.ok(!stopLines(at, { ep: episodeOf(o.id, s.done), order: o.id, to: townOf(o.to), accepted: true }, s).some(l => mine.includes(l.id)), `${o.id} ${at}`); }
});
