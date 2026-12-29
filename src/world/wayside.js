// Придорожній реквізит рою (landmarks/roadside.js): де стоїть і як малюється. Кожен вид – дві інстансні сітки: hi поблизу, lo вдалині.
// Побілка стовбурів – у шейдері дерев (trees.js): окрема модель whitewashed_trunk – це пеньок без крони, тож її не ставимо.
import * as THREE from 'three';
import { buildProp } from './landmarks/roadside.js';
import * as mosaic from './landmarks/mosaic_stop.js';
import * as petrykivka from './landmarks/petrykivka_stop.js';
import * as petrykivkaB from './landmarks/petrykivka_stop_b.js';
import { mark, since } from './knock.js';
import { lin } from './build.js';
import { buildFence, FENCE } from './fence.js';
import { CROP } from './fields.js';
import { hash2 } from './noise.js';
import { T } from './surfaces.js';

/** Від'ємна вісь Z моделі дивиться туди ж, куди «вперед» курсу h */
const turn = (h, x, y, z) => { const c = Math.cos(h), s = Math.sin(h); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1]; };
const RANGE = { low: [40, 320], medium: [85, 620], high: [170, 1100] }, SCALE = { stela_region: 3, stork_pole: 1.6, haystack: 1.3, barrier_4m: 0.7, km_post: 0.6 };

/** Зупинки: місце на карті (id) → моделі, що чергуються. Розписаний торець моделі – з боку −X, тобто назустріч тому, хто під'їжджає */
export const STOPS = { stop_mosaic: [mosaic], stop_petrykivka: [petrykivka, petrykivkaB] };
const MODEL = Object.fromEntries(Object.values(STOPS).flat().map(m => [m.INFO.id, m]));

