// Будівельні блоки цеху: процедурні текстури, матеріали, збирання геометрії в пакети (один виклик малювання на матеріал).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { glowColor } from '../ported/sim/materials.js';

// ---------- шум без швів ----------
const hash = (x, y, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
export function noiseTile(size, cells, octaves, seed = 1) {
  const out = new Float32Array(size * size);
  let amp = 1, sum = 0;
  for (let o = 0, c = cells; o < octaves; o++, c *= 2, amp *= 0.5) {
    const g = new Float32Array(c * c); for (let i = 0; i < c * c; i++) g[i] = hash(i % c, (i / c) | 0, seed + o);
    for (let y = 0; y < size; y++) {
      const fy = y / size * c, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), y1 = (y0 + 1) % c;
      for (let x = 0; x < size; x++) {
        const fx = x / size * c, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % c;
        const a = g[y0 * c + x0], b = g[y0 * c + x1], d = g[y1 * c + x0], e = g[y1 * c + x1];
        out[y * size + x] += amp * (a + (b - a) * sx + (d - a) * sy + (a - b - d + e) * sx * sy);
      }
    }
    sum += amp;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}
function texture(size, fn, srgb = false) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const x = cv.getContext('2d'), im = x.createImageData(size, size), c = [0, 0, 0];
  for (let i = 0; i < size * size; i++) { fn(i, i % size, (i / size) | 0, c); im.data[i * 4] = c[0] * 255; im.data[i * 4 + 1] = c[1] * 255; im.data[i * 4 + 2] = c[2] * 255; im.data[i * 4 + 3] = 255; }
  x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function canvasTexture(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Набір матеріалів цеху. Кольори деталей – у вершинах, фактура – у спільних текстурах, розгорнутих за світовими координатами */
export function createMaterials(quality) {
  const S = quality.id === 'low' ? 256 : 512, n1 = noiseTile(S, 6, 5, 3), n2 = noiseTile(S, 24, 4, 11), n3 = noiseTile(S, 3, 4, 29);
  const cl = v => Math.min(1, Math.max(0, v)), tex = [];
  const T = (...a) => { const t = texture(S, ...a); tex.push(t); return t; };
  const chip = i => cl((n2[i] * 0.6 + n1[i] * 0.4 - 0.76) * 14);                        // відколи фарби
  const enamelMap = T((i, x, y, c) => { const k = 0.80 + 0.2 * cl(n3[i] * 1.5 - 0.2) - 0.13 * chip(i), g = 0.06 * cl(n1[i] - 0.5); c[0] = cl(k + g); c[1] = cl(k); c[2] = cl(k - g); }, true);
  const enamelRough = T((i, x, y, c) => { c[0] = 0; c[1] = cl(0.38 + 0.38 * n1[i] + 0.15 * chip(i)); c[2] = cl(0.05 + 0.3 * chip(i)); });
  const enamelBump = T((i, x, y, c) => { c[0] = c[1] = c[2] = cl(0.6 + 0.25 * (n2[i] - 0.5) - 0.25 * chip(i)); });
  const steelMap = T((i, x, y, c) => { const k = 0.86 + 0.07 * hash(0, y, 5) + 0.12 * (n1[i] - 0.5); c[0] = cl(k + 0.02); c[1] = cl(k); c[2] = cl(k - 0.02); }, true);
  const steelRough = T((i, x, y, c) => { c[0] = 0; c[1] = cl(0.24 + 0.1 * hash(0, y, 7) + 0.5 * cl(n3[i] - 0.4)); c[2] = 1; });
  const castMap = T((i, x, y, c) => { const k = 0.68 + 0.36 * n1[i] + 0.12 * (n2[i] - 0.5), r = cl((n3[i] - 0.56) * 3); c[0] = cl(k * (1 + 0.1 * r)); c[1] = cl(k * (1 - 0.03 * r)); c[2] = cl(k * (1 - 0.13 * r)); }, true);
  const castRough = T((i, x, y, c) => { c[0] = 0; c[1] = cl(0.55 + 0.4 * n2[i]); c[2] = cl(0.85 - 0.6 * cl((n3[i] - 0.52) * 3)); });
  const castBump = T((i, x, y, c) => { c[0] = c[1] = c[2] = n2[i]; });
  const wallMap = T((i, x, y, c) => { const k = 0.72 + 0.4 * n1[i] - 0.25 * cl((n3[i] - 0.55) * 4); c[0] = cl(k); c[1] = cl(k * 0.985); c[2] = cl(k * 0.96); }, true);
  const std = o => new THREE.MeshStandardMaterial(o);
  const m = {
    enamel: std({ vertexColors: true, map: enamelMap, roughnessMap: enamelRough, metalnessMap: enamelRough, bumpMap: enamelBump, bumpScale: 0.8, roughness: 1, metalness: 1 }),
    steel: std({ vertexColors: true, map: steelMap, roughnessMap: steelRough, metalnessMap: steelRough, roughness: 1, metalness: 0.95 }),
    cast: std({ vertexColors: true, map: castMap, roughnessMap: castRough, metalnessMap: castRough, bumpMap: castBump, bumpScale: 1.6, roughness: 1, metalness: 0.9 }),
    matte: std({ vertexColors: true, map: wallMap, bumpMap: castBump, bumpScale: 1.2, roughness: 0.95, metalness: 0 }),
    glossy: std({ vertexColors: true, roughness: 0.22, metalness: 0.05 }),
    light: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true })
  };
  // Масштаб фактури, повторів на метр
  const scale = { enamel: 1.3, steel: 1.6, cast: 2.1, matte: 0.45, glossy: 1, light: 1 };
  return { m, scale, noise: { n1, n2, n3, S }, texture: T, dispose() { tex.forEach(t => t.dispose()); Object.values(m).forEach(x => x.dispose()); } };
}

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** Пакет статичної геометрії: add(...) скільки завгодно деталей → build() по одному Mesh на матеріал */
export class Batch {
  constructor(kit) { this.kit = kit; this.map = new Map(); }
  /** at: [x, y, z]; rot: [rx, ry, rz]; scale – число або [sx, sy, sz] */
  add(geo, mat, color, at = [0, 0, 0], rot = null, scale = null) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); geo.dispose();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
    _q.setFromEuler(rot ? _e.set(rot[0], rot[1], rot[2]) : _e.set(0, 0, 0));
    scale == null ? _s.set(1, 1, 1) : Array.isArray(scale) ? _s.set(...scale) : _s.setScalar(scale);
    g.applyMatrix4(_m.compose(_p.set(...at), _q, _s));
    const P = g.attributes.position, N = g.attributes.normal, n = P.count, col = new Float32Array(n * 3), uv = new Float32Array(n * 2), k = this.kit.scale[mat] ?? 1;
    _c.set(color);
    for (let i = 0; i < n; i += 3) {                       // проєкція за нормаллю грані: однакова щільність фактури всюди
      const nx = Math.abs(N.getX(i) + N.getX(i + 1) + N.getX(i + 2)), ny = Math.abs(N.getY(i) + N.getY(i + 1) + N.getY(i + 2)), nz = Math.abs(N.getZ(i) + N.getZ(i + 1) + N.getZ(i + 2));
      for (let j = i; j < i + 3; j++) {
        const x = P.getX(j), y = P.getY(j), z = P.getZ(j);
        uv[j * 2] = k * (nx > ny && nx > nz ? z : x); uv[j * 2 + 1] = k * (ny >= nx && ny >= nz ? z : y);
        col[j * 3] = _c.r; col[j * 3 + 1] = _c.g; col[j * 3 + 2] = _c.b;
      }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (this.map.get(mat) ?? this.map.set(mat, []).get(mat)).push(g);
    return this;
  }
  build(parent, { cast = true, receive = true } = {}) {
    const out = [];
    for (const [k, list] of this.map) {
      const g = mergeGeometries(list, false); list.forEach(x => x.dispose());
      const o = new THREE.Mesh(g, this.kit.m[k]); o.castShadow = cast && k !== 'light'; o.receiveShadow = receive && k !== 'light';
      parent.add(o); out.push(o);
    }
    this.map.clear();
    return out;
  }
}

