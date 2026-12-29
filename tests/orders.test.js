import test from 'node:test'; import assert from 'node:assert/strict';
import { ORDERS, settle } from '../src/core/orders.js';
import { simulateHeatTreat, HT } from '../src/sim/heattreat.js';
import { simulateDieForging, DIE_PARTS } from '../src/sim/dieforging.js';
import { blow, epsCrit } from '../src/ported/manual/forge.js';
import { MATERIALS } from '../src/ported/sim/materials.js';
for (const o of ORDERS.filter(q => q.ops.includes('quench'))) {
  test(`${o.id}: термообробка розв'язна з якістю ≥ 90`, () => {
    let best = 0;
    for (const medium of ['water', 'oil']) for (let T = 160; T <= 660; T += 20) best = Math.max(best, simulateHeatTreat({ material: o.material, d: o.spec.section, Taust: HT[o.material].Taust[0] + 15, soakMin: o.spec.section * 1.1, medium, Ttemper: T, temperH: 1, target: { hrc: o.spec.hrc } }).quality);
    assert.ok(best >= 90, `найкраще ${best}`);
  });
  if (o.spec.finish === 'die') test(`${o.id}: штампування розв'язне`, () => {
    const P = DIE_PARTS[o.spec.part]; let best = 0;
    for (const press of ['crank25', 'crank40']) for (const k of [1.12, 1.16, 1.2, 1.24]) for (const h of [0.9, 1.1, 1.3]) best = Math.max(best, simulateDieForging({ material: o.material, part: o.spec.part, T0: MATERIALS[o.material].forge.Tmax - 20, stockMassKg: P.massKg * k, flashT: P.hRec * h, press }).quality);
    assert.ok(best >= 90, `найкраще ${best}`);
  });
  else test(`${o.id}: молот доводить до розміру без тріщин за ≤ 25 ударів`, () => {
    const mat = MATERIALS[o.material], s = { h0: o.spec.stock.h, d0: o.spec.stock.d, h: o.spec.stock.h, T: mat.forge.Tmax - 40 }; let n = 0;
    while (s.h > o.spec.h + o.spec.tol && n < 25) { let E = 3150, r = blow(s, mat, E, 0.4); while (r.h < o.spec.h - o.spec.tol * 0.5 && E > 50) r = blow(s, mat, E *= 0.85, 0.4); Object.assign(s, { h: r.h, T: r.T }); n++; }
    assert.ok(Math.abs(s.h - o.spec.h) <= o.spec.tol, `h = ${s.h.toFixed(1)}, ударів ${n}`);
    assert.ok(Math.log(s.h0 / s.h) < epsCrit(mat, s.T, 0.4)); assert.ok(s.T > mat.forge.Tmin, `T = ${s.T.toFixed(0)}`);
  });
}
test('оплата: брак – нуль, якісна робота – премія, побитий вантаж дешевший', () => {
  const o = ORDERS[0];
  assert.ok(settle(o, { quality: 0, scrap: true }).total <= 0);
  assert.ok(settle(o, { quality: 95 }).total > o.pay);
  assert.ok(settle(o, { quality: 95, cargoStress: 1 }).total < settle(o, { quality: 95 }).total);
});

import { qualityShare, rankOf, clock } from '../src/core/orders.js';
test('оплата за якість зростає без стрибків, вантаж – на фуру, а не в багажник', () => {
  for (let q = 0; q < 100; q++) { const d = qualityShare(q + 1) - qualityShare(q); assert.ok(d > 0 && d < 0.02, `q=${q}: ${d}`); }
  for (const o of ORDERS) { const t = o.count * o.unitKg / 1000; assert.ok(t > 6 && t * 1.2 <= 25, `${o.id}: ${t.toFixed(1)} т`); }
});
test('чиста їзда вигідніша за гонку зі штрафом; жоден рейс не заганяє в мінус', () => {
  const o = ORDERS[0], b = { quality: 90 }; const clean = settle(o, { ...b, t: 800, par: 900 }), late = settle(o, { ...b, t: 1000, par: 900 }), fined = settle(o, { ...b, t: 700, par: 900, fines: 510 });
  assert.ok(clean.total > late.total && late.total > fined.total); assert.equal(settle(o, { quality: 0, scrap: true, damage: 0.6, fines: 900 }).total, 0, 'невдалий рейс не забирає зароблене раніше'); assert.ok(settle(o, { ...b, attempts: 4 }).total < settle(o, b).total);
  assert.equal(rankOf({ quality: 97 }).rank, 'S'); assert.equal(rankOf({ quality: 97, nFines: 4, damage: 0.3 }).rank, 'B'); assert.equal(rankOf({ quality: 0, scrap: true }).rank, 'D'); assert.equal(clock(402.4), '6:42');
});

