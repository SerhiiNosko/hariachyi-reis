// Головні вулиці міст: перший ряд будинків із крамницями, дерева, лавки, вивіски, за потреби – трамвайні колії в газоні. Де й які – каже карта регіону, поле avenues.
// planAvenue – чистий план (його перевіряє tests/avenues.test.js), buildAvenues – геометрія. План сам обходить двори, перехрестя, кола, зупинки, воду, прикмети й види на них, тож відтинок задаємо одним рядком, без вирізів.
//
// Рядок avenues (обов'язкові – перші п'ять):
//   from, to – [x, z] біля осі, за курсом осі: на місцевості, а не пікетами, бо пікети зсуваються, коли міняється траса деінде
//   side     – 1 праворуч, −1 ліворуч, 0 з обох боків
//   floors   – [від, до] поверхів
//   look     – вигляд: classic (світлий тиньк, 1–2 будинки між проїздами, портики), grand (1950-ті: високі поверхи, парапет), brick (цегла), plain (пласкі дахи), panel (панельні з балконами)
//   lat      – від осі до фасаду, м (12,6; біля колій 24,5). Понад 14,5 – між тротуаром і будинками лишається газон
//   trees    – [порода, крок м]: назва зі SPECIES. Одна порода на місто: кожна зайва в кадрі – ще два виклики
//   shops    – частка дверей із вивіскою (0,8)
//   cafe     – столики біля кав'ярень улітку
//   behind   – [від, до] поверхів двох дальших рядів простих будинків; без поля їх немає
//   tram     – дві колії в газоні з живоплотом; лише для одного боку
//   wires    – тролейбусні дроти над дорогою від from до to; ставить їх trolley.js
import { house, overlap, spot } from './centre.js';
import { K, WIN } from './facade.js';
import { hash2, lerp, smoothstep } from './noise.js';
import { SPECIES } from './plants.js';
import { U } from './shared.js';
import { bench, bin, column, doorsOf, FEET, grate, ROAD, SHOPS, shopSign, strip, table } from './streetlife.js';
import { T as TEX } from './surfaces.js';

export const WALK = 8.5, ROW = 9.05;        // край міського тротуару й ряд дерев і лавок, м від осі
const DEPTH = 13, VIEW = 38, DEEP = 14.5, PROMENADE = 3.9, YARD = 2;      // глибина будинку; м перед знаком без дерев; далі від осі – уже з газоном; хідник під фасадами за газоном; майданчик перед школою
/** Трамвай: осі двох колій, півширина полотна, стовпи між коліями, живопліт із двох боків, дерева перед ним; R – дуга, якою колії йдуть із вулиці за будинки, tail – пряма після неї */
export const TRAM = { lines: [14, 17.4], bed: 1.25, gauge: 1.524, pole: 15.7, step: 34, hedges: [11.7, 19.7], trees: 10.1, front: 24.5, R: 20, tail: 46, y: 5.7 };
/** Вигляд: стилі house() (0 тиньк, 1 цегла, 2 плаский дах, 3 парадний; 4 – панельний, малює його panel() нижче), відтінки стін, ширина будинку, скільки будинків між проїздами, частка портиків */
export const LOOKS = {
  classic: { styles: [0, 0, 0, 0, 0, 1], tones: [1, 4, 0, 4, 3, 1, 6], wide: [17, 30], run: [1, 2], porch: 0.3 },
  grand: { styles: [3, 3, 3, 0], tones: [0, 4, 1, 2, 0], wide: [27, 43], run: [2, 3], porch: 0 },
  brick: { styles: [1, 1, 0], tones: [0, 1, 2, 4], wide: [19, 32], run: [2, 3], porch: 0 },
  plain: { styles: [2, 2, 2, 0], tones: [1, 4, 0, 6, 3], wide: [30, 46], run: [1, 1], porch: 0 },
  panel: { styles: [4], tones: [0, 1, 2, 3, 4], wide: [37, 56], run: [1, 1], porch: 0 }
};
const mod = (a, b) => ((a % b) + b) % b;

/** Чи є біля пікета s з цього боку забудова з avenues (side 0 – з будь-якого): там не місце стовпам зв'язку й панельним будинкам */
export function avenueAt(roads, s, side = 0) {
  return (roads.map.avenues ?? []).some(q => { if (side && q.side && q.side !== side) return false; const a = roads.nearestRing(...q.from).s, l = mod(roads.nearestRing(...q.to).s - a, roads.L); return mod(s - a, roads.L) <= l; });
}
/**
 * Кути воріт, які замітає причіп: стовпам, тумбам і щитам тут не місце. Виміряно проїздом (15 т): на 7,4 м від осі корпус заходить за 14 м від середини воріт з автопілотом
 * і за 16 м, якщо викрутити кермо до упору. Повертає кола { x, z, r } для списку зайнятих місць: усі, хто ставить щось після вулиць, їх обходять.
 */
export const mouths = roads => roads.sites.filter(f => avenueAt(roads, f.s)).flatMap(f => [-16, -12, -8, 8, 12, 16].map(d => { const p = roads.at(f.s + d, f.side * 7.2, {}); return { x: p.x, z: p.z, r: 3 }; }));
/** Відтинки з дротами – у формі, яку читає trolley.js */
export const wiredAvenues = map => (map.avenues ?? []).filter(q => q.wires).map(q => ({ from: q.from, to: q.to }));

function check(q) {
  const bad = !LOOKS[q.look] ? `look: ${q.look}` : q.trees && SPECIES[q.trees[0]] === undefined ? `trees: ${q.trees[0]}` : ![0, 1, -1].includes(q.side) ? `side: ${q.side}` : !(q.floors?.[0] >= 2 && q.floors[1] >= q.floors[0]) ? `floors: ${q.floors}` : q.tram && !q.side ? 'tram лише для одного боку' : null;
  if (bad) throw new Error('avenues: невідоме або хибне поле, ' + bad);
}

/**
 * Де що стоїть уздовж одного відтинка. spec – рядок avenues; n – його номер (зерно випадковості); pools – ліхтарі { s, lat }; marks – знаки [x, z, nx, nz], n дивиться на водія; garden – уже посаджені дерева [x, z]; prior – будинки попередніх відтинків.
 * Речі – { x, y, z, h, s, d, side, lat }: d – метри від початку, lat – від осі без знака. houses – рядки для house() із centre.js: row 1 – перший ряд, 2 – на плечах перехресть, 3 – дальші.
 */