export const box = (w, h, d, r = 0.02, seg = 1) => (r ? new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d));
export const cyl = (r, h, seg = 24, r2 = r) => new THREE.CylinderGeometry(r2, r, h, seg);
/** Циліндр із фаскою – кромка ловить відблиск */
export function cylC(r, h, seg = 32, c = 0.012) {
  const p = [[0, -h / 2], [r - c, -h / 2], [r, -h / 2 + c], [r, h / 2 - c], [r - c, h / 2], [0, h / 2]].map(a => new THREE.Vector2(...a));
  return flatLathe(p, seg);
}
/** Lathe з гострими кромками між відрізками профілю */
export function flatLathe(pts, seg = 48, start = 0, len = Math.PI * 2) {
  const list = [];
  for (let i = 0; i < pts.length - 1; i++) { if (pts[i].distanceTo(pts[i + 1]) < 1e-6) continue; list.push(new THREE.LatheGeometry([pts[i], pts[i + 1]], seg, start, len)); }
  const g = mergeGeometries(list, false); list.forEach(x => x.dispose()); return g;
}
export const tube = (pts, r, seg = 20, rad = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.15), seg, r, rad);
/** Кільце болтів навколо осі Y (або іншої – через rot) */
export function bolts(b, n, R, at, rot = null, size = 0.018, color = 0x9aa1a6) {
  _q.setFromEuler(rot ? new THREE.Euler(...rot) : new THREE.Euler());
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, v = new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R).applyQuaternion(_q);
    b.add(cyl(size, size * 1.1, 6), 'steel', color, [at[0] + v.x, at[1] + v.y, at[2] + v.z], rot);
  }
}

