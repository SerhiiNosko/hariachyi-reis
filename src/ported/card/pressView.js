// 3D-сцена осадки: прес, бойки, заготовка з бочкою, свічення за температурою, тріщини, згин.
import * as THREE from 'three';
import { Stage, metalMat, MAT_COLORS } from './stage.js';
import { glowColor } from '../sim/materials.js';

const S = 0.022; // масштаб: 1 мм = 0.022 одиниці сцени

export class PressView {
  constructor(canvas) {
    this.stage = new Stage(canvas, new THREE.Vector3(6.8, 4.6, 9.6), new THREE.Vector3(0, 2.6, 0));
    const s = this.stage.scene;
    this.frame = new THREE.Group(); s.add(this.frame);
    this.billetMat = new THREE.MeshStandardMaterial({ color: 0x8d8f92, metalness: 0.7, roughness: 0.45, emissive: 0x000000 });
    this.billet = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1, 48), this.billetMat);
    this.billet.castShadow = true; s.add(this.billet);
    this.cracks = new THREE.Group(); s.add(this.cracks);
    this.glow = new THREE.PointLight(0xff7a2a, 0, 6, 1.5); s.add(this.glow);
    this.sparks = [];
    this.anim = null;
    this.stage.updaters.push((dt) => this.update(dt));
    this.setPress('screw');
    this.setBillet({ d0: 40, h0: 80, T: 20, material: 'st3' });
  }

  setPress(type) {
    if (this.pressType === type) return; this.pressType = type;
    const g = this.frame; g.clear();
    const iron = metalMat(0x3a3e43), dark = metalMat(0x24272b), paint = new THREE.MeshStandardMaterial({ color: type === 'hydro' ? 0x2f5f86 : 0x6a3b2a, metalness: 0.3, roughness: 0.6 });
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    add(new THREE.BoxGeometry(3.4, 0.6, 2.2), paint, 0, 0.3, 0);                // станина
    add(new THREE.BoxGeometry(2.2, 0.25, 1.6), dark, 0, 0.72, 0);                // стіл
    this.lowerDie = add(new THREE.CylinderGeometry(0.95, 0.95, 0.3, 40), iron, 0, 1.0, 0);
    const colH = 4.6;
    for (const [x, z] of (type === 'hydro' ? [[-1.3, -0.7], [1.3, -0.7], [-1.3, 0.7], [1.3, 0.7]] : [[-1.3, 0], [1.3, 0]]))
      add(new THREE.CylinderGeometry(0.13, 0.13, colH, 16), metalMat(0xb8bec4), x, 0.6 + colH / 2, z);
    add(new THREE.BoxGeometry(3.4, 0.7, 2.2), paint, 0, 0.6 + colH + 0.35, 0);    // поперечина
    this.ram = new THREE.Group(); g.add(this.ram);
    const slide = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 1.5), paint); slide.castShadow = true; this.ram.add(slide);
    const ud = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.3, 40), iron); ud.position.y = -0.4; ud.castShadow = true; this.ram.add(ud);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(type === 'hydro' ? 0.38 : 0.16, type === 'hydro' ? 0.38 : 0.16, 4, 20), metalMat(0xc9ced3)); rod.position.y = 2.2; this.ram.add(rod);
    if (type === 'hydro') {
      add(new THREE.CylinderGeometry(0.6, 0.6, 1.4, 24), paint, 0, 0.6 + colH + 1.3, 0);
    } else {
      this.flywheel = add(new THREE.CylinderGeometry(1.3, 1.3, 0.22, 40), dark, 0, 0.6 + colH + 1.1, 0);
    }
    this.topY = 0.6 + colH - 0.5;
    this.dieTop = 1.15;
  }

  /** Профіль бочки: r(y) для поточної висоти та «бочкуватості» b */
  billetGeom(d, h, barrel, bend = 0) {
    const pts = [];
    const N = 24, rm = d / 2;
    for (let i = 0; i <= N; i++) {
      const y = i / N; const k = 1 - (2 * y - 1) ** 2;
      pts.push(new THREE.Vector2(rm * (1 - barrel * 0.5 + barrel * k), y * h));
    }
    pts.unshift(new THREE.Vector2(0, 0)); pts.push(new THREE.Vector2(0, h));
    const geo = new THREE.LatheGeometry(pts, 56);
    if (bend) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h; p.setX(i, p.getX(i) + Math.sin(y * Math.PI) * bend); } geo.computeVertexNormals(); }
    return geo;
  }

  setBillet({ d0, h0, T, material }) {
    this.material = material;
    this.billetMat.color.set(MAT_COLORS[material] || 0x888888);
    this.billet.geometry.dispose(); this.billet.geometry = this.billetGeom(d0 * S, h0 * S, 0);
    this.billet.position.set(0, this.dieTop, 0);
    this.cracks.clear();
    this.setTemp(T);
    this.ram.position.y = this.topY;
    this.anim = null;
  }

  setTemp(T) {
    const [r, g, b] = glowColor(T);
    const hot = Math.min(1, Math.max(0, (T - 450) / 400));
    this.billetMat.color.set(MAT_COLORS[this.material] || 0x888888).multiplyScalar(1 - 0.85 * hot);
    this.billetMat.emissive.setRGB(r, g * 0.62, b * 0.3); this.billetMat.emissiveIntensity = 0.9;
    this.billetMat.roughness = T > 600 ? 0.8 : 0.45; this.billetMat.metalness = T > 600 ? 0.2 : 0.7;
    this.glow.color.setRGB(r || 0, g || 0, b || 0);
    this.glow.intensity = (r + g) * 6;
    this.glow.position.set(0.8, this.dieTop + 0.8, 1.2);
    this.T = T;
  }

  // ---- спільний інтерфейс View: setup(p), live(p), play(res, p), onProgress(upto, done), dispose() ----
  setup(p) {
    this.setPress(p.press);
    const V = Math.PI * p.partD ** 2 / 4 * p.partH;
    this.setBillet({ d0: p.d0, h0: V / (Math.PI * p.d0 ** 2 / 4), T: p.T0, material: p.material });
  }
  live(p) { this.setTemp(p.T0); }

  /** Програти пробу: res — результат simulateUpsetting */
  play(res, p) {
    const T0 = p.T0;
    this.setBillet({ d0: res.d0, h0: res.h0, T: res.Tstart, material: this.material });
    const buckle = res.defects.some(d => d.key === 'buckling');
    this.anim = { res, t: 0, phase: 'down', buckle, T0 };
  }

  update(dt) {
    if (this.flywheel) this.flywheel.rotation.y += dt * (this.anim && this.anim.phase !== 'done' ? 8 : 0.6);
    // іскри/окалина
    for (const p of this.sparks) {
      if (!p.alive) continue; p.age += dt;
      if (p.age > p.life) { p.alive = false; p.m.visible = false; continue; }
      p.v.y -= 9 * dt; p.m.position.addScaledVector(p.v, dt);
      if (p.m.position.y < 0.02) { p.m.position.y = 0.02; p.v.multiplyScalar(0.3); }
    }
    const a = this.anim; if (!a) return;
    const res = a.res, h0 = res.h0 * S;
    const contactY = this.dieTop + h0 + 0.55;
    if (a.phase === 'down') {
      this.ram.position.y = Math.max(contactY, this.ram.position.y - dt * 4);
      if (this.ram.position.y <= contactY + 1e-3) { a.phase = 'press'; a.t = 0; }
    } else if (a.phase === 'press') {
      const dur = 2.6;
      a.t += dt / dur;
      const n = res.curve.length, k = Math.min(1, a.t), idx = Math.min(n - 1, Math.floor(k * (n - 1)));
      const pt = res.curve[idx] || { h: res.h0, d: res.d0, T: res.Tstart, mu: 0.3 };
      const h = pt.h * S;
      const strain = Math.log(res.h0 / pt.h);
      const barrel = Math.min(0.35, (pt.mu || 0.3) * strain * 0.55);
      const bend = a.buckle ? Math.min(0.6, strain * 1.2) * res.d0 * S : 0;
      this.billet.geometry.dispose(); this.billet.geometry = this.billetGeom(pt.d * S, h, barrel, bend);
      this.ram.position.y = this.dieTop + h + 0.55;
      this.setTemp(pt.T);
      if (res.crackAt && pt.h <= res.crackAt.h && !this.cracks.children.length) this.addCracks(pt.d * S, h, barrel);
      if (res.crackAt && this.cracks.children.length) this.cracks.scale.set(1, h / this.cracks.userData.h, 1);
      if (pt.T > 700 && Math.random() < 0.5) this.spark(pt.d * S / 2, h);
      this.onProgress?.(idx + 1);
      if (k >= 1) { a.phase = 'up'; this.onProgress?.(n, true); }
    } else if (a.phase === 'up') {
      this.ram.position.y = Math.min(this.topY, this.ram.position.y + dt * 2.5);
      if (this.ram.position.y >= this.topY) a.phase = 'done';
    }
  }

  addCracks(d, h, barrel) {
    this.cracks.clear(); this.cracks.userData.h = h;
    const mat = new THREE.MeshBasicMaterial({ color: 0x120804 });
    const r = d / 2 * (1 + barrel * 0.5) + 0.004;
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + Math.random() * 0.3;
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.018, h * (0.35 + Math.random() * 0.25), 0.02), mat);
      c.position.set(Math.cos(a) * r, this.dieTop + h / 2, Math.sin(a) * r); c.rotation.y = -a; c.rotation.x = (Math.random() - 0.5) * 0.4;
      this.cracks.add(c);
    }
    this.cracks.position.y = 0; this.cracks.scale.set(1, 1, 1);
  }

  spark(r, h) {
    let p = this.sparks.find(q => !q.alive);
    if (!p) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: 0xffb35a }));
      this.stage.scene.add(m); p = { m }; this.sparks.push(p);
    }
    const a = Math.random() * Math.PI * 2;
    p.m.position.set(Math.cos(a) * r, this.dieTop + h * Math.random(), Math.sin(a) * r); p.m.visible = true;
    Object.assign(p, { v: new THREE.Vector3(Math.cos(a) * 2, 1 + Math.random() * 2, Math.sin(a) * 2), age: 0, life: 0.9, alive: true });
  }

  dispose() { this.stage.dispose(); }
}
