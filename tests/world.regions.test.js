// Регіони: рушій один, дані різні; стан одного регіону не протікає в інший.
import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS, createLayout } from '../src/world/layout.js';
import { createRivers } from '../src/world/river.js';
import { createFields, CROP } from '../src/world/fields.js';
import { createRoads } from '../src/world/roads.js';
import { createRelief, createTerrain, hills } from '../src/world/terrain.js';
import { SPECIES } from '../src/world/plants.js';
import { REGIONS as NAMES, RINGS } from '../src/core/objects.js';

const E = createLayout('east');

test('регіони: id ті самі, що в карті гри; невідомий – зрозуміла помилка', () => {
  for (const [id, map] of Object.entries(REGIONS)) {
    assert.equal(map.id, id); assert.ok(NAMES[id], id);
    const cities = map.sites.filter(s => s.at).map(s => s.id.split('_')[0]); assert.deepEqual([...cities].sort(), [...RINGS[id]].sort(), 'міста кільця');
    if (id === 'east') for (const t of map.nature.trees) assert.ok(t in SPECIES, t);
  }
  assert.throws(() => createLayout('mars'), /Немає регіону «mars»/);
});

test('createLayout(east) – той самий світ, що й createRoads(hills)', () => {
  const R = createRoads(hills), T = createTerrain(R); assert.deepEqual(E.terrain.y, T.y); assert.equal(E.roads.L, R.L); assert.equal(E.roads.rivers.level, -11); assert.equal(E.roads.rivers.deck, 0.5);
});

test('вода й поля регіону не залежать від іншого регіону', () => {
  const east = REGIONS.east, before = [[640, 1100], [2000, -400], [-1500, -1900], [300, 700]].map(p => E.roads.rivers.shore(...p)), crop = E.roads.fields.field(2480, -640).type;
  const other = { ...east, river: { level: 4, deck: 9, z: () => -900, half: () => 40, banks: [120, 120] }, streams: [{ id: 'x', w: 6, level: 12, pts: [[-1000, 500], [0, 0], [300, -800]] }], island: null, crops: [{ at: [2480, -640], crop: 'corn' }], relief: () => 30, hills: [], places: [] };
  const w = createRivers(other), f = createFields(other), h = createRelief(other, w);
  assert.ok(w.shore(0, -900) < 0 && w.shore(0, 0) < 0 && w.shore(2000, 2000) > 1000); assert.equal(w.level, 4); assert.equal(w.deck, 13); assert.equal(f.field(2480, -640).type, CROP.corn); assert.equal(h(2500, 2500), 30); assert.ok(h(0, -900) < 4);
  assert.deepEqual([[640, 1100], [2000, -400], [-1500, -1900], [300, 700]].map(p => E.roads.rivers.shore(...p)), before); assert.equal(E.roads.fields.field(2480, -640).type, crop); assert.equal(crop, CROP.sunflower);
});