// ---------- розжарений метал ----------
/** Лінійні складові світіння – ті самі множники, що й у кресленнях карт «Слободи» */
export function glowRGB(T, out = [0, 0, 0]) { const [r, g, b] = glowColor(T); out[0] = r; out[1] = g * 0.62; out[2] = b * 0.3; return out; }
const toS = v => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
export const glowCss = T => { const [r, g, b] = glowRGB(T); return r + g + b < 0.01 ? '#2b2d2f' : `rgb(${toS(r)},${toS(g)},${toS(b)})`; };

const BASE = { st3: 0x8d8f92, st45: 0x7f8388, st40x: 0x787d84, s65g: 0x6f747a };
/** Матеріал заготовки: світіння за температурою, темніша окалина плямами */
export function hotMaterial(kit, material = 'st45') {
  const { n1, n2, S } = kit.noise, cl = v => Math.min(1, Math.max(0, v));
  hotMaterial.tex ??= new WeakMap();
  let t = hotMaterial.tex.get(kit);
  if (!t) {
    t = { e: kit.texture((i, x, y, c) => { const k = cl(0.42 + 1.25 * (n1[i] * 0.55 + n2[i] * 0.45)); c[0] = k; c[1] = k * k; c[2] = k * k * k; }), r: kit.texture((i, x, y, c) => { c[0] = 0; c[1] = 0.5 + 0.45 * n2[i]; c[2] = 0.4 + 0.5 * n1[i]; }) };
    hotMaterial.tex.set(kit, t);
  }
  const m = new THREE.MeshStandardMaterial({ color: BASE[material] ?? 0x80848a, emissiveMap: t.e, roughnessMap: t.r, metalnessMap: t.r, bumpMap: t.r, bumpScale: 1.5, roughness: 1, metalness: 0.9 });
  // краї й бокові грані світять слабше: форму розжареного металу видно
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= 0.5 + 0.5 * pow(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.7);'); };
  m.userData.base = new THREE.Color(BASE[material] ?? 0x80848a); m.userData.scaled = 0;
  m.userData.setT = T => {
    const [r, g, b] = glowRGB(T), hot = Math.min(1, Math.max(0, (T - 450) / 350));
    if (T > 600) m.userData.scaled = 1;                     // після нагріву поверхня лишається темною від окалини
    m.color.copy(m.userData.base).multiplyScalar((m.userData.scaled ? 0.42 : 1) * (1 - 0.8 * hot));
    m.emissive.setRGB(r, g, b); m.emissiveIntensity = 0.95 + 0.95 * hot * Math.min(1, Math.max(0, (T - 700) / 500));
    m.metalness = 0.9 - 0.6 * hot;
  };
  m.userData.setT(20);
  return m;
}
/** Заготовка з бочкою: d, h – мм → геометрія в метрах, низ у y = 0. UV рівномірні */
export function billetGeometry(d, h, barrel = 0, seg = 40) {
  const R = d / 2000, H = h / 1000, ch = Math.min(0.0025, H * 0.08), pts = [new THREE.Vector2(0.0001, 0), new THREE.Vector2(R * (1 - barrel * 0.5) - ch, 0)];
  for (let i = 0; i <= 12; i++) { const y = i / 12, k = 1 - (2 * y - 1) ** 2; pts.push(new THREE.Vector2(R * (1 - barrel * 0.5 + barrel * k), ch + y * (H - 2 * ch))); }
  pts.push(new THREE.Vector2(R * (1 - barrel * 0.5) - ch, H), new THREE.Vector2(0.0001, H));
  const g = new THREE.LatheGeometry(pts, seg), P = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < P.count; i++) { const top = i % pts.length < 2 || i % pts.length >= pts.length - 2; if (top) uv.setXY(i, P.getX(i) * 6, P.getZ(i) * 6); else uv.setXY(i, uv.getX(i) * 2, P.getY(i) * 6); }
  return g;
}
/** Луска на круглій заготовці: 'scale' – пластини окалини, 'pits' – ямки, коли її вбили в метал, null – чисто. Один виклик малювання */
export function createSkin(parent, N = 210) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x171312, roughness: 1, metalness: 0.1, emissive: 0xff3a0a, emissiveIntensity: 0, side: THREE.DoubleSide }), mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 7), mat, N), o = new THREE.Object3D(), rnd = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); }, dir = new THREE.Vector3(); mesh.frustumCulled = false; mesh.visible = false; parent.add(mesh);
  return {
    mesh, set(kind, d = 1, h = 1, barrel = 0) {
      mesh.visible = !!kind; if (!kind) return; const pit = kind === 'pits', R = d / 2000, H = h / 1000; mesh.count = pit ? 34 : N;
      for (let i = 0; i < mesh.count; i++) {
        const a = pit ? rnd(i, 1) * 6.2832 : i * 2.39996, top = i % (pit ? 5 : 6) < (pit ? 2 : 1), y = pit ? 0.1 + 0.8 * rnd(i, 2) : 0.06 + 0.88 * (i + 0.5) / N, r = R * (1 - barrel * 0.5 + barrel * (1 - (2 * y - 1) ** 2)), s = pit ? 0.0011 + 0.0016 * rnd(i, 3) : 0.0042 + 0.0044 * rnd(i, 3);
        if (top) { const q = (R * (1 - barrel * 0.5) - s - 0.002) * Math.sqrt(rnd(i, 4)); o.position.set(Math.cos(a) * q, H + 0.0004 + 0.0001 * (i % 4), Math.sin(a) * q); dir.set(0, 1, 0); } else { dir.set(Math.cos(a), 0, Math.sin(a)); o.position.set(dir.x * (r + 0.0005), y * H, dir.z * (r + 0.0005)); }
        o.lookAt(dir.add(o.position)); o.rotateZ(rnd(i, 5) * 6); o.scale.set(s, s * (0.55 + 0.4 * rnd(i, 6)), 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    setT(T) { mat.emissiveIntensity = 0.16 * Math.min(1, Math.max(0, (T - 650) / 600)); }, dispose() { mesh.geometry.dispose(); mat.dispose(); mesh.dispose(); }
  };
}
export const label = (w, h, draw, size = 512) => {
  const t = canvasTexture(size, Math.round(size * h / w), draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.1 }));
  m.receiveShadow = true; return m;
};
