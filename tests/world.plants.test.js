// Густий краєвид: відтінки крон, лісосмуги з підліском, бур'яни й очерет, межі бюджету
import assert from 'node:assert/strict';
import test from 'node:test';
import { addTrunks, createColliders } from '../src/world/colliders.js';
import { createLayout } from '../src/world/layout.js';
import { hash2 } from '../src/world/noise.js';
import { SPECIES as S, leafTone, plantTrees, unpackTone } from '../src/world/plants.js';

const { roads: R, terrain: T, land } = createLayout('east'), wood = plantTrees(R, T, land, 17000), { n, d, under } = wood;
const each = (q, f) => { for (let i = 0; i < q.n; i++) f(q.d[i * 8], q.d[i * 8 + 2], q.d[i * 8 + 4], i * 8); };
/** Пошук сусідів: клітини 10 м */
const grid = new Map(), key = (x, z) => Math.floor(x / 10) * 4096 + Math.floor(z / 10); each(wood, (x, z, sp) => { const k = key(x, z); grid.has(k) ? grid.get(k).push([x, z, sp]) : grid.set(k, [[x, z, sp]]); });
const around = (x, z, r, sp) => { let k = 0; for (const a of [-10, 0, 10]) for (const b of [-10, 0, 10]) for (const t of grid.get(key(x + a, z + b)) ?? []) if (sp(t[2]) && Math.hypot(t[0] - x, t[1] - z) < r) k++; return k; };

test('відтінок: число без утрат, сусідні дерева схожі за плямою, а загалом крони різні', () => {
  for (const c of [[0, 0], [1234.5, -987.6]]) for (const sp of [S.pine, S.birch, S.reed]) { const t = leafTone(...c, sp, 0.3, 0.8); assert.equal(Math.fround(t), t); for (const v of unpackTone(t)) assert.ok(v >= 0.24 && v <= 1.96, `${v}`); }
  const lum = [], warm = []; each(wood, (x, z, sp, o) => { if (sp === S.pine) return; const [r, g, b] = unpackTone(d[o + 6]); lum.push(g); warm.push(r / b); }); const spread = a => { a.sort((p, q) => p - q); return a[a.length * 0.9 | 0] / a[a.length * 0.1 | 0]; };
  assert.ok(spread(lum) > 1.3 && spread(lum) < 2.2, `яскравість ${spread(lum).toFixed(2)}`); assert.ok(spread(warm) > 1.35, `тон ${spread(warm).toFixed(2)}`);
  const mean = (x, z) => { let s = 0; for (let i = 0; i < 60; i++) s += unpackTone(leafTone(x + (i % 8) * 2, z + (i >> 3) * 2, S.oak, (i * 0.618) % 1, (i * 0.414) % 1))[1] / 60; return s; }, m = Array.from({ length: 40 }, (_, i) => mean(i * 137, i * 71)); assert.ok(Math.max(...m) - Math.min(...m) > 0.2, 'плями по 40–80 м');
});

test('пізнє літо: жовті гілки є, але в меншості дерев; побілка лише в містах', () => {
  let late = 0, white = 0; each(wood, (x, z, sp, o) => { const v = d[o + 7]; assert.ok(v >= 0 && v < 2); if (v % 1 > 0.2) late++; if (v >= 1) { white++; const q = R.nearestRing(x, z, 60); assert.ok(R.zones.some(t => t.kind === 'town' && Math.abs(R.wrapD(q.s, t.s)) < t.half)); } }); assert.ok(late / n > 0.15 && late / n < 0.4, `${late / n}`); assert.ok(white > 20);
});

test('лісосмуга: 2–4 ряди з підліском, дерева не поодинокі й не стоять на голій землі', () => {
  let trees = 0, alone = 0, bare = 0; each(wood, (x, z, sp) => { const q = R.nearestRing(x, z, 40); if (!q || q.dist < 16 || q.dist > 34 || sp === S.shrub || sp === S.poplar || land.settled(x, z) > 0.1) return; trees++; if (around(x, z, 10, k => k !== S.shrub) < 2) alone++; if (!around(x, z, 10, k => k === S.shrub)) bare++; });
  assert.ok(trees > 3000, `дерев у посадках ${trees}`); assert.ok(alone / trees < 0.06, `поодиноких ${(alone / trees).toFixed(3)}`); assert.ok(bare / trees < 0.12, `без підліска ${(bare / trees).toFixed(3)}`);
});

test('просвіти лишились: де перед містом чи мостом було відкрито, посадки не з\'явилось', () => {
  let spans = 0, k = 0; for (const side of [-1, 1]) for (let s = 0; s < R.L; s += 20) {
    const open = hash2(Math.floor(s / 370 + (side > 0 ? 0 : 0.45)), side, 91) < 0.36, by = (t, a, b) => { const w = Math.abs(R.wrapD(s, t.s)) - t.half; return w > a && w < b; }; if (!open || !(R.zones.some(z => z.kind === 'town' && by(z, 10, 200)) || R.bridges.some(b => by(b, 20, 140)))) continue;
    const p = R.at(s, side * (20 + R.widen(s)), {}); if (land.forest(p.x, p.z) > 0.05 || land.settled(p.x, p.z) > 0.6 || land.wood(p.x, p.z, 0) > 0.1 || R.rivers.shore(p.x, p.z) < 60) continue; spans++; if (around(p.x, p.z, 9.5, q => q !== S.shrub) > 2) k++;
  } assert.ok(spans > 20, `${spans}`); assert.ok(k / spans < 0.1, `${k} із ${spans}`);
});

test('бур\'яни й очерет: не на асфальті й не на узбіччі, очерет – лише край води; меж не мають', () => {
  let weeds = 0, reeds = 0; assert.ok(under.n > 5000 && under.n < 30000, `${under.n}`);
  each(under, (x, z, sp) => { if (sp === S.weeds) { weeds++; assert.equal(R.surfaceKind(x, z), 'grass'); assert.ok(R.rivers.shore(x, z) > 1.4); } else { reeds++; assert.equal(sp, S.reed); const w = R.rivers.shore(x, z); assert.ok(w > -2.6 && w < 5, `очерет за ${w.toFixed(1)} м від урізу`); assert.ok(R.nearestRoad(x, z).dist > 10.5); } }); assert.ok(weeds > 3000 && reeds > 1500, `${weeds} ${reeds}`);
  each(wood, (x, z, sp) => assert.ok(sp <= S.maple)); const C = createColliders(); let soft = 0; C.add = (x, z, a, b, h, kind) => { assert.equal(kind, 'tree'); soft++; }; addTrunks(C, R, wood); assert.ok(soft > 0 && soft < 20000);
});

test('сховище одне: дерева, за ними бур\'яни; зміна масштабу куща видна в обох', () => {
  assert.equal(wood.all.length, (n + under.n) * 8); assert.equal(under.d[0], wood.all[n * 8]); const o = 3, was = d[o]; d[o] = 9; assert.equal(wood.all[o], 9); d[o] = was;
});

test('low: дерев не більше ніж 4800, без клена й бур\'янів, біля дороги густіше, ніж у полі', () => {
  const w = plantTrees(R, T, land, 4500); assert.ok(w.n <= 4800, `${w.n}`); assert.equal(w.under.n, 0); let near = 0; each(w, (x, z, sp) => { assert.ok(sp <= S.pine); if (R.nearestRing(x, z, 45)) near++; }); assert.ok(near > 2500, `${near}`);
});
