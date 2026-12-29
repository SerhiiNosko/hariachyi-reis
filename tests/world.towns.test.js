// Прикмети містечок (src/world/towns.js): стоять усі, не ближче дозволеного до осі, садиби на них не заходять, ставок не рухає трасу, назви крамниць загальні.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createCity } from '../src/world/city.js';
import { createColliders } from '../src/world/colliders.js';
import { createLayout } from '../src/world/layout.js';
import { Props } from '../src/world/props.js';
import { buildRoadside } from '../src/world/roadside.js';
import { buildSettlements } from '../src/world/settlement.js';

const { roads, terrain, land } = createLayout('east'), labels = [], nop = new Proxy({}, { get: () => () => nop }), face = new Proxy({}, { get: (_, k) => (...a) => { if (k === 'label') labels.push(a[0]); return { a: 1, u0: 0, u1: 1, v0: 0, v1: 1 }; } });
const ctx = { roads, terrain, land, colliders: createColliders(), props: new Props(), decals: nop, wires: nop, city: createCity(), signs: { p: [], n: [], add() {} }, atlas: { face }, lamps: [], pools: [], heads: [], smoke: [], fires: [] };
Object.assign(ctx, buildRoadside(ctx)); const set = buildSettlements(ctx), all = ctx.towns, MARKED = roads.map.villages.filter(v => v.marks);
/** Найменша відстань від контуру споруди до осі траси */
const toAxis = t => { const c = Math.cos(t.h), s = Math.sin(t.h); let m = 1e9; for (let i = 0; i <= 20; i++) for (const e of [-1, 1]) { const a = (i / 20 - 0.5) * t.w, q = e * t.d / 2, r = roads.nearestRing(t.x + c * a + s * q, t.z - s * a + c * q, 90); if (r) m = Math.min(m, r.dist); } return m; };

const KINDS = { Самар: { shops: 3, bell: 1 }, Берестин: { tower: 1, uprava: 1, shops: 3 }, Валки: { bazar: 2, stalls: 4 }, Чутове: { paddock: 1, stable: 1 }, Царичанка: { station: 1, church: 1 }, Петриківка: { mural: 20, khata: 1 } };
test('кожне містечко має свої прикмети, і всі вони стоять', () => {
  assert.deepEqual(MARKED.map(v => v.name.uk).sort(), Object.keys(KINDS).sort()); assert.equal(MARKED.length, roads.map.villages.length); const got = {}; for (const t of all) { const o = got[t.town.uk] ??= {}; o[t.kind] = (o[t.kind] ?? 0) + 1; }
  for (const k in KINDS) assert.deepEqual(got[k], KINDS[k], k); assert.ok(roads.rivers.streams.some(q => q.id === 'stavok_valky'));
});
test('будинки прикмет – не ближче 12 м до осі, ятки – не ближче 12 м', () => { for (const t of all) assert.ok(toAxis(t) >= 12, `${t.kind} ${t.town.uk}: ${toAxis(t).toFixed(1)} м`); });
test('садиби не заходять на прикмети', () => { for (const t of all) for (const h of set.homes) { const dx = h.x - t.x, dz = h.z - t.z, c = Math.cos(t.h), s = Math.sin(t.h), a = Math.abs(c * dx - s * dz) - t.w / 2, q = Math.abs(s * dx + c * dz) - t.d / 2; assert.ok(Math.max(a, q) > 5, `${t.kind}: хата за ${Math.max(a, q).toFixed(1)} м`); } });
test('написи – лише назви товару, без назв закладів', () => { const own = MARKED.flatMap(v => v.marks.flatMap(m => [...(m.signs ?? []), ...(m.list ?? []).map(t => t.sign ?? t[2])])).filter(Boolean); for (const t of own) { assert.match(t, /^[А-ЯІЇЄҐ]+$/); assert.ok(labels.includes(t), t); } });
test('ставок біля Валок: вода не ближче 30 м до осі, а висота траси така сама, як без нього', () => {
  const q = roads.rivers.streams.find(t => t.id === 'stavok_valky'); let m = 1e9; for (let s = 12200; s < 12800; s += 2) { const p = roads.at(s, 0, {}), d = roads.rivers.streamAt(p.x, p.z); if (d.id === q.idx) m = Math.min(m, d.d); }
  assert.ok(m > 30 && m < 60, `${m.toFixed(1)} м`); assert.ok(m > q.rim, 'рельєф міняється лише біля берега');
});
test('біля крамниць, базару й управи є плити: вони не заходять на дорогу, трава крізь них не росте', () => {
  assert.deepEqual([...new Set(all.paths.map(p => p.kind))].sort(), ['bazar', 'church', 'khata', 'shops', 'stalls', 'station', 'uprava']); const free = createLayout('east');
  for (const p of all.paths) { const mx = (p.a[0] + p.b[0]) / 2, mz = (p.a[1] + p.b[1]) / 2; assert.equal(roads.surfaceKind(mx, mz), 'yard', p.kind); assert.ok(terrain.heightAt(mx, mz) - free.terrain.heightAt(mx, mz) > 0.05, p.kind); for (const [x, z] of [p.a, p.b]) assert.ok((roads.nearestRing(x, z, 90)?.dist ?? 90) > 5, `${p.kind}: ${roads.nearestRing(x, z, 90)?.dist.toFixed(1)} м до осі`); }
  for (const v of MARKED) { const s0 = roads.nearestRing(...v.near).s; assert.ok(Number.isFinite(s0), v.name.uk); for (let d = -230; d <= 230; d += 2) for (const lat of [-3, 0, 3]) { const o = roads.at(s0 + d, lat, {}); assert.ok(Number.isFinite(o.x + o.z)); assert.equal(roads.surfaceKind(o.x, o.z), free.roads.surfaceKind(o.x, o.z)); assert.equal(terrain.heightAt(o.x, o.z), free.terrain.heightAt(o.x, o.z)); } }
});
