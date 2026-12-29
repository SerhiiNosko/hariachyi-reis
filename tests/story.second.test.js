// Епізоди 6–8 і миті на дорозі: порядок, місця на карті, картки, череда, розворот, ями.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createLayout } from '../src/world/layout.js';
import { openGates } from '../src/core/exits.js';
import { ORDERS } from '../src/core/orders.js';
import { holeGroups } from '../src/world/holes.js';
import { newSave } from '../src/core/save.js';
import { SITUATIONS } from '../src/core/situations.js';
import { STORY, SECOND, LIVE, ROAD } from '../src/story/script.js';
import { createRadio, createTour, createAround, SPOTS, episodeOf, townOf, shoreOf, stageOf, stopLines, traces, planLeg, storyOf, GAP, AGAIN, SOON, SITS, RARE } from '../src/story/logic.js';
const after = n => { const s = newSave(); s.done = [...STORY, ...SECOND.slice(0, n)]; return s; };
/** Берег Кременчука: міста на прямій, як на чернетці карти. m – метрів від двору цеху; з Полтави – від'ємні */
const TOWNS = { 'Кременчук': [80, 500], 'Білецьківка': [3970, 180], 'Світловодськ': [4804, 420] }, aheadAt = m => name => TOWNS[name] ? { d: TOWNS[name][0] - m, half: TOWNS[name][1] } : null;
function leg(save, radio, ep, from, { v = 14, sea = 'right', towns = aheadAt, seed = ep } = {}) {
  const out = []; let t = 0; for (let m = from; m < 4900; m += v) { t++; const r = radio.step(1, { leg: 'toCustomer', ep, order: SECOND[ep - 6], to: 'svitlovodsk', seed, left: 4900 - m, speed: v, x: 0, z: 0, heading: 0, quiet: false, home: false, sea: m > 1000 && m < 1350 ? sea : null, ahead: towns(m) }); if (r) out.push({ id: r.line.id, side: r.side, m, t }); } return out;
}

