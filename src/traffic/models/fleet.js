// Парк машин у кадрі: набори InstancedMesh, рівні деталізації, колеса, тіні. Кадр: begin(x, z) → add(…) на кожну машину → end().
// high: зблизька near (лак + решта + скло), далі злите тіло hi; тінь кидає окремий замкнений силует, видимий лише карті тіней. medium: зблизька hi із прозорим склом, далі lo. low: lo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SIZE, VEHICLES, buildShadow, buildVehicle, buildWheel, wheelsFor, WHEEL_R } from '../vehicles.js';
import { createVehicleMaterials } from './materials.js';
import { pack } from '../dents.js';

export const NEAR_IN = 43, NEAR_OUT = 48, MID_IN = 60, MID_OUT = 70, WHEEL_FAR = 130;
const REACH = { medium: [MID_IN, MID_OUT], high: [NEAR_IN, NEAR_OUT] };
/** Чи малювати машину ближчим рівнем (high – near, medium – hi). was – чи був він попереднього кадру: між порогами рівень не змінюється, тож машина на межі не блимає.
 *  dented – бита машина на medium лишається hi на будь-якій відстані: у lo замало вершин, і глибока вм'ятина відкриває чорну середину */
export const isNear = (id, d, was, dented = false) => { const r = REACH[id]; return !!r && (d < r[was ? 1 : 0] || dented && id === 'medium'); };
/** Злити лак, решту й (за потреби) непрозоре скло в одну геометрію. Лак позначено surf.x ≥ 0 */
export function mergeBody({ paint, rest, glass }, solidGlass) {
  const F = (g, n, k, fill) => { if (!g.attributes[n]) g.setAttribute(n, new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * k).map((_, i) => fill[i % k]), k)); return g; }, parts = [F(F(paint.clone(), 'rm', 2, [0.27, 0.2]), 'uv', 2, [0.98, 0.02]), F(rest.clone(), 'surf', 2, [-1, 0])];
  if (glass && solidGlass) { const g = glass.clone(), c = g.attributes.color; for (let i = 0; i < c.count; i++) { const a = c.getW(i), dark = a > 0.4; c.setXYZW(i, dark ? c.getX(i) * a + 0.006 : 0.3, dark ? c.getY(i) * a + 0.008 : 0.3, dark ? c.getZ(i) * a + 0.009 : 0.3, 1); } g.attributes.rm.array.forEach((_, i, a) => { a[i] = i & 1 ? 0 : 0.04; }); parts.push(F(g, 'surf', 2, [-1, 0])); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(c.count * 2).map((_, i) => (i & 1 ? 0.02 : 0.98)), 2)); }
  const g = mergeGeometries(parts); for (const p of parts) p.dispose(); return g;
}

/** Маячки: [обертів за секунду, фаза 0…1 → дробова частина aId]. Бурштиновий – короткий спалах; у патрульного два спокійні по черзі: до 0,48 – синій, від 0,5 – червоний (materials.js) */
const AMBER = [1.8, b => 0.98 * Math.max(0, Math.cos(b * Math.PI * 2)) ** 4], BEACON = { tractor: AMBER, combine: AMBER, police: [0.8, b => (b < 0.5 ? 0 : 0.5) + 0.48 * Math.sin(b * Math.PI * 2) ** 2] };
/** Зблизька лак і решта – одним викликом; лак із написом потребує атласу, а він є лише в цьому матеріалі */
const WHOLE = new Set(['tractor', 'police']);

