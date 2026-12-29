// Виїзди між регіонами: поки сусідню карту закрито, плече закінчується знаком і розворотом, а кнопки немає; відкрили – дорога звичайна.
import assert from 'node:assert/strict';
import test from 'node:test';
import { gatesOf, offered, openGates } from '../src/core/exits.js';
import { REGIONS, createLayout } from '../src/world/layout.js';

const world = R => openGates({ roads: R, sites: R.sites, route: R.route });
test('кожен виїзд веде на наявну карту, стоїть на справжній дорозі й має підписи', () => {
  for (const [id, m] of Object.entries(REGIONS)) { const { roads: R } = createLayout(id), G = gatesOf(R); assert.equal(G.length, (m.exits ?? []).length, id); for (const g of G) { assert.ok(REGIONS[g.to], g.id); assert.ok(REGIONS[g.to].exits.some(e => e.to === id), `${g.id}: назад дороги немає`); assert.ok(g.label.uk && g.label.en && g.label.de); assert.ok(R.sites.some(s => s.id === g.near), g.near); if (!m.trial) assert.ok(g.go?.uk, `${g.id}: без go кнопка порожня`); } }
});
test('схід → Київ: знак заборони лише поки карту закрито, кнопка – лише коли відкрито', () => {
  const { roads: R } = createLayout('east'), g = world(R).exits.find(e => e.id === 'to_kyiv'), at = { ...g.arm.world(1.9, 70), heading: g.arm.heading }; assert.ok(g); assert.equal(!!g.arm.end, !!REGIONS.kyiv.trial);
  assert.equal(offered({ exits: [g] }, { east: {} }, at), null); assert.equal(offered({ exits: [g] }, { east: {}, kyiv: {} }, at), g); assert.ok(!gatesOf(R).find(e => e.id === 'to_kremenchuk').arm.end);
});
