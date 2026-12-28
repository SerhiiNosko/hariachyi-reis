// 3D-сцена пресування: горизонтальний прес — циліндр, прес-штемпель, прес-шайба, контейнер (у розрізі), матриця,
// рольганг. Заготовка світиться за температурою, виріб виходить на стіл; манометр показує пік зусилля при прориві;
// тріщини «ялинка», зупинка преса («застрягання») і прес-залишок, що падає після відрізання.
import * as THREE from 'three';
import { Stage, metalMat, MAT_COLORS } from './stage.js';
import { glowColor } from '../sim/materials.js';
import { section } from '../sim/extrusion.js';

const S = 0.007;   // 1 мм = 0,007 одиниці сцени
const K = 1.6;     // перебільшення перерізу виробу для наочності
const AY = 1.5;    // висота осі преса
const XD = 0.6;    // площина матриці
const TAB = 5.6;   // довжина рольганга

/** Форма перерізу виробу (у мм × S × K) */
function profileShape(p) {
  const k = S * K;
  if (p.shape === 'bar') { const w = p.w * k / 2, h = p.t * k / 2; return new THREE.Shape([new THREE.Vector2(-w, -h), new THREE.Vector2(w, -h), new THREE.Vector2(w, h), new THREE.Vector2(-w, h)]); }
  const s = new THREE.Shape(); s.absarc(0, 0, p.d * k / 2, 0, Math.PI * 2);
  if (p.shape === 'tube') { const hole = new THREE.Path(); hole.absarc(0, 0, (p.d / 2 - p.wall) * k, 0, Math.PI * 2, true); s.holes.push(hole); }
  return s;
}

