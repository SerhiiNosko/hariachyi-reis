// Центр Харкова: щільна забудова від майдану Свободи до Полтавського Шляху (centre.js, regions/kharkiv_blocks.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { createLayout } from '../src/world/layout.js';
import { createColliders } from '../src/world/colliders.js';
import { createCity } from '../src/world/city.js';
import { Props } from '../src/world/props.js';
import { MIN, buildCentre, overlap, planCentre, spot } from '../src/world/centre.js';
import { osm } from '../src/world/regions/kharkiv.js';
import { FRONTS, PLATES, STREETS } from '../src/world/regions/kharkiv_blocks.js';

const L = createLayout('east'), { roads: R } = L, plan = planCentre(L), at = p => R.nearestRing(...osm(p)).s;
/** Точки контуру й середини будинку з кроком ≈ 2 м */
const outline = r => { const o = [], n = Math.ceil(r.w / 2), m = Math.ceil(r.d / 2); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) if (i % n === 0 || j % m === 0 || (i % 3 === 0 && j % 3 === 0)) o.push(spot(r, (i / n - 0.5) * r.w, (j / m - 0.5) * r.d)); return o; };
const front = r => Array.from({ length: 13 }, (_, i) => spot(r, (i / 12 - 0.5) * r.w, r.d / 2));

test('жодна стіна не ближче 11 м до осі; на Сумській, де резерв 2 + 2, фасад за 15–17 м', () => {
  const a = at([-957, -575]), len = R.wrapD(at([-1165, 335]), a); let n = 0;
  for (const h of plan.houses) for (const p of outline(h)) { const q = R.nearestRing(...p); assert.ok(q.dist >= MIN, `№ ${h.id}: ${q.dist.toFixed(1)} м, s ${q.s.toFixed(0)}`); }
  for (const h of plan.first) { const c = R.nearestRing(...spot(h, 0, h.d / 2)), d = R.wrapD(c.s, a); if (d < 25 || d > len - 25) continue; n++; for (const p of front(h)) { const q = R.nearestRing(...p); assert.ok(q.dist > 15 && q.dist < 17, `№ ${h.id}: ${q.dist.toFixed(1)}`); } }
  assert.ok(n > 25, `будинків на Сумській ${n}`);
});

test('жоден будинок не стоїть на гілці, у дворі, у річці, на майдані чи на іншій споруді', () => {
  const places = R.map.places.filter(p => p.at && !p.square && !p.campus && p.r > 0).map(p => { const dx = p.at[0] - p.face[0], dz = p.at[1] - p.face[1], l = Math.hypot(dx, dz), m = p.mid ?? 0; return { id: p.id, x: p.at[0] + dx / l * m, z: p.at[1] + dz / l * m, r: p.r + (p.w ?? 0) }; });
  for (const h of plan.houses) for (const [x, z] of outline(h)) {
    assert.ok(R.rivers.shore(x, z) > 4, `№ ${h.id} у воді`); assert.ok(!R.plazaAt(x, z, 1) && !R.campusAt(x, z, 1), `№ ${h.id} на майдані`); for (const p of places) assert.ok(Math.hypot(p.x - x, p.z - z) >= p.r, `№ ${h.id} на ${p.id}`); for (const p of R.reserve) assert.ok(Math.hypot(p.x - x, p.z - z) >= p.r, `№ ${h.id} на ${p.id}`);
    for (const f of R.branches) { const { u, b } = R.local(f, x, z); assert.ok(!(b > -1 && b < f.len + 2 && Math.abs(u) < 9), `№ ${h.id} на гілці ${f.id}`); assert.ok(!(f.yard && R.inYard(u, b)), `№ ${h.id} у дворі ${f.id}`); }
  }
});

test('будинки не перетинаються: стикуються лише сусіди одного фронту', () => {
  const H = plan.houses; for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) if (overlap(H[i], H[j], -0.3)) assert.ok(H[i].row === H[j].row && H[i].row < 3 && j - i < 3, `№ ${i} і № ${j}, ряди ${H[i].row}, ${H[j].row}`);
});

