// Сітка збирачів: усе збудоване ділимо на клітини 480 м – один виклик на клітину, дальні клітини не малюємо.
import * as THREE from 'three';
import { Builder } from './build.js';
export const CELL = 480;
export class Props {
  constructor() { this.cells = new Map(); this.list = []; this.stats = { cells: 0, tris: 0 }; }
  at(x, z) { const k = Math.floor(x / CELL) * 1000 + Math.floor(z / CELL); let b = this.cells.get(k); if (!b) this.cells.set(k, b = new Builder()); return b; }
  meshes(material, root) {
    for (const b of this.cells.values()) {
      if (b.empty) continue; const g = b.geometry(), m = b.out = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; root.add(m); this.list.push(m); this.stats.cells++; this.stats.tris += g.index.count / 3;
    }
    this.cells.clear(); return this.list;
  }
  cull(f, far) { for (let i = 0; i < this.list.length; i++) { const m = this.list[i], s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - f.x, s.center.z - f.z) - s.radius < far; } }
}
const F1 = new THREE.Matrix4(), AX = new THREE.Vector3();
/** Поза екземпляра, що падає (t – предмет із knock.js): та сама, що й у вершин. base – матриця, коли він стоїть */
export function fallPose(t, base, out) { const k = 1 - Math.exp(-4.5 * t.t); return out.makeTranslation(t.x + t.px * t.go * k, t.y + t.rest * k, t.z + t.pz * t.go * k).multiply(F1.makeRotationY(t.turn * k)).multiply(F1.makeRotationAxis(AX.set(t.dz, 0, -t.dx), t.th)).multiply(F1.makeTranslation(-t.x, -t.y, -t.z)).multiply(base); }
