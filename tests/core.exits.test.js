import test from 'node:test';
import assert from 'node:assert/strict';
import { LINE, START, STOP, aim, gatesOf, gone, newPart, offered, openGates, part, path, regionOf } from '../src/core/exits.js';
import { entryPose } from '../src/core/region.js';
import { routeFrom, remaining } from '../src/core/trip.js';
import { createLayout } from '../src/world/layout.js';

/** Схід із виїздом на кожній досить довгій бічній дорозі: на теперішній осі це примикання, на новій – ще й плечі перехресть і кіл */
const { roads: R, terrain } = createLayout('east'), arms = R.sides.filter(f => f.len >= 145), exits = arms.map((f, i) => ({ id: `gate${i}`, at: f.id, side: f.side, to: 'x' }));
const world = () => openGates({ roads: { ...R, map: { ...R.map, exits } }, sites: R.sites, route: R.route }), W = world(), o = {};
const turns = p => { let min = 1e9; for (let i = 2; i + 3 < p.length; i += 2) { const a = Math.atan2(p[i] - p[i - 2], p[i + 1] - p[i - 1]), b = Math.atan2(p[i + 2] - p[i], p[i + 3] - p[i + 1]), t = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); if (t > 0.01) min = Math.min(min, Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) / t); } return min; };
const onRoad = (p, name) => { for (let i = 0; i < p.length; i += 2) assert.ok(['asphalt', 'yard'].includes(R.surfaceKind(p[i], p[i + 1])), `${name}: точка ${i / 2} ${p[i].toFixed(0)}, ${p[i + 1].toFixed(0)} – ${R.surfaceKind(p[i], p[i + 1])}`); };

