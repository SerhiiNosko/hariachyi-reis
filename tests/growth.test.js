import test from 'node:test'; import assert from 'node:assert/strict';
import { TERMS, ITEMS, READY, OWN_SITE, growOf, has, stateOf, buy, study, list, opened, kitAt, missingKit, ownBonus, shopJob, siteFor, placed, shopBlock } from '../src/core/growth.js';
import { newSave, loadSave, writeSave } from '../src/core/save.js'; import { ORDERS, settle } from '../src/core/orders.js'; import { BASIC, missing } from '../src/core/knowledge.js'; import { DIE_PRESSES, DIE_PARTS, simulateDieForging as sim } from '../src/sim/dieforging.js'; import { PRICES } from '../src/core/garage.js';
const ALL = ITEMS.map(i => i.id), LAB = ITEMS.filter(i => i.group === 'lab').map(i => i.id), rich = (money = 1e7) => ({ ...newSave(), money });
const store = text => ({ text, getItem() { return this.text; }, setItem(_, v) { this.text = v; } });

test('таблиця чисел: у кожної покупки є ціна, у кожного приладу – грант, тексти трьома мовами', () => {
  for (const i of ITEMS) {
    assert.ok(Number.isInteger(TERMS[i.id]?.price) && TERMS[i.id].price > 0, i.id); assert.equal(i.group === 'lab', TERMS[i.id].grant > 0, i.id);
    for (const l of ['uk', 'en', 'de']) for (const k of i.group === 'lab' ? ['title', 'gives', 'study'] : ['title', 'gives']) assert.ok(i[k]?.[l]?.trim(), `${i.id}.${k}.${l}`);
    assert.ok(i.gives.uk.length <= 90, `${i.id}: довгий текст`); if (i.needs) assert.ok(ALL.includes(i.needs), i.id);
  }
  assert.equal(new Set(ALL).size, ALL.length); assert.equal(new Set(ITEMS.map(i => i.opens)).size, ITEMS.length); assert.ok(READY.every(id => ALL.includes(id)));
  assert.deepEqual(Object.keys(TERMS).filter(k => k !== 'ownBonus').sort(), [...ALL].sort()); assert.ok(TERMS.ownBonus >= 0 && TERMS.ownBonus < 1);
});

test('старе збереження без поля grow читається, решта полів ціла', () => {
  const { grow, ...old } = { ...newSave(), money: 54362, done: ['washer45'], courses: { die: 80 } }, s = loadSave(store(JSON.stringify(old)));
  assert.deepEqual(growOf(s), { have: [], done: [] }); assert.equal(s.money, 54362); assert.deepEqual(s.done, ['washer45']); assert.deepEqual(s.courses, { die: 80 }); assert.equal(opened(s).size, 0);
});
test('пошкоджене поле grow не ламає гру; покупки й досліди переживають запис', () => {
  for (const bad of [null, undefined, 5, 'x', [], {}, { have: 'model' }, { have: [null, 7, 'немає'], done: ['model'] }]) assert.deepEqual(growOf({ ...newSave(), grow: bad }), { have: [], done: [] }, JSON.stringify(bad));
  assert.deepEqual(growOf({ grow: { have: ['model', 'model', 'hall'], done: ['hall', 'model', 'scope'] } }), { have: ['model', 'hall'], done: ['model'] });
  const s = rich(), box = store(''); buy(s, 'model', ALL); study(s, 'model'); buy(s, 'hall', ALL); writeSave(s, box); const r = loadSave(box);
  assert.deepEqual(r.grow, s.grow); assert.equal(r.money, s.money); assert.ok(has(r, 'hall')); assert.deepEqual([...opened(r)].sort(), ['forecastDie', 'ownShop']);
});

