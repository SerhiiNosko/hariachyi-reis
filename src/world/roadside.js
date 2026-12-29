// Дорожня обстановка: мости, відбійники, знаки, світлофори, переходи, ліхтарі, лінії електропередач, зупинки.
import { crossings } from '../fauna/herd.js';
import { SIGN, holeGroups } from './holes.js';
import { ASPHALT, DECK_HALF, LANE_C, SHOULDER } from './roads.js';
import { buildMedian } from './median.js';
import { hubBand } from './roadMesh.js';
import { T } from './surfaces.js';
import { hash2 } from './noise.js';
import { mark, since } from './knock.js'; import { avenueAt } from './avenues.js';
import { furnishJunctions } from './junctions.js';

/** 1.6 і 1.7 – лише на схилах, довших за таблицю 17 ДСТУ 4100-2002: похил, ‰ → довжина, м. Повертає [{ a, b, up, pct }], a…b за зростанням s; up = 1 – підйом за зростанням s */
const LONG = [[80, 270], [70, 300], [60, 350], [50, 450], [40, 600]];
export function steepRuns({ ring, L }) {
  const { n, ds, y } = ring, w = Math.round(25 / ds), g = i => (y[(i + w) % n] - y[(i - w + n) % n]) / (2 * w * ds), up = i => { const v = g(((i % n) + n) % n); return Math.abs(v) >= 0.04 ? Math.sign(v) : 0; }, out = [];
  let i0 = 0; while (i0 < n && up(i0)) i0++;          // відлік починаємо з рівного місця, щоб схил не розрізало на стику кільця
  for (let i = i0; i < i0 + n; i++) { const t = up(i); if (!t) continue; let j = i; while (up(j) === t) j++; const len = (j - i) * ds, mean = Math.abs(y[j % n] - y[i % n]) / len, need = LONG.find(([k]) => mean * 1000 >= k - 0.5)?.[1]; if (need && len > need) out.push({ a: (i * ds) % L, b: (j * ds) % L, len, up: t, pct: Math.round(mean * 100) }); i = j - 1; }
  return out;
}