export function planAvenue({ roads, land, spec, n = 0, pools = [], marks = [], garden = [], prior = [], low = false }) {
  check(spec); const { L, wrapD } = roads, look = LOOKS[spec.look], s0 = roads.nearestRing(...spec.from).s, len = mod(roads.nearestRing(...spec.to).s - s0, L), sides = spec.side ? [spec.side] : [1, -1], front = spec.lat ?? (spec.tram ? TRAM.front : 12.6), R = (a, b, c = 0) => hash2(a + n * 977, b, 3100 + c), pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r * a.length))];
  if (len < 60 || len > L / 2) throw new Error(`avenues: відтинок ${n} довжиною ${Math.round(len)} м, перевірте порядок from і to`);
  const at = (d, lat, side) => { const p = roads.at(mod(s0 + d, L), side * lat, {}); return { x: p.x, y: p.y, z: p.z, h: p.h, s: mod(s0 + d, L), d, side, lat }; }, gap = (x, z) => roads.hubGap?.(x, z) ?? 1e9, inside = s => mod(s - s0, L) <= len;
  const stops = (roads.wayside ?? []).map(w => { const p = roads.at(w.s, w.side * w.lat, {}); return { x: p.x, z: p.z, h: p.h + Math.PI / 2, w: 6.5, d: 2.8, s: w.s, side: w.side }; }), places = (roads.map.places ?? []).filter(p => p.at && !p.square && !p.campus && p.r > 0).map(p => ({ x: p.at[0], z: p.at[1], r: p.r + (p.w ?? 0) + 1 })), hubIds = new Set((roads.hubs ?? []).map(h => h.id)), keep = roads.reserve.filter(q => !hubIds.has(q.id));

  // ── колії: уздовж вулиці, а на кінцях – дугою за будинки, щоб не обривалися на видноті ──
  const tracks = [], T = TRAM; let ends = null;
  if (spec.tram) {
    const side = spec.side, bad = d => { const p = at(d, T.lines[0], side); return gap(p.x, p.z) < 9 || roads.bridgeAt(p.s) || roads.rivers.shore(p.x, p.z) < 12 || roads.branches.some(f => { const { u, b } = roads.local(f, p.x, p.z); return b > -4 && b < f.len + 8 && Math.abs(u) < 14; }); };
    let a = T.lines[1] + T.R, b = len - a; const c = len / 2; if (!bad(c)) { let i = c, j = c; while (i > a && !bad(i - 4)) i -= 4; while (j < b && !bad(j + 4)) j += 4; a = i; b = j;
      // хвіст за будинками має лишатися далеко від траси, навіть якщо вона за перехрестям повертає в той самий бік
      const tail = (d, e) => { for (const v of [0, 0.5, 1]) { const p = at(d + e * T.R, T.lines[1] + T.R + T.tail * v, side), q = roads.nearestRing(p.x, p.z); if (q.dist < T.lines[1] + T.R + T.tail * v - 6 || gap(p.x, p.z) < 14 || roads.rivers.shore(p.x, p.z) < 14 || roads.branches.some(f => { const { u, b } = roads.local(f, p.x, p.z); return b > -4 && b < f.len + 8 && Math.abs(u) < 32; })) return false; } return true; };
      while (a < c && !tail(a, -1)) a += 6; while (b > c && !tail(b, 1)) b -= 6; if (b - a > 80) ends = [a, b]; }
    if (ends) for (const lat of T.lines) {
      const P = [], put = (d, l) => { const p = at(d, l, side); P.push([p.x, p.z]); }, r = T.R + T.lines[1] - lat, steps = 7, C = T.lines[1] + T.R;      // дуги двох колій – з одного центра
      for (const e of [0, 1]) { const o = at(ends[e], C, side), q = at(ends[e], 0, side), nx = (q.x - o.x) / C, nz = (q.z - o.z) / C, f = at(ends[e] + (e ? 1 : -1), 0, side), tl = Math.hypot(f.x - q.x, f.z - q.z), tx = (f.x - q.x) / tl, tz = (f.z - q.z) / tl, arc = [];      // n – до дороги, t – від середини відтинка назовні
        for (let i = 0; i <= steps; i++) { const g = Math.PI / 2 * i / steps; arc.push([o.x + r * (nx * Math.cos(g) + tx * Math.sin(g)), o.z + r * (nz * Math.cos(g) + tz * Math.sin(g))]); } arc.push([o.x + r * tx - nx * T.tail, o.z + r * tz - nz * T.tail]);
        if (!e) { P.push(...arc.reverse()); for (let d = ends[0] + 8; d < ends[1] - 3; d += 8) put(d, lat); } else P.push(...arc); }
      tracks.push(P);
    }
  }
  const rail = (x, z, m) => tracks.some(P => { for (let i = 0; i + 1 < P.length; i++) { const [ax, az] = P[i], dx = P[i + 1][0] - ax, dz = P[i + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); if ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2 < m * m) return true; } return false; });

  // ── будинки ──
  const houses = [], all = [...prior], paved = [];
  /** Чи вільно під прямокутник: min – найближче до осі; mate – сусід, з яким дотик дозволено; arm – плече, уздовж якого стоїмо */
  function free(r, min, mate = null, arm = null) {
    if (all.some(q => q !== mate && overlap(r, q, 0.3)) || stops.some(q => overlap(r, q, 0.4))) return false; const nu = Math.ceil(r.w / 4), nq = Math.ceil(r.d / 5);
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nq; j++) {
      const [x, z] = spot(r, (i / nu - 0.5) * r.w, (j / nq - 0.5) * r.d), q = roads.nearestRing(x, z, 60); if ((q && q.dist < min) || gap(x, z) < 6 || Math.abs(x) > roads.map.half - 30 || Math.abs(z) > roads.map.half - 30) return false;
      if (roads.rivers.shore(x, z) < 14 || roads.plazaAt(x, z, 5) || roads.campusAt(x, z, 9) || land.inView(x, z) || land.onHill(x, z, 1.1) || rail(x, z, 4.4)) return false;
      for (const p of places) if ((p.x - x) ** 2 + (p.z - z) ** 2 < p.r * p.r) return false; for (const p of keep) if ((p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + 1) ** 2) return false;
      for (const f of roads.branches) { const { u, b } = roads.local(f, x, z); if (b > -6 && b < f.len + 8 && Math.abs(u) < (f === arm ? 12 : 13)) return false; if (f.yard && u > -84 && u < 44 && b > 76 && b < 180) return false; if (f.lot && roads.lotEdge(f, u, b) < 4) return false; }
    }
    return true;
  }
  /** Прямокутник із фасадом від точки a до b, лицем до (to) */
  const block = (a, b, depth, to) => { const w = Math.hypot(b.x - a.x, b.z - a.z), tx = (b.x - a.x) / w, tz = (b.z - a.z) / w, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; let nx = -tz, nz = tx; if ((to.x - mx) * nx + (to.z - mz) * nz < 0) { nx = -nx; nz = -nz; } const h = Math.atan2(nx, nz); return { x: mx - nx * depth / 2, z: mz - nz * depth / 2, h, w, d: depth, ahead: Math.cos(h) * tx - Math.sin(h) * tz > 0 }; };      // ahead – чи росте місцеве u за курсом осі
  const put = (r, o) => { const { ahead, ...q } = r, m = { ...q, ...o, id: houses.length, l: true, r: true }; houses.push(m); all.push(m); return m; };
  const join = (p, r, m) => { if (r.ahead) { p.r = false; m.l = false; } else { p.l = false; m.r = false; } };      // спільна стіна: вікон і скату даху з цього боку немає
  let tone = -1, fl = 0;      // сусіди – різного кольору й, де можна, різної висоти
  const dress = (k, side) => { let t = pick(look.tones, R(k, side, 1)); for (let i = 0; t === tone && i < look.tones.length; i++) t = look.tones[(look.tones.indexOf(t) + 1 + i) % look.tones.length]; tone = t; const [a, b] = spec.floors; let f = a + Math.floor(R(k, side, 2) * (b - a + 1)); if (f === fl && b > a) f = f === b ? b - 1 : f + 1; fl = f; return { fl: f, style: pick(look.styles, R(k, side, 3)), tone: t + 7 * Math.floor(R(k, side, 4) * 12) }; };
  for (const side of sides) {
    let d = 1, prev = null, run = 0, k = 0, pave = null; const need = look.run[0] + (R(0, side, 5) < 0.5 ? 1 : 0), most = () => Math.min(look.run[1], need + (R(k, side, 6) < 0.5 ? 1 : 0));
    const lay = () => { if (pave) paved.push({ side, d0: Math.max(0, pave[0] - 2), d1: Math.min(len, pave[1] + 2), a: front > DEEP ? front - PROMENADE : WALK, b: front }); pave = null; };
    while (d < len - look.wide[0]) {
      const cut = prev && run >= most() ? 4.6 + 2.2 * R(k, side, 7) : 0, w = look.wide[0] + (look.wide[1] - look.wide[0]) * R(k, side, 8), from = d + cut, a = at(from, front, side); let e = from + w; for (let i = 0; i < 5; i++) { const b = at(e, front, side); e += w - Math.hypot(b.x - a.x, b.z - a.z); }
      if (e > len) { if (prev && len - from > look.wide[0] * 0.8) e = len; else break; } const r = block(a, at(e, front, side), DEPTH - 0.8 + 1.6 * R(k, side, 9), at((from + e) / 2, 0, side));
      // на опуклій дузі хорда підходить до осі ближче, ніж край: відсуваємо
      let near = 99; for (let i = 0; i <= 6; i++) near = Math.min(near, roads.nearestRing(...spot(r, (i / 6 - 0.5) * r.w, r.d / 2)).dist); const back = Math.max(0, front - 0.25 - near); r.x -= Math.sin(r.h) * back; r.z -= Math.cos(r.h) * back; const mate = prev && !cut ? prev : null;
      if (mate && overlap(r, mate, -1.1)) { run = 99; continue; }      // крута дуга: задні роги зайшли б один в одного, тож між будинками – проїзд
      if (!free(r, front - 0.7, mate)) { d += 2; if (pave && d - pave[1] > 9) lay(); if (d - (prev?.end ?? -99) > 0.5) prev = null; continue; }
      const m = put(r, { row: 1, ...dress(k, side), seed: 20000 + n * 1000 + (side > 0 ? 0 : 500) + k, side, start: from, end: e, s: mod(s0 + (from + e) / 2, L), bay: false }); m.bay = m.style < 2 && m.fl > 2 && R(k, side, 10) < 0.18; m.porch = m.style === 0 && m.w > 20 && !m.bay && R(k, side, 11) < look.porch;
      if (mate) { join(mate, r, m); run++; } else run = 1; pave = [pave && from - pave[1] < 10 ? pave[0] : (lay(), from), e]; prev = m; d = e; k++;
    }
    lay();
    // дальші ряди: прості коробки, що закривають поле
    if (spec.behind && !low) for (const [row, lat] of [front + 46, front + 92].entries()) for (let q = 2, i = 0; q < len - 20; i++) { const w = 24 + 22 * R(i, side, 20 + row), p = at(q + w / 2, lat + 10 * R(i, side, 22 + row), side), r = { x: p.x, z: p.z, h: p.h - side * Math.PI / 2, w, d: 13 }; q += w + 8 + 16 * R(i, side, 24 + row); if (free(r, front + 24)) { put(r, { row: 3, ...dress(1000 + row * 200 + i, side), fl: spec.behind[0] + Math.floor(R(i, side, 26 + row) * (spec.behind[1] - spec.behind[0] + 1)), seed: 60000 + n * 1000 + row * 200 + i, side, s: p.s }); } }
  }
  // бічні плечі перехресть і кіл: по кілька будинків, щоб із траси не було видно поля
  for (const [i, f] of roads.branches.entries()) if (f.hub && mod(f.s - s0 + 80, L) <= len + 160) for (const e of [1, -1]) {
    let b = 30, prev = null; for (let k = 0; k < 9 && b < f.len - 18;) { const w = look.wide[0] + (look.wide[1] - look.wide[0]) * 0.7 * R(i * 40 + k, e, 30), P = v => { const p = f.world(e * 13, v); return p; }, r = block(P(b), P(b + w), 12.5, f.world(0, b + w / 2)); if (!free(r, front - 0.7, prev, f)) { b += 3; prev = null; continue; } const m = put(r, { row: 2, ...dress(i * 40 + k, e), fl: Math.max(2, spec.floors[0]), seed: 80000 + n * 1000 + i * 40 + k * 2 + (e > 0 ? 1 : 0), side: 0, s: f.s }); if (prev) join(prev, r, m); prev = m; b += w; if (++k % 3 === 0) { b += 5; prev = null; } }
  }
  const plate = h => spot(h, 7.6, h.d / 2 + 3.4);      // тут flags.js перевіряє, чи вільно, перш ніж повісити напис
  const first = houses.filter(h => h.row === 1), used = [], near = houses.filter(h => h.row < 3);
  // школа – двоповерховий будинок без вітрин, найближчий до середини міста, трохи вглиб від вулиці; напис ставить flags.js
  const zone = roads.zones.find(z => z.kind === 'town' && !z.centre && !z.village && Math.abs(wrapD(mod(s0 + len / 2, L), z.s)) < z.half + 60), school = zone && !prior.some(h => h.school && Math.abs(wrapD(h.s, zone.s)) < zone.half) && first.filter(h => h.w > 18 && !stops.some(w => { const [x, z] = plate(h); return Math.hypot(w.x - x, w.z - z) < 7; }) && Math.abs(wrapD(h.s, zone.s)) < zone.half - 60).sort((a, b) => Math.abs(wrapD(a.s, zone.s)) - Math.abs(wrapD(b.s, zone.s)))[0];
  if (school) { Object.assign(school, { school: true, real: true, fl: 2, style: 0, bay: false, porch: false }); if (front < DEEP) { school.x -= Math.sin(school.h) * YARD; school.z -= Math.cos(school.h) * YARD; paved.push({ side: school.side, d0: school.start, d1: school.end, a: front, b: front + YARD }); } const [x, z] = plate(school); used.push({ x, z, r: 1.3 }); }

  /** Чи вільно тут для речі радіусом r. tree – дерево: далі від ліхтарів, знаків, зупинок і видів на прикмети */
  const lamps = pools.filter(p => p.s !== undefined && inside(p.s)), posts = marks.filter(q => { const p = roads.nearestRing(q[0], q[1], 60); return !!p && inside(p.s); });
  function clear(d, side, lat, r, tree = false) {
    if (d < 3 || d > len - 3) return null; const p = at(d, lat, side), q = roads.nearestRing(p.x, p.z, 60); if (!q || q.dist < lat - 0.6 || roads.bridgeAt(p.s) || roads.rivers.shore(p.x, p.z) < 6 || gap(p.x, p.z) < (tree ? 5 : 3.2) || rail(p.x, p.z, TRAM.bed + r + 0.4)) return null;
    if (roads.branches.some(f => !f.hub && f.side === side && Math.abs(wrapD(p.s, f.s)) < 33) || roads.controls.some(c => c.kind !== 'junction' && Math.abs(wrapD(p.s, c.s)) < (c.half ?? 0) + (tree ? 14 : 8))) return null;
    if (stops.some(w => w.side === side && Math.abs(wrapD(p.s, w.s)) < (tree ? 9 : 6.5) + r)) return null; const box = { x: p.x, z: p.z, h: p.h, w: 2 * r, d: 2 * r }; if (near.some(h => overlap(box, h, tree ? 1.4 : 0.8))) return null;
    if (lamps.some(l => l.lat * side > 0 && Math.abs(wrapD(p.s, l.s)) < (tree ? 3.2 : r + 0.6)) || posts.some(t => Math.hypot(t[0] - p.x, t[1] - p.z) < r + (tree ? 2.4 : 1)) || used.some(t => Math.hypot(t.x - p.x, t.z - p.z) < r + t.r + 0.5) || garden.some(t => Math.hypot(t[0] - p.x, t[1] - p.z) < (tree ? 6 : r + 0.9))) return null;
    if (tree && (land.inView(p.x, p.z) || posts.some(t => { const dx = p.x - t[0], dz = p.z - t[1], a = dx * t[2] + dz * t[3]; return a > -1 && a < VIEW && Math.abs(dx * t[3] - dz * t[2]) < 3.4; }))) return null; return p;
  }
  const take = (p, r) => { used.push({ x: p.x, z: p.z, r }); return p; }, trees = [], benches = [], bins = [], columns = [], tables = [], kiosks = [];

  // ── вивіски: над дверима крамниць ──
  const signs = [], recent = [], share = spec.shops ?? 0.8, rare = SHOPS.length - 1;
  for (const h of first) if (!h.school) doorsOf(h).forEach((u, k) => {
    if (R(h.seed, k, 40) > share || (h.porch && Math.abs(u) < 5)) return; let i = Math.floor(R(h.seed, k, 41) * rare); while (recent.includes(i)) i = (i + 1) % rare; recent.push(i); if (recent.length > 12) recent.shift();
    const [text, word, icon = '', cafe = 0] = SHOPS[i], lh = h.style === 3 ? 0.42 : 0.33, w = lh * (text.length * 0.6 + 0.2); signs.push({ house: h, u, i, text, word, icon, cafe, lh, w, wide: Math.max(2.4, w + 0.5), bh: h.style === 3 ? 0.62 : 0.43, y: h.style === 3 ? 3.86 : 3.72, board: icon === 'cross' ? 5 : Math.floor(R(h.seed, k, 42) * 8), e: R(h.seed, k, 43) < 0.5 ? -1 : 1, seed: h.seed * 4 + k });
  });

  // ── кіоск біля зупинки, де перед будинками є газон ──
  if (front > DEEP) for (const w of stops) if (sides.includes(w.side) && inside(w.s)) for (const e of [1, -1, 1.4, -1.4]) { const p = clear(mod(w.s - s0, L) + e * 10.5, w.side, 10.3, 1.75); if (p) { kiosks.push(take(p, 1.9)); break; } }

  // ── ряд уздовж тротуару: дерево, посередині між деревами – лавка з урною; тумби – по одній на 250 м ──
  const [kind, step] = spec.trees ?? ['maple', 15], sp = SPECIES[kind], row = spec.tram ? TRAM.trees : ROW, slim = front < DEEP;
  for (const side of sides) {
    for (let d = 40 + 70 * R(1, side, 50); d < len - 20; d += 250) for (const e of [0, 6, -6, 12, -12, 18]) { const p = clear(d + e, side, spec.tram ? front - PROMENADE + 1.4 : ROW + 0.55, 0.95); if (p) { columns.push(take(p, 0.95)); break; } }
    for (const [j, lat] of (spec.tram ? [row, front - PROMENADE + 0.75] : [row]).entries()) for (let d = 6 + j * step / 2, k = 0; d < len - 4; d += j ? step * 1.4 : step, k++) {
      const q = R(k, side + 3 * j, 51), t = q < 0.08 ? null : [0, 2.4, -2.4].map(e => clear(d + e + (q - 0.5) * 1.6, side, lat, 0.65, true)).find(Boolean); if (t && !(low && k % 2)) trees.push(Object.assign(take(t, 0.65), { sp, sc: (slim ? 0.5 : 0.58) + 0.1 * R(k, side + 3 * j, 52), grate: !spec.tram || j === 1 }));
      if ((!spec.tram || j) && k % (low ? 4 : 3) === 0) { const b = clear(d + step / 2, side, lat, 1.05); if (b) { benches.push(Object.assign(take(b, 1.05), { flip: R(k, side, 53) < 0.3 })); const c = clear(d + step / 2 + 1.9, side, lat, 0.24); if (c) bins.push(take(c, 0.24)); } }
    }
  }
  // ── столики ──
  if (spec.cafe) for (const g of signs) if (g.cafe) { const h = g.house, dir = g.u > 0 ? -1 : 1, most = low ? 2 : 3; for (let i = 0, m = 0; i < most + 1 && m < most; i++) { const u = g.u + dir * (2.4 + i * 2.2); if (Math.abs(u) > h.w / 2 - 1 || doorsOf(h).some(v => Math.abs(v - u) < 1.8)) continue; const [x, z] = spot(h, u, h.d / 2 + 1.7), c = roads.nearestRing(x, z, 60); if (!c || c.dist - 0.9 < FEET[1] + 0.2 || used.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 1.2)) continue; tables.push({ x, z, h: h.h, big: false, seed: g.seed, k: i, col: g.board }); used.push({ x, z, r: 0.9 }); m++; } }

  // ── трамвай: стовпи між коліями, живопліт із просвітами біля переходів і зупинок ──
  const masts = [], hedges = []; if (ends) {
    for (let d = ends[0] + 6; d < ends[1] - 2; d += TRAM.step) masts.push(at(d, TRAM.pole, spec.side));
    const open = d => { const s = mod(s0 + d, L); return roads.controls.some(c => c.kind !== 'junction' && Math.abs(wrapD(s, c.s)) < 5 + Math.min(8, c.half ?? 0)) || stops.some(w => w.side === spec.side && Math.abs(wrapD(s, w.s)) < 7) || d % 96 > 91; };
    for (const lat of TRAM.hedges) for (let a = null, d = ends[0]; d <= ends[1] + 0.1; d += 4) { const stop = d + 4 > ends[1] || open(d); if (!stop && a === null) a = d; if (stop && a !== null) { if (d - a > 7) hedges.push({ side: spec.side, lat, d0: a, d1: d }); a = null; } }
  }
  return { spec, s0, len, front, houses, first, school, paved, trees, benches, bins, columns, kiosks, signs, tables, tracks, masts, hedges, ends, at };
}