test('каса ніколи не йде в мінус: без грошей, удруге, невідоме чи незбудоване не купиш', () => {
  for (const id of ALL) {
    const s = rich(TERMS[id].price - 1), n = ITEMS.find(i => i.id === id).needs; if (n) s.grow = { have: [n], done: [] };
    assert.equal(stateOf(s, id, ALL), 'poor'); assert.equal(buy(s, id, ALL), false); assert.equal(s.money, TERMS[id].price - 1); assert.ok(!has(s, id));
    s.money++; assert.equal(buy(s, id, ALL), true, id); assert.equal(s.money, 0); assert.equal(stateOf(s, id, ALL), 'have');
    s.money = 1e7; assert.equal(buy(s, id, ALL), false); assert.equal(s.money, 1e7);
  }
  const s = rich(); assert.equal(buy(s, 'немає', ALL), false); assert.equal(stateOf(s, 'немає', ALL), null); assert.equal(stateOf(s, 'model', []), 'soon'); assert.equal(buy(s, 'model', []), false); assert.equal(s.money, 1e7);
  for (const money of [NaN, undefined, -5]) { const q = { ...newSave(), money }; assert.equal(buy(q, 'model', ALL), false); }
});
test('обладнання – лише після приміщення', () => {
  const s = rich(); for (const i of ITEMS.filter(q => q.needs)) { assert.equal(stateOf(s, i.id, ALL), 'needs'); assert.equal(buy(s, i.id, ALL), false); }
  assert.equal(buy(s, 'hall', ALL), true); for (const i of ITEMS.filter(q => q.needs)) assert.equal(buy(s, i.id, ALL), true, i.id);
});

test('грант за дослід – один раз і лише на купленому приладі', () => {
  for (const id of LAB) {
    const s = rich(TERMS[id].price); assert.equal(study(s, id), 0); assert.equal(s.money, TERMS[id].price); buy(s, id, ALL); assert.equal(opened(s).size, 0, 'підказка – після досліду');
    assert.equal(study(s, id), TERMS[id].grant); assert.equal(s.money, TERMS[id].grant); assert.equal(study(s, id), 0); assert.equal(s.money, TERMS[id].grant); assert.ok(opened(s).has(ITEMS.find(i => i.id === id).opens));
  }
  const s = rich(); buy(s, 'hall', ALL); const m = s.money; assert.equal(study(s, 'hall'), 0); assert.equal(study(s, 'немає'), 0); assert.equal(s.money, m);
});

test('нічого з безкоштовного зараз не стає платним', () => {
  const s = newSave(), today = ['washer45', 'winch40x', 'gear40x', 'tentpost', 'share65g'], now = ORDERS.filter(o => today.includes(o.id)); assert.equal(now.length, today.length);
  for (const o of now) { assert.equal(missingKit(o, s), null, o.id); assert.ok(!o.kit && ![o.from, o.via, o.to].includes(OWN_SITE), o.id); assert.equal(ownBonus(s, o.via), 0); assert.deepEqual(kitAt(rich(), o.via), []); }
  assert.equal(missing(now[0].ops, s), null); for (const op of BASIC) assert.ok(!ALL.includes(op), op);
  assert.ok(DIE_PRESSES.crank25 && DIE_PRESSES.crank40, 'у харківській кузні обидва преси вибирають вільно');
});
test('незбудоване не показуємо, куплене видно завжди', () => {
  const s = rich(); assert.deepEqual(list(s, 'lab', []), []); assert.deepEqual(list(s, 'lab', ['camera']).map(i => i.id), ['camera']); buy(s, 'model', ALL); assert.deepEqual(list(s, 'lab', []).map(i => [i.id, i.state, i.studied]), [['model', 'have', false]]);
  for (const id of ALL.filter(q => !READY.includes(q))) assert.equal(stateOf(rich(), id), 'soon', id);
});
test('обладнання й надбавка діють лише у власному цеху', () => {
  const s = rich(); assert.equal(ownBonus(s, OWN_SITE), 0); for (const id of ALL) buy(s, id, ALL);
  assert.deepEqual(kitAt(s, OWN_SITE), ['inductor', 'press40', 'robot']); assert.deepEqual(kitAt(s, 'kharkiv_forge'), []); assert.equal(ownBonus(s, OWN_SITE), TERMS.ownBonus); assert.equal(ownBonus(s, 'kharkiv_forge'), 0);
  assert.equal(missingKit({ kit: 'press40' }, newSave()), 'press40'); assert.equal(missingKit({ kit: 'press40' }, s), null);
});

