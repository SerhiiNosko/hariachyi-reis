import test from 'node:test'; import assert from 'node:assert/strict';
import { TERMS, ITEMS, READY, OWN_SITE, growOf, has, stateOf, buy, study, list, opened, kitAt, missingKit, ownBonus } from '../src/core/growth.js';
import { newSave, loadSave, writeSave } from '../src/core/save.js'; import { ORDERS, settle } from '../src/core/orders.js'; import { BASIC, missing } from '../src/core/knowledge.js'; import { DIE_PRESSES } from '../src/sim/dieforging.js'; import { PRICES } from '../src/core/garage.js';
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