export function buildRoadside(ctx) {
  const WATER = ctx.roads.rivers.level;
  const { roads, terrain, props, decals, signs, atlas, colliders, lamps, wires, pools, heads, knock } = ctx, { L } = roads, F = atlas.face, o = {}, q = {};
  const mod = s => ((s % L) + L) % L, zinc = { tex: 0, rough: 0.42, metal: 0.75 }, conc = { tex: T.concrete, rough: 0.95, scale: 3 }, on = (s, lat) => roads.at(s, lat, o);
  /** Виконати fn у рамці дороги: x – праворуч, −z – уперед за напрямком руху dir */
  const frame = (s, lat, dir, fn, y, rot = 0) => { on(s, lat); const b = props.at(o.x, o.z), h = (dir > 0 ? o.h : o.h + Math.PI) + rot, py = y ?? terrain.heightAt(o.x, o.z), X = o.x, Z = o.z; b.push(X, py, Z, h); fn(b, X, py, Z, h); b.pop(); };
  const nearBranch = (s, d) => roads.nearBranch(s, d), sideAt = (s, d, side) => roads.nearBranch(s, d, side);

  // ── знаки ──
  const post = (faces, size = 0.9, up = 2) => (b, x, y, z, h) => {
    let top = y + up; const from = mark(b, signs); const total = faces.reduce((a, [r, w = size]) => a + w / r.a + 0.06, 0), wide = Math.max(...faces.map(([r, w = size]) => w));
    if (wide > 1.7) for (const k of [-1, 1]) b.cyl(k * wide * 0.32, -0.3, -0.09, 0.055, up + 0.3 + total, 6, '#a9adb0', zinc); else b.cyl(0, -0.3, -0.06, 0.038, up + 0.35 + total, 6, '#a9adb0', zinc);
    for (const [r, w = size] of [...faces].reverse()) { const hh = w / r.a; signs.add(r, x, top + hh / 2, z, h, w); if (r.a > 1.05 || w > 1) b.box(0, top - y + 0.01, 0, w - 0.02, hh - 0.02, 0.03, '#777c7f', { ...zinc, skip: 's' }), hh > 0.35 && [0.2, 0.8].forEach(k => b.box(0, top - y + hh * k - 0.03, -0.03, w - 0.06, 0.06, 0.035, '#a9adb0', { ...zinc, skip: 's' })); else b.box(0, top - y + hh * 0.25, 0.005, w * 0.5, hh * 0.4, 0.02, '#8e9396', { ...zinc, skip: 's' }); top += hh + 0.06; }
    knock?.add({ kind: wide > 1.7 ? 'board' : 'sign', x, y, z, h, half: wide > 1.7 ? wide * 0.35 : 0, H: top - y, flat: true }, since(from));
  };
  const posts = [], sign = (s, dir, faces, lat = 7.5, size = 0.9) => { posts.push({ s: mod(s), dir, side: Math.sign(dir * lat) }); frame(s, dir * lat, dir, post(faces, size)); };
  /** Де поставити знак перед пікетом base: перша з відстаней off, на якій немає кишені для розвороту, мосту й сусіднього знака ближче ніж 18 м */
  const spot = (base, dir, off, wide = false) => { const s = [true, false].flatMap(hid => off.map(d => base - dir * d).filter(p => !hid || !shaded(p, dir, wide))).find(p => !roads.bridgeAt(p) && !roads.pockets.some(q => Math.abs(roads.wrapD(p, q.s)) < q.half + q.taper + 3) && !posts.some(t => t.dir === dir && t.side === dir && Math.abs(roads.wrapD(p, t.s)) < 18)); return s ?? base - dir * off[0]; };
  // ── де стоятимуть ліхтарі: рахуємо до знаків, щоб знак не сховався за стовпом ──
  const poles = [];
  for (const q of roads.map.quarters ?? []) { const a = roads.nearestRing(...q.from).s, len = mod(roads.nearestRing(...q.to).s - a); for (let d = 0, i = 0; d < len; d += 38, i++) { const s = a + d, busy = e => sideAt(s, 30, e) || roads.wayside.some(w => w.side === e && Math.abs(roads.wrapD(w.s, s)) < 13), side = busy(i % 2 ? 1 : -1) ? (i % 2 ? -1 : 1) : i % 2 ? 1 : -1; if (!busy(side) && !roads.zones.some(z => z.kind === 'town' && Math.abs(roads.wrapD(s, z.s)) < z.half + 6)) poles.push({ s, side }); } }      // ліхтарі в'їзду: від перших будинків до знака міста
  for (const z of roads.zones) if (z.kind === 'town') for (let d = -z.half + 20, i = 0; d < z.half - 10; d += z.village ? 44 : 38, i++) { let side = i % 2 ? 1 : -1; if (sideAt(z.s + d, 30, side)) side = -side; if (sideAt(z.s + d, 30, side)) continue; let at = z.s + d; for (const t of roads.network.stops) if (t.side === side) { const q = roads.wrapD(at, t.s); if (Math.abs(q) < 11) at += (q * side > 0 ? 11 : -11) * side - q; } poles.push({ s: at, side }); }
  /** Чи ховає ліхтар знак на пікеті s від водія напрямку dir: вузький – стовп за 0,3–15 м перед ним, широкий щит – за 3–24 м */
  const shaded = (s, dir, wide = false) => poles.some(p => { const d = roads.wrapD(s, p.s) * dir; return p.side === dir && (wide ? d > 3 && d < 24 : d > 0.3 && d < 15); });
  /** Те саме в довільній точці; h – напрямок руху водія, який читає знак; up – висота нижнього краю */
  const stand = (x, z, h, faces, up = 2) => { const b = props.at(x, z), y = terrain.heightAt(x, z); b.push(x, y, z, h); post(faces, 0.9, up)(b, x, y, z, h); b.pop(); };
  /** Крутіші зони всередині кривої: щити, відбійник і знак повороту належать їм, а не зовнішній зоні */
  const inner = z => roads.zones.filter(t => t.kind === 'bend' && t.limit < z.limit && Math.abs(roads.wrapD(t.s, z.s)) < z.half);
  for (const b of roads.bridges) for (const dir of [1, -1]) sign(b.s - dir * (b.half + 26), dir, [[F.river(b.name), 1.7]]);
  // місця для розвороту: 5.29 на початку, за 200 м – він же з табличкою 7.1.1; у самій кишені стовпів немає
  for (const q of roads.pockets) for (const dir of [1, -1]) { const e = q.half + q.taper; sign(q.s - dir * (e + 4), dir, [[F.turnBack()]]); const s = q.s - dir * (e + 204); if (!roads.bridgeAt(s) && !nearBranch(s, 30)) sign(s, dir, [[F.ahead(200), 0.8], [F.turnBack()]]); }
  // плечі, далі яких автопоїздові не можна: на початку – 3.18 чи 3.3 з відстанню, далі 5.29; на великих напрямках 3.3 стоїть і за майданчиком, на місцевих там габаритні ворота (turnarea.js)
  for (const f of roads.sides) if (f.end) { const { kind, b, half, taper, stop } = f.end, ban = kind === 'gate' ? F.height(3.5) : F.noTrucks(), at = (v, faces) => { const p = f.world(7.5, v); stand(p.x, p.z, f.heading, faces); }, a = (f.hub ? f.hub.tan : roads.fc) + 5, r = q => Math.round(q / 10) * 10; if (kind !== 'yard') at(a, [[F.ahead(r(stop - a)), 0.8], [ban]]); at(a + 14, [[F.ahead(r(b - half - taper / 2 - a - 14)), 0.8], [F.turnBack()]]); if (kind === 'ban') at(stop, [[ban]]); }
  for (const f of roads.sides) if (f.noTrucks) { const p = f.world(7.5, roads.fc + 5); stand(p.x, p.z, f.heading, [[F.noTrucks()]]); }      // вузька вулиця центру: розвернутися там нема де
  /** 1.1–1.2 – за 150–300 м до кривої, у місті за 50–100; повороти, ближчі ніж 300 м один до одного (у місті 100), – один знак 1.3 перед першим */
  const curves = roads.zones.filter(z => z.kind === 'bend' && !inner(z).length), warn = (z, dir, a) => {
    const near = z.town ? 100 : 300, gap = (from, to) => mod((to.s - from.s) * dir) - from.half + from.pad - to.half + to.pad, on = t => t !== z && !t.town === !z.town;
    if (curves.some(t => on(t) && gap(t, z) < near)) return; const more = curves.some(t => on(t) && gap(z, t) < near); sign(spot(a + dir * z.pad, dir, z.town ? [85, 70, 100] : [190, 170, 215, 240, 265, 290]), dir, [[(more ? F.bends : F.bend)(z.turn * dir)]]);
  };
  /** 3.26: за скільки метрів після кривої обгін знову дозволено. −1 – знак не потрібен: заборону раніше скасовує перехрестя чи дорога збоку, або далі починається наступна крива зі своїм 3.25, або обігнати все одно не встигнути: вільно менше ніж 150 м */
  const bans = s => !!roads.noPass[Math.floor(mod(s) / roads.ring.ds) % roads.ring.n], passAgain = (z, dir) => {
    for (let d = 0; d <= 400; d += 5) { const s = z.s + dir * (z.half + d); if (nearBranch(s, 20) || roads.zones.some(t => t !== z && (t.kind === 'bend' || t.kind === 'hub') && Math.abs(roads.wrapD(s, t.s)) < t.half + 30)) return -1; if (!bans(s) && !roads.bridgeAt(s)) { for (let k = 5; k < 150; k += 5) if (bans(s + dir * k)) return -1; return d; } }
    return -1;
  };
  for (const z of roads.zones) for (const dir of [1, -1]) {
    const a = z.s - dir * z.half, e = z.s + dir * z.half;
    if (z.kind === 'town') { const [here, there] = dir > 0 ? z.ends ?? [1, 1] : [...(z.ends ?? [1, 1])].reverse(); if (here) sign(a, dir, [[F.town(z.name), 0.0045 * F.town(z.name).a * 128 * 1.35], ...[]]); sign(a + (here ? dir * 24 : 0), dir, [[F.limit(50)]]); if (there) sign(e, dir, [[F.town(z.name, true), 0.0045 * F.town(z.name, true).a * 128 * 1.35]]); }
    else if (z.kind === 'hub') { const after = roads.limitAt(e + dir * 5); sign(a, dir, [[F.limit(z.limit)]]); if (after > z.limit) sign(e + dir * 4, dir, [[F.limit(after)]]); }
    else if (z.kind === 'speed') sign(a + dir * 6, dir, [[F.limit(z.limit)]]);
    else { const outer = inner(z).length > 0, after = roads.limitAt(e + dir * 5); if (!outer) warn(z, dir, a); sign(a, dir, [[F.limit(z.limit)], [F.noPass()]]); const free = passAgain(z, dir), same = free >= 0 && free < 30; if (after > z.limit) sign(e + dir * 4, dir, [[F.limit(after)], ...(same ? [[F.noPassEnd()]] : [])]); else if (same) sign(e + dir * 4, dir, [[F.noPassEnd()]]); if (free >= 30) sign(e + dir * (free + 4), dir, [[F.noPassEnd()]]); if (outer) continue;
      // щити «напрямок повороту» на зовнішньому боці кривої
      const tight = z.limit < 70, K = z.pad + (tight ? 0 : 15);   // на крутих – частіше й лицем до того, хто під'їжджає
      for (let d = -z.half + K; d <= z.half - K; d += tight ? 13 : 26) frame(z.s + dir * d, dir * Math.sign(z.turn * dir) * 8.4, dir, (b, x, y, zz, h) => { const r = F.chevron(z.turn * dir), from = mark(b, signs); b.cyl(-0.5, -0.3, -0.06, 0.04, 1.75, 5, '#a9adb0', zinc).cyl(0.5, -0.3, -0.06, 0.04, 1.75, 5, '#a9adb0', zinc).box(0, 0.88, 0, 1.68, 0.56, 0.03, '#8e9396', { ...zinc, skip: 's' }); signs.add(r, x, y + 1.16, zz, h, 1.7); knock?.add({ kind: 'sign', x, y, z: zz, h, half: 0.8, H: 1.5 }, since(from)); }, undefined, tight ? -dir * 16 * roads.at(z.s + dir * d, 0, {}).k : 0);
    }
  }
  const legCity = (s, dir) => { let best = null, bd = 1e9; for (const t of roads.sites) { if (!t.main) continue; const d = mod((t.s - s) * dir); if (d < bd) { bd = d; best = t; } } return best; };
  for (const c of roads.controls) if (!c.hub) for (const dir of [1, -1]) {
    if (c.kind === 'light') { sign(c.s - dir * 150, dir, [[F.lightAhead()]]); const a = legCity(c.s + dir * 30, dir); sign(c.s - dir * 95, dir, [[F.guide(roads.legAt(c.s), [{ name: a.city, arrow: 'up' }]), 2.7]], 9); }
    else if (c.kind === 'crosswalk') { sign(spot(c.s, dir, [80, 65, 50, 95]), dir, [[F.walkAhead()]]); sign(c.s - dir * 3.4, dir, [[F.walk()]], 6.9); sign(c.s + dir * 3.28, dir, [[F.walk()]], -6.9); }
    else { const f = roads.branches.filter(b => Math.abs(roads.wrapD(b.s, c.s)) < 1), sd = f.length > 1 ? 0 : f[0].side * dir;
      if (f[0].yard) { const a = legCity(c.s + dir * 30, dir); sign(spot(c.s, dir, [130, 136, 142, 148, 154, 124, 118], true), dir, [[F.guide(f[0].leg, [{ name: a.city, arrow: 'up' }, { name: f[0].name, arrow: sd > 0 ? 'right' : 'left' }]), 3.6]], 9.4); } else sign(spot(c.s, dir, [110, 125, 95, 140]), dir, [[F.side(sd)]]); }
  }
  for (const f of roads.branches) if (!f.hub) { const w = f.world(-7.6, 23), y = terrain.heightAt(w.x, w.z), h = f.heading + Math.PI, b = props.at(w.x, w.z), from = mark(b, signs); b.push(w.x, y, w.z, h).cyl(0, -0.3, 0, 0.038, 3.1, 6, '#a9adb0', zinc).pop(); signs.add(F.giveWay(), w.x, y + 2.4, w.z, h, 0.9); knock?.add({ kind: 'sign', x: w.x, y, z: w.z, h, H: 2.8, flat: true }, since(from)); }
  for (const g of holeGroups(roads.network.holes)) if (g.holes.length > 1) sign(spot(g.dir > 0 ? g.s0 : g.s1, g.dir, [SIGN, SIGN + 20, SIGN + 40, SIGN + 60, SIGN + 90]), g.dir, [[F.pothole()]]);      // розбита ділянка – попередження 1.12 за 150 м; перед однією ямою знака немає
  // 1.35 – за 200 м до переїзду череди (його місце знає src/fauna/herd.js); 1.36 – на під'їзді до соснового лісу біля траси
  const herds = roads.map.id === 'east' ? crossings(roads.network) : []; for (const h of herds) for (const dir of [1, -1]) sign(spot(h.s, dir, [200, 225, 250, 275, 180]), dir, [[F.cattle()]]);
  for (const w of roads.map.pines ?? []) { const s = roads.nearestRing(...w.near).s; for (const dir of [1, -1]) { const p = s - dir * (w.half + 160); if (!herds.some(h => Math.abs(roads.wrapD(h.s, p)) < 260) && !roads.bridgeAt(p) && !nearBranch(p, 40) && roads.limitAt(p) > 50) sign(p, dir, [[F.deer()]]); } }
  // 1.6, 1.7 – довгі круті схили; довжину (понад 500 м) каже табличка 7.2.1
  for (const q of steepRuns(roads)) for (const dir of [1, -1]) { const base = dir > 0 ? q.a : q.b, off = (roads.limitAt(base - dir * 60) <= 50 ? [100, 85, 70, 55] : [150, 170, 190, 215, 240, 265, 290, 120, 95, 70, 50, 35, 20]).filter(d => !nearBranch(base - dir * d, 14) && !roads.hubs.some(h => { const k = roads.wrapD(base, h.s) * dir; return k > 0 && k < d; })); if (off.length) sign(spot(base, dir, off), dir, [[F.slope(q.up * dir, q.pct)], ...(q.len > 500 ? [[F.span(Math.round(q.len / 50) * 50), 0.8]] : [])]); }
  // 5.42.1 – стоянки закладів (бічні дороги з lot): за поворотом, для того, хто заїжджає
  for (const f of roads.sides) if (f.lot) { const p = f.world(7.6, 20.5); stand(p.x, p.z, f.heading, [[F.park(), 0.8]]); }
  const kms = []; for (let k = 1; k < L / 1000; k++) if (!nearBranch(k * 1000, 40) && !roads.bridgeAt(k * 1000)) frame(k * 1000, 7.1, 1, (b, x, y, z, h) => { const from = mark(signs), i = kms.push({ x, y, z, h: h + Math.PI }) - 1; for (const [e, d] of [[0, 0.07], [Math.PI, 0.058]]) signs.add(F.km(k), x + Math.sin(h + e) * d, y + 1.75, z + Math.cos(h + e) * d, h + e, 0.5); knock?.add({ kind: 'sign', x, y, z, h, H: 2, flat: true }, [...since(from), ctx.instance?.('km_post', i)].filter(Boolean)); });
  for (let k = 0; k < 6; k++) { const s = (k + 0.5) / 6 * L; if (!nearBranch(s, 80) && !roads.bridgeAt(s)) sign(s, 1, [[F.main(), 0.8]]); }

  // ── напрямні стовпчики й відбійники ──
  const inTown = s => roads.zones.some(z => z.kind === 'town' && Math.abs(roads.wrapD(s, z.s)) < z.half), inBend = s => roads.zones.find(z => z.kind === 'bend' && Math.abs(roads.wrapD(s, z.s)) < z.half + 10);
  const guard = new Set(), rails = [];
  const rail = (s0, len, side) => {
    const n = Math.round(len / 4), seen = i => i < n && !sideAt(s0 + i * 4 + 2, 30, side); let done = -1; for (let i = 0; i < n; i++) { const s = s0 + i * 4; if (!seen(i)) continue; guard.add(side + ':' + Math.round(mod(s) / 25));
      const A = { ...on(s, side * 6.42) }, B = { ...on(s + 4, side * 6.42) }; rails.push({ ax: A.x, az: A.z, ay: terrain.heightAt(A.x, A.z), bx: B.x, bz: B.z, by: terrain.heightAt(B.x, B.z), side });
      if (i > done) { const m = seen(i + 1) ? 4 : 2; done = m === 4 ? i + 1 : i; on(s + m, side * 6.45); colliders.add(o.x, o.z, 0.14, m + 0.1, o.h, 'barrier'); }   // межа рівно там, де видно відбійник
    }
  };
  for (const z of roads.zones) if (z.kind === 'bend' && !z.town && !inner(z).length) rail(z.s - z.half + z.pad - 15, (z.half - z.pad) * 2 + 30, z.turn > 0 ? 1 : -1);
  if (roads.map.folds) for (let s = 0; s < L; s += 16) for (const side of [1, -1]) if (!roads.bridgeAt(s) && !guard.has(side + ':' + Math.round(s / 25))) { const e = on(s + 8, side * 17); if (roads.at(s + 8, 0, q).y - terrain.gridHeight(e.x, e.z) > 2.6) rail(s, 16, side); }   // у горах – з боку обриву
  for (const b of roads.bridges) for (const side of [1, -1]) { const l = b.big ? 60 : 32; rail(b.s - b.half - l, l, side); rail(b.s + b.half, l, side); }   // впритул до поруччя
  for (let s = 12; s < L; s += 50) for (const side of [1, -1]) { if (nearBranch(s, 26) || roads.bridgeAt(s) || inTown(s) || roads.network.stops.some(t => t.side === side && Math.abs(roads.wrapD(s, t.s)) < 64) || roads.exits.some(t => t.side === side && Math.abs(roads.wrapD(t.s - 4 * t.k, s)) < 3) || guard.has(side + ':' + Math.round(s / 25))) continue; frame(s, side * 6.05, 1, (b, x, y, z, h) => { const from = mark(b); b.box(0, -0.2, 0, 0.12, 1.05, 0.12, '#eceae4', { rough: 0.7 }).box(0, 0.62, 0, 0.126, 0.16, 0.126, '#1b1b1b', { rough: 0.7, skip: 'tb' }).box(0, 0.68, 0.066, 0.045, 0.1, 0.006, side > 0 ? '#ff3a20' : '#ffffff', { emit: -0.8, skip: 'bn' }).box(0, 0.68, -0.066, 0.045, 0.1, 0.006, side > 0 ? '#ffffff' : '#ff3a20', { emit: -0.8, skip: 'bs' }); knock?.add({ kind: 'post', x, y, z, h, H: 0.85, r: 0.06 }, since(from)); }); }

  // ── мости ──
  for (const br of roads.bridges) {
    const D = Math.max(roads.edgeAt(br.s - br.half), roads.edgeAt(br.s), roads.edgeAt(br.s + br.half));      // 2 + 2: на скільки ширший кожен бік
    const y = br.y, n = (br.i1 - br.i0) / 2, blue = '#2f6596', yel = '#e0ac1e', paint = { rough: 0.5, metal: 0.15 }, seg = 2 * br.half / n; let run = 0;
    for (let i = 0; i < n; i++) {
      const s = br.s - br.half + (i + 0.5) * seg; on(s, 0); const b = props.at(o.x, o.z); b.push(o.x, y, o.z, o.h);
      for (const e of [-1, 1]) {
        const X = v => e * (v + D); b.box(X(6.83), -0.3, 0, 1.16, 0.44, seg, '#a9a7a1', { ...conc, skip: 'ns' }); b.box(X(7.52), -0.95, 0, 0.24, 1.2, seg, '#b7b4ad', { ...conc, skip: 'ns' }); b.box(X(4.6), -2.3, 0, 1.3, 2, seg, '#98958e', { ...conc, skip: 'nst' }); b.box(e * 1.5, -2.3, 0, 1.3, 2, seg, '#98958e', { ...conc, skip: 'nst' }); if (D) b.box(e * 5.2, -2.3, 0, 1.3, 2, seg, '#98958e', { ...conc, skip: 'nst' });
        // бар'єр між проїзною частиною й тротуаром
        b.box(X(6.0), 0, 0, 0.16, 0.42, seg, '#c9c6be', { ...conc, skip: 'nsb' }).box(X(5.98), 0.56, 0, 0.09, 0.2, seg, '#b4b9bc', { ...zinc, skip: 'ns' }).box(X(6.02), 0.42, 0, 0.09, 0.2, 0.12, '#9ca2a5', zinc);
        // перила: синє вгорі, жовте внизу
        b.box(X(7.45), 1.2, 0, 0.09, 0.07, seg, blue, { ...paint, skip: 'ns' }).box(X(7.45), 0.36, 0, 0.05, 0.05, seg, yel, { ...paint, skip: 'ns' }).box(X(7.45), 0.14, -seg / 2, 0.1, 1.12, 0.1, blue, paint); for (let j = 0; j < 9; j++) { const z = (j - 4) * seg / 9.4; b.box(X(7.45), 0.4, z, 0.03, 0.41, 0.03, yel, { ...paint, skip: 'tb' }).box(X(7.45), 0.81, z, 0.03, 0.41, 0.03, blue, { ...paint, skip: 'tb' }); }
      }
      b.quad([-7.6 - D, -0.3, -seg / 2], [7.6 + D, -0.3, -seg / 2], [7.6 + D, -0.3, seg / 2], [-7.6 - D, -0.3, seg / 2], '#8d8a84', conc); b.pop();
      if (i % 2 === 0) for (const e of [-1, 1]) { const p = roads.at(s + seg / 2, e * 5.95, q); colliders.add(p.x, p.z, 0.16, seg, p.h, 'barrier'); }
    }
    // опори
    const wl = br.level ?? WATER; for (let d = br.big ? -br.half + 26 : 0; d < br.half - 10; d += 49.3) { on(br.s + d, 0); const b = props.at(o.x, o.z); b.push(o.x, y, o.z, o.h).box(0, -3.6, 0, 13.4 + 2 * D, 1.35, 2.6, '#a5a29b', conc); for (const e of [-1, 1]) b.cyl(e * (4 + D), wl - 6 - y, 0, br.big ? 1.15 : 0.55, y - wl + 2.6, 14, '#a19e97', conc); if (br.big) b.box(0, WATER - 5 - y, 0, 12.5 + 2 * D, 6.2, 3.6, '#8f8c85', { ...conc, top: {} }); b.pop(); }
    // арки середнього прогону
    if (br.big && roads.map.river.arch !== false) { const R = 58, N = 18, Hh = 15.5, ay = t => 0.4 + Hh * (1 - (2 * t - 1) ** 2); on(br.s, 0); const b = props.at(o.x, o.z); b.push(o.x, y, o.z, o.h);
    for (const e of [-1, 1]) { const X = e * 8.25; for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N; b.beam([X, ay(t0), (t0 * 2 - 1) * R], [X, ay(t1), (t1 * 2 - 1) * R], 0.75, 1.15, blue, paint); if (i) b.rod([X, 0, (t0 * 2 - 1) * R], [X, ay(t0), (t0 * 2 - 1) * R], 0.07, 5, '#d5dade', paint); } b.box(X, -0.9, 0, 0.6, 1, 2 * R, blue, paint); }
    for (let i = 5; i <= N - 5; i++) { const t = i / N, z = (t * 2 - 1) * R, z1 = ((i + 1) / N * 2 - 1) * R; b.beam([-8.25, ay(t), z], [8.25, ay(t), z], 0.4, 0.5, blue, paint); if (i < N - 5) { b.beam([-8.25, ay(t), z], [8.25, ay((i + 1) / N), z1], 0.22, 0.22, blue, paint); b.beam([8.25, ay(t), z], [-8.25, ay((i + 1) / N), z1], 0.22, 0.22, blue, paint); } } b.pop(); }
    // стояни
    for (const e of [-1, 1]) { on(br.s + e * br.half, 0); const b = props.at(o.x, o.z); b.push(o.x, y, o.z, o.h).box(0, -11, -e * 1.4, 15.6 + 2 * D, 10.7, 3, '#a19e97', conc); for (const k of [-1, 1]) b.box(k * (7.6 + D), -9, -e * 6, 0.5, 9.1, 11, '#a19e97', conc); b.pop(); }
    if (br.big) for (let d = -br.half + 14, i = 0; d < br.half; d += 34, i++) lamp(br.s + d, i % 2 ? 1 : -1, 7.0, y + 0.14);
  }

  // ── мощення: міські тротуари й майданчики зупинок, бордюр уздовж дороги ──
  for (const t of roads.strips) if (t.pave && t.kind !== 'pocket') { const step = t.kind === 'walk' ? 4 : 2.5, side = t.side, city = t.kind === 'walk'; for (let d = -t.half; d + step <= t.half + 0.01; d += step) {
    let s = t.s + d, e = s + step; for (const h of roads.hubs) if (h.city) { const a = roads.wrapD(s, h.s), c = roads.wrapD(e, h.s); if (Math.abs(a) < h.half && c > h.half) s += h.half - a; if (Math.abs(c) < h.half && a < -h.half) e -= c + h.half; }   // біля міського вузла плитка доходить рівно до нього
    if (roads.stripW(t, s) < 1 || roads.stripW(t, e) < 1) continue; const A = { ...on(s, 0), w: roads.edgeAt(s) }, B = { ...on(e, 0), w: roads.edgeAt(e) }, b = props.at(A.x, A.z), up = city ? 0.1 : 0.115, P = (e, l, y) => { const p = e ? B : A, x = (l + p.w) * side; return [p.x + Math.cos(p.h) * x, p.y + y, p.z - Math.sin(p.h) * x]; };
    const strip = (l0, y0, l1, y1, col, o) => { const a = P(0, l0, y0), c = P(1, l0, y0), e = P(1, l1, y1), g = P(0, l1, y1); side > 0 ? b.quad(a, g, e, c, col, o) : b.quad(g, a, c, e, col, o); }, w = t.pave;
    strip(6.24, -0.1, 6.25, up, '#c9c6be', conc); strip(6.25, up, 6.55, up, '#d2cfc7', conc); strip(6.55, up, w - 0.15, up, city ? '#b3a99c' : '#b9b5ab', { tex: T.paving, rough: 0.92, scale: 2.2 }); strip(w - 0.15, up, w, up, '#c9c6be', conc); strip(w, up, w + 0.01, -0.05, '#a9a69e', conc);
  } }

  // тротуари вздовж бічних плечей: ті самі бордюр і плитка; кінець закрито торцем
  for (const f of roads.branches) if (f.pave) for (const side of [1, -1]) { const n = Math.round((f.pave.to - f.pave.from) / 4), step = (f.pave.to - f.pave.from) / n, w = roads.walkEdge, up = 0.1; for (let i = 0; i < n; i++) {
    const e0 = f.pave.from + step * i, e1 = e0 + step, m = f.world(0, e0), b = props.at(m.x, m.z), P = (e, l, y) => { const p = f.world(l * side, e); return [p.x, f.at(e) + y, p.z]; };
    const strip = (l0, y0, l1, y1, col, o) => { const a = P(e0, l0, y0), c = P(e1, l0, y0), e = P(e1, l1, y1), g = P(e0, l1, y1); side > 0 ? b.quad(a, g, e, c, col, o) : b.quad(g, a, c, e, col, o); };
    strip(6.24, -0.1, 6.25, up, '#c9c6be', conc); strip(6.25, up, 6.55, up, '#d2cfc7', conc); strip(6.55, up, w - 0.15, up, '#b3a99c', { tex: T.paving, rough: 0.92, scale: 2.2 }); strip(w - 0.15, up, w, up, '#c9c6be', conc); strip(w, up, w + 0.01, -0.05, '#a9a69e', conc);
    if (i === n - 1) { const a = P(e1, 6.25, up), c = P(e1, w, up), g = P(e1 + 0.01, w, -0.05), h = P(e1 + 0.01, 6.25, -0.1); side > 0 ? b.quad(a, c, g, h, '#c9c6be', conc) : b.quad(c, a, h, g, '#c9c6be', conc); }
  } }

  // тротуари довкола міських вузлів: ті самі бордюр і плитка
  const up = 0.1, WALK = roads.walkEdge, pave = { tex: T.paving, rough: 0.92, scale: 2.2 }; for (const h of roads.hubs) if (h.city) for (const [a0, a1, col, o2, face] of [[6.25, 6.55, '#d2cfc7', conc, 0], [6.55, WALK - 0.15, '#b3a99c', pave], [WALK - 0.15, WALK, '#c9c6be', conc, 1]]) for (const Q of hubBand(roads, h, a0 - ASPHALT, a1 - ASPHALT)) {
    const b = props.at(Q[0].x, Q[0].z), y = h.y + up, I = Q.map(p => b.vert(p.x, y, p.z, 0, 1, 0, p.x / 2.2, p.z / 2.2, col, o2)), turn = Q.reduce((a, p, i) => { const q = Q[(i + 1) % Q.length]; return a + (p.z * q.x - p.x * q.z); }, 0) > 0;      // візерунок плитки – за координатами світу, без швів
    for (let i = 1; i + 1 < Q.length; i++) b.idx.push(I[0], I[turn ? i : i + 1], I[turn ? i + 1 : i]);
    if (face === undefined) continue; const at = face ? a1 - ASPHALT : a0 - ASPHALT; Q.forEach((p, i) => { const q = Q[(i + 1) % Q.length]; if (Math.abs(p.e - at) < 1e-6 && Math.abs(q.e - at) < 1e-6) b.quad([p.x, y - 0.2, p.z], [p.x, y, p.z], [q.x, y, q.z], [q.x, y - 0.2, q.z], '#c9c6be', conc); });
  }

  // ── ліхтарі в містах і селах ──
  /** Ліхтар у довільній точці: h – куди дивиться «перед», консоль – ліворуч від нього */
  function lampAt(x, z, h) { const b = props.at(x, z), y = terrain.heightAt(x, z), r = roads.nearestRing(x, z, 60), s = r?.s ?? 0, lat = r?.lat ?? 0; b.push(x, y, z, h); lampPost(b, x, y, z, h, s, lat); b.pop(); }
  function lamp(s, side, lat = 7.4, y0) { frame(s, side * lat, side, (b, x, y, z, h) => lampPost(b, x, y, z, h, s, side * (lat - 3), y0), y0); }
  function lampPost(b, x, y, z, h, s, on, y0) {
      b.lathe(0, -0.4, 0, [[0.13, 0], [0.13, 1.2], [0.085, 1.3], [0.06, 8.9]], 7, '#8c9295', zinc).rod([0, 8.4, 0], [-1.9, 9, 0], 0.04, 5, '#8c9295', zinc).box(-2.15, 8.93, 0, 0.75, 0.1, 0.28, '#6a7073', zinc).box(-2.15, 8.905, 0, 0.6, 0.03, 0.22, '#ffd9a0', { emit: -9, skip: 't' });
      const c = Math.cos(h), sn = Math.sin(h); lamps.push({ x: x - c * 2.15, y: y + 8.8, z: z + sn * 2.15, r: 1.9, col: [1, 0.72, 0.4], pow: 1 }); pools.push({ x: x - c * 3, y: y + 0, z: z + sn * 3, r: 9.5, s, lat: on }); if (!y0) colliders.add(x, z, 0.14, 0.14, h, 'barrier');
  }
  for (const p of poles) { for (let k = 0, t; k < 3 && (t = posts.find(t => t.dir === p.side && t.side === p.side && (d => d > 0.3 && d < 15)(roads.wrapD(t.s, p.s) * p.side))); k++) p.s = t.s + p.side * 1.3; lamp(p.s, p.side); }      // знак, якому місця не вибирати, – перед стовпом, а не за ним

  // ── переходи, стоп-лінії, світлофори ──
  const band = (f, s0, s1, l0, l1) => decals.add([0, 1, 2, 3].map(i => f(i === 1 || i === 2 ? s1 : s0, i > 1 ? l1 : l0))), ringP = (s, l) => { const p = roads.at(s, l, q); return [p.x, p.y, p.z]; };
  const zebra = (f, s) => { for (let l = -3.9; l < 3.8; l += 1) band(f, s - 2, s + 2, l, l + 0.5); };
  const head = (x, y, z, h, id, cross) => { const b = props.at(x, z); b.push(x, y, z, h).cyl(0, -0.3, 0, 0.07, 5.1, 8, '#7f8588', zinc).box(0, 3.72, 0.06, 0.92, 1.3, 0.02, '#eeeeea', { rough: 0.6, skip: '' }).box(0, 3.85, 0.16, 0.34, 1.04, 0.2, '#16181a', { rough: 0.5, skip: '' }); for (let k = 0; k < 3; k++) b.box(0, 4.7 - k * 0.32, 0.36, 0.3, 0.02, 0.24, '#16181a', { rough: 0.5, skip: '' }); b.pop(); for (let k = 0; k < 3; k++) heads.push({ id, cross, k, x: x + Math.sin(h) * 0.27, y: y + 4.6 - k * 0.32, z: z + Math.cos(h) * 0.27, h }); colliders.add(x, z, 0.12, 0.12, h, 'barrier'); };
  for (const c of roads.controls) {
    if (c.hub) continue; if (c.kind === 'crosswalk') { zebra(ringP, c.s); continue; } if (c.kind !== 'light') continue;
    for (const dir of [1, -1]) { const st = c.s - dir * c.half; zebra(ringP, c.s - dir * 22.2); band(ringP, st - 0.2, st + 0.2, Math.min(dir * 0.12, dir * 3.66), Math.max(dir * 0.12, dir * 3.66)); for (const [s, l] of [[st + dir * 1.2, 7], [c.s + dir * 21, -7]]) { on(s, dir * l); head(o.x, terrain.heightAt(o.x, o.z), o.z, dir > 0 ? o.h : o.h + Math.PI, c.id, false); } }
    for (const f of roads.branches.filter(b => b.id === c.id)) { const P = (b, u) => { const w = f.world(u, b); return [w.x, f.at(b), w.z]; }; zebra(P, 22.2); band(P, 25.8, 26.2, -3.66, -0.12); const w = f.world(-7, 25); head(w.x, terrain.heightAt(w.x, w.z), w.z, f.heading + Math.PI, c.id, true); }
  }
  buildMedian(ctx, { sign, stand });
  furnishJunctions(ctx, { sign, spot, stand, head, lampAt, legCity });
  for (const f of roads.branches) if (!f.light && !f.hub) { const P = (b, u) => { const w = f.world(u, b); return [w.x, f.at(b), w.z]; }; for (let u = -3.6; u < -0.4; u += 0.75) band(P, 5.9, 6.3, u, u + 0.45); }     // 1.13 – поступитися дорогою

  // ── стовпи зв'язку вздовж дороги: траверса з чотирма білими ізоляторами, крок 38 м ──
  const front = roads.map.places.filter(p => p.at && p.bare).map(p => ({ ...roads.nearestRing(...p.at, 60) })).filter(q => q.lat < 0);   // стели зліва від осі: стовп не має стояти перед написом
  let prev = null; for (let s = 6; s < L; s += 38) {
    const f = inTown(s), lat = f ? -10.6 : -12.2 - roads.widen(s), center = avenueAt(roads, s) || roads.zones.some(z => z.centre && Math.abs(roads.wrapD(s, z.s)) < z.half); if (center || sideAt(s, 24, -1) || front.some(q => { const d = roads.wrapD(s, q.s); return d > -8 && d < 62; }) || roads.bridgeAt(s) || roads.bridgeAt(s + 20) || roads.bridgeAt(s - 20) || roads.exits.some(t => t.side < 0 && Math.abs(roads.wrapD(t.s + 2.2 * t.k, s)) < 2.6)) { if (center || roads.bridgeAt(s)) prev = null; continue; }
    on(s, lat); const x = o.x, z = o.z, h = o.h, y = terrain.heightAt(x, z), b = props.at(x, z), wd = { tex: T.wood, rough: 0.95, scale: 1.2 }; b.push(x, y, z, h);
    b.lathe(0, -0.5, 0, [[0.14, 0], [0.09, 8.2]], 7, '#6b5a4a', wd).box(0, -0.4, 0.14, 0.2, 1.9, 0.14, '#9b9c98', conc).box(0, 7.25, 0, 1.7, 0.09, 0.09, '#5e4e40', wd); const pts = [];
    for (const X of [-0.75, -0.35, 0.35, 0.75]) { b.lathe(X, 7.34, 0, [[0.02, 0], [0.045, 0.05], [0.03, 0.11], [0, 0.13]], 6, '#e9ece8', { rough: 0.2 }); pts.push([x + Math.cos(h) * X, y + 7.44, z - Math.sin(h) * X]); } b.pop(); colliders.add(x, z, 0.16, 0.16, h, 'barrier');
    if (prev && s - prev.s < 130) pts.forEach((p, i) => wires.span(prev.pts[i], p, 0.55 * ((s - prev.s) / 38) ** 1.4)); prev = { s, pts };
  }

  /** 1.33 «Діти» перед школою (де вона – знає flags.js): по одному знаку на напрямок, за 50–100 м, якнайдалі від сусідніх. Не лишається й 25 м до сусіднього або між знаком і школою перехрестя – знака немає */
  const nearSchool = s => { for (const dir of [1, -1]) { let best = null; for (let d = 50; d <= 100; d += 5) { const p = s - dir * d; if (nearBranch(p, 14) || roads.bridgeAt(p) || shaded(p, dir) || roads.hubs.some(h => { const k = roads.wrapD(s, h.s) * dir; return k > 0 && k < d; })) continue; const m = Math.min(...posts.filter(t => t.dir === dir && t.side === dir).map(t => Math.abs(roads.wrapD(p, t.s)))); if (m >= 25 && (!best || m > best.m)) best = { p, m }; } if (best) sign(best.p, dir, [[F.kids()]]); } };
  return { rails, kms, nearSchool, posts };
}