test('гараж: купує лише за наявні гроші, рівні йдуть по черзі, після другого – кінець', async () => {
  const { offer, buy, PRICES } = await import('../src/core/garage.js'); const { newSave } = await import('../src/core/save.js');
  const s = newSave(); s.money = PRICES.lashing[0] - 1; assert.equal(buy(s, 'lashing'), false); assert.equal(s.upgrades.lashing, 0); assert.equal(s.money, PRICES.lashing[0] - 1);
  s.money = PRICES.lashing[0] + PRICES.lashing[1]; assert.equal(buy(s, 'lashing'), true); assert.equal(s.upgrades.lashing, 1); assert.equal(buy(s, 'lashing'), true); assert.equal(s.money, 0);
  assert.equal(offer(s, 'lashing'), null); assert.equal(buy(s, 'lashing'), false); assert.equal(buy(s, 'щось'), false); assert.equal(s.upgrades.engine, 0);
});

test('альбом місць: табличка біля дороги один раз', async () => {
  const { placeSpots, spotNear, PLACES } = await import('../src/core/places.js'); const net = { length: 1000, at: (s, o) => { o.x = s; o.z = 0; } };
  const spots = placeSpots([{ id: 'derzhprom', x: 500, z: 300 }, { id: 'щось', x: 0, z: 0 }], net); assert.equal(spots.length, 1); assert.equal(Math.round(spots[0].r), 312);
  const west = Math.PI / 2, east = -Math.PI / 2; assert.equal(spotNear(spots, [], 60, 0, east), null, 'ще далеко й збоку'); assert.equal(spotNear([{ ...spots[0], z: 40, r: 52 }], [], 330, 0, east), 'derzhprom', 'попереду й у кадрі'); assert.equal(spotNear(spots, [], 60, 0, west), null, 'за спиною');
  assert.equal(spotNear(spots, [], 0, 0), null); assert.equal(spotNear(spots, [], 500, 0), 'derzhprom'); assert.equal(spotNear(spots, ['derzhprom'], 500, 0), null); assert.equal(spotNear(spots, [], 500, 0, null, false), null, 'з двору чи вночі табличка мовчить'); assert.equal(spotNear([{ ...spots[0], yard: true }], [], 500, 0, null, false), 'derzhprom', 'у своєму дворі – завжди');
  for (const [n, f] of Object.values(PLACES)) for (const l of ['uk', 'en', 'de']) assert.ok(n[l] && f[l]);
});