export function createFleet({ quality, count, root }) {
  const high = quality.id === 'high', low = quality.id === 'low', M = createVehicleMaterials(quality), sets = {}, meshes = [], geos = [], wheels = {};
  const mk = (geo, mat, n, { color = false, lamp = false, dent = false } = {}) => {
    const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = quality.shadows && mat !== M.glass && mat !== M.blob; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (color) { im.setColorAt(0, new THREE.Color(1, 1, 1)); im.instanceColor.setUsage(THREE.DynamicDrawUsage); }
    if (lamp) for (const [k, s] of [['aL', 4], ['aId', 1]]) geo.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage)); if (dent) for (const k of ['dA', 'dB']) geo.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); root.add(im); meshes.push(im); geos.push(geo); return im;
  };
  const caster = (geo, n) => {   // невидимий у кадрі: має примірники, лише поки малюється карта тіней
    const im = mk(geo, M.shadow, n); im.castShadow = true; im.receiveShadow = false; im.userData.d = new Float32Array(n); im.userData.n = 0; im.userData.late = 1e9; geo.computeBoundingSphere(); const R = geo.boundingSphere.center.length() + geo.boundingSphere.radius + 0.5;
    // medium: карта сягає лише 62 м від свого центра, а машини стоять до 300 м – хвіст списку, що не торкається карти, не малюємо (кадр той самий піксель у піксель)
    const inMap = (i, sc) => { P.fromArray(im.instanceMatrix.array, i * 16 + 12).applyMatrix4(sc.matrixWorldInverse); return P.x > sc.left - R && P.x < sc.right + R && P.y > sc.bottom - R && P.y < sc.top + R; };
    im.onBeforeShadow = (r, o, cam, sc) => { const u = im.userData; if (!high) { let k = u.n; while (k > 0 && !inMap(k - 1, sc)) k--; im.count = k; return; } const reach = (sc.right - sc.left) * 0.75 + 12; let k = 0; while (k < u.n && u.d[k] < reach) k++; if (u.late < u.n && u.d[u.late] < reach) k = u.n; im.count = k; }; im.onAfterShadow = () => { im.count = 0; }; if (geo.attributes.aKind) im.customDepthMaterial = M.pair; return im;
  };
  // тінь трактора їде в наборі фури: окремий набір коштував би ще по виклику на кожну карту тіней заради однієї машини
  const pairShadow = () => { const g = ['truck', 'tractor'].map((k, i) => { const q = buildShadow(k); return q.setAttribute('kindV', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count).fill(i), 1)); }), m = mergeGeometries(g); for (const q of g) q.dispose(); m.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage)); return m; };
  for (const kind of VEHICLES) {
    const S = sets[kind] = { n: 0, list: [], nearN: 0, farN: 0 }, g = buildVehicle(kind, high ? 'hi' : 'lo');
    if (high) { const q = buildVehicle(kind, 'near'); if (WHOLE.has(kind)) { S.near = [mk(mergeBody({ paint: q.paint, rest: q.rest }, false), M.whole, count, { color: true, lamp: true, dent: true }), mk(q.glass, M.glass, count, { dent: true })]; S.lit = S.near[0]; q.paint.dispose(); q.rest.dispose(); } else { S.near = [mk(q.paint, M.paint, count, { color: true, dent: true }), mk(q.rest, M.rest, count, { lamp: true, dent: true }), mk(q.glass, M.glass, count, { dent: true })]; S.lit = S.near[1]; } }
    else if (!low) { const q = buildVehicle(kind, 'hi'); S.near = [mk(mergeBody(q, false), M.body, count, { color: true, lamp: true, dent: true })]; if (q.glass) S.near.push(mk(q.glass, M.glass, count, { dent: true })); S.lit = S.near[0]; q.paint.dispose(); q.rest.dispose(); }
    S.far = mk(mergeBody(g, high), M.body, count, { color: true, lamp: true, dent: true });
    if (quality.shadows) { if (kind === 'tractor') S.cast = sets.truck.cast; else S.cast = caster(kind === 'truck' ? pairShadow() : buildShadow(kind), count); } g.paint.dispose(); g.rest.dispose(); g.glass?.dispose();
    S.wheels = wheelsFor(kind); S.beacon = BEACON[kind];
  }
  const maxW = t => count * Math.max(...VEHICLES.map(k => wheelsFor(k).filter(w => w.type === t).length));
  for (const t in WHEEL_R) { const n = maxW(t); if (!n) continue; wheels[t] = { near: low ? null : mk(buildWheel(t, high ? 'near' : 'hi'), M.wheel, n), far: mk(buildWheel(t, high ? 'hi' : 'lo'), M.wheel, n), nn: 0, fn: 0 }; }
  const blob = mk(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), M.blob, count); blob.renderOrder = -1;
  // стан машини між кадрами: рівень, оберт коліс, поворот, нахил кузова
  const mem = new Map(), pool = [], A = new THREE.Matrix4(), B = new THREE.Matrix4(), W = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), SC = new THREE.Vector3(); let used = 0, cx = 0, cz = 0;
  const byD = (a, b) => a.d - b.d;
  function putWheels(S, e, near) {
    for (let i = 0; i < S.wheels.length; i++) { const w = S.wheels[i], set = wheels[w.type], k = w.r / WHEEL_R[w.type]; E.set(w.m > 0 ? -e.m.spin / w.r : e.m.spin / w.r, e.m.steer * (w.steer ?? (w.front ? 1 : 0)) + (w.m > 0 ? 0 : Math.PI), 0); W.compose(P.set(w.x, w.y, w.z), Q.setFromEuler(E), SC.set((w.w ?? 1) * k, k, k)); W.premultiply(e.base); if (near) set.near.setMatrixAt(set.nn++, W); else set.far.setMatrixAt(set.fn++, W); }
  }
  /** Вм'ятини примірника k. Цілі машини нічого не коштують: масиви чіпаємо, лише поки є хоч одна бита */
  function putDents(im, k, dents) { const g = im.geometry.attributes; if (!g.dA || !dents?.length) return; pack(dents[0], g.dA.array, k * 4); pack(dents[1], g.dB.array, k * 4); im.userData.dented = im.userData.touch = true; }
  const wipe = im => { const u = im.userData; if (!u.dented) return; im.geometry.attributes.dA.array.fill(0); im.geometry.attributes.dB.array.fill(0); u.dented = false; u.touch = true; };
  return {
    materials: M, sets, wheels, meshes,
    /** x, z – звідки дивиться гравець; wet – 0…1 */
    begin(x, z, wet = 0) { for (const im of meshes) wipe(im); cx = x; cz = z; used = 0; M.U.wet.value = wet; for (const k in sets) sets[k].list.length = 0; for (const k in wheels) wheels[k].nn = wheels[k].fn = 0; },
    /** c: { id, x, y, z, heading, pitch, v, acc }; color – THREE.Color; lamps – [фари, стоп, лівий, правий] */
    add(kind, c, color, l0, l1, l2, l3, dt) {
      const e = pool[used] ??= { m: null, d: 0, near: false, base: new THREE.Matrix4(), body: new THREE.Matrix4(), color: null, L: [0, 0, 0, 0], id: 0, dents: null }; used++;
      let m = mem.get(c.id); if (!m) mem.set(c.id, m = { near: false, spin: 0, steer: 0, dive: 0, beat: 0, h: c.heading, x: c.x, z: c.z }); const S = sets[kind];
      const jump = (c.x - m.x) ** 2 + (c.z - m.z) ** 2 > 25; let dh = c.heading - m.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); if (jump) { m.steer = m.dive = 0; } else if (dt > 0) { const f = Math.min(1, dt * 6); if (c.v > 1 && !c.body) m.steer += (THREE.MathUtils.clamp(Math.atan(dh / (c.v * dt) * 2.8), -0.5, 0.5) - m.steer) * f; m.dive += (THREE.MathUtils.clamp(-(c.acc ?? 0) * 0.0032, -0.012, 0.018) - m.dive) * Math.min(1, dt * 5); }
      m.h = c.heading; m.x = c.x; m.z = c.z; m.spin = (m.spin + c.v * dt) % (Math.PI * 2 * 0.318 * 500);
      m.beat = S.beacon && c.v > 0.3 ? (m.beat + dt * S.beacon[0]) % 1 : 0; e.m = m; e.id = c.id + (S.beacon && c.v > 0.3 ? S.beacon[1](m.beat) : 0);   // маячок, поки машина їде
      e.dents = c.dents ?? null; e.color = color; e.L[0] = l0; e.L[1] = l1; e.L[2] = l2; e.L[3] = l3; e.d = Math.hypot(c.x - cx, c.z - cz); m.near = isNear(quality.id, e.d, m.near, !!c.dents?.length);
      E.set(c.pitch, c.heading, c.roll ?? 0); e.base.compose(P.set(c.x, c.y, c.z), Q.setFromEuler(E), ONE); E.set(-m.dive * (S.dive ?? 1), 0, 0); B.compose(P.set(0, 0, 0), Q.setFromEuler(E), ONE); e.body.multiplyMatrices(e.base, B); S.list.push(e);
    },
    end() {
      let b = 0;
      for (const kind in sets) {
        const S = sets[kind]; S.list.sort(byD); let n = 0, f = 0, i = kind === 'tractor' && S.cast ? S.cast.userData.n : 0; const i0 = i, pair = S.cast?.geometry.attributes.aKind;
        for (const e of S.list) {
          const near = e.m.near, set = near ? S.near : S.far, k = near ? n++ : f++, im = near ? S.near[0] : S.far, lampG = (near ? S.lit : S.far).geometry;
          if (near) for (const m of S.near) m.setMatrixAt(k, e.body); else S.far.setMatrixAt(k, e.body);
          if (near) for (const m of S.near) putDents(m, k, e.dents); else putDents(S.far, k, e.dents);
          im.setColorAt(k, e.color); lampG.attributes.aL.setXYZW(k, e.L[0], e.L[1], e.L[2], e.L[3]); lampG.attributes.aId.setX(k, e.id);
          if (S.cast) { S.cast.setMatrixAt(i, e.body); S.cast.userData.d[i] = e.d; pair?.setX(i, kind === 'tractor' ? 1 : 0); } i++;
          if (e.d < WHEEL_FAR || !high) putWheels(S, e, near); else putWheels(S, e, false);
          if (e.d < 160) { const s = SIZE[kind]; A.makeScale(s[1] + 0.75, 1, s[0] + 0.7); A.setPosition(0, 0.018, 0); W.multiplyMatrices(e.base, A); blob.setMatrixAt(b++, W); }
        }
        const upd = (im, c) => { const u = im.userData; im.count = c; if (u.touch) { im.geometry.attributes.dA.needsUpdate = im.geometry.attributes.dB.needsUpdate = true; u.touch = false; } if (!c) return; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; const g = im.geometry.attributes; if (g.aL) g.aL.needsUpdate = g.aId.needsUpdate = true; };
        if (S.near) for (const im of S.near) upd(im, n); upd(S.far, f); if (S.cast) { if (pair) { pair.needsUpdate = true; S.cast.userData.late = kind === 'tractor' && i > i0 ? i0 : 1e9; } S.cast.userData.n = i; S.cast.instanceMatrix.needsUpdate = i > 0; }
      }
      for (const k in wheels) { const w = wheels[k]; if (w.near) { w.near.count = w.nn; w.near.instanceMatrix.needsUpdate = w.nn > 0; } w.far.count = w.fn; w.far.instanceMatrix.needsUpdate = w.fn > 0; }
      blob.count = b; blob.instanceMatrix.needsUpdate = b > 0;
    },
    dispose() { for (const m of meshes) { root.remove(m); m.dispose(); } for (const g of new Set(geos)) g.dispose(); M.dispose(); mem.clear(); }
  };
}