test('виїзди: є на кожній названій дорозі, а невідома дорога карти не ламає', () => {
  assert.ok(arms.length >= 10); assert.equal(W.exits.length, arms.length);
  assert.deepEqual(gatesOf({ map: { exits: [{ id: 'a', at: 'немає', to: 'kyiv' }] }, sides: R.sides }), []); assert.deepEqual(gatesOf({ map: {}, sides: R.sides }), []);
  const plain = { roads: { ...R, map: { ...R.map, exits: undefined } }, sites: R.sites, route: R.route }; openGates(plain); assert.equal(plain.route, R.route, 'без виїздів маршрут той самий'); assert.deepEqual(plain.exits, []);
  for (const g of W.exits) assert.ok(g.arm.len > START + 16 && g.arm.len >= STOP, `${g.at}: автопоїзд уміщається на дорозі`);
});
test('маршрут до виїзду й від нього лежить на асфальті, без зламів, з обох боків', () => {
  for (const g of W.exits) for (const d of [-1, 1]) for (const back of [false, true]) {
    R.at(g.arm.s + d * 260, d * -1.875 * (back ? -1 : 1), o); const far = { x: o.x, z: o.z }, r = back ? W.route(g.enter, far, 2) : W.route(far, g.id, 2), p = r.points, name = `${g.at} ${d} ${back ? 'звідти' : 'туди'}`;
    onRoad(p, name); assert.ok(turns(p) > 10, `${name}: R ${turns(p).toFixed(1)}`); assert.ok(r.length > 300 && r.length < 520, `${name}: ${r.length.toFixed(0)} м`);
    const a = back ? g.enter : far, b = back ? far : null; assert.ok(Math.hypot(p[0] - a.x, p[1] - a.z) < 3, name + ': початок'); if (b) assert.ok(Math.hypot(p.at(-2) - b.x, p.at(-1) - b.z) < 3, name + ': кінець');
  }
});
test('автопоїзд проїжджає виїзд і не зачіпає машин, що чекають біля ліній решти плечей', async () => {
  const drive = (await import('../dev/kremenchuk/gatedrive.mjs')).default(R, terrain), g = W.exits.find(e => e.at === 'x_poltava:ahead'); assert.ok(g);
  for (const way of ['→ виїзд', 'виїзд →']) for (const d of [-1, 1]) {
    const out = way === '→ виїзд'; R.at(g.arm.s + d * 260, d * -1.875 * (out ? 1 : -1), o); const far = { x: o.x, z: o.z }, r = drive(W, g, out ? W.route(far, g.id, 2) : W.route(g.enter, far, 2), way, out ? -d : d);
    assert.ok(r.ok && r.gap < 99, `${way} ${d}: ${r.text}`);
  }
});
test('із двору до виїзду й від виїзду до двору', () => {
  const g = W.exits[0]; for (const s of R.sites) {
    const from = routeFrom(W, { x: s.dock.x, z: s.dock.z, heading: s.dock.heading }, g.id), to = W.route(g.enter, s.id); onRoad(from.points, s.id + ' → виїзд'); onRoad(to.points, 'виїзд → ' + s.id);
    assert.ok(Math.hypot(to.points.at(-2) - s.dock.x, to.points.at(-1) - s.dock.z) < 3, s.id); assert.ok(from.length < R.L / 2 + 700 && to.length < R.L / 2 + 700, s.id);
  }
});
test('межа: спрацьовує на дорозі виїзду за LINE; хто щойно приїхав і вертається, їде одразу', () => {
  for (const g of W.exits) {
    const h = g.arm.heading, at = (b, u = 1.9) => g.arm.world(u, b);
    assert.ok(gone(g, at(LINE + 1))); assert.ok(!gone(g, at(LINE - 3))); assert.ok(!gone(g, at(LINE + 5, 30)), 'полем'); assert.ok(gone(g, g.enter), 'щойно приїхав, а ціль – знову цей виїзд');
    const r = W.route({ x: g.arm.world(1.9, 60).x, z: g.arm.world(1.9, 60).z }, g.id).points; assert.ok(gone(g, { x: r.at(-2), z: r.at(-1), heading: h }), 'маршрут веде за межу');
    assert.ok(remaining(r, r[0], r[1]).left > 30);
  }
});
test('вільна їзда: виїзд пропонуємо лише тому, хто їде до нього, і лише на відкриту карту', () => {
  for (const g of W.exits) {
    const h = g.arm.heading, at = (b, u = 1.9, turn = 0) => ({ ...g.arm.world(u, b), heading: h + turn }), on = { x: {} };
    for (const b of [30, LINE, g.arm.len]) assert.equal(offered(W, on, at(b)), g, `${g.at}: ${b} м`);
    assert.equal(offered(W, {}, at(60)), null, 'карта закрита'); assert.equal(offered(W, on, at(60, -1.9, Math.PI)), null, 'їде до траси'); assert.equal(offered(W, on, g.enter), null, 'щойно приїхав'); assert.equal(offered(W, on, at(60, 30)), null, 'полем');
  }
  for (const s of R.sites) assert.equal(offered(W, { x: {} }, s.dock), null, s.id); for (let s = 0; s < R.L; s += 50) for (const d of [0, Math.PI]) { R.at(s, 0, o); assert.equal(offered(W, { x: {} }, { x: o.x, z: o.z, heading: o.heading + d }), null, `траса ${s}`); }
  assert.equal(offered({}, { x: {} }, { x: 0, z: 0, heading: 0 }), null, 'карта без виїздів');
});
test('місце появи бере region.js за регіоном, з якого приїхали', () => { const w = world(); w.exits[2] = { ...w.exits[2], to: 'kyiv' }; assert.equal(entryPose(w, null, 'kyiv'), w.exits[2].enter); });

