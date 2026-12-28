// 3D-сцена прокатки: реверсивна кліть дуо або кварто, станини, робочі (й опорні) валки, шпинделі, рольганги.
// Розкат проходить кліть прохід за проходом (напрям реверсується), стає тоншим і довшим, світиться за температурою.
// Показує: незахоплення (смуга зупиняється біля валків), перевантаження (спрацював запобіжник — валки стали),
// зупинку двигуна (валки повільно стають), крайові тріщини на кромках.
import * as THREE from 'three';
import { Stage, metalMat, MAT_COLORS } from './stage.js';
import { glowColor } from '../sim/materials.js';

const SR = 0.003;      // масштаб радіуса валків: 1 мм → 0.003
const Y0 = 2.1;        // рівень прокатки (верх нижнього робочого валка = рольганг)
const BARREL = 2.2;    // довжина бочки валка
const GAP0 = 0.6;      // відстань переднього кінця розкату від осі валків перед подачею
const BACKUP_D = 450;  // мм, опорні валки кварто
const thVis = h => 0.015 + 0.055 * Math.pow(h, 0.6);     // товщина: стиснута шкала, щоб тонка смуга була видима
const wVis = b => Math.max(0.3, Math.min(1.9, b * 0.003));

export class RollingView {
  constructor(canvas) {
    this.stage = new Stage(canvas, new THREE.Vector3(5.6, 4.6, 8.6), new THREE.Vector3(0, 1.9, 0));
    const s = this.stage.scene;
    this.mill = new THREE.Group(); s.add(this.mill);
    // розкат: вхідна частина, клин в осередку деформації, вихідна частина
    this.matIn = this.stripMat(); this.matOut = this.stripMat();
    const unit = new THREE.BoxGeometry(1, 1, 1);
    const mk = (m) => { const x = new THREE.Mesh(unit, m); x.castShadow = true; x.receiveShadow = true; s.add(x); return x; };
    this.inPart = mk(this.matIn); this.wedge = mk(this.matIn); this.outPart = mk(this.matOut);
    this.cracks = new THREE.Group(); s.add(this.cracks);
    const cm = new THREE.MeshBasicMaterial({ color: 0x0d0604 });
    for (let i = 0; i < 26; i++) { const c = new THREE.Mesh(unit, cm); c.userData.u = ((i >> 1) + 0.3 + 0.4 * Math.sin(i * 7.3)) / 13; c.userData.side = i % 2 ? 1 : -1; this.cracks.add(c); }
    this.cracks.visible = false;
    this.glow = new THREE.PointLight(0xff7a2a, 0, 7, 1.5); s.add(this.glow);
    this.alarm = new THREE.PointLight(0xff2010, 0, 9, 1.5); this.alarm.position.set(0, Y0 + 2.6, 1.6); s.add(this.alarm);
    this.sparks = [];
    this.anim = null;
    this.stage.updaters.push((dt, now) => this.update(dt, now));
  }

  stripMat() { return new THREE.MeshStandardMaterial({ color: 0x8d8f92, metalness: 0.7, roughness: 0.4, emissive: 0x000000 }); }