export class ExtrusionView {
  constructor(canvas) {
    this.stage = new Stage(canvas, new THREE.Vector3(-1.2, 5.6, 14.5), new THREE.Vector3(-1.4, 1.3, 0));
    const s = this.stage.scene;
    this.press = new THREE.Group(); s.add(this.press);
    this.billetMat = new THREE.MeshStandardMaterial({ color: 0x8d8f92, metalness: 0.7, roughness: 0.45 });
    this.prodMat = new THREE.MeshStandardMaterial({ color: 0x8d8f92, metalness: 0.75, roughness: 0.3 });
    this.billet = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40), this.billetMat);
    this.billet.rotation.z = Math.PI / 2; this.billet.castShadow = true; s.add(this.billet);
    this.butt = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40), this.billetMat);
    this.butt.rotation.z = Math.PI / 2; this.butt.visible = false; s.add(this.butt);
    this.product = new THREE.Mesh(new THREE.BufferGeometry(), this.prodMat); this.product.castShadow = true; s.add(this.product);
    this.cracks = new THREE.Group(); s.add(this.cracks);
    this.crackMat = new THREE.MeshBasicMaterial({ color: 0x140804 });
    this.glow = new THREE.PointLight(0xff7a2a, 0, 7, 1.5); s.add(this.glow);
    this.alarm = new THREE.PointLight(0xff2020, 0, 9, 1.4); this.alarm.position.set(XD - 1, AY + 2.2, 1.5); s.add(this.alarm);
    this.anim = null;
    this.stage.updaters.push((dt, now) => this.update(dt, now));
    this.setup({ material: 'al', shape: 'rod', d: 25, method: 'direct', Dc: 100, L0: 300, butt: 10, T0: 20 });
  }

  /** Побудова преса під контейнер Dc і спосіб пресування */
  buildPress(Dc, method) {
    const key = Dc + method; if (this.pressKey === key) return; this.pressKey = key;
    const g = this.press; g.clear();
    const paint = new THREE.MeshStandardMaterial({ color: 0x3f5f78, metalness: 0.3, roughness: 0.6 });
    const iron = metalMat(0x3a3e43), steel = metalMat(0xaab1b8), hot = new THREE.MeshStandardMaterial({ color: 0x5a3b2c, metalness: 0.5, roughness: 0.5 });
    const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
    const along = (r1, r2, len, seg = 32, open = false, t0 = 0, tl = Math.PI * 2) => { const geo = new THREE.CylinderGeometry(r1, r2, len, seg, 1, open, t0, tl); geo.rotateZ(Math.PI / 2); return geo; };
    const rc = Dc / 2 * S, Lc = 4.6 * Dc * S;
    this.rc = rc; this.Lc = Lc; this.indirect = method === 'indirect';
    // фундамент і колони (стяжки) між циліндром і передньою поперечиною
    const x0 = XD - 2 * Lc - 1.9;                                                   // штемпель довший за контейнер
    add(new THREE.BoxGeometry(XD + 1.2 - x0, 0.5, 2.2), paint, (x0 + XD + 1.2) / 2, 0.25, 0);
    for (const [y, z] of [[AY + 0.75, 0.75], [AY + 0.75, -0.75], [AY - 0.75, -0.75]]) add(along(0.07, 0.07, XD + 0.9 - x0, 12), steel, (x0 + XD + 0.9) / 2, y, z);
    add(new THREE.BoxGeometry(0.9, 2.3, 2.1), paint, x0 + 0.45, AY, 0);                  // циліндрова поперечина
    add(along(0.7, 0.7, 1.4, 32), paint, x0 - 0.6, AY, 0);                               // головний циліндр
    add(new THREE.BoxGeometry(0.5, 2.3, 2.1), paint, XD + 0.55, AY, 0);                  // передня поперечина (Gegenhalter)
    // контейнер у розрізі (відкрита чверть до глядача)
    this.container = new THREE.Group(); g.add(this.container);
    const shell = add(along(rc * 2.6, rc * 2.6, Lc, 40, true, Math.PI / 2, Math.PI * 1.5), new THREE.MeshStandardMaterial({ color: 0x4a4f55, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide }), 0, 0, 0, this.container);
    shell.castShadow = false;
    add(along(rc * 1.02, rc * 1.02, Lc, 40, true, Math.PI / 2, Math.PI * 1.5), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide }), 0, 0, 0, this.container);
    for (const dx of [-Lc / 2, Lc / 2]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(rc * 1.02, rc * 2.6, 40, 1, Math.PI, Math.PI * 1.5), hot); ring.rotation.y = Math.PI / 2; ring.position.x = dx; this.container.add(ring);
    }
    for (const dx of [-0.35, 0, 0.35]) add(along(rc * 2.65, rc * 2.65, 0.06, 40, true, Math.PI / 2, Math.PI * 1.5), new THREE.MeshStandardMaterial({ color: 0x8a3b20, emissive: 0x401000, side: THREE.DoubleSide }), dx * Lc, 0, 0, this.container); // нагрівальні пояси
    add(new THREE.BoxGeometry(Lc * 0.8, 0.25, rc * 4.6), paint, 0, -rc * 2.6 - 0.12, 0, this.container);
    this.contX0 = XD - Lc / 2;
    this.container.position.set(this.contX0, AY, 0);
    // матриця: у прямому — у матрицетримачі на передній поперечині; у зворотному — на порожнистому штемпелі
    this.die = add(along(rc * (this.indirect ? 0.97 : 1.0), rc * (this.indirect ? 0.97 : 1.0), 0.12, 40), steel, XD + 0.06, AY, 0);
    this.stem = null;
    if (this.indirect) {                                                                  // порожнистий штемпель (у розрізі)
      const geo = along(rc * 0.9, rc * 0.9, 1, 32, true, Math.PI / 2, Math.PI * 1.5); geo.translate(0.5, 0, 0);
      this.stem = add(geo, new THREE.MeshStandardMaterial({ color: 0xb0b6bc, metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide }), XD, AY, 0);
    } else add(along(rc * 1.6, rc * 1.6, 0.3, 40), iron, XD + 0.27, AY, 0);
    // прес-штемпель і прес-шайба (у зворотному — замикальна плита)
    this.ram = new THREE.Group(); g.add(this.ram);
    add(along(rc * 0.98, rc * 0.98, 0.1, 32), metalMat(0x6d737a), -0.05, 0, 0, this.ram);                       // прес-шайба / замикальна плита
    add(along(rc * 0.8, rc * 0.8, Lc + 0.2, 24), metalMat(0xc9ced3), -(Lc + 0.2) / 2 - 0.1, 0, 0, this.ram);   // прес-штемпель
    add(new THREE.BoxGeometry(0.4, 1.4, 1.4), paint, -(Lc + 0.5), 0, 0, this.ram);                                // рухома поперечина
    this.ramX0 = XD - Lc - 0.1;
    // рольганг
    const tx = XD + 0.9;
    add(new THREE.BoxGeometry(TAB, 0.12, 0.9), iron, tx + TAB / 2, AY - 0.45, 0);
    for (let i = 0; i < 14; i++) { const r = add(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 10), steel, tx + 0.2 + i * (TAB - 0.4) / 13, AY - 0.33, 0); r.rotation.x = Math.PI / 2; }
    for (const x of [tx + 0.3, tx + TAB - 0.3]) add(new THREE.BoxGeometry(0.15, AY - 0.45, 0.7), iron, x, (AY - 0.45) / 2, 0);
    // ножиці для прес-залишку і жолоб
    this.shear = add(new THREE.BoxGeometry(0.08, 0.9, rc * 3.4), metalMat(0xd0d4d8), XD - 0.05, AY + rc * 2.6 + 0.6, 0);
    this.shearY0 = this.shear.position.y;
    const chute = add(new THREE.BoxGeometry(0.8, 0.06, 1.0), iron, XD - 0.5, 0.55, 1.3); chute.rotation.x = -0.35;
    // манометр
    const gauge = new THREE.Group(); gauge.position.set(XD + 0.55, AY + 1.6, 1.08); g.add(gauge);
    gauge.add(new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.6 })));
    const red = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.4, 24, 1, -0.59, 0.59), new THREE.MeshBasicMaterial({ color: 0xc42b1c })); red.position.z = 0.005; gauge.add(red);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.035, 8, 40), iron); gauge.add(rim);
    this.needle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.01), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    this.needle.geometry.translate(0, 0.16, 0); this.needle.position.z = 0.01; gauge.add(this.needle);
    this.setGauge(0);
  }

  /** Стрілка: 0 → −135°, Fmax → +90° (червона зона 90…115°) */
  setGauge(k) { this.needle.rotation.z = -(-Math.PI * 0.75 + Math.min(1.15, k) * Math.PI * 1.25); }

  setTemp(T, Tex = T) {
    const glow = (mat, T) => { const [r, g, b] = glowColor(T); mat.emissive.setRGB(r, g * 0.7, b * 0.35); mat.emissiveIntensity = 0.7; mat.roughness = T > 600 ? 0.8 : 0.4; return r + g; };
    const a = glow(this.billetMat, T), b = glow(this.prodMat, Tex);
    this.glow.intensity = Math.max(a, b) * 6; this.glow.position.set(XD + 0.4, AY + 0.6, 1.3);
    this.T = T;
  }

  /** Заготовка довжиною L (мм) діаметром D. Пряме: матриця нерухома, штемпель іде за заднім торцем.
   *  Зворотне: заготовка в контейнері нерухома (замикальна плита), матриця на порожнистому штемпелі заходить у контейнер. */
  placeBillet(L, D, L0) {
    const len = Math.max(0.01, L * S);
    const back = this.indirect ? XD - L0 * S : XD - len;
    this.dieX = back + len;
    this.billet.scale.set(D / 2 * S, len, D / 2 * S);
    this.billet.position.set(back + len / 2, AY, 0);
    this.ram.position.set(back, AY, 0);
    this.die.position.x = this.dieX + 0.06;
    if (this.stem) { this.stem.position.x = this.dieX + 0.12; this.stem.scale.x = Math.max(0.01, XD + 0.5 - this.dieX); }
  }

  setProduct(Lvis) {
    const x0 = this.dieX ?? XD, len = Lvis + (XD - x0);
    this.product.visible = Lvis > 0.002;
    this.product.scale.x = Math.max(0.001, len); this.product.position.set(x0, AY, 0);
  }

  // ---- спільний інтерфейс View ----
  setup(p) {
    this.p = p;
    this.buildPress(p.Dc, p.method);
    const col = MAT_COLORS[p.material] || 0x888888;
    this.billetMat.color.set(col); this.prodMat.color.set(col);
    const geo = new THREE.ExtrudeGeometry(profileShape(p), { depth: 1, bevelEnabled: false, curveSegments: 24 });
    geo.rotateY(Math.PI / 2);                                                  // довжина вздовж +x
    this.product.geometry.dispose(); this.product.geometry = geo;
    this.container.position.x = this.contX0;
    this.placeBillet(p.L0, p.Dc - 4, p.L0);
    this.billet.visible = true; this.butt.visible = false;
    this.shear.position.y = this.shearY0;
    this.setProduct(0); this.cracks.clear(); this.marks = [];
    this.setTemp(p.T0); this.setGauge(0); this.alarm.intensity = 0;
    this.anim = null;
  }
  live(p) { if (!this.anim) this.setTemp(p.T0); }

  play(res, p) {
    this.setup(p);
    this.setTemp(res.Tb0);
    this.ram.position.x = this.ramX0 - 0.2;
    // хід, на якому виріб виходить з матриці, і масштаб: увесь виріб = довжина рольганга
    this.anim = { res, p, phase: 'approach', t: 0, kVis: TAB / Math.max(1, (res.L1 - res.Lb) * res.R) };
  }

  update(dt, now) {
    const a = this.anim; if (!a) return;
    const res = a.res, p = a.p, Db = res.Db;
    if (a.phase === 'approach') {
      const target = XD - p.L0 * S;
      this.ram.position.x = Math.min(target, this.ram.position.x + dt * 2.2);
      if (this.ram.position.x >= target - 1e-4) { a.phase = 'press'; a.t = 0; }
      return;
    }
    if (a.phase === 'press') {
      const dur = 3.4, n = res.curve.length;
      a.t += dt / dur;
      const full = res.stallAt ? (n - 1) / 120 : 1;            // частка часу до зупинки
      const k = Math.min(full, a.t), idx = Math.min(n - 1, Math.floor(k * 120));
      const c = res.curve[idx];
      // довжина заготовки: дозаповнення (вкорочення від осадки), далі — витікання
      const L = c.s < res.sFill ? p.L0 - c.s : c.L;
      const D = c.s < res.sFill ? Math.min(res.Dc, Db * Math.sqrt(p.L0 / L)) : res.Dc;
      this.placeBillet(L, D, p.L0);
      const Lp = Math.max(0, c.s - res.sBt) * res.R;              // довжина виробу, мм
      const Lvis = Lp * a.kVis;
      this.setProduct(Lvis);
      this.setTemp(c.Tb, c.Tex ?? c.Tb);
      this.setGauge(c.F / res.pressFmax);
      // тріщини «ялинка»: нові позначки на щойно виштовхнутому металі
      if (res.crackAt && c.s >= res.crackAt.s) {
        const step = 0.09;
        a.lastMark ??= Lvis;
        while (Lvis - a.lastMark >= step) { a.lastMark += step; this.addMark(a.lastMark); }
      }
      for (const m of this.marks) m.mesh.position.x = XD + (Lvis - m.at) + 0.01;
      this.onProgress?.(idx + 1);
      if (a.t >= full) {
        if (res.stallAt) { a.phase = 'stall'; a.t = 0; }
        else { a.phase = 'butt'; a.t = 0; this.onProgress?.(n, true); }
      }
      return;
    }
    if (a.phase === 'stall') {
      a.t += dt;
      this.alarm.intensity = 8 * (0.5 + 0.5 * Math.sin(now * 14));
      this.ram.position.y = AY + Math.sin(now * 60) * 0.006;
      if (a.t > 1.2) { a.phase = 'done'; this.ram.position.y = AY; this.onProgress?.(res.curve.length, true); }
      return;
    }
    if (a.phase === 'butt') {
      // штемпель відходить, контейнер відсувається, ножиці відрізають прес-залишок — він падає в жолоб
      a.t += dt;
      const Lb = res.Lb * S;
      if (a.t < 0.6) {
        this.ram.position.x -= dt * 1.2; this.setGauge(0);
        if (!this.indirect) this.container.position.x = this.contX0 - (a.t / 0.6) * (Lb + 0.25);
        else {                                                                      // штемпель з матрицею виходить, витягаючи прес-залишок
          a.d0 ??= this.dieX; const x = a.d0 + (XD - a.d0) * a.t / 0.6;
          this.billet.position.x = x - Lb / 2; this.die.position.x = x + 0.06; this.dieX = x;
          this.stem.position.x = x + 0.12; this.stem.scale.x = Math.max(0.01, XD + 0.5 - x);
        }
      }
      else if (a.t < 1.0) {
        if (!this.butt.visible) {
          this.butt.visible = true; this.billet.visible = false;
          this.butt.scale.copy(this.billet.scale); this.butt.position.copy(this.billet.position); this.butt.rotation.set(0, 0, Math.PI / 2);
        }
        this.shear.position.y = this.shearY0 - (a.t - 0.6) / 0.4 * (this.rc * 2.6 + 0.5);
      } else if (a.t < 2.0) {
        const u = (a.t - 1.0);
        this.butt.position.y = Math.max(0.3 + Lb, AY - 4 * u * u);
        this.butt.position.z = Math.min(1.3, u * 2);
        this.butt.rotation.x = u * 2;
        this.shear.position.y = Math.min(this.shearY0, this.shear.position.y + dt * 3);
      } else a.phase = 'done';
    }
  }

  addMark(at) {
    // поперечна тріщина: тонке темне кільце-«зарубка» навколо виробу (характерний візерунок «ялинки»)
    let m;
    if (this.p.shape === 'bar') {                                   // шина: «ялинка» — шеврон на верхній грані
      const w = this.p.w * S * K, h = this.p.t * S * K / 2 + 0.003;
      m = new THREE.Group();
      for (const sg of [-1, 1]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, w * 0.48), this.crackMat);
        b.position.set(0, h, sg * w * 0.24); b.rotation.y = sg * 0.45; m.add(b);
      }
      m.position.set(XD, AY, 0);
    } else {                                                         // пруток / труба: дугова тріщина зверху–спереду–знизу
      const r = section(this.p).dc / 2 * S * K * 1.02;
      m = new THREE.Mesh(new THREE.TorusGeometry(r, Math.max(0.004, r * 0.08), 4, 16, Math.PI * 1.2), this.crackMat);
      m.rotation.set(0, Math.PI / 2, Math.PI * 0.4); m.position.set(XD, AY, 0);
    }
    this.cracks.add(m); this.marks.push({ mesh: m, at });
  }

  dispose() { this.stage.dispose(); }
}
