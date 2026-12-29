// Вантаж у кузові: прутки, рулони штаби, швелери, сляби, штаби, поковки, шестерні, ящики. Прутків, рулонів і швелерів стільки, скільки важить вантаж; решта – за count. Повтори – InstancedMesh.
import * as THREE from 'three';
import { DIM, MASS } from '../config.js';
import { Kit, snowy, rng, AGE } from './kit.js';
import { BAR, BED, barLoad, hull, rims } from './bars.js';
import { COIL, PLATE, coilLoad, plateLoad, profileLoad } from './strip.js';

const STRAP = 0xd9761a, GUARD = 0x2f5f94, RUBBER = 0x17181a, WIRE = 0x4a4642, EDGE = 1.2;
const F = DIM.tr.floorY, clampI = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
function gearGeometry(hi) {
  const z = 24, r0 = 0.2, r1 = 0.235, s = new THREE.Shape(), p = 2 * Math.PI / z; for (let i = 0; i < z; i++) for (const [a, r] of [[-0.27, r0], [-0.13, r1], [0.13, r1], [0.27, r0]]) { const t = (i + a) * p, x = Math.cos(t) * r, y = Math.sin(t) * r; i || a !== -0.27 ? s.lineTo(x, y) : s.moveTo(x, y); } s.closePath();
  const h = new THREE.Path(); h.absarc(0, 0, 0.06, 0, Math.PI * 2, true); s.holes.push(h); const k = new Kit(); k.add('m', new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: hi, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1, curveSegments: 10 }).rotateX(-Math.PI / 2), 0x9a9ea2); k.cyl('m', 0x85898d, 0.1, 0.11, 'y', 0, 0.04, 0, { seg: 18, open: true }); return k.geometry('m');
}
function forgingGeometry() { return new THREE.LatheGeometry([[0, 0], [0.21, 0], [0.215, 0.012], [0.21, 0.055], [0.13, 0.075], [0.115, 0.15], [0.105, 0.162], [0.06, 0.165], [0.055, 0.12], [0, 0.12]].map(p => new THREE.Vector2(...p)), 22); }
function palletKit() { const k = new Kit(); for (let i = 0; i < 6; i++) k.box('w', 0xd8c09a, 0.12, 0.022, 0.8, -0.5 + i * 0.2, 0.133, 0); for (const x of [-0.5, 0, 0.5]) { k.box('w', 0xc4aa82, 0.12, 0.1, 0.78, x, 0.061, 0); } return k.geometry('w'); }

