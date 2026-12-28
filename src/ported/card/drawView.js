// 3D-сцена волочіння: бухта катанки → волока → барабан. Діаметр дроту зменшується з кожним проходом.
import * as THREE from 'three';
import { Stage, metalMat, MAT_COLORS } from './stage.js';

const WS = 0.06; // масштаб діаметра дроту (перебільшено для наочності)

export class DrawView {
  constructor(canvas) {
    this.stage = new Stage(canvas, new THREE.Vector3(1.5, 4.2, 9.5), new THREE.Vector3(0, 1.3, 0));
    const s = this.stage.scene;
    const paint = new THREE.MeshStandardMaterial({ color: 0x4d5a3a, metalness: 0.3, roughness: 0.6 });
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; s.add(m); return m; };
    add(new THREE.BoxGeometry(7.5, 0.9, 1.6), paint, 0, 0.45, 0);                           // станина
    add(new THREE.BoxGeometry(0.8, 1.1, 1.0), metalMat(0x3a3e43), 0, 1.45, 0);               // волокотримач
    const cone = add(new THREE.CylinderGeometry(0.34, 0.12, 0.5, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8e2d0, metalness: 0.2, roughness: 0.2, side: THREE.DoubleSide }), -0.42, 1.35, 0);
    cone.rotation.z = Math.PI / 2;                                                           // конус волоки (твердий сплав)
    this.drum = add(new THREE.CylinderGeometry(1.0, 1.0, 0.9, 40), metalMat(0x50565c), 2.8, 1.85, 0);
    this.drum.rotation.x = Math.PI / 2;
    this.coil = add(new THREE.TorusGeometry(0.75, 0.16, 12, 40), metalMat(0x6b6e70), -3.0, 1.6, 0);
    this.coil.rotation.y = Math.PI / 2;
    this.wireMat = metalMat(0x8d8f92); this.wireMat.roughness = 0.25;
    this.wireIn = add(new THREE.CylinderGeometry(1, 1, 1, 20), this.wireMat, 0, 0, 0); this.wireIn.rotation.z = Math.PI / 2;
    this.wireOut = add(new THREE.CylinderGeometry(1, 1, 1, 20), this.wireMat, 0, 0, 0); this.wireOut.rotation.z = Math.PI / 2;
    this.drumWire = add(new THREE.TorusGeometry(1.02, 0.03, 8, 48), this.wireMat, 2.8, 1.85, 0);
    this.drumWire.rotation.y = 0; this.drumWire.scale.set(1, 1, 8);
    this.anim = null; this.broken = false;
    this.stage.updaters.push(dt => this.update(dt));
    this.setWire(6.5, 6.5, 'st3');
  }

  setWire(dIn, dOut, material) {
    this.wireMat.color.set(MAT_COLORS[material] || 0x888888);
    this.coil.material = this.wireMat;
    const rIn = Math.max(0.015, dIn * WS / 2), rOut = Math.max(0.01, dOut * WS / 2);
    // вхід: від бухти до волоки
    this.wireIn.scale.set(rIn, 2.6, rIn); this.wireIn.position.set(-1.75, 1.35, 0);
    // вихід: від волоки до барабана
    this.wireOut.scale.set(rOut, 2.15, rOut); this.wireOut.position.set(1.07, 1.35, 0); this.wireOut.rotation.set(0, 0, Math.PI / 2);
    this.drumWire.scale.set(1, 1, Math.max(2, rOut * 40));
    this.broken = false;
  }

  setup(p) { this.setWire(p.dIn, p.dIn, p.material); }
  live() {}
  play(res, p) {
    this.anim = { res, i: 0, t: 0, material: p.material, dIn: p.dIn };
    this.setWire(p.dIn, p.dIn, p.material);
  }

  update(dt) {
    const a = this.anim;
    const spin = a && a.i < a.res.passes.length && !this.broken ? 3 : 0.2;
    this.drum.rotation.y += dt * spin;
    this.coil.rotation.x += dt * spin * 0.6;
    if (!a || a.i >= a.res.passes.length) return;
    a.t += dt / 0.9;
    const p = a.res.passes[a.i];
    this.setWire(p.d0, p.d1, a.material);
    this.onProgress?.(a.i);
    if (a.res.broken === p.i && a.t > 0.5) {
      this.broken = true;
      this.wireOut.rotation.z = Math.PI / 2 + 0.5; this.wireOut.position.set(1.2, 0.95, 0.3);
      this.onProgress?.(a.i, true); a.i = a.res.passes.length; return;
    }
    if (a.t >= 1) { a.t = 0; a.i++; if (a.i >= a.res.passes.length) this.onProgress?.(a.i - 1, true); }
  }

  dispose() { this.stage.dispose(); }
}