test('друга історія: лише по черзі й після п\'ятої партії; вітряк на неї не зважає', () => {
  assert.equal(episodeOf('pierst3', STORY.slice(0, 4)), 0); assert.equal(episodeOf('armgear40x', STORY), 0, 'завчасно'); SECOND.forEach((id, k) => { const d = after(k).done; assert.equal(episodeOf(id, d), 6 + k); assert.equal(stageOf(d), 5); assert.equal(shoreOf(d), k); });
  assert.equal(episodeOf('boatgear40x', after(3).done), 0); assert.equal(episodeOf('washer45', after(1).done), 0);
  assert.deepEqual([0, 1, 2, 3].map(n => traces(after(n)).arm), [0, 0, 1, 1]); assert.equal(traces(after(0)).paper, false); assert.equal(traces(after(1)).paper, true); assert.equal(traces(after(2), { ep: 8, stage: 'toForge' }).boat, 2); assert.equal(traces(after(2), { ep: 8, stage: 'toCustomer' }).boat, 2, 'на під\'їзді вітрила й стола ще немає'); assert.equal(traces(after(3), { ep: 8, stage: 'done' }).boat, 3); assert.equal(traces(after(0), { ep: 6, stage: 'toCustomer' }).boat, 1); assert.equal(traces(after(1), { ep: 7, stage: 'toCustomer' }).boat, 1);
});
test('дорога до Світловодська: кожна репліка на своєму місці, пауза ≥ 75 с, море – з того боку, де вода', () => {
  const a = leg(after(0), createRadio(after(0)), 6, -2300); assert.deepEqual(a.map(g => g.id), ['b6.8', 'b6.9']); assert.ok(a[0].m > -420 && a[0].m < 580, 'тролейбус – у самому місті'); assert.ok(a[1].m > 1000 && a[1].m < 1350 && a[1].side === 'right');
  for (const v of [9, 14, 20]) { const s = after(2), b = leg(s, createRadio(s), 8, 0, { v, sea: 'left' }); assert.deepEqual(b.map(g => g.id), ['b8.9', 'b8.10'], `${v} м/с`); assert.ok(b[1].t - b[0].t >= GAP); assert.equal(b[0].side, 'left'); assert.ok(b[1].m > 4150); }
  const s = after(2); assert.deepEqual(leg(s, createRadio(s), 8, 0, { sea: null }).map(g => g.id), ['b8.10'], 'води не видно – про неї мовчимо'); const q = after(2); assert.deepEqual(leg(q, createRadio(q), 8, 0, { towns: () => () => null }), [], 'міст на карті немає');
});
test('справжня карта: про воду Оля говорить там, де її видно, Ніна – вже за Білецьківкою', () => {
  const { roads: R } = createLayout('kremenchuk'), W = { network: R.network, roads: R }, p = R.route('kremenchuk_mecha', 'svitlovodsk_boats', 10).points, n = p.length / 2;
  for (const [ep, k] of [[6, 0], [8, 2]]) { const s = after(k), r = createRadio(s), look = createAround(), got = {}; for (let i = 1; i < n - 1; i++) { const x = p[2 * i], z = p[2 * i + 1], heading = Math.atan2(p[2 * i - 2] - p[2 * i + 2], p[2 * i - 1] - p[2 * i + 3]), q = { x, z, heading }, g = r.step(10 / 14, { leg: 'toCustomer', ep, order: SECOND[k], to: 'svitlovodsk', seed: ep, left: (n - 1 - i) * 10, speed: 14, quiet: false, ...q, ...look(W, q, R.nearestRoad(x, z)) }); if (g) got[g.line.id] = { x, z, heading, side: g.side, left: (n - 1 - i) * 10 }; }
    const w = got[ep === 6 ? 'b6.9' : 'b8.9'], shore = R.rivers.shore; assert.ok(w, `${ep}: ${Object.keys(got)}`); assert.ok(shore(w.x, w.z) < 200 && shore(w.x - Math.sin(w.heading) * 160, w.z - Math.cos(w.heading) * 160) < 10, 'вода просто попереду'); assert.equal(w.side, 'right'); if (ep === 8) assert.ok(got['b8.10'].left < 900 && got['b8.10'].left > 450); }
});
test('перед Кременчуком: Тарас озивається до в\'їзду, вітряк на чужій карті не ввижається', () => {
  const s = after(1), r = createRadio(s), got = []; for (let m = -2300; m < 0; m += 14) { const g = r.step(1, { leg: 'toCustomer', ep: 7, order: SECOND[1], to: 'kremenchuk', seed: 7, left: 500 - m, speed: 14, x: -1546, z: -2469 + 240 + m / 100, heading: 0, home: false, ahead: aheadAt(m) }); if (g) got.push([g.line.id, m]); }
  assert.deepEqual(got.map(g => g[0]), ['b7.9']); assert.ok(got[0][1] > -1320 && got[0][1] < -520);
});
test('перегони по метал і до цеху: по дві репліки, картки – від двох до чотирьох', () => {
  SECOND.forEach((id, k) => {
    const s = after(k), ep = 6 + k, c = { ep, order: id, to: k === 1 ? 'kremenchuk' : 'svitlovodsk', accepted: true }, ids = (l, seen = []) => planLeg(l, { ...c, seen }).map(p => p.line.id); assert.deepEqual(ids('toMetal'), [`b${ep}.1`]); assert.deepEqual(ids('toForge', [`b${ep}.1`]), [`b${ep}.2`, `b${ep}.3`]);
    assert.deepEqual(ids('toForge'), [`b${ep}.1`, `b${ep}.2`, `b${ep}.3`], 'перегону по метал не було: усі три, жодна не губиться'); assert.equal(ids('toCustomer').length, 2);
    for (const at of ['before', 'after', 'handover']) { const l = stopLines(at, c, s); assert.ok(l.length >= 2 && l.length <= 4, `${id} ${at} ${l.length}`); assert.ok(l.every(q => q.ep === ep || q.id.startsWith('hook')), 'лише свій епізод'); }
    const no = stopLines('handover', { ...c, accepted: false }, s); assert.equal(no.length, 1); assert.equal(no[0].who, k === 1 ? 'taras' : 'olia'); assert.ok(k === 1 || no[0].radio);
  });
  assert.equal(new Set(ROAD.map(l => l.id)).size, ROAD.length); assert.deepEqual(stopLines('handover', { ep: 8, order: SECOND[2], to: 'svitlovodsk', accepted: true }, after(2)).map(l => l.id), ['b8.11', 'b8.12', 'b8.13', 'b8.14']);
});
// ---------- миті на дорозі ----------
const E = createLayout('east').roads, net = E.network, world = { network: net, roads: E };
/** Точка на трасі: s, напрямок way = ±1, своя смуга */
const on = (s, way = 1) => { const e = E.at(((s % net.length) + net.length) % net.length, way * 1.9, {}); return { x: e.x, z: e.z, heading: e.h + (way < 0 ? Math.PI : 0) }; }, look = (a, p, gate) => a(world, p, E.nearestRoad(p.x, p.z), gate);
test('довкола на справжній трасі: міста, череда і ями – за ходом, в обидва боки', () => {
  const a = createAround(), valky = net.towns.find(t => t.name.uk === 'Валки'); for (const way of [1, -1]) {
    const p = on(valky.s - way * 900, way), r = look(a, p, { on: true, s: valky.s - way * 850 }); assert.equal(r.home, true); assert.ok(Math.abs(r.ahead('Валки').d - 900) < 5, `${way}: ${r.ahead('Валки').d}`); assert.ok(Math.abs(r.herd - 50) < 5); assert.equal(r.ahead('Кременчук'), null); assert.ok(look(a, on(valky.s + way * 300, way)).ahead('Валки').d < 0);
    const g = holeGroups(net.holes).find(q => q.dir === way && q.holes.length > 1), at = way > 0 ? g.s0 : g.s1; assert.ok(Math.abs(look(a, on(at - way * 40, way)).holes - 40) < 5, 'ями своєї смуги');
  }
  assert.deepEqual(look(a, { x: 1e4, z: 1e4, heading: 0 }), { home: true }); assert.equal(a({ network: { length: 9, towns: [{ s: 0, half: 1, name: { uk: 'Кременчук' } }] } }, { x: 0, z: 0, heading: 0 }, null).home, false); assert.deepEqual(a(null, { x: 0, z: 0, heading: 0 }, null), { home: true });
});
/** Повторний рейс, побутова репліка вже була: доїхали до середини перегону, далі – що скаже подія */
const trip = (save, seed, what, { ep = 0, n = 20 } = {}) => { const r = createRadio(save), c = { leg: 'toCustomer', ep, order: 'washer45', to: 'poltava', seed, speed: 16, x: 9e3, z: 9e3, heading: 0, home: false }, out = []; save.story.day = seed; r.step(1, { ...c, left: 6000 }); for (let i = 0; i < n; i++) { const g = r.step(1, { ...c, left: 3000 - i * 10, ...what(i) }); if (g) out.push([g.line.id, i]); } return { out, r }; };
const herd = () => ({ herd: 30, speed: 0 }), turn = i => ({ turned: i === 0 }), hit = i => ({ hole: i === 0 ? 0.45 : 0 }), pits = i => ({ holes: 400 - 16 * i, speed: 16 });
test('череда, розворот, яма: своя репліка у свою мить, одна за поїздку', () => {
  const one = (what, o) => trip(after(0), 1, what, o).out; assert.deepEqual(one(herd), [['d16', 2]]); assert.deepEqual(one(turn), [['d18', 3]]); assert.deepEqual(one(hit), [['d21', 2]]); assert.equal(one(pits)[0][0], 'd20');
  assert.deepEqual(one(i => ({ herd: 30, speed: i % 2 ? 0 : 5 })), [], 'не стоїмо'); assert.deepEqual(one(() => ({ herd: 90, speed: 0 })), [], 'далеко'); assert.deepEqual(one(i => ({ hole: i < 3 ? 0.6 : 0 })), [['d21', 4]], 'гурт із трьох ям – одна репліка, після останньої'); assert.deepEqual(one(i => ({ ...pits(i), speed: 8 })), [], 'їдемо поволі'); assert.deepEqual(one(() => ({})), []);
  assert.deepEqual(one(i => ({ ...herd(), quiet: i < 8 })), [['d16', 8]], 'чекає, поки зникне інший напис'); assert.deepEqual(one(i => ({ ...turn(i), quiet: i < 15 })), [], 'мить минула');
  for (const ep of [1, 2]) { const s = newSave(); s.done = STORY.slice(0, ep - 1); assert.deepEqual(trip(s, 1, herd, { ep }).out.filter(g => g[0].startsWith('d')), []); }
  const s = newSave(); s.done = ['washer45']; assert.deepEqual(trip(s, 1, pits).out, [], 'Ніна ще не знайома');
  const o = after(0), q = createRadio(o), c = { leg: 'toCustomer', ep: 0, order: 'washer45', to: 'poltava', speed: 16, x: 9e3, z: 9e3, heading: 0, home: false, left: 3000 }; storyOf(o).day = 1; q.step(1, { ...c, seed: 1, quiet: true, turned: true }); o.story.day = 2; for (let i = 0; i < 9; i++) assert.equal(q.step(1, { ...c, seed: 2 }), null, 'розворот з минулої поїздки');
  const all = after(0), both = trip(all, 1, i => (i > 200 ? herd() : { hole: i % 90 === 0 ? 1 : 0 }), { n: 400 }).out; assert.deepEqual(both.map(g => g[0]), ['d21', 'd16'], 'ями не забирають місця в череди, а кожна – одна за поїздку');
  assert.deepEqual(trip(after(0), 1, i => (i > 4 ? herd() : { hole: i === 0 ? 1 : 0 }), { n: 60 }).out, [['d21', 2], ['d16', 22]], 'череді досить 20 с тиші');
});
test('та сама репліка – не раніше ніж через п\'ять поїздок, перебита – звучить пізніше', () => {
  const s = after(0), heard = {}; for (let n = 1; n <= 12; n++) for (const [id] of trip(s, n, herd).out) { if (heard[id]) assert.ok(n - heard[id] >= AGAIN, id); heard[id] = n; } assert.deepEqual(Object.keys(heard).sort(), ['d16', 'd17']);
  const q = after(0), { out, r } = trip(q, 1, herd, { n: 3 }); assert.equal(out.length, 1); r.undo(); assert.equal(q.story.herd, null); assert.equal(q.story.live, null); assert.deepEqual(q.story.road, {});
});
test('перехід біля Самара: репліка про містечко череди не заглушує', () => {
  const town = SPOTS.find(p => p.line.town === 'Самар'), s = after(0), t = createTour(s), got = [], x0 = town.x + town.half + 420; let m = 0;   // їдемо до Самара зі сходу; за 25 м далі – переїзд
  for (let i = 0; i < 330; i++) { const by = i > 260, stop = i > 285 && i < 310, v = stop ? 0 : 16; m += v; const g = t.step({ dt: 1, seed: 5, m, hours: 12, speed: v, heading: Math.PI / 2, x: by ? x0 : 9e3, z: by ? town.z : 9e3, ...(stop ? { herd: 30 } : {}) }); if (g) got.push([g.line.id, i, m]); }
  const k = got.findIndex(g => g[0] === 'd16'); assert.ok(k > 0, JSON.stringify(got)); assert.equal(got[k - 1][0], town.line.id); assert.ok(got[k][2] - got[k - 1][2] < SOON, 'ближче за кілометр'); assert.ok(got[k][1] - got[k - 1][1] >= 20);
});
test('вільна їзда: мить на дорозі не чекає трьох кілометрів, але й не йде слідом за іншою', () => {
  const s = after(0), t = createTour(s), c = m => ({ dt: 1, seed: 5, m, hours: 12, speed: 16, home: false }); const got = []; for (let m = 0; m < 9000; m += 16) { const at = m > 1200 && m < 1264 || m > 2600 && m < 2700, g = t.step({ ...c(m), ...(at ? herd() : {}) }); if (g) got.push([g.line.id, m]); }
  assert.deepEqual(got.map(g => g[0]), ['d14', 'd16', 'd15']); assert.ok(got[1][1] - got[0][1] >= SOON); assert.equal(LIVE.filter(l => !SITS[l.when] && l.when !== 'jam').length, 6);
});
test('рейс через два регіони: у новому регіоні шлях лічимо спочатку, репліки не кажемо на самому виїзді', () => {
  const heard = () => { const s = after(0); storyOf(s).seen.push('b6.1'); return s; };   // про замовлення вже сказано дорогою по метал
  const go = regions => { const s = heard(), r = createRadio(s, { rnd: () => 0 }), out = []; let clock = 0; for (const [region, len] of [['east', 12000], ['kremenchuk', 6000]]) for (let left = len; left > 0; left -= 15) { const g = r.step(1, { leg: 'toForge', ep: 6, order: 'pier', to: 'svitlovodsk', seed: 3, left, region: regions ? region : undefined, speed: 15, x: 9e4, z: 9e4, heading: 0, home: region === 'east' }); clock++; if (g) out.push([g.line.id, region, len - left, left]); } return out; };
  const out = go(true); assert.deepEqual(out.filter(q => /^b6/.test(q[0])).map(q => q[0]), ['b6.2', 'b6.3']); for (const [id, region, m, left] of out) assert.ok(m >= 450 && left >= 450, `${id} ${region}: ${m} м від початку, ${left} м до кінця`);
  const s = heard(), r = createRadio(s), at = (region, left) => r.step(100, { leg: 'toForge', ep: 6, order: 'pier', to: 'svitlovodsk', seed: 4, left, region, speed: 15, x: 9e4, z: 9e4, heading: 0, home: false }); at('east', 12000); assert.equal(at('east', 460 - 20), null);
  assert.equal(at('kremenchuk', 6000), null, 'щойно в\'їхали'); assert.equal(at('kremenchuk', 5400)?.line.id, 'b6.2', 'на початку другого регіону ще доречна рання репліка');
});
test('дорожня ситуація: Оля озивається щонайбільше на кожній третій, у свою мить і не в перших двох рейсах', () => {
  assert.deepEqual(Object.keys(SITS).sort(), [...SITUATIONS].sort(), 'на кожну ситуацію є репліка'); for (const id of SITUATIONS) assert.equal(LIVE.filter(l => l.when === id && l.who === 'olia').length, 1, id);
  const near = id => i => ({ situation: { id, d: id === 'fog' ? undefined : 600 - i * 16 } }), s = after(0), said = []; for (let n = 1; n <= 12; n++) { const id = SITUATIONS[n % 5], got = trip(s, n, near(id), { n: 36 }).out; assert.ok(got.length <= 1); if (got.length) said.push([n, id, got[0][0]]); }
  assert.deepEqual(said.map(q => q[0]), [1, 4, 7, 10]); assert.ok(said.every(([, id, line]) => LIVE.find(l => l.id === line).when === id)); assert.equal(RARE, 3);
  const a = after(0), far = trip(a, 1, () => ({ situation: { id: 'works', d: 900 } })).out; assert.deepEqual(far, [], 'ще далеко'); assert.deepEqual(trip(a, 1, () => ({ situation: { id: 'works', d: 60 } })).out, [], 'уже поруч – не відволікаємо');
  const early = after(0); assert.deepEqual(trip(early, 1, near('bump'), { ep: 2, n: 36 }).out, []); assert.equal(early.story.sit.n, 1);
  const u = after(0), { r } = trip(u, 1, near('bump'), { n: 36 }); r.undo(); assert.ok(u.story.sit.n - u.story.sit.said >= RARE, 'перебиту репліку вважаємо не сказаною');
  const both = trip(after(0), 1, i => (i < 20 ? hit(i) : near('fair')(i - 14)), { n: 60 }).out.map(g => g[0]); assert.deepEqual(both, ['d21', 'd26'], 'ями не забирають у неї місця');
});
test('можна спинитися на сьогодні: по одній репліці на історію, після цеху, раз', () => {
  const s = newSave(); s.done = ['washer45']; const one = stopLines('after', { ep: 2, order: 'winch40x', to: 'poltava' }, s).map(l => l.id), two = stopLines('after', { ep: 7, order: SECOND[1], to: 'kremenchuk' }, after(1)).map(l => l.id);
  assert.equal(one.at(-1), '2.14'); assert.equal(two.at(-1), 'b7.14'); s.story.seen.push('2.14'); assert.ok(!stopLines('after', { ep: 2, order: 'winch40x', to: 'poltava' }, s).some(l => l.id === '2.14'));
});
test('черга біля робіт: одна спокійна репліка на поїздку, по колу, лише коли справді стоїмо', () => {
  const wait = i => ({ speed: i < 3 ? 6 : 0, situation: { id: 'works', d: 60 } }), s = after(0), said = []; for (let n = 1; n <= 7; n++) { const got = trip(s, n, wait, { n: 90 }).out.filter(g => ['d27', 'd28', 'd29'].includes(g[0])); assert.equal(got.length, 1, `поїздка ${n}`); assert.ok(got[0][1] >= 7, 'не одразу'); said.push(got[0][0]); }
  assert.deepEqual(said, ['d27', 'd28', 'd29', 'd27', 'd28', 'd29', 'd27']); assert.ok(trip(after(0), 1, wait, { ep: 2, n: 60 }).out.some(g => g[0] === 'd27'), 'у другому рейсі теж');
  for (const c of [{ speed: 0 }, { speed: 0, situation: { id: 'bump', d: 60 } }, { speed: 0, situation: { id: 'works', d: 900 } }, { speed: 3, situation: { id: 'works', d: 60 } }]) assert.ok(!trip(after(0), 1, () => c, { n: 60 }).out.some(g => ['d27', 'd28', 'd29'].includes(g[0])), JSON.stringify(c));
});
test('туман на весь рейс: одна репліка, хай він блимає, триває два перегони чи гру перезавантажено; далі – не раніше ніж через п\'ять поїздок', () => {
  const fog = i => ({ situation: i % 40 < 33 ? { id: 'fog' } : null }), c = { ep: 0, order: 'washer45', to: 'poltava', speed: 16, x: 9e3, z: 9e3, heading: 0, home: false }, s = after(0), heard = [];
  for (let seed = 1; seed <= 14; seed++) { let n = 0; for (const leg of ['toForge', 'toCustomer']) for (let part = 0; part < 2; part++) { const r = createRadio(s); for (let i = 0; i < 300; i++) { const g = r.step(1, { ...c, ...fog(i), leg, seed, left: (part ? 4800 : 9600) - i * 16 }); if (g?.line.when === 'fog') { n++; assert.ok(fog(i).situation, 'лише в тумані'); } } } assert.ok(n <= 1, `рейс ${seed}: ${n}`); if (n) heard.push(seed); }
  assert.equal(heard[0], 1, 'у першому ж тумані'); assert.ok(heard.length >= 2 && heard.every((n, i) => !i || n - heard[i - 1] >= AGAIN), heard.join());
});
test('рейс з іншої карти починається на металобазі вже з металом: усі репліки до цеху звучать, по черзі й без поспіху', () => {
  const { roads: R } = createLayout('east'), W = { network: R.network, roads: R }, G = openGates({ roads: R, sites: R.sites, route: R.route });
  for (const [ep, k, via] of [[4, 0, 'kharkiv_forge'], [5, 0, 'poltava_profile'], [7, 1, 'kharkiv_forge'], [8, 2, 'to_kremenchuk']]) for (const v of [11, 14, 19]) {
    const s = after(k); if (ep < 6) s.done = STORY.slice(0, ep - 1); const id = ep < 6 ? STORY[ep - 1] : SECOND[k], r = createRadio(s), look = createAround(), p = G.route('dnipro_metal', via, 10).points, n = p.length / 2, got = []; let t = 0;
    for (let i = 0; i + 1 < n; i++) { const x = p[2 * i], z = p[2 * i + 1], q = { x, z, heading: Math.atan2(x - p[2 * i + 2], z - p[2 * i + 3]) }, dt = 10 / v; t += dt; const g = r.step(dt, { leg: 'toForge', ep, order: id, to: townOf(ORDERS.find(o => o.id === id).to), region: 'east', seed: 900 + ep, left: (n - 1 - i) * 10, speed: v, quiet: false, hours: 12, ...q, ...look(W, q, R.nearestRoad(x, z)) }); if (g) got.push({ id: g.line.id, t }); }
    const pre = ep < 6 ? `${ep}.` : `b${ep}.`, mine = got.filter(g => g.id.startsWith(pre)).map(g => g.id); assert.deepEqual(mine, [1, 2, 3].map(q => pre + q), `${id} ${v} м/с: ${got.map(g => g.id)}`); for (let i = 1; i < got.length; i++) assert.ok(got[i].t - got[i - 1].t >= 20, `${got[i].id}`);
  }
});