/** Рулон: торці з витками, зовнішній виток, вічко. Вісь – x, центр – у нулі. */
function coilGeometry(r, w, seg) {
  const k = new Kit(); for (const s of [-1, 1]) { const g = new THREE.RingGeometry(COIL.bore, r, seg, 1), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - COIL.bore) / (r - COIL.bore), 0.5); k.add('m', g.rotateY(s * Math.PI / 2), 0xffffff, { at: [s * w / 2, 0, 0], uv: 'keep' }); }
  const flat = (g, c) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.5, 0.5); k.add('m', g.rotateZ(Math.PI / 2), c, { uv: 'keep' }); }; flat(new THREE.CylinderGeometry(r, r, w, seg, 1, true), 0xffffff);
  const b = new THREE.CylinderGeometry(COIL.bore, COIL.bore, w, seg, 1, true), ix = b.index.array; for (let i = 0; i < ix.length; i += 3) { const a = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = a; } const n = b.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); flat(b, 0x8c8c8c); return k.geometry('m');
}
/** Витки на торці: тонкі світлі й темні кільця, де-не-де виток виступає. Без canvas, щоб працювало й у тестах. */
function layers() { const n = 256, d = new Uint8Array(n * 4), r = rng(29); for (let i = 0; i < n; i++) { const v = i % 2 ? 176 + r() * 60 : 96 + r() * 50, q = Math.min(255, v * (r() < 0.05 ? 0.55 : 1)); d.set([q, q, q * 1.01, 255], i * 4); } const t = new THREE.DataTexture(d, n, 1); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
/** Швелер полицями догори, центр перерізу – у нулі. full = false – лише торці (внутрішні штуки пакета). */
function channelGeometry({ h, b, s, len }, full) {
  const S2 = new THREE.Shape([[0, 0], [h, 0], [h, b], [h - s, b], [h - s, s], [s, s], [s, b], [0, b]].map(p => new THREE.Vector2(p[0] - h / 2, p[1] - b / 2))); if (full) return new THREE.ExtrudeGeometry(S2, { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2);
  const k = new Kit(); k.add('m', new THREE.ShapeGeometry(S2), 0xffffff, { at: [0, 0, len / 2] }); k.add('m', new THREE.ShapeGeometry(S2), 0xffffff, { at: [0, 0, -len / 2], rot: [0, Math.PI, 0] }); return k.geometry('m');
}

/** Послаблений ремінь: лівий край на гаку, правий відчепився. На місці лежить на вантажі, на ходу б'ється у фазі зі стуком. */
function createFlap(mat, parent, n) {
  const pos = new Float32Array((n + 1) * 6), col = new Float32Array((n + 1) * 6), idx = [], tint = new THREE.Color(STRAP).toArray(), g = new THREE.BufferGeometry(), TAIL = 2.3, HW = 0.035;
  for (let i = 0; i <= n; i++) { const c = i > n * 0.94 ? 0.12 : 1; for (let j = 0; j < 6; j++) col[i * 6 + j] = c * tint[j % 3]; if (i) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, mat); mesh.castShadow = true; mesh.frustumCulled = false; mesh.visible = false; parent.add(mesh);
  return {
    mesh,
    update({ zs, h, w }, speed, phase) {
      const z0 = zs[zs.length - 1], k = Math.min(1, Math.abs(speed) / 9), up = Math.hypot(1.2 - w, h), top = 1.2 * w, len = up + top + TAIL, ph = phase * 6.2832;
      for (let i = 0; i <= n; i++) {
        const d = len * i / n; let x, y, z = z0, a = 0;
        if (d < up) { const t = d / up; x = -1.2 + (1.2 - w) * t; y = h * t + 0.004; }
        else if (d < up + top) { x = -w + d - up; y = h + 0.012 + k * 0.07 * Math.abs(Math.sin(ph * 0.5 + d * 3)) * Math.sin(Math.PI * Math.min(1, (d - up) / top)); }
        else {
          const q = d - up - top, over = 0.8 * w; a = k * Math.min(1, q / 0.3);
          const rx = 0.2 * w + Math.min(q, over + 0.03), ry = q < over ? h + 0.012 : Math.max(0.03, h - (q - over));                 // лежить і звисає з краю
          const wx = 0.2 * w + q * 0.36 + 0.10 * q * Math.sin(ph * 0.5 - q * 3), wy = Math.max(h + 0.02, h + 0.05 + q * 0.26 + (0.05 + 0.15 * q) * Math.sin(ph - q * 4.2)), wz = q * 0.9;   // тріпоче за вітром
          x = rx + (wx - rx) * k; y = ry + (wy - ry) * k; z = z0 + wz * k;
        }
        const ax = a, az = 1 - a * 1.3, l = HW / Math.hypot(ax, az), o = i * 6;
        pos[o] = x - ax * l; pos[o + 1] = F + y; pos[o + 2] = z - az * l; pos[o + 3] = x + ax * l; pos[o + 4] = F + y; pos[o + 5] = z + az * l;
      }
      g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    }
  };
}

export function createCargo(mats, quality, parent) {
  const group = new THREE.Group(), hi = quality.id === 'high', res = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), C = new THREE.Color(); parent.add(group);
  const steel = new THREE.MeshStandardMaterial({ metalness: 0.75, roughness: 0.52 }), wood = new THREE.MeshStandardMaterial({ map: mats.wood.map, vertexColors: true, roughness: 0.88 }), strap = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  const turns = layers(), coil = new THREE.MeshStandardMaterial({ map: turns, vertexColors: true, metalness: 0.82, roughness: 0.36 });
  [steel, wood, strap, coil].forEach((m, i) => snowy(m, mats.U, 'cargo' + i, quality.id === 'low', [AGE.mill, AGE.wood, AGE.strap, AGE.coil][i]));
  Object.assign(mats.all, { cargoSteel: steel, cargoWood: wood, cargoStrap: strap, cargoCoil: coil });
  const inst = (g, mat, list, tint) => { const m = new THREE.InstancedMesh(g, mat, list.length), r = rng(list.length + 3); list.forEach((q, i) => { E.set(q[4] ?? 0, q[3] ?? 0, 0); M.compose(P.set(q[0], q[1], q[2]), Q.setFromEuler(E), S); m.setMatrixAt(i, M); if (tint) m.setColorAt(i, C.setHSL(tint[0] + r() * 0.03, tint[1] * (0.6 + r() * 0.8), tint[2] * (1 + (r() - 0.5) * (tint[3] ?? 1) * 0.5))); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); group.add(m); res.push(m); return m; };
  let spec = null, belts = null, loose = false; const flap = createFlap(strap, group, hi ? 34 : 16);
  const dropBelts = () => { if (belts) { belts.geometry.dispose(); group.remove(belts); belts = null; } };
  const clear = () => { for (const m of res) { m.geometry.dispose(); m.dispose?.(); group.remove(m); } res.length = 0; dropBelts(); spec = null; flap.mesh.visible = false; };
  /** Стрічка з коробочок уздовж ламаної [[x, y]…] у площині z: ремінь, кутник або дріт. off – відступ назовні (ламана йде зліва направо поверху). */
  const band = (k, key, color, pts, z, wide, thick, off = 0) => { for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy); if (l < 5e-4) continue; k.box(key, color, l + thick * 0.5, thick, wide, (ax + bx) / 2 - dy / l * off, F + (ay + by) / 2 + dx / l * off, z, { rot: [0, 0, Math.atan2(dy, dx)] }); } };
  /** Стрічка не паличка: вільні ділянки трохи провисають. free(i) – чи висить ділянка i в повітрі */
  const slack = (pts, free) => pts.flatMap((p, i) => { if (!i) return [p]; const a = pts[i - 1], l = Math.hypot(p[0] - a[0], p[1] - a[1]); if (l < 0.16 || !free(i)) return [p]; const n = quality.id === 'low' ? 3 : 7, d = Math.min(0.04, 0.045 * l); return Array.from({ length: n }, (_, j) => { const t = (j + 1) / n; return [a[0] + (p[0] - a[0]) * t, a[1] + (p[1] - a[1]) * t - 4 * t * (1 - t) * d]; }); });
  /** Шматок ламаної завдовжки по reach в обидва боки від вершини i. */
  const around = (pts, i, reach) => { const arm = s => { const out = []; let left = reach, a = pts[i]; for (let j = i + s; j >= 0 && j < pts.length && left > 0; j += s) { const b = pts[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.min(1, left / Math.max(1e-6, l)); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); left -= l; a = b; } return out; }; return [...arm(-1).reverse(), pts[i], ...arm(1)]; };
  /** Ремені поперек кузова над вантажем висотою h і пів-шириною w. path – ламана від борту до борту; без неї вантаж прямокутний. */
  const straps = (zs, h, w, path = [[-EDGE, 0], [-w, h], [w, h], [EDGE, 0]]) => { spec = zs.length ? { zs, h, w, path } : null; tie(); };
  /** Ремені й кутники під ними однією сіткою. Послаблений (останній) – окремо, він тріпоче; його кутники лишаються на вантажі. */
  const tie = () => {
    dropBelts(); flap.mesh.visible = loose && !!spec; if (!spec) return; const { zs, path } = spec, k = new Kit(), corner = s => path.reduce((m, p, i) => (i && i < path.length - 1 && s * p[0] + p[1] > s * path[m][0] + path[m][1] ? i : m), 1);
    const guards = [-1, 1].map(s => around(path, corner(s), 0.085)), n = path.length, hung = slack(path, i => i === 1 || i === n - 1) /* поверху стрічка лежить на вантажі */, side = [path[0], path[1], path[n - 2], path[n - 1]];
    zs.forEach((z, i) => {
      for (const g of guards) band(k, 's', GUARD, g, z, 0.13, 0.006, 0.003); if (loose && i === zs.length - 1) return; band(k, 's', STRAP, hung, z, 0.05, 0.004, 0.009);
      const [a, b] = i % 2 ? [side[0], side[1]] : [side[3], side[2]], t = 0.3; k.box('s', 0x34373a, 0.12, 0.045, 0.075, a[0] + (b[0] - a[0]) * t, F + a[1] + (b[1] - a[1]) * t, z, { rot: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])] });   // натяжний храповик – з одного боку
      { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, s = Math.sign(a[0]), low = 0.012, w = 0.018 * (1 + (i * 7 % 5) / 5); band(k, 's', STRAP, y > 0.16 ? [[x, y], [x - s * w, y * 0.62], [x + s * w * 0.6, y * 0.28], [x - s * 0.02, low], [x - s * 0.17, low]] : [[x, y], [x - s * 0.03, low], [x - s * 0.24, low]], z + 0.052, 0.046, 0.003); }   // вільний кінець звисає на підлогу
    });
    belts = new THREE.Mesh(k.geometry('s'), strap); belts.castShadow = true; group.add(belts);
  };
  return {
    /** Послаблений ремінь: вмикати можна до вантажу й після нього. */
    setLoose(v) { if (loose === !!v) return; loose = !!v; tie(); },
    show(v) { group.visible = v; },
    update(speed, phase) { if (flap.mesh.visible && group.visible) flap.update(spec, speed, phase); },
    set(cargo) {
      clear(); if (!cargo) return; if (mats.U) mats.U.mill.value = { bars: 1, slabs: 2, flats: 1.9, profiles: 0.9, forgings: 0.75 }[cargo.kind] ?? 0;   // шестерні оброблені: окалини немає
      const r = rng(17), n = cargo.count || 1;
      if (cargo.kind === 'bars') {                               // шестикутні пучки круглого прокату: кількість – за масою
        const load = barLoad({ massKg: Math.min(MASS.maxCargo, Math.max(1, cargo.massKg || 0)), d: cargo.d || BAR.d }), rad = load.d / 2000, low = quality.id === 'low', list = [], k = new Kit(), seg = low ? 6 : 12;
        for (const b of load.bundles) {
          for (const [x, y] of b.bars) list.push([x, F + y, b.z + (r() - 0.5) * 0.06]);
          const wire = hull(rims(b.bars, rad, seg)).reverse(); wire.push(wire[0]); for (const dz of low ? [-1.7, 1.7] : [-2.6, -1.1, 1.1, 2.6]) band(k, 'w', WIRE, wire, b.z + dz, 0.014, 0.006, 0.003);
        }
        inst(new THREE.CylinderGeometry(rad, rad, BAR.len, hi ? 14 : low ? 7 : 10).rotateX(Math.PI / 2), steel, list, [0.06, 0.12, 0.3]);
        const wide = 2 * load.half + 0.1; for (const z of load.beams) { k.box('w', RUBBER, 2.2, BED.mat, 0.16, 0, F + BED.mat / 2, z); k.box('w', 0xcab08a, 2.3, BED.beam, 0.1, 0, F + BED.mat + BED.beam / 2, z); k.box('w', RUBBER, wide, BED.mat, 0.14, 0, F + BED.mat * 1.5 + BED.beam, z); }
        const m = new THREE.Mesh(k.geometry('w'), wood); m.castShadow = m.receiveShadow = true; group.add(m); res.push(m);
        const over = hull([[-EDGE, 0], [EDGE, 0], ...rims(load.bundles.flatMap(b => b.bars), rad, seg)]).reverse(), i0 = over.findIndex(p => p[0] === -EDGE && p[1] === 0), path = [...over.slice(i0), ...over.slice(0, i0)];
        straps(load.straps, load.top, load.half, path); return;
      }
      if (cargo.kind === 'coils') {                              // рулони штаби: пачки на ложементах, вісь поперек кузова, ремінь крізь вічко й два поверху
        const load = coilLoad({ massKg: Math.min(MASS.maxCargo, Math.max(1, cargo.massKg || 0)), count: n, spec: cargo.spec }), { r: R, y, base, packs } = load, k = new Kit(), sn = Math.sin(COIL.angle), cs = Math.cos(COIL.angle), tg = sn / cs, zc = R * sn, yc = y - R * cs, foot = zc - (yc - base) / tg;
        inst(coilGeometry(R, load.w, hi ? 72 : quality.id === 'low' ? 24 : 40), coil, packs.flatMap(p => p.xs.map(x => [x, F + y, p.z, 0, r() * 6])), [0.58, 0.05, 0.62, 0.25]);
        for (const p of packs) {
          const L = Math.max(1.0, 2 * p.half + 0.24), Z = zc + 0.10;
          for (const s of [-1, 1]) { k.extrude('w', 0xcab08a, [[foot, base], [zc + 0.10, base], [zc + 0.10, yc + 0.07 * tg], [zc + 0.07, yc + 0.07 * tg]].map(([a, b]) => [-s * a, b]), L, { rot: [0, Math.PI / 2, 0], at: [0, F, p.z] }); k.box('w', RUBBER, 0.14, BED.mat, 2 * Z, s * (L / 2 - 0.12), F + BED.mat / 2, p.z); k.box('w', 0xb99b6c, 0.12, BED.beam + BED.mat, 2 * Z, s * (L / 2 - 0.12), F + BED.mat * 1.5 + BED.beam / 2, p.z); }
          // обв'язка пачки: три сталеві стрічки крізь вічко
          for (const a of [0, 2.2, 4.1]) { const m = new THREE.Matrix4().makeRotationX(a).setPosition(0, F + y, p.z), o = { parent: m }; k.box('s', WIRE, 2 * p.half + 0.006, 0.003, 0.032, 0, R + 0.002, 0, o); k.box('s', WIRE, 2 * p.half + 0.006, 0.003, 0.032, 0, COIL.bore - 0.002, 0, o); for (const s of [-1, 1]) k.box('s', WIRE, 0.003, R - COIL.bore + 0.006, 0.032, s * (p.half + 0.0015), (R + COIL.bore) / 2, 0, o); }
          const yb = y - COIL.bore + 0.006, eye = [[-EDGE, 0], [-p.half - 0.012, yb], [p.half + 0.012, yb], [EDGE, 0]]; for (const i of [1, 2]) band(k, 's', GUARD, around(eye, i, 0.06), p.z, 0.10, 0.006, 0.002); band(k, 's', STRAP, eye, p.z, 0.05, 0.004, 0.007); k.box('s', 0x34373a, 0.12, 0.045, 0.075, EDGE - (EDGE - p.half) * 0.3, F + yb * 0.3, p.z, { rot: [0, 0, -Math.atan2(yb, EDGE - p.half)] });
        }
        for (const [key, mat] of [['w', wood], ['s', strap]]) { const m = new THREE.Mesh(k.geometry(key), mat); m.castShadow = m.receiveShadow = true; group.add(m); res.push(m); }
        straps(load.straps, load.top, load.half); return;
      }
      if (cargo.kind === 'profiles') {                           // пакети швелерів: пари полицями одна в одній, на брусках, під ременями
        const load = profileLoad({ massKg: Math.min(MASS.maxCargo, Math.max(1, cargo.massKg || 0)), spec: cargo.spec }), it = load.item, edge = [], core = [], k = new Kit(), hw = load.w / 2, L = it.len, f = L / 2.5;
        for (const p of load.packs) {
          const dz = p.at.length > 60 ? 0.012 : 0; for (const [x, y, up, out] of p.at) (out ? edge : core).push([p.x + x + it.h / 2, F + load.base + y + it.b / 2, p.z + (r() - 0.5) * dz, up ? Math.PI : 0, up ? Math.PI : 0]);
          if (core.length) k.box('w', 0x0c0d0e, load.w - 0.14, Math.max(0.01, p.h - 0.10), L - 0.16, p.x, F + load.base + p.h / 2 - 0.02, p.z);   // темна середина: крізь торці кузова не видно
          const loop = [[p.x - hw - 0.002, load.base], [p.x - hw - 0.002, load.base + p.h], [p.x + hw + 0.002, load.base + p.h], [p.x + hw + 0.002, load.base], [p.x - hw - 0.002, load.base]]; for (const z of [-1.08, -0.36, 0.36, 1.08]) band(k, 'w', WIRE, loop, p.z + z * f, 0.020, 0.004, 0.002);
        }
        const tone = [0.58, 0.05, 0.17, 0.7], outer = inst(channelGeometry(it, true), steel, edge, tone); if (core.length) outer.castShadow = inst(channelGeometry(it, false), steel, core, tone).castShadow = false;   // тінь кидає суцільна середина пакета, а не дві тисячі штук
        const wide = 2 * load.half + 0.1; for (const z of load.beams) { k.box('w', RUBBER, wide, BED.mat, 0.14, 0, F + BED.mat / 2, z); k.box('w', 0xcab08a, wide + 0.04, BED.beam, 0.1, 0, F + BED.mat + BED.beam / 2, z); k.box('w', RUBBER, wide, BED.mat, 0.12, 0, F + BED.mat * 1.5 + BED.beam, z); }
        const m = new THREE.Mesh(k.geometry('w'), wood); m.castShadow = m.receiveShadow = true; group.add(m); res.push(m); straps(load.straps, load.top, load.half + 0.004); return;
      }
      if (PLATE[cargo.kind]) {                                   // сляби й штаби: стоси на брусках, штаби ще й обв'язані стрічкою
        const load = plateLoad({ kind: cargo.kind, massKg: Math.min(MASS.maxCargo, Math.max(1, cargo.massKg || 0)), spec: cargo.spec }), { t, w, len, tie } = load.item, list = [], k = new Kit(), g = new Kit(!hi), hw = load.w / 2, dz = tie ? 0.005 : 0.014, wide = 2 * load.half + 0.1;
        for (const p of load.packs) {
          for (const [x, y] of p.at) list.push([p.x + x + (r() - 0.5) * (tie ? 0.002 : 0.006), F + load.base + y, p.z + (r() - 0.5) * dz, tie ? 0 : (r() - 0.5) * 0.004]);
          if (tie) { const a = p.x - hw - 0.003, b = p.x + hw + 0.003, y1 = load.base + p.h + 0.001, loop = [[a, load.base], [a, y1], [b, y1], [b, load.base], [a, load.base]]; for (const z of [-0.36, 0.12, 0.36]) band(k, 'w', WIRE, loop, p.z + z * load.k, 0.032, 0.002, 0.001); }
        }
        g.rbox('m', 0xffffff, w, t, len, 0.005, 0, 0, 0); inst(g.geometry('m'), steel, list, [0.6, 0.04, tie ? 0.19 : 0.15, 0.7]);
        for (const z of load.beams) { k.box('w', RUBBER, wide, BED.mat, 0.14, 0, F + BED.mat / 2, z); k.box('w', 0xcab08a, wide + 0.04, BED.beam, 0.1, 0, F + BED.mat + BED.beam / 2, z); k.box('w', RUBBER, wide, BED.mat, 0.12, 0, F + BED.mat * 1.5 + BED.beam, z); }
        const m = new THREE.Mesh(k.geometry('w'), wood); m.castShadow = m.receiveShadow = true; group.add(m); res.push(m); straps(load.straps, load.top, load.half + 0.004); return;
      }
      if (cargo.kind === 'crates') {
        const k = new Kit(), w = 0.96; k.box('w', 0xe2cda8, w, 0.8, w, 0, 0.5, 0); for (const m of [-1, 1]) for (const y of [0.15, 0.85]) { k.box('w', 0xb99b6c, w + 0.05, 0.1, 0.03, 0, y, m * (w / 2 + 0.012)); k.box('w', 0xb99b6c, 0.03, 0.1, w + 0.05, m * (w / 2 + 0.012), y, 0); } for (const a of [-1, 1]) for (const b of [-1, 1]) { k.box('w', 0xb99b6c, 0.1, 0.8, 0.03, a * (w / 2 - 0.05), 0.5, b * (w / 2 + 0.014)); k.box('w', 0xb99b6c, 0.03, 0.8, 0.1, a * (w / 2 + 0.014), 0.5, b * (w / 2 - 0.05)); } for (const x of [-0.4, 0, 0.4]) k.box('w', 0x9b8058, 0.1, 0.1, w, x, 0.05, 0);
        const list = [], q = clampI(n / 4, 2, 22); for (let i = 0; i < q; i++) list.push([(i % 2 ? 1 : -1) * 0.57, F, -0.85 + (i >> 1) * 1.16, (r() - 0.5) * 0.05]); inst(k.geometry('w'), wood, list, null); straps(Array.from({ length: Math.ceil(q / 4) }, (_, i) => -0.85 + i * 2.32), 0.92, 1.05); return;
      }
      // поковки й шестерні – на піддонах
      const gears = cargo.kind === 'gears', q = clampI(n / 6, 2, 20), pal = [], part = []; let zMax = 0;
      for (let i = 0; i < q; i++) { const x = (i % 2 ? 1 : -1) * 0.62, z = -1.0 + (i >> 1) * 1.02; zMax = z; pal.push([x, F, z]); const lay = gears ? (hi ? 5 : 4) : (hi ? 3 : 2), step = gears ? 0.105 : 0.172; for (let l = 0; l < lay; l++) for (const dx of [-0.27, 0.27]) part.push([x + dx + (r() - 0.5) * 0.015, F + 0.15 + l * step, z + (r() - 0.5) * 0.04, r() * 6]); }
      inst(palletKit(), wood, pal, null); inst(gears ? gearGeometry(hi) : forgingGeometry(), steel, part, gears ? [0.58, 0.03, 0.42] : [0.05, 0.16, 0.2]);
      const h = gears ? 0.15 + (hi ? 5 : 4) * 0.105 : 0.15 + (hi ? 3 : 2) * 0.172; straps(Array.from({ length: Math.ceil(q / 2) }, (_, i) => -1.0 + i * 1.02).filter(z => z <= zMax), h, 1.12);
    },
    dispose() { clear(); flap.mesh.geometry.dispose(); parent.remove(group); steel.dispose(); wood.dispose(); strap.dispose(); coil.dispose(); turns.dispose(); }
  };
}