test('фронт між майданом Свободи й Римарською ліворуч заповнено; без скверу й устів вулиць – щонайменше на 85 %', () => {
  const a = at([-954.7, -578.5]), b = R.wrapD(at([-1096, 46]), a), hit = new Set(), open = new Set(); let gaps = 0;
  for (const h of plan.first) for (const p of outline(h)) { const q = R.nearestRing(...p); if (q.lat < 0 && q.dist < 19) hit.add(Math.round(R.wrapD(q.s, a))); }
  const P = R.map.places.find(p => p.id === 'dzerkalnyi_strumin'), c = R.wrapD(R.nearestRing(...P.at).s, a); for (let d = 0; d <= b; d++) { const park = d > c - 72 && d < c + 62, street = STREETS.some(t => Math.abs(R.wrapD(at([t[0], t[1]]), a) - d) < t[4] / 2 + 2 && R.nearestRing(...osm([t[2], t[3]])).lat < 0) || b - d < 13; if (park || street) { open.add(d); continue; } if (!hit.has(d) && !hit.has(d + 1) && !hit.has(d - 1)) gaps++; }
  const share = 1 - gaps / (b + 1 - open.size); assert.ok(share >= 0.85, `заповнено ${(share * 100).toFixed(0)} %`);
  // «Дзеркальний струмінь» справді стоїть у цьому проміжку: сквер займає ділянку, де будинків не має бути
  assert.ok(c > 0 && c < b && plan.first.every(h => Math.hypot(h.x - P.at[0], h.z - P.at[1]) > 40));
});

test('сусіди різні: поверхи, колір або матеріал; довжина – до 45 м', () => {
  for (const f of FRONTS.keys()) { const row = plan.first.filter(h => h.front === f); for (let i = 1; i < row.length; i++) assert.ok(row[i].fl !== row[i - 1].fl || row[i].tone % 7 !== row[i - 1].tone % 7 || row[i].style !== row[i - 1].style, `фронт ${f}, будинок ${i}`); }
  for (const h of plan.first) { assert.ok(h.w <= 45 && h.w >= 8, `№ ${h.id}: ${h.w.toFixed(1)}`); assert.ok(h.fl >= 2 && h.fl <= 5); } const towers = plan.first.filter(h => h.tower).length; assert.ok(towers >= 3 && towers <= 5, `вежок ${towers}`);
});

test('координати не залежать від пікетів: зсув усіх s на 437 м дає той самий план', () => {
  // той самий регіон, але s зсунуто на 437 м: усі пікети рахуються заново
  const K = 437, m = v => ((v % R.L) + R.L) % R.L, far = { ...R, at: (s, lat, o) => R.at(m(s - K), lat, o), nearestRing: (...a) => { const q = R.nearestRing(...a); return q && { ...q, s: m(q.s + K) }; } }, b = planCentre({ ...L, roads: far });
  assert.equal(b.houses.length, plan.houses.length); plan.houses.forEach((h, i) => { const q = b.houses[i]; assert.ok(Math.hypot(h.x - q.x, h.z - q.z) < 0.02 && h.fl === q.fl && h.tone === q.tone, `№ ${i}`); });
});

const build = low => { const T = createLayout('east'), ctx = { ...T, low, props: new Props(), city: createCity(), colliders: createColliders() }, taken = [], garden = [], centre = buildCentre(ctx, { taken, garden }), bytes = []; let tris = 0; const root = { add(m) { tris += m.geometry.index.count / 3; bytes.push(m.geometry.attributes.position.array); } }; ctx.city.meshes(root, null); ctx.props.meshes(null, root); return { T, ctx, centre, taken, garden, tris, bytes }; };
const A = build(false), B = build(false), Z = build(true);

test('детермінованість: дві побудови дають ті самі вершини, дерева й написи', () => {
  assert.equal(A.tris, B.tris); A.bytes.forEach((v, i) => assert.deepEqual(v, B.bytes[i])); assert.deepEqual(A.garden, B.garden); assert.deepEqual(A.centre.plates, B.centre.plates);
});

test('бюджет: геометрія центру до 90 тис. трикутників, на low – без задніх рядів', () => { assert.ok(A.tris < 90e3, `${A.tris}`); assert.ok(Z.tris < A.tris); assert.ok(A.bytes.every(v => v.every(Number.isFinite))); });