  /** Кліть: станини, валки, шпинделі, шестеренна кліть, двигун, рольганги */
  buildMill(stand, D) {
    const key = stand + D; if (this.millKey === key) return; this.millKey = key;
    const g = this.mill; g.clear();
    const quarto = stand === 'quarto';
    const rw = D / 2 * SR, rb = quarto ? BACKUP_D / 2 * SR : 0;
    this.rw = rw; this.rb = rb; this.quarto = quarto;
    const paint = new THREE.MeshStandardMaterial({ color: quarto ? 0x2f5f86 : 0x4d5a3a, metalness: 0.3, roughness: 0.6, emissive: 0x000000 });
    this.housingMat = paint;
    const iron = metalMat(0x3a3e43), roll = metalMat(0xb9c0c6), dark = metalMat(0x24272b);
    roll.roughness = 0.22;
    const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
    const stackR = rw + rb;                                   // половина ширини «пакета» валків
    const top = Y0 + 0.7 + 2 * stackR + 0.5;
    // фундаментна плита
    add(new THREE.BoxGeometry(2 * stackR + 1.6, 0.25, BARREL + 1.6), dark, 0, 0.125, 0);
    // дві станини (Walzenständer): стояки, верхня і нижня поперечини, натискний гвинт
    for (const z of [-(BARREL / 2 + 0.3), BARREL / 2 + 0.3]) {
      for (const x of [-(stackR + 0.28), stackR + 0.28]) add(new THREE.BoxGeometry(0.3, top, 0.42), paint, x, top / 2, z);
      add(new THREE.BoxGeometry(2 * stackR + 0.86, 0.45, 0.42), paint, 0, top + 0.2, z);
      add(new THREE.BoxGeometry(2 * stackR + 0.86, 0.3, 0.42), paint, 0, 0.4, z);
      add(new THREE.CylinderGeometry(0.09, 0.09, 0.9, 12), metalMat(0xc9ced3), 0, top + 0.5, z);
      add(new THREE.BoxGeometry(0.5, 0.35, 0.5), dark, 0, top + 0.95, z);    // привід натискного пристрою
    }
    // валки: групи обертаються навколо осі z
    const rollGroup = (r, len, y, mat) => {
      const grp = new THREE.Group(); grp.position.set(0, y, 0); g.add(grp);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 40), mat); body.rotation.x = Math.PI / 2; body.castShadow = true; grp.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, len + 0.9, 20), iron); neck.rotation.x = Math.PI / 2; grp.add(neck);
      for (let k = 0; k < 3; k++) {                          // мітки на торці — видно обертання
        const mark = new THREE.Mesh(new THREE.BoxGeometry(r * 1.6, 0.04, 0.02), dark);
        mark.rotation.z = k * Math.PI / 3; mark.position.z = len / 2 + 0.011; grp.add(mark);
      }
      return grp;
    };
    this.upper = rollGroup(rw, BARREL, Y0 + 0.5 + rw, roll);
    this.lower = rollGroup(rw, BARREL, Y0 - rw, roll);
    this.backU = quarto ? rollGroup(rb, BARREL - 0.2, 0, metalMat(0x8a9097)) : null;
    this.backL = quarto ? rollGroup(rb, BARREL - 0.2, Y0 - 2 * rw - rb, metalMat(0x8a9097)) : null;
    // подушки (Einbaustücke) нижнього валка
    for (const z of [-(BARREL / 2 + 0.3), BARREL / 2 + 0.3]) add(new THREE.BoxGeometry(2 * stackR + 0.3, 0.3, 0.3), iron, 0, Y0 - 2 * rw - 2 * rb - 0.1, z);
    // шпинделі → шестеренна кліть → двигун (позаду, z < 0)
    this.spindles = [];
    const zS = -(BARREL / 2 + 0.75) - 1.0;
    for (const which of ['u', 'l']) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.0, 12), metalMat(0x9aa1a8)); sp.rotation.x = Math.PI / 2;
      const grp = new THREE.Group(); grp.position.set(0, which === 'u' ? Y0 + 0.4 : Y0 - 0.2, zS); grp.add(sp);
      const fl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.08), dark); fl.position.z = 0.9; grp.add(fl);
      g.add(grp); this.spindles.push(grp);
    }
    add(new THREE.BoxGeometry(1.4, 1.6, 1.0), paint, 0, Y0 - 0.2, zS - 1.5);                       // шестеренна кліть
    this.motor = add(new THREE.CylinderGeometry(0.75, 0.75, 1.6, 28), new THREE.MeshStandardMaterial({ color: 0x5b3b2a, metalness: 0.4, roughness: 0.5, emissive: 0x000000 }), 0, 1.1, zS - 3.0);
    this.motor.rotation.x = Math.PI / 2;
    // рольганги з обох боків (реверсивна кліть)
    this.tableRollers = [];
    const rMat = metalMat(0x7b8288);
    for (const side of [-1, 1]) {
      const x0 = side * (stackR + 0.75), x1 = side * 6.5;
      add(new THREE.BoxGeometry(Math.abs(x1 - x0), 0.18, 0.12), iron, (x0 + x1) / 2, Y0 - 0.32, -1.05);
      add(new THREE.BoxGeometry(Math.abs(x1 - x0), 0.18, 0.12), iron, (x0 + x1) / 2, Y0 - 0.32, 1.05);
      for (let x = x0; Math.abs(x) <= 6.5; x += side * 0.42) {
        const r = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.0, 12), rMat); r.rotation.x = Math.PI / 2;
        const grp = new THREE.Group(); grp.position.set(x, Y0 - 0.09, 0); grp.add(r); g.add(grp); this.tableRollers.push(grp);
        const mk = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.02), dark); mk.position.z = 1.01; grp.add(mk);
      }
      for (const x of [x0 + side * 0.3, (x0 + x1) / 2, x1 - side * 0.3]) for (const z of [-1.05, 1.05]) add(new THREE.BoxGeometry(0.12, Y0 - 0.4, 0.12), iron, x, (Y0 - 0.4) / 2, z);
    }
    this.setGap(this.gapTh ?? 0.3);
  }

  /** Розхил валків (візуальна товщина після проходу) */
  setGap(th) {
    this.gapTh = th;
    this.upper.position.y = Y0 + th + this.rw;
    if (this.backU) this.backU.position.y = Y0 + th + 2 * this.rw + this.rb;
  }

  setTemp(mat, T) {
    const [r, g, b] = glowColor(T);
    mat.emissive.setRGB(r, g * 0.7, b * 0.35); mat.emissiveIntensity = 0.7;
    mat.roughness = T > 600 ? 0.8 : 0.4; mat.metalness = T > 600 ? 0.2 : 0.7;
    return r + g;
  }

  /** Розкласти розкат: s — координата вздовж руху (x = dir·s) */
  layout({ dir, front, k, Lin, Lout, thIn, thOut, w }) {
    const xb = this.biteX(thIn, thOut);
    const place = (m, s0, s1, th) => {
      const len = Math.max(1e-4, s1 - s0); m.visible = len > 2e-3;
      m.scale.set(len, th, w); m.position.set(dir * (s0 + s1) / 2, Y0 + th / 2, 0);
    };
    if (k <= 0) {                                          // ще перед валками
      place(this.inPart, front - Lin, front, thIn); this.wedge.visible = false; this.outPart.visible = false;
    } else {                                               // у валках: вихідна частина [front − Lout·k, front]
      place(this.inPart, -xb - Lin * (1 - k), -xb, thIn);
      place(this.wedge, -xb, 0, (thIn + thOut) / 2);
      if (k >= 1) { this.inPart.visible = false; this.wedge.visible = false; }
      place(this.outPart, front - Lout * k, front, thOut);
    }
    this.lay = { dir, front, k, Lin, Lout, thIn, thOut, w, xb };
    if (this.cracks.visible) this.layoutCracks();
  }

  biteX(thIn, thOut) { const r = this.rw, d = Math.max(0, thIn - thOut); return Math.min(0.55, Math.sqrt(Math.max(0, r * r - (r - d) ** 2))); }

  layoutCracks() {
    const { dir, k, Lin, Lout, thIn, thOut, w, xb, front } = this.lay;
    for (const c of this.cracks.children) {
      const u = c.userData.u;                              // 0 — хвіст, 1 — голова розкату
      let s, th;
      if (k > 0 && u >= 1 - k) { s = front - (1 - u) * Lout; th = thOut; }
      else if (k > 0) { s = -xb - (1 - k - u) * Lin; th = thIn; }
      else { s = front - (1 - u) * Lin; th = thIn; }
      const visible = this.crackAll || (k > 0 && u >= 1 - k);
      c.visible = visible;
      c.scale.set(0.025, th * 1.02, 0.09);
      c.position.set(dir * s, Y0 + th / 2, c.userData.side * (w / 2 - 0.035));
    }
  }

  // ---- спільний інтерфейс View ----
  setup(p) {
    this.anim = null;
    this.buildMill(p.stand, p.D);
    this.p = p;
    this.material = p.material;
    for (const m of [this.matIn, this.matOut]) m.color.set(MAT_COLORS[p.material] || 0x8a8d90);
    this.cracks.visible = false; this.crackAll = false;
    this.housingMat.emissive.set(0x000000); this.motor.material.emissive.set(0x000000); this.alarm.intensity = 0;
    const th = thVis(p.h0);
    this.setGap(th + 0.08);
    this.layout({ dir: 1, front: -GAP0, k: 0, Lin: 1.4, Lout: 0, thIn: th, thOut: th, w: wVis(p.b) });
    this.live(p);
  }
  live(p) {
    if (this.anim) return;
    const lum = this.setTemp(this.matIn, p.T0); this.setTemp(this.matOut, p.T0);
    this.glow.color.copy(this.matIn.emissive); this.glow.intensity = lum * 5; this.glow.position.set(-1.2, Y0 + 0.8, 1.4);
  }

  play(res, p) {
    this.setup(p);
    const n = res.passes.length;
    const pace = Math.pow(Math.min(1, 8 / Math.max(1, res.n)), 0.75);
    this.anim = { res, p, i: 0, phase: 'screw', t: 0, front: -GAP0, pace, n, spin: 0, Lcur: 1.4, h0: p.h0 };
    this.onProgress?.(1);
    if (!n) this.finish();
  }

  finish() { const a = this.anim; if (!a || a.done) return; a.done = true; this.onProgress?.(a.res.passes.length, true); }

  update(dt, now) {
    // іскри/окалина
    for (const q of this.sparks) {
      if (!q.alive) continue; q.age += dt;
      if (q.age > q.life) { q.alive = false; q.m.visible = false; continue; }
      q.v.y -= 9 * dt; q.m.position.addScaledVector(q.v, dt);
      if (q.m.position.y < 0.3) { q.m.position.y = 0.3; q.v.multiplyScalar(0.3); }
    }
    const a = this.anim;
    if (!a) { this.spinAll(dt * 0.3, 1); return; }
    const res = a.res, ps = res.passes[a.i];
    if (a.alarm) { const on = Math.sin(now * 14) > 0; this.housingMat.emissive.setRGB(on ? 0.6 : 0.1, 0, 0); this.alarm.intensity = on ? 18 : 2; }
    if (a.stalling) this.motor.material.emissive.setRGB(0.5 + 0.4 * Math.sin(now * 9), 0.12, 0);
    if (!ps || a.phase === 'end') { this.spinAll(dt * a.spin, a.dir || 1); a.spin = Math.max(0, a.spin - dt * 3); return; }
    const dir = a.i % 2 ? -1 : 1; a.dir = dir;
    const thIn = thVis(ps.hin), thOut = thVis(ps.hout), w = wVis(ps.b);
    const Lin = a.Lcur, Lout = Math.min(5, 1.4 * Math.pow(a.h0 / ps.hout, 0.55));
    const fail = res.fail && res.fail.pass === ps.i ? res.fail.key : null;
    const lumIn = this.setTemp(this.matIn, ps.T), lumOut = this.setTemp(this.matOut, ps.Tout ?? ps.T);
    this.glow.color.copy(this.matIn.emissive); this.glow.intensity = Math.max(lumIn, lumOut) * 6; this.glow.position.set(0, Y0 + 0.6, 1.5);
    const xb = this.biteX(thIn, thOut);
    a.t += dt / a.pace;
    if (a.phase === 'screw') {                               // натискний пристрій виставляє розхил
      const k = Math.min(1, a.t / 0.2);
      this.setGap(this.gapTh + (thOut - this.gapTh) * k);
      this.layout({ dir, front: a.front, k: 0, Lin, Lout, thIn, thOut, w });
      if (k >= 1) { a.phase = 'feed'; a.t = 0; }
    } else if (a.phase === 'feed') {                         // подача рольгангом до валків
      a.spin = 1;
      const k = Math.min(1, a.t / 0.25);
      a.front = -GAP0 + (GAP0 - xb) * k;
      this.layout({ dir, front: a.front, k: 0, Lin, Lout, thIn, thOut, w });
      this.spinAll(dt, dir);
      if (k >= 1) { a.phase = fail === 'rlNoBite' ? 'refuse' : 'roll'; a.t = 0; }
    } else if (a.phase === 'refuse') {                       // незахоплення: валки ковзають по торцю, смуга стоїть
      this.spinAll(dt * 1.5, dir);
      const jit = Math.sin(a.t * 60) * 0.015;
      this.layout({ dir, front: -xb - 0.01 + jit, k: 0, Lin, Lout, thIn, thOut, w });
      if (Math.random() < 0.3 && ps.T > 650) this.spark(dir * -xb, Y0 + thIn, w);
      if (a.t > 1.4) { a.phase = 'end'; a.spin = 1.5; this.finish(); }
    } else if (a.phase === 'roll') {
      const dur = 0.65;
      let k = Math.min(1, a.t / dur);
      const kStop = fail === 'rlOverload' ? 0.14 : fail === 'rlStall' ? 0.3 : 2;
      if (k >= kStop) {
        k = kStop;
        if (fail === 'rlOverload') { a.alarm = true; a.spin = 0; }
        else { a.stalling = true; a.spin = Math.max(0, a.spin - dt * 1.2); }
        if (a.t > dur * kStop + 1.6) { a.phase = 'end'; this.finish(); }
      }
      if (ps.i === res.edgeAt?.pass) { this.cracks.visible = true; }
      this.spinAll(dt * a.spin * 1.5, dir);
      this.layout({ dir, front: Lout * k, k, Lin, Lout, thIn, thOut, w });
      if (ps.T > 700 && Math.random() < 0.6 && k < kStop) this.spark(dir * -xb, Y0 + thIn, w);
      if (k >= 1) { a.phase = 'exit'; a.t = 0; }
    } else if (a.phase === 'exit') {                         // вихід за валки, реверс
      const k = Math.min(1, a.t / 0.2);
      this.spinAll(dt * 1.5, dir);
      this.layout({ dir, front: Lout + GAP0 * k, k: 1, Lin, Lout, thIn, thOut, w });
      if (k >= 1) {
        if (this.cracks.visible) this.crackAll = true;
        a.Lcur = Lout; a.front = -GAP0; a.i++; a.t = 0; a.phase = 'screw';
        if (a.i >= res.passes.length) { a.phase = 'end'; a.spin = 0.5; this.finish(); }
        else {
          // смуга тепер на вході для наступного проходу (напрям реверсується)
          const nx = res.passes[a.i];
          this.onProgress?.(a.i + 1);
          this.layout({ dir: -dir, front: -GAP0, k: 0, Lin: Lout, Lout, thIn: thVis(nx.hin), thOut: thVis(nx.hout), w: wVis(nx.b) });
        }
      }
    }
  }

  spinAll(dt, dir) {
    if (!this.upper) return;
    const w = dt * 3.2 / Math.max(0.15, this.rw);
    this.upper.rotation.z -= w * dir; this.lower.rotation.z += w * dir;
    if (this.backU) { this.backU.rotation.z += w * dir * this.rw / this.rb; this.backL.rotation.z -= w * dir * this.rw / this.rb; }
    this.spindles[0].rotation.z -= w * dir; this.spindles[1].rotation.z += w * dir;
    for (const r of this.tableRollers) r.rotation.z -= dt * 3.2 / 0.09 * dir;
  }

  spark(x, y, w) {
    let q = this.sparks.find(o => !o.alive);
    if (!q) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: 0xffb35a }));
      this.stage.scene.add(m); q = { m }; this.sparks.push(q);
    }
    q.m.position.set(x, y, (Math.random() - 0.5) * w); q.m.visible = true;
    Object.assign(q, { v: new THREE.Vector3((Math.random() - 0.5) * 2, 1 + Math.random() * 2, (Math.random() - 0.5) * 2), age: 0, life: 0.8, alive: true });
  }

  dispose() { this.stage.dispose(); }
}
