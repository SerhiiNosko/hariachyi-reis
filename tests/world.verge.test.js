// Узбіччя між містами: щити, купи щебеню, польові з'їзди. Ближче ніж 7 м до осі не стоїть нічого: там стають машини з аварійкою.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { createLayout } from '../src/world/layout.js';
import { landUse } from '../src/world/land.js';
import { createColliders } from '../src/world/colliders.js';
import { Props } from '../src/world/props.js';
import { BOARD_GAP, CLEAR, furnishVerge } from '../src/world/verge.js';
import { TRACK } from '../src/world/fields.js';
import { plantCrops } from '../src/world/plants.js';
import { FACTS, JOKES, boardFace } from '../src/world/signs.js';
const { roads: R, terrain } = createLayout('east'), land = landUse(R), inTown = s => R.zones.some(z => z.kind === 'town' && Math.abs(R.wrapD(s, z.s)) < z.half);
const furnish = (low = false) => { const base = createColliders(), all = [], colliders = { ...base, add: (...a) => { all.push(a); return base.add(...a); } }, faces = []; const out = furnishVerge({ roads: R, terrain, land, colliders, props: new Props(), signs: { add: (r, ...a) => faces.push(r) }, atlas: { face: { billboard: i => i } } }, [], low); return { ...out, all, faces }; };