// ───────── геометрія ─────────
const conc = { tex: TEX.concrete, rough: 0.95, scale: 3 }, paving = { tex: TEX.paving, rough: 0.92, scale: 2.2 }, plain = { rough: 0.7 }, iron = { rough: 0.55, metal: 0.3 }, zinc = { rough: 0.42, metal: 0.75 }, glass = { tex: TEX.glassgrid, rough: 0.35 };
const PANEL = ['#e6dfd0', '#d9dfe2', '#ead9c3', '#dfe4d6', '#e8e4dc'], STONES = '#b3a99c', KERB = '#a8a298', GALV = '#8c9295';

/** Панельний будинок: крамниці внизу, стояки балконів, плаский дах із надбудовами ліфтів. Аргументи – ті самі, що в house() */
function panel(F, r, y0, lo) {
  const { h, w, d, fl, tone, row } = r, c = Math.cos(h), s = Math.sin(h), W = w / 2, D = d / 2, col = PANEL[tone % 5], sd = Math.floor(hash2(r.seed, 1, 53) * 250), shop = row === 1, g1 = shop ? 4.1 : 3.3, fh = 2.85, H = g1 + (fl - 1) * fh, P = (u, y, q) => [r.x + c * u + s * q, y0 + y, r.z - s * u + c * q], N = (u, q) => [c * u + s * q, 0, -s * u + c * q];
  const B = (u, y, q, bw, bh, bd, cl, k, o = {}) => { const p = P(u, y, q); F.box(p[0], p[1], p[2], bw, bh, bd, cl, [k], { a: h, seed: sd, ...o }); }, band = (u0, q0, u1, q1, a, b, z0, k, cl, g) => { const l = Math.hypot(u1 - u0, q1 - q0); F.quad([P(u0, a, q0), P(u1, a, q1), P(u1, b, q1), P(u0, b, q0)], [[0, z0, 99, 0], [l, z0, 99, 0], [l, z0 + b - a, 99, 0], [0, z0 + b - a, 99, 0]], cl, k, { n: N(-(q1 - q0) / l, (u1 - u0) / l), seed: sd, g }); };
  const grid = (l, [ww, pt, hh], f) => { const m = Math.max(0, Math.floor((l - 1.2) / pt)); return [[K.wall, Math.round(ww * WIN), Math.round(pt * WIN), Math.round(hh * WIN)], [(l - m * pt + pt - ww) / 2, m + 0.5, f, 0]]; }, low = lo - y0 - 0.6;
  for (const [u0, q0, u1, q1, face] of [[-W, D, W, D, 1], [W, D, W, -D, 0], [W, -D, -W, -D, 1], [-W, -D, -W, D, 0]]) {
    const l = Math.hypot(u1 - u0, q1 - q0), a = grid(l, shop && q0 === D && q1 === D ? [2.2, 3.1, 2.7] : [1.4, 3.1, 1.5], g1), b = grid(l, [1.6, 3.1, 1.5], fh); band(u0, q0, u1, q1, low, 0, -1, [K.stone], '#8f8b83');
    if (face) { band(u0, q0, u1, q1, 0, g1, shop && q0 === D ? -0.62 : -1.1, a[0], shop && q0 === D ? '#b9b1a2' : col, a[1]); band(u0, q0, u1, q1, g1, H, fh - 0.85, b[0], col, b[1]); } else band(u0, q0, u1, q1, 0, H, 0, [K.plaster], col);
  }
  B(0, H, 0, w + 0.2, 0.55, d + 0.2, '#8d8a83', K.stone, { topK: [K.roof] }); if (row === 3) return;
  for (let x = -W + 9.3; x < W - 4; x += 18.6) { B(x, H + 0.5, 0, 4, 2.5, 4, '#9b988f', K.plaster); for (let f = 0; f < fl - 1; f++) for (const e of [-1, 1]) B(x + e * 5.2, g1 + f * fh + 0.02, D + 0.5, 3, 1.05, 1.02, hash2(x * 7 | 0, f, e + r.seed) < 0.35 ? '#7fa3bd' : '#d8d4ca', K.paint, { skip: 'n' }); }
  if (shop) { B(0, g1 - 0.2, D + 0.4, w - 0.6, 0.24, 0.85, '#c9c4b8', K.stone, { skip: 'n' }); for (const u of doorsOf(r)) B(u, 0, D + 0.05, 1.7, 2.75, 0.14, '#4a5560', K.paint, { skip: 'nb' }); }
}
/** Портик класицизму: чотири колони на всю висоту стіни, антаблемент і трикутний фронтон */
function porch(F, r, y0, low) {
  const { h, d, fl } = r, c = Math.cos(h), s = Math.sin(h), D = d / 2, H = 4.1 + (fl - 1) * 3.5, W = 4.6, out = 1.45, white = '#efe9dc', P = (u, y, q) => [r.x + c * u + s * q, y0 + y, r.z - s * u + c * q], f4 = [[0, 0, 99, 0], [1, 0, 99, 0], [1, 1, 99, 0], [0, 1, 99, 0]], B = (u, y, q, bw, bh, bd, k = K.stone, o = {}) => { const p = P(u, y, q); F.box(p[0], p[1], p[2], bw, bh, bd, white, [k], { a: h, skip: 'n', ...o }); };
  B(0, -0.9, D + out / 2, 2 * W + 0.7, 1.05, out + 0.5, K.stone, { skip: 'nb' }); const n = low ? 5 : 8, y1 = H - 0.35;
  for (const u of [-W + 0.45, -W / 3 + 0.15, W / 3 - 0.15, W - 0.45]) { const at = (i, y, rr) => { const a = (i + 0.5) / n * Math.PI * 2; return P(u + Math.sin(a) * rr, y, D + out - 0.35 + Math.cos(a) * rr); }; for (let i = 0; i < n; i++) { const a = (i + 1) / n * Math.PI * 2, t = h + a; F.quad([at(i, 0.15, 0.36), at(i + 1, 0.15, 0.36), at(i + 1, y1, 0.3), at(i, y1, 0.3)], f4, white, [K.stone], { n: [Math.sin(t), 0, Math.cos(t)] }); } B(u, y1 - 0.02, D + out - 0.35, 0.86, 0.24, 0.86, K.stone, { skip: 'b' }); }
  B(0, H - 0.14, D + out / 2, 2 * W + 0.2, 0.75, out + 0.35, K.stone, { skip: 'n' }); const y = H + 0.6, q = D + out + 0.25, top = 1.75, a = P(-W - 0.35, y, q), b = P(W + 0.35, y, q), t = P(0, y + top, q), a2 = P(-W - 0.35, y, D - 1.6), b2 = P(W + 0.35, y, D - 1.6), t2 = P(0, y + top, D - 1.6);
  F.quad([a, b, t, t], f4, '#e4dcc6', [K.plaster]); F.quad([b, b2, t2, t], f4, '#7e8a86', [K.seam]); F.quad([a2, a, t, t2], f4, '#7e8a86', [K.seam]);
}
/** Кіоск: лицем до +z */
function kiosk(b, col) {
  b.box(0, -0.6, 0, 3.4, 0.75, 2.2, '#9a978f', conc).box(0, 0.15, 0, 3.1, 0.95, 1.9, '#d5dadb', { rough: 0.6 }); for (const e of [-1, 1]) for (const v of [-1, 1]) b.box(e * 1.5, 1.1, v * 0.9, 0.1, 1.2, 0.1, '#5b6468', { ...iron, skip: 'tb' });
  for (const [a, c] of [[[-1.5, 0.93], [1.5, 0.93]], [[1.52, 0.9], [1.52, -0.9]], [[-1.52, -0.9], [-1.52, 0.9]]]) b.quad([a[0], 1.1, a[1]], [c[0], 1.1, c[1]], [c[0], 2.3, c[1]], [a[0], 2.3, a[1]], '#ffffff', glass, 2, 0.7); b.box(0, 1.1, -0.9, 3, 1.2, 0.08, '#d5dadb', { rough: 0.6 }).box(0, 2.3, 0.1, 3.5, 0.62, 2.4, col, { ...plain, skip: '' });
}
const KIOSK = [['КАВА', '#3d2a20', '#ffe9c4'], ['КВІТИ', '#2c5a44', '#fff3d6'], ['ГАЗЕТИ', '#1d2f4d', '#ffffff']];

