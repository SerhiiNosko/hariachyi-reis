import test from 'node:test'; import assert from 'node:assert/strict';
import { createLayout } from '../src/world/layout.js';
import { remaining } from '../src/core/trip.js';
import { ORDERS, settle } from '../src/core/orders.js';
import { newSave } from '../src/core/save.js'; import { siteFor, OWN_SITE } from '../src/core/growth.js';
import { STORY, DAILY, TOWNS, REJECTED, ERRANDS } from '../src/story/script.js';
import { SPOTS, REST, createRadio, stopLines, hookFor, episodeOf, traces, busy, drawingParts, townOf, holdTime, passes, planLeg, nearHub, HOLD, ROOM, GAP, HILL } from '../src/story/logic.js';
const L = createLayout('east'), sites = Object.fromEntries(L.roads.sites.map(s => [s.id, s])), order = id => ORDERS.find(o => o.id === id);
/** Проїхати перегін справжньою дорогою; v – м/с; quiet(k, x, z) – чи мовчати на частці k шляху, у точці x, z; towns – чи повертати й репліки про містечка */
function drive(save, radio, id, leg, { ep = episodeOf(id, save.done), seed = 1, v = 20, quiet = () => false, from = null, metal = null, towns = false } = {}) {
  const o = metal ? { ...order(id), from: metal } : order(id), [a, b] = { toMetal: [from ?? 'poltava_agro', o.from], toForge: [o.from, o.via], toCustomer: [o.via, o.to] }[leg], A = sites[a], p = L.roads.route({ x: A.dock.x, z: A.dock.z }, b).points, out = []; let t = 0;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l = Math.hypot(dx, dz); if (l < 0.01) continue; const left = remaining(p, p[i], p[i + 1]).left, dt = l / v; t += dt; drive.total = Math.max(i ? drive.total : 0, left);
    const r = radio.step(dt, { leg, ep, order: id, to: townOf(o.to), seed, left, speed: v, x: p[i], z: p[i + 1], heading: Math.atan2(-dx, -dz), quiet: quiet(1 - left / drive.total, p[i], p[i + 1]) }); if (r && (towns || !/^m/.test(r.line.id))) out.push({ id: r.line.id, side: r.side, t, left, x: p[i], z: p[i + 1] });
  }
  return out;
}
/** Дві репліки на перегін. Третя – дорогою до замовника: та, що перериває довгу тишу, або знайомство з Ніною (3.2); до цеху – коли дороги по метал не було й її репліка (4.1, 5.1) звучить тут */
const most = (got, leg) => (leg === 'toCustomer' && got.some(g => ['2.13', '3.2', '4.14', '5.14'].includes(g.id)) || (leg === 'toForge' && got.some(g => ['4.1', '5.1'].includes(g.id))) ? 3 : 2);
const perms = a => (a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(r => [x, ...r])));
const fresh = () => { const s = newSave(); s.courses = { die: 80, profile: 80 }; return s; };

