// Збирач геометрії: багато дрібних деталей → одна сітка з атрибутами матеріалу (шар текстури, шорсткість, метал, світіння).
import * as THREE from 'three';
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color();
const colors = new Map();
/** sRGB-hex → лінійний колір (із кешем) */
export const lin = hex => { let c = colors.get(hex); if (!c) { _c.set(hex); c = [_c.r, _c.g, _c.b]; colors.set(hex, c); } return c; };
export const MAT = { tex: 0, rough: 0.85, metal: 0, emit: 0 };

export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.mat = []; this.uv = []; this.idx = []; this.sd = []; this.seed = 0; this.m = new THREE.Matrix4(); this.stack = []; this.nm = new THREE.Matrix3(); }
  get empty() { return !this.idx.length; }
  get count() { return this.pos.length / 3; }
  push(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.stack.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); if (s !== 1) this.m.scale(new THREE.Vector3(s, s, s)); this.nm.getNormalMatrix(this.m); return this; }
  mul(mat) { this.stack.push(this.m.clone()); this.m.multiply(mat); this.nm.getNormalMatrix(this.m); return this; }
  pop() { this.m.copy(this.stack.pop()); this.nm.getNormalMatrix(this.m); return this; }
  vert(x, y, z, nx, ny, nz, u, v, c, o) {
    _v.set(x, y, z).applyMatrix4(this.m); _n.set(nx, ny, nz).applyMatrix3(this.nm).normalize();
    this.pos.push(_v.x, _v.y, _v.z); this.nor.push(_n.x, _n.y, _n.z); this.uv.push(u, v);
    const l = Array.isArray(c) ? c : lin(c); this.col.push(l[0], l[1], l[2]); this.sd.push(this.seed);
    this.mat.push(o.tex ?? 0, o.rough ?? 0.85, o.metal ?? 0, o.emit ?? 0); return this.pos.length / 3 - 1;
  }
  /** Чотирикутник a,b,c,d проти годинникової, якщо дивитися з боку нормалі; uv – у метрах / scale */
  quad(a, b, c, d, col, o = {}, su, sv) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const k = o.scale ?? 1, W = su ?? Math.hypot(ux, uy, uz) / k, H = sv ?? Math.hypot(vx, vy, vz) / k, u0 = o.u0 ?? 0, v0 = o.v0 ?? 0;
    const i = this.vert(...a, nx, ny, nz, u0, v0, col, o); this.vert(...b, nx, ny, nz, u0 + W, v0, col, o); this.vert(...c, nx, ny, nz, u0 + W, v0 + H, col, o); this.vert(...d, nx, ny, nz, u0, v0 + H, col, o);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  tri(a, b, c, col, o = {}) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], k = o.scale ?? 1;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, w = Math.hypot(ux, uy, uz) || 1, t = (ux * vx + uy * vy + uz * vz) / w, h = Math.hypot(nx, ny, nz) / w;
    const i = this.vert(...a, nx, ny, nz, 0, 0, col, o); this.vert(...b, nx, ny, nz, w / k, 0, col, o); this.vert(...c, nx, ny, nz, t / k, h / k, col, o); this.idx.push(i, i + 1, i + 2); return this;
  }
  /** Паралелепіпед: x,z – центр, y – низ. skip – рядок граней, яких не треба: 't','b','n','s','e','w' */
  box(x, y, z, w, h, d, col, o = {}) {
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, g = y + h, s = o.skip ?? 'b', top = o.top ? { ...o, ...o.top } : o, tc = o.top?.col ?? col;
    if (!s.includes('s')) this.quad([a, y, f], [b, y, f], [b, g, f], [a, g, f], col, o);
    if (!s.includes('n')) this.quad([b, y, e], [a, y, e], [a, g, e], [b, g, e], col, o);
    if (!s.includes('e')) this.quad([b, y, f], [b, y, e], [b, g, e], [b, g, f], col, o);
    if (!s.includes('w')) this.quad([a, y, e], [a, y, f], [a, g, f], [a, g, e], col, o);
    if (!s.includes('t')) this.quad([a, g, f], [b, g, f], [b, g, e], [a, g, e], tc, top);
    if (!s.includes('b')) this.quad([a, y, e], [b, y, e], [b, y, f], [a, y, f], col, o);
    return this;
  }
  /** Брус між двома точками (профіль w × h) */
  beam(p, q, w, h, col, o = {}) {
    const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), L = d.length(); if (L < 1e-4) return this; d.divideScalar(L);
    const up = Math.abs(d.y) > 0.98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), X = new THREE.Vector3().crossVectors(up, d).normalize(), Y = new THREE.Vector3().crossVectors(d, X);
    this.mul(new THREE.Matrix4().makeBasis(X, Y, d).setPosition(...p)); this.box(0, -h / 2, L / 2, w, h, L, col, { skip: '', ...o }); return this.pop();
  }
  /** Тіло обертання: профіль [[r, y], …] знизу вгору */
  lathe(x, y, z, prof, seg, col, o = {}) {
    const k = o.scale ?? 1; let v = 0;
    for (let j = 0; j + 1 < prof.length; j++) {
      const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], L = Math.hypot(r1 - r0, y1 - y0) || 1, ny = (r0 - r1) / L, nr = (y1 - y0) / L, base = this.pos.length / 3, R = Math.max(r0, r1);
      for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); this.vert(x + c * r0, y + y0, z - s * r0, c * nr, ny, -s * nr, i / seg * Math.PI * 2 * R / k, v, col, o); this.vert(x + c * r1, y + y1, z - s * r1, c * nr, ny, -s * nr, i / seg * Math.PI * 2 * R / k, v + L / k, col, o); }
      for (let i = 0; i < seg; i++) { const q = base + i * 2; if (r0 > 1e-4) this.idx.push(q, q + 2, q + 3); if (r1 > 1e-4) this.idx.push(q, q + 3, q + 1); }
      v += L / k;
    }
    return this;
  }
  cyl(x, y, z, r, h, seg, col, o = {}) { const p = [[r, 0], [o.r1 ?? r, h]]; if (!o.open) p.push([0, h]); return this.lathe(x, y, z, p, seg, col, o); }
  /** Циліндр між двома точками */
  rod(p, q, r, seg, col, o = {}) {
    const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), L = d.length(); if (L < 1e-4) return this;
    this.mul(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(L))).setPosition(...p));
    this.lathe(0, 0, 0, o.caps ? [[0, 0], [r, 0], [o.r1 ?? r, L], [0, L]] : [[r, 0], [o.r1 ?? r, L]], seg, col, o); return this.pop();
  }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.pos.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    const nn = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nn[i * 4 + k] = Math.round(this.nor[i * 3 + k] * 127); g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true));
    const cc = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) cc[i * 4 + k] = Math.min(255, Math.round(Math.sqrt(this.col[i * 3 + k]) * 255)); cc[i * 4 + 3] = this.sd[i] * 255; } g.setAttribute('aCol', new THREE.BufferAttribute(cc, 4, true));   // корінь: більше точності в тінях
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.mat, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