test('щити: не частіше ніж один на 700 м, поза містом, двобічні, на low удвічі рідше', () => {
  const { boards, faces } = furnish(), low = furnish(true); assert.ok(boards.length >= 6); assert.ok(BOARD_GAP >= 700); assert.ok(boards.length <= 14, String(boards.length)); assert.equal(faces.length, 2 * boards.length);
  boards.forEach((b, i) => { const n = boards[(i + 1) % boards.length]; assert.ok(Math.abs(R.wrapD(n.s, b.s)) >= 699, `щити ${b.s} і ${n.s}`); assert.ok(!inTown(b.s) && !R.bridgeAt(b.s)); assert.ok(b.lat - b.half > CLEAR); });
  assert.ok(low.boards.length < boards.length && low.boards.length > 0); assert.equal(low.heaps.length, 0);
});
test('щити: спальні райони при трасі їх не витісняють – на в’їзді до Харкова щит стоїть', () => {
  const { boards } = furnish(), [q] = R.map.quarters, a = R.nearestRing(...q.from).s, b = R.nearestRing(...q.to).s; assert.ok(boards.some(t => t.s > a && t.s < b));
  const p = R.at((a + b) / 2, -90, {}); assert.ok(land.settled(p.x, p.z) > 0.9 && land.settled(p.x, p.z, false) < 0.1);
});
test('щити: жарт і факт чергуються, за рейс в один бік жоден напис не повторюється, на двох боках щита – різне', () => {
  const { boards, faces } = furnish(); for (const side of [0, 1]) { const run = faces.filter((_, i) => i % 2 === side); assert.equal(run.length, boards.length); assert.equal(new Set(run).size, run.length); run.forEach((f, i) => { if (i) assert.notEqual(f < JOKES, run[i - 1] < JOKES, `два однакові за видом щити поспіль: ${i}`); }); }
  boards.forEach((_, i) => assert.notEqual(faces[2 * i], faces[2 * i + 1])); assert.ok(faces.every(f => f < JOKES + FACTS)); assert.equal(boardFace(0, 1) < JOKES, true);
});
test('узбіччя: жодна перешкода не ближче ніж 7 м до осі дороги', () => {
  const { all } = furnish(); assert.ok(all.length > 10);
  for (const [x, z, hw, hl, h] of all) { const p = R.nearestRing(x, z), u = h - p.h, edge = p.dist - Math.abs(Math.cos(u)) * hw - Math.abs(Math.sin(u)) * hl; assert.ok(edge > CLEAR, `${edge.toFixed(1)} м`); }
});
test('польові з’їзди: виходять на вісь польової дороги, не біля перехресть, зупинок і в містах; трави на них немає', () => {
  assert.ok(R.exits.length >= 10); const f = {}, p = {};
  for (const e of R.exits) {
    assert.ok(!inTown(e.s) && !R.bridgeAt(e.s)); for (const b of R.branches) assert.ok(Math.abs(R.wrapD(b.s, e.s)) > 55); for (const t of R.network.stops) if (t.side === e.side) assert.ok(Math.abs(R.wrapD(t.s, e.s)) > 20);
    for (const b of [10, 16, 22]) { R.at(e.s + e.k * (b - 10), e.side * b, p); R.fields.field(p.x, p.z, f); assert.ok(Math.abs(f.edge - TRACK) < 1.6, `s ${e.s.toFixed(0)}, ${b} м: ${f.edge.toFixed(1)} від межі`); assert.ok(R.onExit(p.x, p.z) && land.held(p.x, p.z, -8)); }
    R.at(e.s + e.k * 6 + 9, e.side * 16, p); assert.ok(!R.onExit(p.x, p.z) || R.exits.some(o => o !== e && o.side === e.side && Math.abs(R.wrapD(o.s, e.s)) < 25));
  }
});
test('шейдер землі малює польові дороги за тим самим правилом, що й перелік з’їздів', () => {
  const src = readFileSync(new URL('../src/world/ground.js', import.meta.url), 'utf8'); assert.ok(src.includes(`abs(e-${TRACK})-.85`)); assert.ok(src.includes('step(.5,L.g)'));
  const t = R.fields.table(); for (let j = 0; j < 64; j += 3) for (let i = 0; i < 64; i += 3) assert.equal(R.fields.tracked(i, j), t[(j * 64 + i) * 4 + 1] >= 128);
});
test('атлас знаків: усі знаки, вказівники й щити світу вміщуються на аркуш', async () => {
  // у Node полотна немає, тож малювання – порожні виклики, а розкладка комірок справжня: саме вона кидає «Атлас знаків переповнено»
  const nop = new Proxy({}, { get: (o, k) => (k === 'measureText' ? () => ({ width: 100 }) : k in o ? o[k] : () => nop), set: (o, k, v) => { o[k] = v; return true; } }), old = globalThis.document; globalThis.document = { createElement: () => ({ getContext: () => nop }) };
  try {
    const [{ createSignAtlas, SignMesh }, { buildRoadside }, { buildSettlements }, { buildSites }, { placeWayside }, { createCity }, { Decals, Wires }, { placeFlags }, { furnishCampus }, { furnishHalushka }, { REGIONS }] = await Promise.all(['signs', 'roadside', 'settlement', 'sites', 'wayside', 'city', 'effects', 'flags', 'campus', 'halushka', 'layout'].map(f => import(`../src/world/${f}.js`)));
    // той самий порядок, що й в index.js: місце на аркуші залежить від нього
    for (const id of Object.keys(REGIONS)) {
      const { roads, terrain, land } = createLayout(id), ctx = { roads, terrain, land, colliders: createColliders(), props: new Props(), decals: new Decals(), wires: new Wires(), signs: new SignMesh(), atlas: createSignAtlas(), lamps: [], pools: [], heads: [], smoke: [], fires: [], city: createCity() };
      Object.assign(ctx, buildRoadside(ctx)); const towns = buildSettlements(ctx); buildSites(ctx); furnishCampus(ctx, towns.garden); furnishHalushka(ctx, towns.taken); furnishVerge(ctx, towns.taken); placeFlags(ctx, towns, towns.taken); placeWayside(ctx, towns.taken, towns.garden); for (let i = 0; i < JOKES + FACTS; i++) ctx.atlas.face.billboard(i);
      assert.ok(ctx.atlas.used() < 0.99, `${id}: аркуш заповнено на ${(100 * ctx.atlas.used()).toFixed(1)} %`);
    }
  } finally { globalThis.document = old; }
});
test('у Лісопарку немає посівів і копиць', () => {
  const c = plantCrops(R, terrain, { ...land, pine: land.forest }, 120); let n = 0;
  for (let i = 0; i < c.d.length; i += 7) { n++; assert.ok(land.oak(c.d[i], c.d[i + 2]) < 0.35, `посів у лісі ${c.d[i] | 0} ${c.d[i + 2] | 0}`); } assert.ok(n > 1000, `посівів ${n}`);
});