/** Розставити реквізит: повертає списки матриць за видом; доповнює знаки, перешкоди, ліхтарі й зайняті місця */
export function placeWayside({ roads, terrain, land, colliders, signs, atlas, props, lamps, rails, kms, fences = [], knock }, taken, garden = []) {
  const { shore } = roads.rivers, { field } = roads.fields;
  const at = new Map(), o = {}, F = atlas.face, put = (id, m) => (at.get(id) ?? at.set(id, []).get(id)).push(m), conc = { tex: T.concrete, rough: 0.95, scale: 3 }, zinc = { tex: 0, rough: 0.42, metal: 0.75 };
  const open = (x, z, r) => { if (shore(x, z) < r + 5 || roads.hubGap(x, z) < r + 5 || land.held(x, z, r + 4)) return false; for (const t of taken) if ((t.x - x) ** 2 + (t.z - z) ** 2 < (t.r + r) ** 2) return false; for (const f of roads.branches) { const { u, b } = roads.local(f, x, z); if (b > -5 && b < f.len + (f.yard ? 85 : 5) && Math.abs(u) < (f.yard && b > f.len - 6 ? 75 : 14)) return false; } return true; };
  const low = (x, z, r) => Math.min(terrain.heightAt(x, z), terrain.heightAt(x + r, z), terrain.heightAt(x - r, z), terrain.heightAt(x, z + r), terrain.heightAt(x, z - r));

  const turnOf = {}; for (const w of roads.wayside) { let kind = w.id;
    roads.at(w.s, w.side * w.lat, o); let x = o.x, z = o.z, h = o.h + w.side * Math.PI / 2, y = o.y; const b = props.at(x, z), road = w.side > 0 ? o.h : o.h + Math.PI, c = Math.cos(road), s = Math.sin(road);   // road – курс тих, хто їде цим боком
    if (w.id.startsWith('stop_')) {
      y += roads.paveY; b.push(x, y, z, h); const m = STOPS[w.id][(turnOf[w.id] = (turnOf[w.id] ?? -1) + 1) % STOPS[w.id].length], [L, D] = m.INFO.footprint; kind = m.INFO.id; b.box(0, -0.75, 0, L - 0.3, 0.61, D - 0.3, '#b3b0a8', conc).pop(); const C = Math.cos(h), S = Math.sin(h); for (const q of m.solids()) colliders.add(x + C * q.x + S * q.z, z - S * q.x + C * q.z, q.hw, q.hl, h + q.a, 'building');
      lamps.push({ x, y: y + 2.35, z, r: 0.9, col: [1, 0.8, 0.55], pow: 0.4 }); const u = L / 2 + 0.75, v = -1.9, px = x + c * v + s * -u, pz = z - s * v + c * -u;   // знак 5.45 – перед павільйоном, ближче до дороги
      const from = mark(b, signs); b.cyl(px, o.y, pz, 0.035, 2.7, 5, '#a9adb0', zinc); signs.add(F.bus(), px + s * 0.06, o.y + 2.35, pz + c * 0.06, road, 0.6); knock?.add({ kind: 'sign', x: px, y: o.y, z: pz, h: road, H: 2.7, flat: true }, since(from));
    } else if (w.id === 'stela_region') {
      h = o.h + w.side * (Math.PI / 2 + 0.6); y = Math.max(...[-7, 0, 7].map(k => terrain.heightAt(x + Math.cos(h) * k, z - Math.sin(h) * k))) + 0.05;   // трохи повернута назустріч потоку
      b.push(x, y, z, h).box(0, -1.6, 0, 15.9, 1.62, 2.2, '#a19e97', conc).pop(); colliders.add(x, z, 7.8, 0.9, h, 'building');
      const n = 1.35, f = -0.475; signs.add(F.label(w.label, '#f2f2f0', '#1b4f9c'), x + Math.cos(h) * n + Math.sin(h) * f, y + 3.3, z - Math.sin(h) * n + Math.cos(h) * f, h + Math.PI, 9.2);
    } else if (w.id === 'stall_melons') { y = terrain.heightAt(x, z) - 0.02; colliders.add(x, z, 1.7, 1, h, 'building'); }
    else { h += (hash2(w.s | 0, 3, 5) - 0.5) * 1.2; y = low(x, z, 0.5) - 0.03; colliders.add(x, z, w.id === 'well_crane' ? 2 : 0.2, w.id === 'well_crane' ? 0.8 : 0.2, h, 'barrier'); }
    w.x = x; w.y = y; w.z = z; put(kind, turn(h, x, y, z));
  }
  for (const k of kms) put('km_post', turn(k.h, k.x, k.y, k.z));
  for (const q of fences) { const m = turn(q.h, q.x, q.y, q.z); m[0] *= q.k; m[2] *= q.k; m.tint = lin(FENCE[q.tint]); put('fence', m); }
  // секція відбійника між двома точками: вісь X – уздовж хорди, стояки лишаються прямовисними
  for (const r of rails) { const [ax, ay, az, bx, by, bz] = r.side > 0 ? [r.ax, r.ay, r.az, r.bx, r.by, r.bz] : [r.bx, r.by, r.bz, r.ax, r.ay, r.az], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); put('barrier_4m', [dx / 4, (by - ay) / 4, dz / 4, 0, 0, 1, 0, 0, -dz / l, 0, dx / l, 0, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, 1]); }
  // копиці на стерні обабіч дороги
  const f = {}; for (let s = 20, k = 0; s < roads.L; s += 23, k++) for (const side of [1, -1]) {
    if (hash2(k, side, 91) > 0.62) continue; roads.at(s, side * (19 + 120 * hash2(k, side, 92) ** 1.5), o); const { x, z } = o; field(x, z, f);
    if (f.type !== CROP.stubble || f.edge < 9 || land.settled(x, z) > 0.2 || land.forest(x, z) > 0.1 || land.wood(x, z, 0) > 0.2 || land.onHill(x, z) || roads.nearestRing(x, z, 60)?.dist < 17 || !open(x, z, 2.5)) continue;
    const h = hash2(k, side, 93) * 6.283; taken.push({ x, z, r: 2.5 }); colliders.add(x, z, 1.6, 0.7, h, 'barrier'); put('haystack', turn(h, x, low(x, z, 1) - 0.04, z));
  }
  // дерева навколо споруд: кільце за майданчиком, з боку фасаду – просвіт
  for (const p of roads.map.places) if (p.at && !p.square && !p.own && !p.bare) {
    const fx = p.face[0] - p.at[0], fz = p.face[1] - p.at[1], l = Math.hypot(fx, fz), n = Math.round((p.r + (p.w ?? 0)) / 2.4);
    for (let i = 0; i < n; i++) { const a = (i + 0.7 * hash2(i, p.r, 95)) / n * 6.283, R = p.r + (p.w ?? 0) + 9 + 16 * hash2(i, p.r, 96), dx = Math.cos(a), dz = Math.sin(a), x = p.at[0] + dx * R, z = p.at[1] + dz * R; if ((dx * fx + dz * fz) / l > 0.55 || shore(x, z) < 7 || roads.nearestRing(x, z, 40)?.dist < 22 || roads.sides.some(f => { const { u, b } = roads.local(f, x, z); return b > 0 && b < f.len + 8 && Math.abs(u) < 11 || roads.lotEdge(f, u, b) < 3; })) continue; const k = hash2(i, p.r, 97); garden.push([x, z, k < 0.5 ? 1 : k < 0.75 ? 2 : 3, 0.55 + 0.4 * hash2(i, p.r, 98)]); }
  }
  return at;
}

