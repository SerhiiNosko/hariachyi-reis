// 3D-сцена глибокого витягування: прес, пуансон, матриця з радіусом r_м, притискач (кільце або гільза),
// заготовка-диск → стакан (LatheGeometry): фланець зменшується, стінка росте; гофри, відрив дна.
import * as THREE from 'three';
import { Stage, metalMat, MAT_COLORS } from './stage.js';
import { drawPlan } from '../sim/deepdrawing.js';

const Y0 = 2.0;                 // верх матриці (дзеркало штампа)
const COLORS = { ...MAT_COLORS, dc04: 0xa3a8ad };
/** Подвоїти внутрішні точки профілю, щоб кути лишалися гострими (окремі нормалі) */
const sharp = pts => pts.flatMap((q, i) => (i && i < pts.length - 1 ? [q, q.clone()] : [q]));

export class DeepDrawingView {
  constructor(canvas) {
    this.stage = new Stage(canvas, new THREE.Vector3(3.4, 2.4, 6.8), new THREE.Vector3(0, 1.75, 0));
    const s = this.stage.scene;
    const paint = new THREE.MeshStandardMaterial({ color: 0x2f6f5f, metalness: 0.3, roughness: 0.6 });
    const dark = metalMat(0x2a2d31), steel = metalMat(0xb8bec4);
    const add = (geo, mat, x, y, z, parent = s) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
    add(new THREE.BoxGeometry(3.6, 0.6, 2.2), paint, 0, 0.3, 0);                       // станина
    for (const x of [-1.05, 1.05]) add(new THREE.BoxGeometry(0.4, Y0 - 0.82, 1.4), metalMat(0x6b7178), x * 1.1, 0.6 + (Y0 - 0.82) / 2, 0); // підкладні плити (вікно для стакана)
    for (const x of [-1.4, 1.4]) add(new THREE.BoxGeometry(0.45, 5.4, 0.5), paint, x, 0.6 + 2.7, -0.85); // задні стояки: спереду відкрито
    add(new THREE.BoxGeometry(3.3, 0.8, 1.2), paint, 0, 6.4, -0.5);                     // траверса
    this.fly = add(new THREE.CylinderGeometry(0.9, 0.9, 0.25, 40), dark, 0, 6.6, -1.25); this.fly.rotation.x = Math.PI / 2; // маховик
    this.ram = new THREE.Group(); s.add(this.ram);
    this.punchMat = steel;
    this.slide = add(new THREE.BoxGeometry(2.2, 0.5, 1.4), paint, 0, 2.3, 0, this.ram);
    this.tools = new THREE.Group(); s.add(this.tools);
    this.sheetMat = new THREE.MeshStandardMaterial({ color: 0xa3a8ad, metalness: 0.6, roughness: 0.32, side: THREE.DoubleSide });
    this.part = add(new THREE.BufferGeometry(), this.sheetMat, 0, Y0, 0);
    this.bottom = add(new THREE.BufferGeometry(), this.sheetMat, 0, Y0, 0); this.bottom.visible = false;
    this.anim = null;
    this.stage.updaters.push(dt => this.update(dt));
  }

  /** Масштаб і геометрія за параметрами: k — одиниць сцени на мм */
  setGeom(p, ds) {
    this.D = p.D; this.t = p.t; this.ds = ds; this.rdT = p.rdT;
    const hFinal = (p.D * p.D - ds[ds.length - 1] ** 2) / (4 * ds[ds.length - 1]);
    this.k = Math.min(1.9 / p.D, 1.15 / Math.max(1, hFinal));
    this.tv = Math.max(0.018, p.t * this.k * 1.5);
    this.sheetMat.color.set(COLORS[p.material] || 0x999999);
  }