const maps = {
  east: { sites: [{ id: 'metal' }, { id: 'agro' }], exits: [{ id: 'e_k', to: 'krem', near: 'agro' }, { id: 'e_kyiv', to: 'kyiv', near: 'agro' }, { id: 'e_x', to: 'немає' }] },
  krem: { sites: [{ id: 'mecha' }], exits: [{ id: 'k_e', to: 'east', near: 'mecha' }] }, kyiv: { sites: [{ id: 'bridge' }], exits: [{ id: 'y_e', to: 'east', near: 'bridge' }, { id: 'y_w', to: 'west', near: 'bridge' }] },
  west: { sites: [{ id: 'tools' }], exits: [{ id: 'w_y', to: 'kyiv', near: 'tools' }] }, moon: { sites: [{ id: 'rock' }] }
};
test('шлях регіонами не вертається через ту саму межу, ціль – у теперішньому світі', () => {
  for (const a in maps) for (const b in maps) { const p = path(maps, a, b); if (p) assert.equal(new Set(p).size, p.length); }
  assert.equal(regionOf(maps, 'tools'), 'west'); assert.equal(regionOf(maps, 'хтозна'), null);
  assert.deepEqual(path(maps, 'krem', 'west'), ['krem', 'east', 'kyiv', 'west']); assert.deepEqual(path(maps, 'east', 'east'), ['east']); assert.equal(path(maps, 'east', 'moon'), null); assert.equal(path(maps, 'east', null), null);
  const w = { sites: maps.east.sites, exits: maps.east.exits }; assert.equal(aim(w, maps, 'east', 'agro'), 'agro'); assert.equal(aim(w, maps, 'east', 'mecha'), 'e_k'); assert.equal(aim(w, maps, 'east', 'tools'), 'e_kyiv');
  assert.equal(aim(w, maps, 'east', 'rock'), null); assert.equal(aim(w, maps, 'east', null), null); assert.equal(aim({ sites: [], exits: [] }, maps, 'east', 'mecha'), null, 'дороги у світі немає – нікуди не ведемо');
});
test('відрізок на карті України', () => {
  assert.deepEqual(part(maps, 'east', 'metal', 'mecha'), { from: 'metal', to: 'agro' }); assert.deepEqual(part(maps, 'krem', 'metal', 'mecha'), { from: 'agro', to: 'mecha' });
  assert.deepEqual(part(maps, 'kyiv', 'metal', 'tools'), { from: 'agro', to: 'bridge' }); assert.deepEqual(part(maps, 'east', 'metal', 'agro'), { from: 'metal', to: 'agro' });
});
test('норма часу додається раз на етап у кожному регіоні, старі збереження діють', () => {
  const t = { stage: 'toForge' }; assert.ok(newPart(t, 'east', 5000)); assert.equal(t.parFor, 'toForge'); assert.ok(!newPart(t, 'east', 4000)); assert.equal(t.partLen, 5000);
  assert.ok(newPart(t, 'krem', 1500)); assert.equal(t.partLen, 1500); assert.ok(!newPart(t, 'east', 900), 'туди й назад через межу'); assert.ok(!newPart(t, 'krem', 900));
  t.stage = 'toCustomer'; assert.ok(newPart(t, 'krem', 2000)); assert.equal(t.parFor, 'toCustomer@krem'); assert.ok(!newPart({ stage: 'toForge', parFor: 'toForge' }, 'east', 10), 'збереження до появи регіонів');
});

test('далі ніж 90 м від вузла маршрут до виїзду й від нього йде серединою смуги, з усіх дворів обох карт', () => {
  for (const id of ['east', 'kremenchuk']) {
    const L = createLayout(id).roads, w = openGates({ roads: L, sites: L.sites, route: L.route }); assert.ok(w.exits.length, id);
    for (const g of w.exits) for (const s of L.sites) for (const back of [false, true]) {
      const p = back ? w.route(g.enter, s.id).points : routeFrom(w, { x: s.dock.x, z: s.dock.z, heading: s.dock.heading }, g.id).points; let off = 0, n = 0;
      for (let i = 0; i < p.length; i += 2) {
        if (Math.hypot(p[i] - g.arm.o.x, p[i + 1] - g.arm.o.z) < 90 || Math.hypot(p[i] - s.dock.x, p[i + 1] - s.dock.z) < 145) continue; const q = L.nearestRoad(p[i], p[i + 1]); if (!q || q.hub) continue;
        n++; if (Math.abs(Math.hypot(p[i] - q.x, p[i + 1] - q.z) - 1.875) > 0.6) off++;
      }
      assert.ok(n > 15 && off / n < 0.02, `${id}: ${g.id} ${back ? '→' : '←'} ${s.id}: ${off} точок із ${n} поза смугою`);
    }
  }
});