/** Гравець, який лише повторює замовлення pick(save) з якістю q і купує в порядку next(варіанти). Повертає кількість рейсів до всього */
function play({ q, extra = {}, next, pick = () => ORDERS[0] }) {
  const s = newSave(); let trips = 0, low = s.money;
  while (ALL.some(id => !has(s, id)) || LAB.some(id => !growOf(s).done.includes(id))) {
    for (let id; (id = next(ALL.filter(k => stateOf(s, k, ALL) === 'can')));) { assert.ok(buy(s, id, ALL)); if (LAB.includes(id)) study(s, id); low = Math.min(low, s.money); }
    if (ALL.every(id => has(s, id))) break; s.money += settle(pick(s), { quality: q, scrap: false, ...extra }).total; assert.ok(++trips < 500, 'глухий кут');
  }
  assert.ok(low >= 0); return trips;
}
test('з нуля до всього доходиш без глухого кута, хоч як купуй', () => {
  const cheap = c => [...c].sort((a, b) => TERMS[a].price - TERMS[b].price)[0], dear = c => [...c].sort((a, b) => TERMS[b].price - TERMS[a].price)[0], shopFirst = c => c.find(id => !LAB.includes(id)) ?? c[0];
  for (const next of [cheap, dear, shopFirst]) {
    const worst = play({ q: 50, extra: { cargoStress: 1, damage: 0.2, fines: 2000, attempts: 4 }, next }); assert.ok(Number.isFinite(worst), 'найслабший прийнятий рейс, лише перше замовлення');
    let k = 0; const good = play({ q: 85, extra: { t: 1, par: 2 }, next, pick: () => ORDERS[k++ % ORDERS.length] }); assert.ok(good <= 14, `добра гра: ${good} рейсів`);
  }
});
test('останні гроші, віддані за цех чи гараж, не заводять у глухий кут: перше замовлення нічого не коштує', () => {
  const s = rich(TERMS.hall.price); buy(s, 'hall', ALL); assert.equal(s.money, 0); assert.equal(missing(ORDERS[0].ops, s), null); assert.ok(settle(ORDERS[0], { quality: 50, scrap: false }).total > 0); assert.ok(Object.values(PRICES).flat().every(p => p > 0));
});