test('тротуар замощено до самих стін, трава там не росте, а проїзна частина лишилася асфальтом', () => {
  let bad = 0, n = 0, deep = 0; for (const h of A.centre.plan.first) for (const u of [-0.3, 0, 0.3]) { const [x, z] = spot(h, u * h.w, h.d / 2 + 0.6), far = R.nearestRing(x, z).dist > 25; if (!far) n++; if (A.T.roads.surfaceKind(x, z) !== 'yard' && A.T.roads.surfaceKind(x, z) !== 'shoulder') far ? deep++ : bad++; else assert.ok(A.T.terrain.heightAt(x, z) > A.T.terrain.gridHeight(x, z) + 0.05); } assert.ok(bad / n < 0.01, `без плит ${bad} з ${n}`); assert.ok(deep <= 16, `у глибині дворів без плит ${deep}`);   // справжні будинки за 30 м від осі стоять на траві – так і в житті
  const a = at([-1449.8, -967]), len = R.wrapD(at([-1888, 1153]), a), o = {}, q = {}; for (let d = 0; d < len; d += 5) for (const lat of [-5, -2, 2, 5]) { A.T.roads.at(a + d, lat, o); L.roads.at(a + d, lat, q); assert.equal(A.T.roads.surfaceKind(o.x, o.z), L.roads.surfaceKind(q.x, q.z)); assert.equal(A.T.terrain.heightAt(o.x, o.z), L.terrain.heightAt(q.x, q.z), `s ${a + d}, ${lat} м`); }
});

test('кожен будинок має тверде тіло; у смузі ±10 м від осі центр перешкод не додає', () => {
  assert.ok(A.ctx.colliders.count >= A.centre.plan.houses.length); const out = [], o = {}, a = at([-1449.8, -967]), len = R.wrapD(at([-1888, 1153]), a); for (let d = 0; d < len; d += 10) { R.at(a + d, 0, o); const n = A.ctx.colliders.near(o.x, o.z, 10, out); for (let i = 0; i < n; i++) { const c = out[i], dx = o.x - c.x, dz = o.z - c.z, u = Math.abs(Math.cos(c.heading) * dx - Math.sin(c.heading) * dz), v = Math.abs(Math.sin(c.heading) * dx + Math.cos(c.heading) * dz); assert.ok(Math.hypot(Math.max(0, u - c.hw), Math.max(0, v - c.hl)) >= 10, `s ${(a + d).toFixed(0)}`); } }
});

test('«градусник» спинкою до фасаду, передом до дороги', () => {
  const p = R.map.places.find(q => q.id === 'kharkiv_thermometer'), h = plan.first.find(r => { const dx = p.at[0] - r.x, dz = p.at[1] - r.z; return Math.abs(Math.cos(r.h) * dx - Math.sin(r.h) * dz) < r.w / 2 - 1.75 && Math.abs(Math.sin(r.h) * dx + Math.cos(r.h) * dz - r.d / 2) < 2; }); assert.ok(h, 'за термометром є стіна');
  const gap = Math.sin(h.h) * (p.at[0] - h.x) + Math.cos(h.h) * (p.at[1] - h.z) - h.d / 2 - 0.95; assert.ok(Math.abs(gap) < 0.04, `зазор ${gap.toFixed(3)} м`); const a = Math.atan2(p.face[0] - p.at[0], p.face[1] - p.at[1]); assert.ok(Math.cos(a - h.h) > 0.999); assert.ok(h.fl === 5 && R.nearestRing(...p.at).dist > 12);
});

test('таблички – лише дозволені назви, дані регіону – до 60 КБ', () => {
  const ok = ['Сумська вул.', 'вул. Римарська', 'вул. Скрипника', 'майдан Конституції', 'Полтавський Шлях']; for (const p of PLATES) assert.ok(ok.includes(p[2]), p[2]); assert.equal(A.centre.plates.length, PLATES.length); assert.ok(statSync(new URL('../src/world/regions/kharkiv_blocks.js', import.meta.url)).size < 60e3);
});

test('камера за вантажівкою (12–16 м позаду) ніде не заходить у стіну: до будинків щонайменше 4 м', () => {
  const a = at([-1449.8, -967]), len = R.wrapD(at([-1888, 1153]), a), o = {}; let min = 99; const near = (x, z) => { for (const h of plan.houses) { const dx = x - h.x, dz = z - h.z; if (Math.abs(dx) + Math.abs(dz) > 90) continue; const u = Math.abs(Math.cos(h.h) * dx - Math.sin(h.h) * dz), v = Math.abs(Math.sin(h.h) * dx + Math.cos(h.h) * dz); min = Math.min(min, Math.hypot(Math.max(0, u - h.w / 2), Math.max(0, v - h.d / 2))); } };
  for (let d = 0; d < len; d += 4) for (const [lat, dir] of [[1.9, 1], [-1.9, -1]]) { R.at(a + d, lat, o); for (const b of [12, 16]) near(o.x + Math.sin(o.h) * b * dir, o.z + Math.cos(o.h) * b * dir); } assert.ok(min > 4, `${min.toFixed(1)} м`);
});