/**
 * Поставити всі вулиці карти (roads.map.avenues). taken, garden, houses – спільні списки settlement.js: зайняті кола, дерева й міські будинки (серед них flags.js шукає школу).
 * Викликати до панельних будинків: вони поступаються місцем самі. Написи, світло вітрин і сітки дрібних речей лишає в ctx.avenues { plates, light, meshes } у тій самій формі, що й ctx.centre.
 */
export function buildAvenues(ctx, { taken = [], garden = [], houses: town = [] } = {}) {
  const { roads, terrain, land, props, city, colliders, wires, signs, pools, low } = ctx, list = roads.map.avenues ?? []; if (!list.length) return null;
  const marks = [], out = ctx.avenues = { plans: [], plates: [], light: [], strips: [], meshes: [] }, inf = { d: 0, y: 0 }, summer = [], prior = []; for (let i = 0; i + 11 < (signs?.p?.length ?? 0); i += 12) marks.push([(signs.p[i] + signs.p[i + 6]) / 2, (signs.p[i + 2] + signs.p[i + 8]) / 2, signs.n[i], signs.n[i + 2]]);
  const text = (t, w, h, color, x, y, z, a, lit = false) => out.plates.push({ l: { text: t, x: 0, y: 0, z: 0, w, h, color }, x, y, z, h: a + Math.PI, lit }), land0 = (x, z) => terrain.gridHeight(x, z), ground = (x, z) => terrain.heightAt(x, z);
  /** Рівень хідника: біля дороги – урівень із тротуаром, за газоном – трохи вище землі */
  const level = (x, z, deep) => { const g = land0(x, z); if (deep) return g + 0.14; roads.influence(x, z, inf); return Math.max(g + 0.12, lerp(inf.y + 0.088, g + 0.14, smoothstep(8, 36, inf.d))); };
  taken.push(...mouths(roads));
  // клітини по 2 м: де лежать плити (там інша висота й немає трави) і де полотно колії чи живопліт (лише немає трави)
  const C = 2, slab = new Map(), bare = new Set(), key = (x, z) => (Math.floor(x / C) + 4096) * 8192 + Math.floor(z / C) + 4096, high = terrain.heightAt, kind = roads.surfaceKind;
  terrain.heightAt = (x, z) => { const y = high(x, z), deep = slab.get(key(x, z)); return deep !== undefined && kind(x, z) === 'grass' ? Math.max(y, level(x, z, deep)) : y; };
  roads.surfaceKind = (x, z) => { const k = kind(x, z); if (k !== 'grass') return k; const q = key(x, z); return slab.has(q) || bare.has(q) ? 'yard' : k; };
  /** Чотирикутник лицем від точки c */
  const away = (b, Q, c, col, o) => { const [p, q, , t] = Q, u = [0, 1, 2].map(i => q[i] - p[i]), v = [0, 1, 2].map(i => t[i] - p[i]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; m[0] * (p[0] - c[0]) + m[1] * (p[1] - c[1]) + m[2] * (p[2] - c[2]) > 0 ? b.quad(...Q, col, o) : b.quad(Q[1], Q[0], Q[3], Q[2], col, o); };
  const quad = (Q, col, o, y) => { const V = Q.map(([x, z]) => [x, y(x, z), z]), [a, b, , d] = V, up = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]) > 0, q = props.at(a[0], a[2]); up ? q.quad(V[0], V[1], V[2], V[3], col, o) : q.quad(V[1], V[0], V[3], V[2], col, o); return V; };
  const mark = (V, put) => { const [a, b, c, d] = V, n = Math.ceil(1.7 * Math.hypot(b[0] - a[0], b[2] - a[2])), m = Math.ceil(1.7 * Math.hypot(d[0] - a[0], d[2] - a[2])); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const f = i / n, g = j / m; put(lerp(lerp(a[0], b[0], f), lerp(d[0], c[0], f), g), lerp(lerp(a[2], b[2], f), lerp(d[2], c[2], f), g)); } };

  list.forEach((spec, n) => {
    const A = planAvenue({ roads, land, spec, n, pools, marks, garden, prior, low }), deep = A.front > DEEP, lv = (x, z) => level(x, z, deep), pt = (d, lat, side) => { const p = A.at(d, lat, side); return [p.x, p.z]; }; prior.push(...A.houses); out.plans.push(A);
    // лавки, решітки й урни тут простіші, ніж на Сумській, зате лежать у спільних сітках: жодного зайвого виклику
    const put = (t, a, draw) => { const b = props.at(t.x, t.z); b.push(t.x, ground(t.x, t.z), t.z, a); draw(b); b.pop(); };

    // ── хідник до фасадів і вглиб проїздів, край – бордюром ──
    const edge = (a, b, to, h) => { const o = (b[1] - a[1]) * (to[0] - a[0]) - (b[0] - a[0]) * (to[1] - a[1]) < 0, [u, v] = o ? [a, b] : [b, a], yu = lv(...u), yv = lv(...v); props.at(...a).quad([u[0], yu - h, u[1]], [v[0], yv - h, v[1]], [v[0], yv, v[1]], [u[0], yu, u[1]], KERB, conc); };
    for (const q of A.paved) for (let d = q.d0; d < q.d1 - 0.1; d += 8) {
      const e = Math.min(q.d1, d + 8), Q = [pt(d, q.a, q.side), pt(e, q.a, q.side), pt(e, q.b + 0.2, q.side), pt(d, q.b + 0.2, q.side)]; mark(quad(Q, STONES, paving, lv), (x, z) => slab.set(key(x, z), deep)); if (deep) edge(Q[0], Q[1], pt(d, q.a - 5, q.side), 0.5); if (d === q.d0) edge(Q[0], Q[3], pt(d - 5, q.a, q.side), 0.9); if (e === q.d1) edge(Q[1], Q[2], pt(e + 5, q.a, q.side), 0.9);
    }
    for (const side of [1, -1]) { const R = A.first.filter(h => h.side === side).sort((a, b) => a.start - b.start); for (let i = 1; i < R.length; i++) { const a = R[i - 1].end, b = R[i].start; if (b - a < 1 || b - a > 9) continue; for (let v = 0; v < 12; v += 6) quad([pt(a - 0.4, A.front + v, side), pt(b + 0.4, A.front + v, side), pt(b + 0.4, A.front + v + 6, side), pt(a - 0.4, A.front + v + 6, side)], '#a39a8e', paving, lv); edge(pt(a - 0.4, A.front + 12, side), pt(b + 0.4, A.front + 12, side), pt(a, A.front + 20, side), 1); } }

    // ── будинки ──
    const floor = new Map();
    for (const r of A.houses) {
      let y0 = -1e9, lo = 1e9; for (const u of [-0.5, -0.25, 0, 0.25, 0.5]) { const p = spot(r, u * r.w, r.d / 2 + 0.6); y0 = Math.max(y0, r.row === 1 ? lv(...p) : land0(...p)); for (const q of [0.5, 0, -0.5]) lo = Math.min(lo, land0(...spot(r, u * r.w, q * r.d))); } y0 += 0.12; floor.set(r, y0);
      const o = roads.at(r.s, 0, {}), F = city.cell(o.x, o.z); r.style === 4 ? panel(F, r, y0, lo) : house(F, r, y0, lo, r.row === 1 ? lv : land0, null); if (r.porch) porch(F, r, y0, low); colliders.add(r.x, r.z, r.w / 2, r.d / 2, r.h, 'building');
      for (let k = 0, m = Math.max(1, Math.round(r.w / r.d)); k < m; k++) { const [x, z] = spot(r, ((k + 0.5) / m - 0.5) * r.w, 0); taken.push({ x, z, r: Math.hypot(r.w / m, r.d) / 2 }); }
      if (r.school) town.push({ x: r.x, z: r.z, a: r.h, w: r.w, d: r.d, y: y0, town: roads.zones.find(z => z.kind === 'town' && !z.centre && !z.village && Math.abs(roads.wrapD(r.s, z.s)) < z.half) });
    }
    for (const g of A.signs) shopSign(g, floor.get(g.house), { props, low, text, light: out.light });

    // ── колії: полотно, рейки, контактний дріт на стовпах між ними; живопліт ──
    for (const t of A.tracks) {
      const P = [t[0]]; for (let i = 1; i < t.length; i++) { const a = t[i - 1], b = t[i], m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8.5); for (let k = 1; k <= m; k++) P.push([lerp(a[0], b[0], k / m), lerp(a[1], b[1], k / m)]); }
      const N = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }), Y = P.map(p => land0(...p) + 0.09), at = (i, u, y) => [P[i][0] + N[i][0] * u, Y[i] + y, P[i][1] + N[i][1] * u], G = TRAM.gauge / 2, near = spec.side > 0, rust = { rough: 0.38, metal: 0.7 };
      for (let i = 0; i + 1 < P.length; i++) {
        const b = props.at(...P[i]), face = (u0, u1, y0, y1, col, o) => b.quad(at(i, u0, y0), at(i, u1, y1), at(i + 1, u1, y1), at(i + 1, u0, y0), col, o); face(-TRAM.bed, TRAM.bed, 0, 0, '#8b857a', { ...conc, scale: 1.6 }); mark([at(i, -TRAM.bed, 0), at(i + 1, -TRAM.bed, 0), at(i + 1, TRAM.bed, 0), at(i, TRAM.bed, 0)], (x, z) => bare.add(key(x, z)));
        for (const u of [-G, G]) { face(u - 0.045, u + 0.045, 0.08, 0.08, '#a3a8ab', rust); if (near) face(u - 0.05, u - 0.045, 0, 0.08, '#6b4e3c', plain); else face(u + 0.045, u + 0.05, 0.08, 0, '#6b4e3c', plain); }
        const d = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); wires?.span(at(i, 0, TRAM.y), at(i + 1, 0, TRAM.y), 0, 1); if (i % 2 === 0 && d) taken.push({ x: P[i][0], z: P[i][1], r: 4 });
      }
    }
    for (const m of A.masts) { const y = land0(m.x, m.z), b = props.at(m.x, m.z), reach = (TRAM.lines[1] - TRAM.lines[0]) / 2; b.push(m.x, y, m.z, m.h).lathe(0, -0.4, 0, [[0.13, 0], [0.13, 1.2], [0.09, 1.3], [0.07, 6.9], [0, 7]], low ? 5 : 7, GALV, zinc).box(0, TRAM.y + 0.42, 0, 2 * reach + 0.5, 0.07, 0.07, GALV, { ...zinc, skip: '' }).pop(); colliders.add(m.x, m.z, 0.14, 0.14, 0, 'barrier'); taken.push({ x: m.x, z: m.z, r: 0.5 }); }
    for (const q of A.hedges) for (let d = q.d0, k = 0; d < q.d1 - 0.1; d += 4, k++) {      // кущі стрижені, тож переріз сталий, а нерівність дають зсуви вершин
      const e = Math.min(q.d1, d + 4), J = (v, i, j) => (hash2(Math.round(v * 2) + n * 7919, i + (q.lat > 15 ? 9 : 0), 71 + j) - 0.5), sec = v => [[-0.36, 0], [-0.33, 0.72], [0.33, 0.72], [0.36, 0]].map(([u, y], i) => { const lat = q.lat + u + 0.12 * J(v, i, 0), p = pt(v, lat, q.side); return [p[0], land0(...p) + (y ? y + 0.14 * J(v, i, 1) : -0.05), p[1]]; }), a = sec(d), c = sec(e), col = ['#4c6b33', '#50703a', '#496732'][k % 3], b = props.at(a[0][0], a[0][2]), o = { tex: TEX.hay, rough: 1, scale: 1.4 };
      const mid = [0, 1, 2].map(i => (a[0][i] + a[2][i] + c[0][i] + c[2][i]) / 4); for (let i = 0; i < 3; i++) away(b, [a[i], a[i + 1], c[i + 1], c[i]], mid, col, o); if (d === q.d0) away(b, a, mid, col, o); if (e === q.d1) away(b, c, mid, col, o);
      mark([a[0], c[0], c[3], a[3]], (x, z) => bare.add(key(x, z))); taken.push({ x: a[1][0], z: a[1][2], r: 0.6 });
    }

    // ── дерева й дрібні речі ──
    for (const t of A.trees) { garden.push([t.x, t.z, t.sp, t.sc, ROAD]); taken.push({ x: t.x, z: t.z, r: 1.1 }); if (t.grate) put(t, t.h, b => grate(b, t, ground, true)); }
    for (const t of A.benches) put(t, t.h + (t.side * (t.flip ? -1 : 1) > 0 ? 1 : -1) * Math.PI / 2, b => bench(b, true)); for (const t of A.bins) put(t, 0, b => bin(b, true)); for (const t of A.tables) summer.push({ x: t.x, y: ground(t.x, t.z), z: t.z, s: roads.nearestRing(t.x, t.z).s, a: t.h, draw: b => table(b, t, true) });
    A.columns.forEach((t, i) => { column(t, i + n * 2, { props, low, text, ground, colliders }); taken.push({ x: t.x, z: t.z, r: 1 }); });
    A.kiosks.forEach((t, i) => { const a = t.h - t.side * Math.PI / 2, y = ground(t.x, t.z), b = props.at(t.x, t.z), [word, bg, fg] = KIOSK[(i + n) % 3], w = 0.36 * (word.length * 0.62 + 0.2); b.push(t.x, y, t.z, a); kiosk(b, bg); b.pop(); text(word, w, 0.36, fg, t.x + Math.sin(a) * 1.32, y + 2.61, t.z + Math.cos(a) * 1.32, a, true); colliders.add(t.x, t.z, 1.6, 1, a, 'building'); taken.push({ x: t.x, z: t.z, r: 2 }); });
  });

  out.strips = [strip(summer, { name: 'terrace', far: low ? 200 : 300, dark: 80, on: () => U.uSnow.value < 0.01 })].filter(Boolean); out.meshes = out.strips.map(q => material => { const m = q.mesh(material); props.list.push(m); return m; });
  return out;
}
