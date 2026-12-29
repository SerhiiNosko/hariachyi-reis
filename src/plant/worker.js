// Технолог: тіло – src/people, тут рух: хода за пройденим шляхом, руки – обернена кінематика, кліщі.
import * as THREE from 'three';
import { createPerson, grip as hold } from '../people/index.js';

/** Кістяк, спільний для всіх людей гри: ним користуються й викладачі в src/campus */
export const REST = [['hips', null, 0, 0.94, 0], ['spine', 'hips', 0, 1.08, 0], ['chest', 'spine', 0, 1.26, 0], ['head', 'chest', 0, 1.55, 0.005],
  ['shL', 'chest', -0.195, 1.44, 0], ['elL', 'shL', -0.215, 1.15, 0], ['haL', 'elL', -0.215, 0.89, 0], ['shR', 'chest', 0.195, 1.44, 0], ['elR', 'shR', 0.215, 1.15, 0], ['haR', 'elR', 0.215, 0.89, 0],
  ['hiL', 'hips', -0.095, 0.92, 0], ['knL', 'hiL', -0.1, 0.5, 0], ['anL', 'knL', -0.1, 0.09, 0.01], ['hiR', 'hips', 0.095, 0.92, 0], ['knR', 'hiR', 0.1, 0.5, 0], ['anR', 'knR', 0.1, 0.09, 0.01]];