  /** Інструмент для витяжки i: пуансон, матриця з радіусом, притискач (кільце для 1-ї, гільза для повторних) */
  setTools(i) {
    const { k, tv, t, ds } = this, g = this.tools;
    g.children.forEach(m => m.geometry.dispose()); g.clear();
    this.punch?.geometry.dispose(); if (this.punch) this.ram.remove(this.punch);
    const dNow = ds[i], dPrev = i ? ds[i - 1] : this.D;
    const rP = Math.max(0.02, (dNow - t) / 2 * k), rDie = (dNow + t) / 2 * k + tv * 0.3, rdv = Math.max(0.025, this.rdT * t * k), H = 0.22, Rout = 1.35;
    // матриця: профіль обертання із заокругленою кромкою r_м
    const pts = [new THREE.Vector2(rDie, -H), new THREE.Vector2(Rout, -H), new THREE.Vector2(Rout, 0), new THREE.Vector2(rDie + rdv, 0)];
    for (let a = 1; a <= 8; a++) { const f = Math.PI / 2 + a / 8 * Math.PI / 2; pts.push(new THREE.Vector2(rDie + rdv + Math.cos(f) * rdv, -rdv + Math.sin(f) * rdv)); }
    pts.push(new THREE.Vector2(rDie, -H));
    const die = new THREE.Mesh(new THREE.LatheGeometry(sharp(pts.slice(0, 4)).concat(pts.slice(4)), 64), metalMat(0x5a6067)); die.position.y = Y0; die.castShadow = die.receiveShadow = true; g.add(die);
    // притискач
    // притискач напівпрозорий, щоб було видно фланець під ним
    const hm = new THREE.MeshStandardMaterial({ color: 0xc89b4a, metalness: 0.5, roughness: 0.4, transparent: true, opacity: 0.35, depthWrite: false });
    let holder;
    if (i === 0) {
      const r0 = rDie + 0.01, hp = [new THREE.Vector2(r0, 0), new THREE.Vector2(1.25, 0), new THREE.Vector2(1.25, 0.16), new THREE.Vector2(r0, 0.16), new THREE.Vector2(r0, 0)];
      holder = new THREE.Mesh(new THREE.LatheGeometry(sharp(hp), 64), hm); holder.position.y = Y0 + tv;
    } else {
      const ro = Math.max(rP + 0.02, (dPrev - t) / 2 * k - tv * 0.6), ri = rP + 0.01;
      const hp = [new THREE.Vector2(ri, 0), new THREE.Vector2(ro, 0), new THREE.Vector2(ro, 0.7), new THREE.Vector2(ri, 0.7), new THREE.Vector2(ri, 0)];
      holder = new THREE.Mesh(new THREE.LatheGeometry(sharp(hp), 64), hm); holder.position.y = Y0 + tv;
    }
    holder.castShadow = true; g.add(holder);
    this.holder = holder;
    // пуансон: початок групи ram — торець пуансона
    this.punch = new THREE.Mesh(new THREE.CylinderGeometry(rP, rP, 2.0, 48), this.punchMat); this.punch.position.y = 1.0; this.punch.castShadow = true;
    this.ram.add(this.punch);
    this.slide.position.y = 2.25;
    this.dNow = dNow; this.dPrev = dPrev; this.drawIdx = i;
  }