test('основний порядок: кожен епізод звучить повністю й на своєму місці', () => {
  const save = fresh(), radio = createRadio(save), want = {
    washer45: { toForge: ['1.1', '1.2'], toCustomer: ['1.9', '1.10'] }, winch40x: { toMetal: ['2.1'], toForge: ['2.2', '2.3'], toCustomer: ['2.13', '2.8', '2.9'] }, gear40x: { toMetal: [] },
    share65g: { toMetal: ['4.1'], toForge: ['4.2', '4.3'], toCustomer: ['4.14', '4.8', '4.9'] }, tentpost: { toMetal: ['5.1'], toForge: ['5.2', '5.3'], toCustomer: ['5.8', '5.9', '5.14'] } };
  STORY.forEach((id, n) => {
    for (const [leg, ids] of Object.entries(want[id])) { const got = drive(save, radio, id, leg, { seed: n }); assert.deepEqual(got.map(g => g.id), ids, `${id} ${leg}`); for (const g of got) if (/^(1\.9|[2-5]\.8)$/.test(g.id)) assert.equal(g.side, id === 'tentpost' ? 'right' : 'left', g.id); }
    if (id === 'gear40x') assert.deepEqual(['toForge', 'toCustomer'].flatMap(leg => drive(save, radio, id, leg, { seed: n })).map(g => g.id), ['3.2', '3.8', '3.9']);
    save.done.push(id);
  });
});
test('зимовий рейс із металом у Харкові: на коротких перегонах тихо, Ніна обізветься дорогою до Полтави', () => {
  for (const v of [9, 14, 20]) { const save = fresh(); save.done = STORY.slice(0, 2); const radio = createRadio(save), run = leg => drive(save, radio, 'gear40x', leg, { v, from: 'khpi_kmit', metal: 'kharkiv_wire' });
    assert.deepEqual([...run('toMetal'), ...run('toForge')], []); const got = run('toCustomer'); assert.deepEqual(got.map(g => g.id), ['3.2', '3.8', '3.9'], `${v} м/с`); for (let i = 1; i < got.length; i++) assert.ok(got[i].t - got[i - 1].t >= GAP - 1); }
});
test('швидко чи повільно: не більше двох реплік на перегін, пауза ≥ 75 с, у дворах тихо', () => {
  for (const v of [9, 14, 22, 25]) { const save = fresh(), radio = createRadio(save); let clock = -1e9;
    for (const id of STORY) { for (const leg of ['toForge', 'toCustomer']) { const got = drive(save, radio, id, leg, { v }); assert.ok(got.length <= most(got, leg), `${id} ${leg} ${v}`); if (got[1]) assert.ok(got[1].t - got[0].t >= GAP - 1); for (const g of got) assert.ok(g.left >= 450); } save.done.push(id); } assert.ok(clock); }
});
test('подія, штраф чи обгін: репліка чекає, а поза своєю ділянкою не звучить', () => {
  const save = fresh(), got = drive(save, createRadio(save), 'washer45', 'toCustomer', { quiet: (k, x, z) => Math.hypot(x - HILL.x, z - HILL.z) < 900 }); assert.deepEqual(got, []);
  const s2 = fresh(), late = drive(s2, createRadio(s2), 'washer45', 'toForge', { quiet: k => k < 0.2 }); assert.equal(late[0].id, '1.1');
  assert.equal(busy({ lateral: 2 }), false); assert.equal(busy({ lateral: -1.5 }), true); assert.equal(busy({ lateral: 2, note: true }), true);
});
test('будь-який порядок замовлень: розгадка на четвертій партії, ≤ 4 репліки, без спойлерів і повторів', () => {
  for (const rest of perms(STORY.slice(1))) {
    const list = ['washer45', ...rest], save = fresh(), radio = createRadio(save); if (list.indexOf('share65g') < 2) continue;
    list.forEach((id, n) => {
      const o = order(id), c = { ep: episodeOf(id, save.done), order: id, to: townOf(o.to), accepted: true }, tag = list.join(' ') + ' @' + id; assert.equal(c.ep, n + 1); const road = [];
      for (const leg of n ? ['toMetal', 'toForge', 'toCustomer'] : ['toForge', 'toCustomer']) { const got = drive(save, radio, id, leg, { seed: n }); assert.ok(got.length <= most(got, leg), tag); road.push(...got.map(g => g.id)); }
      assert.equal(new Set(road).size, road.length); assert.ok(road.length >= (id === 'gear40x' ? 2 : 3), tag);
      for (const at of ['before', 'after']) { const l = stopLines(at, c, save); assert.ok(l.length >= 2 && l.length <= 3, `${tag} ${at}`); }
      const h = stopLines('handover', c, save), ids = h.map(l => l.id); assert.ok(h.length >= 3 && h.length <= 4, `${tag}: ${ids}`);
      assert.equal(ids.some(q => q.startsWith('4.11')), n === 3, tag); assert.equal(ids.at(-1) === 'hook:pierst3', n === 4, tag); assert.equal(ids.some(q => q.startsWith('hook')), n !== 3, tag);
      if (n < 3) for (const l of h) assert.doesNotMatch(l.text.uk, /вітряк|шатр/iu, l.id);
      assert.ok(h.every(l => l.who === (c.to === 'kharkiv' ? 'hnat' : 'taras') || l.radio), `${tag}: ${h.map(l => l.who)}`); save.done.push(id);
    });
    assert.equal(traces(save).mill, 5);
  }
});
test('репліку перебила картка місця: вона не пропадає, а звучить пізніше', () => {
  const save = fresh(), r = createRadio(save), at = (k, dt = 0.1) => r.step(dt, { leg: 'toForge', ep: 1, order: 'washer45', to: 'poltava', seed: 1, left: 5000 * (1 - k), speed: 15, x: 0, z: 0, heading: 0, quiet: false }); at(0);
  assert.equal(at(0.12).line.id, '1.1'); r.undo(); assert.deepEqual(save.story.seen, []); assert.equal(at(0.15).line.id, '1.1'); assert.equal(at(0.6), null); assert.equal(at(0.6, 80).line.id, '1.2');
  save.done = [...STORY]; const d = createRadio(save), day = k => d.step(0.1, { leg: 'toForge', ep: 0, order: 'washer45', to: 'poltava', seed: 7, left: 5000 * (1 - k), speed: 15, x: 0, z: 0, heading: 0 }); day(0); assert.ok(day(0.1)); assert.equal(day(0.15), null); d.undo(); assert.equal(save.story.day, null); assert.ok(day(0.2)); assert.equal(day(0.6), null);
});
test('містечко, до якого рейс не доїде, рація не згадує', () => {
  const k = SPOTS.find(p => p.line.town === 'Кобеляки'), say = left => { const s = newSave(); s.done = [...STORY]; const r = createRadio(s); s.story.day = 3; return r.step(1, { leg: 'toCustomer', ep: 0, order: 'washer45', to: 'poltava', seed: 3, speed: 15, x: k.x, z: k.z - 500, heading: Math.PI, quiet: false, left })?.line.id ?? null; };
  assert.equal(say(4000), 'm7'); assert.equal(say(140), null);
});
test('власний цех: туди йде лише повторне замовлення, тож про Гнатову кузню рація й картки мовчать', () => {
  for (const o of ORDERS) { const save = newSave(); save.grow = { have: ['hall', 'press40'], done: [] }; const first = siteFor(save, o); save.done = [...STORY]; if (!save.done.includes(o.id)) save.done.push(o.id); const again = siteFor(save, o);
    if (first === OWN_SITE) assert.equal(o.via, OWN_SITE, o.id); if (again !== OWN_SITE) continue; const ep = episodeOf(o.id, save.done), c = { ep, order: o.id, to: townOf(o.to), accepted: true, seen: [] }; assert.equal(ep, 0, o.id);
    for (const at of ['before', 'after', 'handover']) assert.deepEqual(stopLines(at, c, save).filter(l => !(ERRANDS.includes(l) && at === 'handover' && l.order === o.id)), [], `${o.id} ${at}`); for (const leg of ['toMetal', 'toForge', 'toCustomer']) assert.deepEqual(planLeg(leg, c), [], `${o.id} ${leg}`); }
  for (const l of [...DAILY, ...Object.values(REJECTED).flat()]) assert.doesNotMatch(l.text.uk, /у мене в кузні|у Гната|кузн/iu, l.id);
});
test('здача першим будь-якого замовлення не падає, гачка на washer45 немає', () => {
  for (const o of ORDERS) for (const accepted of [true, false]) { const save = newSave(), c = { ep: episodeOf(o.id, save.done), order: o.id, to: townOf(o.to), accepted };
    for (const at of ['before', 'after', 'handover']) { const l = stopLines(at, c, save); assert.ok(l.length <= 4 && l.every(q => q?.text?.uk && q.who), `${o.id} ${at}`); } }
  assert.equal(hookFor(newSave(), 'winch40x'), null); assert.equal(hookFor(newSave(), 'washer45').id, 'hook:winch40x');
});
test('гачок: називає перше не здане замовлення, без курсу кличе на кафедру', () => {
  const s = newSave(); s.done = ['washer45']; assert.equal(hookFor(s, 'winch40x').id, 'hook:gear40x'); assert.match(hookFor(s, 'winch40x').text.uk, /кафедру/); s.courses.die = 70; assert.doesNotMatch(hookFor(s, 'winch40x').text.uk, /кафедру/);
  assert.equal(hookFor(s, 'gear40x').id, 'hook:winch40x');
});
test('повторне замовлення: одна побутова репліка на рейс, без повторів, доки не прозвучать усі', () => {
  const save = fresh(); save.done = [...STORY]; const radio = createRadio(save, { rnd: () => 0.37 }), ids = [];
  for (let n = 0; n < 25; n++) { const got = [...drive(save, radio, 'washer45', 'toForge', { seed: 100 + n }), ...drive(save, radio, 'washer45', 'toCustomer', { seed: 100 + n })]; assert.equal(got.length, 1); ids.push(got[0].id); }
  assert.equal(new Set(ids.slice(0, DAILY.length)).size, DAILY.length); for (let i = 1; i < ids.length; i++) assert.notEqual(ids[i], ids[i - 1]);
  const early = fresh(); early.done = ['washer45']; const r2 = createRadio(early, { rnd: () => 0.9 }); for (let n = 0; n < 12; n++) for (const g of drive(early, r2, 'washer45', 'toForge', { seed: n })) assert.notEqual(DAILY.find(l => l.id === g.id).who, 'nina');
  assert.deepEqual(stopLines('handover', { ep: 0, order: 'washer45', to: 'poltava', accepted: true }, save), []);
});
test('партію не прийнято: одна спокійна репліка, епізод стоїть, почуте не повторюється', () => {
  const save = fresh(), radio = createRadio(save), c = { ep: 1, order: 'washer45', to: 'poltava' }; drive(save, radio, 'washer45', 'toForge');
  for (const l of stopLines('before', c, save)) save.story.seen.push(l.id); const no = stopLines('handover', { ...c, accepted: false }, save); assert.equal(no.length, 1); assert.equal(episodeOf('washer45', save.done), 1); assert.equal(traces(save).mill, 0);
  assert.deepEqual(stopLines('before', c, save), []); const again = drive(save, radio, 'washer45', 'toForge', { seed: 2 }); assert.ok(again.every(g => g.id.startsWith('6.')));
  assert.equal(stopLines('handover', { ...c, accepted: true }, save).length, 4);
  assert.deepEqual(planLeg('toCustomer', { ep: 4, order: 'share65g', to: 'poltava', seen: [], ok: false }).map(p => p.line.id), ['4.8']);   // «Гнат тобі щось передав» – лише коли партію приймуть
  for (const r of [{ quality: 49.9 }, { quality: 50 }, { quality: 90, scrap: true }, { quality: 90 }]) assert.equal(passes(r), settle(order('washer45'), r).accepted);
});
test('сліди: лише зі зданих замовлень; стіл стоїть уже на під\'їзді в п\'ятому епізоді', () => {
  const s = newSave(); assert.deepEqual(traces(s), { mill: 0, mug: false, cord: false, rack: false, drawing: false, table: false, paper: false, arm: 0, boat: 0 }); s.done = ['washer45', 'winch40x', 'gear40x', 'share65g'];
  assert.deepEqual(traces(s), { mill: 4, mug: true, cord: true, rack: true, drawing: true, table: false, paper: false, arm: 0, boat: 0 }); assert.equal(traces(s, { ep: 5, stage: 'toCustomer' }).table, true); s.done.push('tentpost'); assert.equal(traces(s).table, true); assert.equal(traces(s).mill, 5);
  const p = newSave(); p.done = ['washer45', 'winch40x', 'share65g']; assert.deepEqual(drawingParts(p, 'gear40x').map(q => q.state), ['done', 'done', 'done', 'done', 'study']);
});
test('старе збереження без полів сюжету не ламає гру', () => { const s = newSave(); delete s.story; s.done = ['washer45']; const r = createRadio(s); assert.ok(drive(s, r, 'winch40x', 'toForge').length); assert.ok(holdTime('а'.repeat(90)) <= 8 && Number.isFinite(HILL.x)); });
test('містечка: усі є на карті, звучать перед в\'їздом, не частіше однієї на 3 км і не заважають сюжету', () => {
  assert.deepEqual(SPOTS.map(p => p.line.id), TOWNS.map(l => l.id)); const save = fresh(), radio = createRadio(save), heard = {};
  STORY.forEach((id, n) => { for (const leg of n ? ['toMetal', 'toForge', 'toCustomer'] : ['toForge', 'toCustomer']) { const got = drive(save, radio, id, leg, { seed: n, towns: true, from: n === 4 ? 'poltava_agro' : null });
    for (const [i, g] of got.entries()) if (/^m/.test(g.id)) { assert.ok(!heard[g.id], `${g.id} удруге`); heard[g.id] = `${id} ${leg}`; assert.ok(n > 1); if (i) assert.ok(got[i - 1].left - g.left >= REST - 50, g.id); } } save.done.push(id); });
  assert.ok(Object.keys(heard).length >= 2, JSON.stringify(heard)); assert.equal(Object.keys(save.story.road).length, Object.keys(heard).length);
});
test('репліка про пагорб звучить уже за Валками: у містечку його закривають хати', () => {
  const valky = SPOTS.find(p => p.line.town === 'Валки'); for (const [id, line] of [['washer45', '1.9'], ['tentpost', '5.8']]) {
    const save = fresh(); save.done = STORY.slice(0, STORY.indexOf(id)); const g = drive(save, createRadio(save), id, 'toCustomer', { seed: 1 }).find(q => q.id === line); assert.ok(g, line);
    assert.ok(Math.hypot(g.x - valky.x, g.z - valky.z) > valky.half, `${line}: ${Math.hypot(g.x - valky.x, g.z - valky.z).toFixed(0)} м від середини Валок`); }
});
test('перехрестя й кола: рядок зникає ще до вузла, а жодна сюжетна репліка через це не пропадає', () => {
  const net = L.roads.network; assert.ok(net.junctions.length >= 8); const far = (x, z) => Math.min(...net.junctions.map(j => Math.hypot(j.x - x, j.z - z)));
  for (const v of [9, 14, 20, 25]) { const save = fresh(), radio = createRadio(save), free = fresh(), old = createRadio(free); let near = 0; for (const [n, id] of STORY.entries()) {
    for (const leg of n ? ['toMetal', 'toForge', 'toCustomer'] : ['toForge', 'toCustomer']) {
      let px, pz, h = 0; const hub = (k, x, z) => { if (px !== undefined && Math.hypot(x - px, z - pz) > 0.01) h = Math.atan2(px - x, pz - z); px = x; pz = z; return nearHub(net, { x, z, heading: h, speed: v }); };
      const got = drive(save, radio, id, leg, { seed: n, v, quiet: hub }), was = drive(free, old, id, leg, { seed: n, v }); assert.deepEqual(got.map(g => g.id), was.map(g => g.id), `${id} ${leg} ${v} м/с`); near += was.filter(g => far(g.x, g.z) < ROOM + 8 * v).length; for (const g of got) assert.ok(far(g.x, g.z) >= ROOM - v, `${g.id}: ${far(g.x, g.z)}`);
    } save.done.push(id); free.done.push(id); } if (v >= 14) assert.ok(near > 0, 'без правила репліки таки падали на вузли'); }
  const j = net.junctions[0], at = (d, speed, back = false) => nearHub(net, { x: j.x, z: j.z + d, heading: back ? Math.PI : 0, speed }); assert.equal(at(ROOM + HOLD * 20 - 1, 20), true); assert.equal(at(ROOM + HOLD * 20 + 1, 20), false); assert.equal(at(100, 0), true, 'у черзі перед світлофором теж тихо'); assert.equal(at(ROOM + 1, 20, true), false, 'вузол уже позаду');
  assert.equal(nearHub(null, { x: 0, z: 0, heading: 0 }), false); assert.equal(busy({ lateral: 2, hub: true }), true); assert.ok(holdTime('я'.repeat(200)) <= HOLD);
});