const L1 = 0.29, L2 = 0.26, T1 = 0.42, T2 = 0.41;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createWorker(scene, kit, quality) {
  const root = new THREE.Group(); scene.add(root);
  const person = createPerson({ kind: 'tech', quality }), { mesh, bones: by } = person; root.add(mesh);
  // навушники на касці: біля молота й преса опущені, деінде підняті назад
  const ears = by.ears; let earT = 0, earK = 0;

  // кліщі в руках: дві половини обертаються навколо заклепки й обіймають заготовку; моделі дає setModels
  const tongs = new THREE.Group(), jaw = [new THREE.Group(), new THREE.Group()]; tongs.visible = false; for (const j of jaw) { j.position.z = -0.36; tongs.add(j); } let grip = 0.022, gripNow = 0.03;
  const tip = new THREE.Object3D(); tip.position.set(0, 0, -0.505); tongs.add(tip); by.chest.add(tongs); tongs.position.set(0.02, -0.2, -0.57); tongs.rotation.x = -0.12;          // кінці важелів – перед фартухом
  const turn = r => (r * 0.92 - 0.0255) / 0.146;                // кут половини, за якого губка торкається круга радіуса r

  // губки низької поковки тонші за неї: інакше верхній бойок бив би по кліщах, а не по металу
  const JAW = 0.0208 * 0.62, flats = []; let low = 1, lowNow = 1;    // пів висоти губки, м; модель кліщів стиснуто по висоті до 0,62
  function flatten(k) { lowNow = k; for (const { p, y } of flats) { for (let i = 0; i < p.count; i++) { const u = smooth(0.03, -0.05, p.getZ(i)); p.setY(i, y[i] * (1 + (k - 1) * u)); } p.needsUpdate = true; } }

  const st = { x: 0, z: 0, heading: 0, speed: 0, side: 0, phase: 0, carry: 0, carryT: 0, reach: 0, reachT: 0, t: 0, lookY: 0, lean: 0, leanT: 0 };
  const tL = new THREE.Vector3(-0.25, -0.25, -0.35), tR = new THREE.Vector3(0.25, -0.25, -0.35), cL = new THREE.Vector3(), cR = new THREE.Vector3();
  const D = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), q0 = new THREE.Quaternion(), qx = new THREE.Quaternion(), XA = new THREE.Vector3(1, 0, 0), wantQ = new THREE.Quaternion(), wp = new THREE.Vector3();
  function arm(S, target, w, swing) {
    const sh = by['sh' + S], el = by['el' + S], ha = by['ha' + S];
    sh.quaternion.setFromAxisAngle(XA, swing); el.rotation.set(0.22 + Math.max(0, swing) * 0.5, 0, 0); ha.rotation.set(0, 0, 0);
    if (w < 0.001) return;
    D.copy(target).sub(sh.position); const d = Math.min(L1 + L2 + 0.06, Math.max(0.12, D.length())), l2 = L2 + 0.07; D.normalize();
    const flex = Math.PI - Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + l2 * l2 - d * d) / (2 * L1 * l2)))), al = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - l2 * l2) / (2 * L1 * d))));
    q0.setFromUnitVectors(DOWN, D); wantQ.copy(q0).multiply(qx.setFromAxisAngle(XA, -al)); sh.quaternion.slerp(wantQ, w); el.rotation.x += (flex - el.rotation.x) * w;
  }
  const aimAt = new THREE.Vector3(), HB = new THREE.Vector3(0.03, -0.19, -0.26), FWD = new THREE.Vector3(0, 0, -1), tq = new THREE.Quaternion(), restQ = tongs.quaternion.clone(), restP = tongs.position.clone(); let aimOn = false, aimR = 0, step = 0, gap = 0;
  const NEAR = 1.02, FAR = 1.14;                                 // м від грудей до заготовки: ближче важелі впираються в тулуб, далі не дістають руки
  /** Долоні – у крагах, які лежать на важелях (arm() тягнеться до цілі долонею, зап'ясток за 7 см до неї) */
  function wrists() { for (const [v, s] of [[cL, -1], [cR, 1]]) v.set(s * (0.047 + 0.62 * gripNow), 0, 0.265).applyQuaternion(tongs.quaternion).add(tongs.position); } wrists();
  /** Заготовка рухається – технолог підходить до неї або відступає; повертає швидкість кроку */
  function follow(dt) {
    const s = aimOn ? -(aimAt.x - st.x) * Math.sin(st.heading) - (aimAt.z - st.z) * Math.cos(st.heading) : FAR, want = s < NEAR ? s - NEAR : s > FAR ? s - FAR : 0;
    const d = Math.max(-2.2 * dt, Math.min(2.2 * dt, (want - step) * (1 - Math.exp(-14 * dt)))); step += d; gap = Math.max(0, s - step - FAR - 0.08); return d / Math.max(dt, 1e-4);
  }
  function aimTongs() {                                       // губки – точно на заготовці, руки – на важелях
    by.chest.updateWorldMatrix(true, false); const l = by.chest.worldToLocal(wp.copy(aimAt)); D.copy(l).sub(HB).normalize(); l.addScaledVector(D, -aimR * 0.4 - gap); tq.setFromUnitVectors(FWD, D); tongs.quaternion.copy(tq); tongs.position.copy(l).addScaledVector(D, -0.505);
    wrists();
  }
  return {
    root, state: st, tongs, tip, bones: by,
    /** Навести кліщі на точку світу (центр заготовки радіуса radius і висоти height, м) або null – тримати перед собою */
    aim(v, radius = 0, height = 0) { if (v) { aimAt.copy(v); aimR = grip = radius; if (height) low = Math.min(1, Math.max(0.15, height * 0.42 / JAW)); aimOn = true; } else if (aimOn) { aimOn = false; tongs.quaternion.copy(restQ); tongs.position.copy(restP); wrists(); } },
    /** Радіус і висота заготовки в губках, м: кліщі розкриваються під неї */
    setGrip(r, height = 0) { grip = r; if (height) low = Math.min(1, Math.max(0.15, height * 0.42 / JAW)); },
    /** Модель кліщів з набору молота: { geo, mat } */
    setModels(M) {
      jaw.forEach((o, i) => { const m = new THREE.Mesh((i ? M.geo.tongR : M.geo.tongL).clone(), M.mat); flats.push({ p: m.geometry.attributes.position, y: Float32Array.from({ length: m.geometry.attributes.position.count }, (_, k) => m.geometry.attributes.position.getY(k)) }); m.castShadow = m.receiveShadow = true; m.scale.y = 0.62; o.add(m); });   // вузькі губки не закривають бочку
    },
    setCarry(on) { st.carryT = on ? 1 : 0; },
    setEars(on) { earT = on ? 1 : 0; },
    /** Куди тягнуться руки, у системі грудей: [x, y, z] або null */
    reach(l, r, lean = 0) { if (l) tL.set(...l); if (r) tR.set(...r); st.reachT = l || r ? 1 : 0; st.leanT = l || r ? lean : 0; },
    headPosition: out => by.head.getWorldPosition(out),
    tipWorld: out => tip.getWorldPosition(out),
    place(x, z, h) { st.x = x; st.z = z; st.heading = h; step = 0; },
    update(dt, speed) {
      st.t += dt; const e = 1 - Math.exp(-9 * dt); st.speed += (speed - st.speed) * e; st.carry += (st.carryT - st.carry) * e; st.reach += (st.reachT - st.reach) * (1 - Math.exp(-6 * dt)); st.lean += (st.leanT - st.lean) * e;
      earK += (earT - earK) * (1 - Math.exp(-7 * dt)); ears.rotation.x = -2.05 * (1 - earK);
      const side = follow(dt); st.side += (Math.abs(side) - st.side) * e; const v = Math.max(st.speed, st.side), run = smooth(2.2, 3.6, st.speed), stride = 1.42 + 0.75 * run, k = Math.min(1, v / 1.2); st.phase += (st.speed + side) * dt / stride * 6.28318;
      const A = (0.42 + 0.2 * run) * k, breathe = Math.sin(st.t * 1.7) * 0.012;
      let top = 0;
      for (const [S, o] of [['L', 0], ['R', Math.PI]]) {
        const p = st.phase + o, hip = A * Math.sin(p) + 0.05 * k, sw = Math.max(0, Math.cos(p)), flex = 0.04 + (0.1 + (0.85 + 0.45 * run) * sw ** 1.4) * k;
        by['hi' + S].rotation.set(hip, 0, S === 'L' ? -0.03 : 0.03); by['kn' + S].rotation.x = -flex; by['an' + S].rotation.x = (flex - hip) * (0.9 - 0.45 * sw * k);
        top = Math.max(top, T1 * Math.cos(hip) + T2 * Math.cos(hip - flex));
      }
      by.hips.position.y = top + 0.09 + 0.02; by.hips.rotation.set(0, -0.07 * k * Math.sin(st.phase), 0.02 * k * Math.sin(st.phase));
      by.spine.rotation.set(-0.03 - 0.1 * run - 0.05 * st.carry - st.lean * 0.5, 0.05 * k * Math.sin(st.phase), 0); by.chest.rotation.set(-0.02 - st.lean * 0.5 + breathe, 0.07 * k * Math.sin(st.phase), 0);
      by.head.rotation.set(0.04 + 0.1 * run - st.lean * 0.2 - 0.22 * Math.max(st.carry, st.reach) , st.lookY + 0.06 * Math.sin(st.t * 0.6) * (1 - k), 0);
      root.position.set(st.x - step * Math.sin(st.heading), 0, st.z - step * Math.cos(st.heading)); root.rotation.y = st.heading; if (aimOn) aimTongs();
      const sL = -(0.35 + 0.3 * run) * k * Math.sin(st.phase), w = Math.max(st.carry, st.reach);
      arm('L', st.reach > st.carry ? tL : cL, w, sL); arm('R', st.reach > st.carry ? tR : cR, w, -sL);
      if (Math.abs(low - lowNow) > 0.02) flatten(low); tongs.visible = st.carryT > 0 && st.carry > 0.35; gripNow += (turn(grip) - gripNow) * Math.min(1, dt * 14); jaw[0].rotation.y = gripNow; jaw[1].rotation.y = -gripNow;
      if (st.carry >= st.reach) { wrists(); for (const [S, s, c] of [['L', -1, cL], ['R', 1, cR]]) hold(by, S, c, D.set(-s * Math.sin(gripNow), 0, -Math.cos(gripNow)).applyQuaternion(tongs.quaternion), st.carry); }   // кулаки – на важелях
    },
    dispose() { scene.remove(root); for (const j of jaw) { j.traverse(o => o.geometry?.dispose()); j.clear(); } person.dispose(); }
  };
}