import { HARBOUR, waits } from '../src/core/orders.js';
import kremenchuk from '../src/world/regions/kremenchuk.js'; import { OBJECTS } from '../src/core/objects.js'; import { STORY, SECOND } from '../src/story/script.js';
test('замовлення Кременчука: у списку лише разом із картою, відкриваються по черзі після першої історії', () => {
  for (const o of HARBOUR) assert.equal(ORDERS.includes(o), !kremenchuk.trial, o.id);
  assert.deepEqual(HARBOUR.map(o => o.id), SECOND); const done = []; for (const id of STORY) { assert.ok(HARBOUR.every(o => waits(o, done)), 'перша історія ще не закінчена'); done.push(id); }
  for (const o of HARBOUR) { assert.deepEqual(HARBOUR.filter(q => !done.includes(q.id) && !waits(q, done)).map(q => q.id), [o.id], 'чекає рівно одне нове'); done.push(o.id); }
  assert.ok(waits({ needs: 2 }, ['a']) && !waits({ needs: 1 }, ['a']) && !waits({}, []));
});
test('замовлення Кременчука: двори існують, вантаж на фуру, деталь та сама, що вже розв\'язна в цехах, тексти трьома мовами', () => {
  const same = { pierst3: 'tentpost', armgear40x: 'gear40x' };
  for (const o of HARBOUR) {
    for (const id of [o.from, o.via, o.to]) assert.ok(OBJECTS.some(q => q.id === id), `${o.id}: ${id}`); const t = o.count * o.unitKg / 1000; assert.ok(t > 6 && t * 1.2 <= 25, `${o.id}: ${t.toFixed(1)} т`);
    for (const l of ['uk', 'en', 'de']) assert.ok(o.title[l] && o.why[l], `${o.id} ${l}`); const twin = ORDERS.find(q => q.id === same[o.id]); if (twin) { assert.deepEqual(o.spec, twin.spec); assert.deepEqual(o.ops, twin.ops); assert.equal(o.material, twin.material); assert.ok(o.pay > twin.pay, 'дорога довша – плата більша'); }
  }
  const boat = HARBOUR.find(o => o.id === 'boatgear40x'); assert.ok(boat.mild && boat.ship > 13 && boat.ship < 14.5, 'фінал – під вечір і не взимку');
});

// ---------- побічні замовлення (docs/research/orders_numbers.md) ----------
import { SIDE, SIDE_MAX, onBoard } from '../src/core/orders.js'; import { nextUp } from '../src/core/next.js'; import { newSave as fresh } from '../src/core/save.js';
import { rollResult, normalizeJob as rollJob, cuts } from '../src/plant/shops/roll/logic.js';
const heat = (o, medium, Ttemper) => simulateHeatTreat({ material: o.material, d: o.spec.section, Taust: HT[o.material].Taust[0] + 15, soakMin: Math.max(15, o.spec.section), medium, Ttemper, temperH: 1, target: { hrc: o.spec.hrc } }).quality, sideOf = id => SIDE.find(o => o.id === id);
test('побічні: порада з джерел дає 100, старий рецепт схожого замовлення – ні', () => {
  for (const [id, good, old] of [['sprocket45', ['water', 385], ['water', 585]], ['hammer65g', ['oil', 225], ['oil', 400]], ['chainroll40x', ['oil', 225], ['oil', 520]], ['pumpgear45', ['water', 590], ['oil', 520]]]) { const o = sideOf(id); assert.equal(heat(o, ...good), 100, id); assert.ok(heat(o, ...old) < 90, `${id}: старий рецепт ${heat(o, ...old)}`); }
  for (const [id, hs, n] of [['sharebar65g', [40, 33, 27, 21, 16, 12], 1], ['keybar45', [40, 34, 28, 22, 16], 3]]) { const j = rollJob(sideOf(id)), r = rollResult(j, 1100, hs); assert.equal(r.quality, 100, id); assert.equal(cuts(j, r).n >= n, true, id); assert.ok(rollResult(j, 1100, [40, 32, 24, 16, ...(id === 'keybar45' ? [] : [12])]).fail, `${id}: по 8 мм стан має стати`); }
});
test('дошка: побічні лише після другої історії, не більше трьох, нові раніше за зроблені', () => {
  const s = fresh(), main = ORDERS.filter(o => !o.side).map(o => o.id), ids = () => onBoard(s).filter(o => o.side).map(o => o.id); assert.deepEqual(ids(), []); s.done = main.slice(); assert.equal(ids().length, SIDE_MAX); assert.ok(onBoard(s).slice(0, SIDE_MAX).every(o => o.side), 'нові – угорі списку'); assert.equal(new Set(onBoard(s)).size, onBoard(s).length);
  const seen = new Set(); for (let i = 0; i < SIDE.length; i++) { const id = ids().find(q => !s.done.includes(q)); assert.ok(id, 'незроблене на дошці завжди є'); assert.equal(ids().length, SIDE_MAX); seen.add(id); s.done.push(id); s.results.push({ id, q: 90 }); } assert.equal(seen.size, ORDERS.filter(o => o.side).length);
  const first = [...seen][0]; assert.ok(ids().includes(first), 'далі – той, що робили найдавніше'); assert.equal(ids().length, SIDE_MAX);
});
test('після історій «далі» веде до побічних, а коли все здано – мовчить', () => {
  const s = fresh(); s.done = ORDERS.filter(o => !o.side).map(o => o.id); s.courses = { die: 90, profile: 90, roll: 90 }; assert.ok(nextUp(s).order.side); s.done = ORDERS.map(o => o.id); assert.equal(nextUp(s), null);
});