/** Інстансні сітки реквізиту. update(focus) перекладає найближчі екземпляри в hi, дальші – в lo; пам'яті в кадрі не виділяє */
export function createWayside({ at, material, root, quality }) {
  const kinds = [], count = {}, [D0, D1] = RANGE[quality.id] ?? RANGE.medium;
  for (const [id, list] of at) {
    const tint = list[0].tint ? new Float32Array(list.flatMap(m => m.tint)) : null, k = SCALE[id] ?? 1, src = new Float32Array(list.flat()), n = list.length, mesh = d => { const m = new THREE.InstancedMesh(id === 'fence' ? buildFence(d) : MODEL[id] ? MODEL[id].build(d) : buildProp(id, d, 1), material, n); m.count = 0; m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = d === 'hi'; m.name = id + ':' + d; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (tint) (m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)).setUsage(THREE.DynamicDrawUsage); root.add(m); return m; };
    kinds.push({ id, src, n, tint, hi: mesh('hi'), lo: mesh('lo'), d0: (D0 * k) ** 2, d1: (D1 * k) ** 2 }); count[id] = n;
  }
  let fx = 1e9, fz = 1e9;
  return { count, /** Замінити матрицю екземпляра (упав чи знову стоїть) */ set(id, i, m) { const k = kinds.find(q => q.id === id); if (k) { k.src.set(m, i * 16); fx = 1e9; } }, get(id, i) { return kinds.find(q => q.id === id)?.src.slice(i * 16, i * 16 + 16); }, update(f) {
    if ((f.x - fx) ** 2 + (f.z - fz) ** 2 < 64) return; fx = f.x; fz = f.z;
    for (let q = 0; q < kinds.length; q++) {
      const k = kinds[q], A = k.hi.instanceMatrix.array, B = k.lo.instanceMatrix.array, S = k.src, C = k.tint; let a = 0, b = 0;
      for (let i = 0; i < k.n; i++) { const p = i * 16, d = (S[p + 12] - fx) ** 2 + (S[p + 14] - fz) ** 2; if (d > k.d1) continue; if (C) { const t = (d < k.d0 ? k.hi : k.lo).instanceColor.array, e = 3 * (d < k.d0 ? a : b); for (let j = 0; j < 3; j++) t[e + j] = C[i * 3 + j]; } if (d < k.d0) { for (let j = 0; j < 16; j++) A[a * 16 + j] = S[p + j]; a++; } else { for (let j = 0; j < 16; j++) B[b * 16 + j] = S[p + j]; b++; } }
      k.hi.count = a; k.lo.count = b; k.hi.visible = a > 0; k.lo.visible = b > 0; k.hi.instanceMatrix.needsUpdate = k.lo.instanceMatrix.needsUpdate = true; if (C) k.hi.instanceColor.needsUpdate = k.lo.instanceColor.needsUpdate = true;
    }
  } };
}