// ---------- власний цех: що обладнання міняє в розрахунку ----------
import * as O from '../src/core/orders.js'; import * as P from '../src/plant/logic.js'; import { MATERIALS } from '../src/ported/sim/materials.js'; import { simulateHeatTreat, HT } from '../src/sim/heattreat.js';
const owner = (...ids) => { const s = { ...rich(), done: ORDERS.map(o => o.id) }; for (const id of ['hall', ...ids]) assert.ok(buy(s, id, ALL), id); return s; }, near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-3, `${m}: ${a} замість ${b}`);
const die = o => sim({ material: 'st40x', part: 'gear', T0: 1100, stockMassKg: DIE_PARTS[o.part ?? 'gear'].massKg * 1.2, flashT: 1.8, press: 'crank40', ...o });
/** Нагріта заготовка першого замовлення й удари; tune – поправки цеху */
function forge(blows, tune = {}) {
  const p = P.newPiece('st45', { d: 40, h: 63 }), spec = { h: 20, tol: 1 }; if (tune.clean) p.clean = true; p.T = p.Tpeak = 1150; P.finishHeat(p);
  const heat = P.heatVerdict(p, spec), scale = blows.map(e => P.strike(p, e).scale), v = P.hammerVerdict(p, spec), of = q => q.defects.map(d => [d.key, d.penalty]); return { p, spec, heat: of(heat), scale, h: p.h, quality: v.quality, defects: of(v) };
}
test('у чужу кузню не передаємо нічого; у власному цеху – лише те, що дає куплене', () => {
  const all = owner('inductor', 'press40', 'robot'); for (const s of [newSave(), owner(), all]) for (const id of ['kharkiv_forge', 'poltava_profile', undefined]) assert.deepEqual(shopJob(s, id), {});
  assert.deepEqual(shopJob(owner(), OWN_SITE), { own: true, kit: [], tune: {} }); assert.deepEqual(shopJob(owner('inductor'), OWN_SITE).tune, { clean: true, scale: 0.3, time: 0.2 }); assert.deepEqual(shopJob(owner('press40', 'robot'), OWN_SITE).tune, { presses: ['crank40'], transfer: 2 });
  assert.deepEqual(shopJob(all, OWN_SITE), { own: true, kit: ['inductor', 'press40', 'robot'], tune: { clean: true, scale: 0.3, time: 0.2, presses: ['crank40'], transfer: 2 } }); for (const id of shopJob(all, OWN_SITE).tune.presses) assert.ok(DIE_PRESSES[id], id);
});
test('де виконувати: перший раз і без цеху – там, де написано; здане – у власному, штампування – лише зі своїм пресом', () => {
  const by = id => ORDERS.find(o => o.id === id), w = by('washer45'), g = by('gear40x'), t = by('tentpost'); assert.equal(siteFor({ ...rich(), done: ['washer45'] }, w), 'kharkiv_forge');
  const s = owner(); assert.equal(siteFor(s, w), OWN_SITE); assert.equal(siteFor(s, g), 'kharkiv_forge'); assert.equal(siteFor(s, t), t.via); assert.equal(siteFor({ ...s, done: [] }, w), 'kharkiv_forge'); assert.equal(siteFor(owner('press40'), g), OWN_SITE);
  assert.equal(placed(w, w.via), w); assert.equal(placed(w, undefined), w); assert.deepEqual(placed(w, OWN_SITE), { ...w, via: OWN_SITE }); assert.equal(w.via, 'kharkiv_forge', 'саме замовлення не змінилося');
});
test('блок покупок: порожній, доки нічого не готово; спершу приміщення, потім обладнання', () => {
  const L = o => o.uk, m = n => `${n} ₴`, ids = h => [...h.matchAll(/data-grow="(\w+)"/g)].map(q => q[1]); if (!READY.some(id => !LAB.includes(id))) assert.equal(shopBlock(rich(), L, m), '');
  assert.deepEqual(ids(shopBlock(rich(), L, m, ALL)), ['hall']); assert.match(shopBlock(newSave(), L, m, ALL), /disabled/); assert.deepEqual(ids(shopBlock(owner(), L, m, ALL)), ['inductor', 'press40'], 'робот без преса ні до чого'); assert.deepEqual(ids(shopBlock(owner('press40'), L, m, ALL)), ['inductor', 'robot']); assert.deepEqual(ids(shopBlock(owner('press40', 'robot'), L, m, ['hall', 'press40', 'robot'])), []);
});
test('у звичайній кузні все як було: числа зняті 28.12.2026 до появи власного цеху', () => {
  for (const [part, press, T0, k, flashT, T, F, fill, q] of [['gear', 'crank25', 1150, 1.24, 2.4, 1134.418, 22.198, 1, 100], ['gear', 'crank40', 1100, 1.2, 1.8, 1086.229, 32.939, 1, 100], ['gear', 'crank25', 950, 1.1, 1.2, 940.762, 25, 0.961, 0], ['flange', 'crank40', 1000, 1.22, 2, 988.18, 27.962, 1, 100]])
    for (const own of [{}, shopJob(owner('press40', 'robot'), 'kharkiv_forge').tune ?? {}, { transfer: undefined }]) { const r = die({ part, press, T0, stockMassKg: DIE_PARTS[part].massKg * k, flashT, ...own }); near(r.Tstart, T, 'початкова температура'); near(r.Fpeak / 1e6, F, 'сила'); near(r.fill, fill, 'заповнення'); assert.equal(r.quality, q); }
  assert.deepEqual(P.SCALE, { light: 0.4, penalty: 4 }); const a = forge([1, 1, 1, 1]), b = forge([0.36, 1, 1, 1]);
  assert.deepEqual([a.heat, a.scale, a.quality, a.defects], [[['scale', 5]], ['pits', null, null, null], 36, [['tooTall', 60], ['pits', 4]]]); near(a.h, 29.6, 'висота'); assert.deepEqual([b.heat, b.scale, b.quality, b.defects], [[['scale', 5]], ['off', null, null, null], 40, [['tooTall', 60]]]); near(b.h, 33.2, 'висота');
});
// Доки вставок із docs/review/growth/cherha-v.md немає, ці перевірки чекають. Щойно READY не порожній – вони обов'язкові
const wired = die({ transfer: 2 }).Tstart !== die({}).Tstart && !!O.FLANGE, later = { skip: !wired && !READY.length && 'чекає вставок черги В' };
test('робот: заготовка гарячіша на початку ходу, режим не гірший у жодній точці', later, () => {
  let better = 0; for (const part of ['gear', 'flange']) for (const press of ['crank25', 'crank40']) for (let T0 = 900; T0 <= 1200; T0 += 50) for (const k of [1.06, 1.14, 1.22, 1.3]) for (const flashT of [1.2, 1.8, 2.4]) {
    const o = { part, press, T0, stockMassKg: DIE_PARTS[part].massKg * k, flashT }, a = die(o), b = die({ ...o, ...TERMS.robot.tune }), dT = b.Tstart - a.Tstart; assert.ok(dT > 3 && dT < 20, `${dT}`); assert.ok(b.quality >= a.quality, JSON.stringify(o)); if (b.quality > a.quality) better++;
  }
  assert.ok(better > 0);
});
test('індуктор: сильний перший удар не лишає ямок; угар і осідання ті самі', later, () => {
  const a = forge([1, 1, 1, 1]), b = forge([1, 1, 1, 1], TERMS.inductor.tune); assert.deepEqual(b.scale, [null, null, null, null]); assert.ok(!b.p.pits); assert.equal(b.quality, a.quality + P.SCALE.penalty); assert.equal(b.h, a.h); assert.deepEqual(b.heat, a.heat);
  P.finishHeat(b.p); assert.equal(b.p.heats, 2); P.strike(b.p, 1); assert.ok(!b.p.pits); P.finishHeat(b.p); P.finishHeat(b.p); assert.equal(b.p.heats, 3, 'повернення без удару – той самий нагрів');
});
test('фланець: лише у власному цеху з пресом 40 МН, розв\'язний, вантаж на фуру, надбавка в розрахунку', later, () => {
  const o = O.FLANGE, s = owner('press40'); assert.equal(missingKit(o, owner()), 'press40'); assert.equal(missingKit(o, s), null); assert.equal(o.via, OWN_SITE); assert.equal(ORDERS.includes(o), READY.includes('press40')); assert.equal(missing(o.ops, s), 'die');
  let q = 0, h = 0; for (const k of [1.14, 1.18, 1.22, 1.26]) for (const flashT of [1.4, 1.8, 2.2]) q = Math.max(q, die({ part: 'flange', T0: 1100, stockMassKg: DIE_PARTS.flange.massKg * k, flashT, press: TERMS.press40.tune.presses[0] }).quality);
  for (let T = 160; T <= 660; T += 20) h = Math.max(h, simulateHeatTreat({ material: o.material, d: o.spec.section, Taust: HT[o.material].Taust[0] + 15, soakMin: o.spec.section * 1.1, medium: 'oil', Ttemper: T, temperH: 1, target: { hrc: o.spec.hrc } }).quality);
  assert.ok(q >= 90 && h >= 90, `${q} ${h}`); const t = o.count * o.unitKg / 1000; assert.ok(t > 6 && t * 1.2 <= 25, `${t} т`); assert.ok(MATERIALS[o.material]);
  const a = settle(o, { quality: 90 }), b = settle(o, { quality: 90, home: ownBonus(s, OWN_SITE) }), line = b.lines.find(l => l.key === 'home'); assert.equal(line.sum, Math.round(a.lines[0].sum * TERMS.ownBonus)); assert.ok(b.total > a.total); assert.ok(!settle(o, { quality: 90, home: ownBonus(s, 'kharkiv_forge') }).lines.some(l => l.key === 'home')); assert.equal(settle(o, { quality: 0, scrap: true, home: 0.15 }).total, 0);
});