// ---------- Київ: мостова майстерня ----------
import { KYIV } from '../src/core/orders.js'; import kyivMap from '../src/world/regions/kyiv.js';
import { run as profileRun, normalizeJob as profileJob, choiceOf } from '../src/plant/shops/profile/logic.js';
test('замовлення Києва: у списку лише разом із картою, відкриваються по черзі після Кременчука', () => {
  for (const o of KYIV) assert.equal(ORDERS.includes(o), !kyivMap.trial, o.id);
  const done = [...STORY, 'pierst3', 'armgear40x']; assert.ok(KYIV.every(o => waits(o, done))); done.push('boatgear40x'); assert.deepEqual(KYIV.map(o => waits(o, done)), [false, true]); done.push('bridgechannel'); assert.deepEqual(KYIV.map(o => waits(o, done)), [false, false]);
});
test('замовлення Києва: двори існують, вантаж на фуру, тексти трьома мовами, id не повторюються', () => {
  assert.ok(kyivMap.sites.some(s => s.id === 'kyiv_bridge')); const ids = [...ORDERS, ...KYIV.filter(o => !ORDERS.includes(o))].map(o => o.id); assert.equal(new Set(ids).size, ids.length);
  for (const o of KYIV) { for (const id of [o.from, o.via, o.to]) assert.ok(OBJECTS.some(q => q.id === id), `${o.id}: ${id}`); const m = o.count * o.unitKg / 1000; assert.ok(m > 6 && m * 1.2 <= 25, `${o.id}: ${m.toFixed(1)} т`); assert.equal(o.spec.count, o.count); for (const l of ['uk', 'en', 'de']) assert.ok(o.title[l] && o.why[l], `${o.id} ${l}`); }
});
test('замовлення Києва: вдалий режим дає 100, знайомий рецепт – ні', () => {
  const [ch, rib] = KYIV, job = profileJob(ch), best = { strip: 188, stands: 10, over: 0 }, c = choiceOf(ch.spec); for (const k of ['strip', 'stands', 'over']) assert.ok(c[k].includes(best[k]), k);
  assert.equal(Math.round(profileRun(job, best).quality), 100); assert.ok(profileRun(job, { strip: 188, stands: 6, over: 1.5 }).quality < 70);
  assert.equal(rollResult(rollJob(rib), 1200, [40, 32, 24, 16, 10]).quality, 100); assert.ok(rollResult(rollJob(rib), 1100, [40, 32, 24, 16, 10]).fail, 'за 1100 °C приводу не вистачає');
});
test('дошка: спершу те, що можна взяти, потім закрите, зроблене – внизу', () => {
  const s = fresh(), kinds = () => onBoard(s).map(o => (s.done.includes(o.id) ? 3 : waits(o, s.done) || o.kit ? 2 : o.side ? 1 : 0)); const sorted = () => { const k = kinds(); assert.deepEqual(k, k.toSorted((a, b) => a - b)); };
  sorted(); assert.equal(onBoard(s)[0].id, 'washer45'); s.done = ['washer45']; sorted(); assert.equal(onBoard(s).at(-1).id, 'washer45'); s.done = [...STORY, 'pierst3']; sorted(); assert.equal(onBoard(s)[0].id, 'framebars');
});