  /** Профіль заготовки/стакана. st: {first, rm, hNew, Ra, rp, hOld} у мм; wr — гофри фланця, ww — гофри стінки, cut — висота відриву */
  setPart(st, wr = 0, ww = 0, cut = null) {
    const { k, tv } = this, h2 = tv / 2;
    const rm = st.rm * k, hN = Math.max(0.002, st.hNew * k);
    const P = (x, y) => new THREE.Vector2(Math.max(0, x), y);
    let pts;
    const y0 = cut != null ? -hN + cut : -hN;
    const head = cut != null ? [P(rm + h2, y0)] : [P(0, -hN), P(rm + h2, -hN)];
    const tail = cut != null ? [P(rm - h2, y0)] : [P(rm - h2, -hN + tv), P(0, -hN + tv)];
    if (st.first) {
      const Ra = Math.max(rm + h2, st.Ra * k);
      pts = [...head, P(rm + h2, 0), P(Ra, 0), P(Ra, tv), P(rm - h2, tv), ...tail];
    } else {
      const rp = st.rp * k, hO = Math.max(tv, st.hOld * k);
      pts = [...head, P(rm + h2, 0), P(rp + h2, 0), P(rp + h2, hO), P(rp - h2, hO), P(rp - h2, tv), P(rm - h2, tv), ...tail];
    }
    const geo = new THREE.LatheGeometry(sharp(pts), 72);
    if (wr || ww || cut != null) {
      const a = geo.attributes.position, Ra = st.first ? st.Ra * k : rm;
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i), y = a.getY(i), z = a.getZ(i), r = Math.hypot(x, z), th = Math.atan2(z, x);
        if (wr && st.first && y > -1e-4 && r > rm + h2 && Ra > rm) a.setY(i, y + wr * Math.sin(14 * th) * ((r - rm) / (Ra - rm)) ** 1.5);
        if (ww && y < 0 && y > -6 * this.rdT * this.t * k) { const f = 1 + ww * Math.sin(18 * th) * (1 + y / (6 * this.rdT * this.t * k)) / Math.max(r, 1e-3); a.setX(i, x * f); a.setZ(i, z * f); }
        if (cut != null && Math.abs(y - y0) < 1e-4) a.setY(i, y + 0.03 * Math.sin(9 * th) + 0.015 * Math.sin(23 * th));
      }
    }
    geo.computeVertexNormals();
    this.part.geometry.dispose(); this.part.geometry = geo;
  }

  /** Відірване дно: коротка «чашечка», що падає вниз */
  tearBottom(rmMm, hNewMm, cut) {
    const { k, tv } = this, rm = rmMm * k, hN = hNewMm * k, h2 = tv / 2;
    const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(rm + h2, 0), new THREE.Vector2(rm + h2, cut), new THREE.Vector2(rm - h2, cut), new THREE.Vector2(rm - h2, tv), new THREE.Vector2(0, tv)];
    const geo = new THREE.LatheGeometry(pts, 72), a = geo.attributes.position;
    for (let i = 0; i < a.count; i++) if (Math.abs(a.getY(i) - cut) < 1e-4) { const th = Math.atan2(a.getZ(i), a.getX(i)); a.setY(i, cut + 0.03 * Math.sin(9 * th) + 0.015 * Math.sin(23 * th)); }
    geo.computeVertexNormals();
    this.bottom.geometry.dispose(); this.bottom.geometry = geo;
    this.bottom.position.set(0, Y0 - hN, 0); this.bottom.rotation.set(0, 0, 0); this.bottom.visible = true;
    this.fall = { v: 0, spin: 0.6 };
  }

  // ---- спільний інтерфейс View ----
  setup(p) {
    this.anim = null; this.fall = null; this.bottom.visible = false;
    this.setGeom(p, drawPlan(p.D, p.d, p.t, p.draws, p.m1));
    this.setTools(0);
    this.setPart({ first: true, rm: this.ds[0] / 2, hNew: 0, Ra: p.D / 2 });
    this.ram.position.y = Y0 + 1.6;
  }
  live(p) { this.setup(p); }

  play(res, p) {
    this.setup({ ...p, D: res.D });
    const wrinkle = res.defects.find(d => d.key === 'wrinkle' || d.key === 'wrinkleScrap');
    const wall = res.defects.find(d => d.key === 'wallWrinkle' || d.key === 'wallWrinkleScrap');
    this.anim = { res, phase: 'down', draw: 0, t: 0, idx: 0, done: false,
      wr: wrinkle ? (wrinkle.scrap ? 0.07 : 0.035) : 0, ww: wall ? (wall.scrap ? 0.03 : 0.015) : 0 };
  }

  /** Стан геометрії для точки кривої */
  stateAt(pt) {
    const R = this.D / 2;
    if (pt.draw === 1) return { first: true, rm: pt.dNow / 2, hNew: pt.sd, Ra: pt.Da / 2 };
    const rp = pt.dPrev / 2, rho = pt.rho;
    const hOld = rho <= rp ? (R * R - rp * rp) / (2 * rp) : (R * R - rho * rho) / (2 * rp);
    return { first: false, rm: pt.dNow / 2, hNew: pt.sd, rp, hOld: Math.max(0, hOld) };
  }

  finish(a) { if (!a.done) { a.done = true; this.onProgress?.(a.res.curve.length, true); } }

  update(dt) {
    this.fly.rotation.y += dt * (this.anim && this.anim.phase !== 'end' ? 6 : 0.5);
    if (this.fall && this.bottom.visible) {
      const f = this.fall; f.v += 9 * dt; this.bottom.position.y -= f.v * dt; this.bottom.rotation.x += f.spin * dt;
      if (this.bottom.position.y < 0.62) { this.bottom.position.y = 0.62; this.fall = null; }
    }
    const a = this.anim; if (!a) return;
    const res = a.res, pts = res.curve;
    const drawPts = pts.filter(q => q.draw === a.draw + 1);
    const contact = Y0 + this.tv;
    if (a.phase === 'down') {
      this.ram.position.y = Math.max(contact, this.ram.position.y - dt * 3);
      if (this.ram.position.y <= contact + 1e-3) { a.phase = 'press'; a.t = 0; }
    } else if (a.phase === 'press') {
      const last = drawPts[drawPts.length - 1], stage = res.stages[a.draw];
      a.t += dt / (1.2 + 0.8 * Math.min(1, last.sd / stage.sEnd));
      const kk = Math.min(1, a.t) * (last.sd / stage.sEnd);
      // знайти точку за часткою повного ходу (обірвана витяжка закінчується раніше)
      let j = 0; while (j < drawPts.length - 1 && drawPts[j + 1].sd <= kk * stage.sEnd) j++;
      const pt = drawPts[j], st = this.stateAt(pt);
      const prog = pt.sd / stage.sEnd;
      this.setPart(st, a.draw === 0 ? a.wr * Math.min(1, prog * 1.6) : 0, a.ww * Math.min(1, prog * 2));
      this.ram.position.y = contact - st.hNew * this.k;
      const gi = pts.indexOf(pt);
      this.onProgress?.(gi + 1);
      if (a.t >= 1) {
        if (res.tear && res.tear.draw === a.draw + 1) {
          const cut = Math.min(st.hNew * this.k * 0.5, Math.max(this.tv * 2, 0.06));
          this.setPart(st, 0, 0, cut); this.tearBottom(st.rm, st.hNew, cut);
          a.phase = 'up'; a.last = true; this.finish(a);
        } else if (a.draw + 1 >= res.stages.length) { a.phase = 'up'; a.last = true; this.finish(a); }
        else a.phase = 'up';
      }
    } else if (a.phase === 'up') {
      this.ram.position.y = Math.min(Y0 + 1.6, this.ram.position.y + dt * 2.5);
      if (this.ram.position.y >= Y0 + 1.6) {
        if (a.last) { a.phase = 'end'; return; }
        // наступна витяжка: стакан перекладають на новий штамп дном донизу
        const prevD = res.ds[a.draw];
        a.draw++; this.setTools(a.draw);
        const R = this.D / 2, rp = prevD / 2;
        this.setPart({ first: false, rm: res.ds[a.draw] / 2, hNew: 0, rp, hOld: (R * R - rp * rp) / (2 * rp) });
        a.phase = 'down';
      }
    }
  }

  dispose() { this.stage.dispose(); }
}
