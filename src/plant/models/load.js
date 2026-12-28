// Розпаковує набори власних моделей (dev/plant_models → pack.py): сітки зі стиснутих різниць, карти з WebP. Усе вшите в JS, мережі не треба.
import * as THREE from 'three';

const PB = 14, UB = 12, ABC = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).filter(c => !'\'"\\`$&<>'.includes(c));
const CODE = new Uint8Array(128); ABC.forEach((c, i) => { CODE[c.charCodeAt(0)] = i; });
/** base85 із pack.py: 5 знаків → 4 байти; перший знак – скільки байтів наприкінці зайві */
export function bytes(s) {
  const n = (s.length - 1) / 5, u = new Uint8Array(n * 4), w = new DataView(u.buffer); for (let i = 0, k = 1; i < n; i++) { let v = 0; for (let j = 0; j < 5; j++) v = v * 85 + CODE[s.charCodeAt(k++)]; w.setUint32(i * 4, v); }
  return u.subarray(0, u.length - s[0]);
}
const inflate = async u => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
const picture = s => createImageBitmap(new Blob([bytes(s)], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });

/** Потоки різниць → BufferGeometry; порядок потоків – як у pack.py */
export function readMeshes(meta, u) {
  let at = 0; const out = {};
  const deltas = (n, bits) => { const m = (1 << bits) - 1, r = new Uint16Array(n); let p = 0; for (let i = 0; i < n; i++) { const z = u[at + i] | u[at + n + i] << 8, d = z >>> 1 ^ -(z & 1); p = p + d & m; r[i] = p; } at += 2 * n; return r; };
  for (const [g, [n, m, lo, hi]] of Object.entries(meta)) {
    const P = [0, 1, 2].map(() => deltas(n, PB)), nx = new Int8Array(u.buffer, u.byteOffset + at, n), ny = new Int8Array(u.buffer, u.byteOffset + at + n, n); at += 2 * n; const U = [0, 1].map(() => deltas(n, UB));
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint16Array(m);
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) pos[i * 3 + c] = lo[c] + (hi[c] - lo[c]) * P[c][i] / ((1 << PB) - 1);
      let x = nx[i] / 127, y = ny[i] / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const q = x; x = (1 - Math.abs(y)) * (q >= 0 ? 1 : -1); y = (1 - Math.abs(q)) * (y >= 0 ? 1 : -1); } const l = Math.hypot(x, y, z) || 1; nor[i * 3] = x / l; nor[i * 3 + 1] = y / l; nor[i * 3 + 2] = z / l;
      uv[i * 2] = U[0][i] / ((1 << UB) - 1); uv[i * 2 + 1] = U[1][i] / ((1 << UB) - 1);
    }
    let top = -1; for (let i = 0; i < m; i++) { const v = top + 1 - (u[at + i] | u[at + m + i] << 8); idx[i] = v; if (v > top) top = v; } at += 2 * m;
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); o.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); o.setIndex(new THREE.BufferAttribute(idx, 1)); out[g] = o;
  }
  return out;
}

/** Плитки одного сірого зображення → канали RGB; nz = true – третій канал нормалі рахуємо з двох */
function channels(img, n, nz) {
  const s = img.height, cv = document.createElement('canvas'); cv.width = img.width; cv.height = s; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); const T = Array.from({ length: n }, (_, i) => x.getImageData(i * s, 0, s, s).data), o = new Uint8Array(s * s * 4);
  for (let i = 0; i < s * s * 4; i += 4) { o[i] = T[0][i]; o[i + 1] = T[1][i]; if (nz) { const a = o[i] / 127.5 - 1, b = o[i + 1] / 127.5 - 1; o[i + 2] = 127.5 + 127.5 * Math.sqrt(Math.max(0, 1 - a * a - b * b)); } else o[i + 2] = T[2][i]; o[i + 3] = 255; }
  const t = new THREE.DataTexture(o, s, s); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** Дрібна фактура металу зблизька: проєкція за головною віссю, шорсткість і мікрорельєф. Карти набору такої дрібноти не мають */
export function addDetail(mat, tex, { scale = 7, bump = 0.00035, rough = 0.35 } = {}) {
  const old = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => {
    old?.call(mat, s, r); s.uniforms.dMap = { value: tex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vOP, vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vOP = position; vON = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n uniform sampler2D dMap; varying vec3 vOP, vON;\n vec4 dTex(){ vec3 a = abs(vON); vec2 q = a.y > a.x && a.y > a.z ? vOP.xz : a.x > a.z ? vOP.zy : vOP.xy; return texture2D(dMap, q * ' + scale.toFixed(1) + '); }')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n vec4 dT = dTex(); roughnessFactor = clamp(roughnessFactor * (1. + ${rough.toFixed(2)} * (dT.g - .5) * 2.), .06, 1.); diffuseColor.rgb *= .9 + .2 * dT.b;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { float dh = dT.r * ${bump.toFixed(6)}; vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), a = cross(py, normal), b = cross(normal, px); float D = dot(px, a); normal = normalize(abs(D) * normal - sign(D) * (dFdx(dh) * a + dFdy(dh) * b)); }`);
  }; mat.customProgramCacheKey = () => 'detail' + scale + bump + rough;
}

let detail = null;
export function detailTexture(kit) { const { n1, n2 } = kit.noise; if (detail?.kit !== kit) detail = { kit, t: kit.texture((i, x, y, c) => { const h = n2[i] * 0.6 + n1[i] * 0.4, s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, r = s - Math.floor(s); c[0] = 0.75 * h + 0.25 * r; c[1] = n2[i]; c[2] = n1[i] * 0.6 + 0.4 * r; }) }; return detail.t; }

/** Набір → { geo: { група: BufferGeometry }, mat, dispose }. На low – без карти нормалей і дрібної фактури */
export async function loadSet(pack, kit, quality, opt = {}) {
  const low = quality.id === 'low', [mesh, col, maps, nor] = await Promise.all([inflate(bytes(pack.mesh)), picture(pack.color), picture(pack.maps), pack.normal && !low ? picture(pack.normal) : null]);
  const geo = readMeshes(pack.meta, mesh), map = new THREE.Texture(col); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.needsUpdate = true; const orm = channels(maps, 3), nm = nor && channels(nor, 2, true); if (nm) nm.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, ...(nm ? { normalMap: nm, normalScale: new THREE.Vector2(1, -1) } : {}) }); if (!low) addDetail(mat, detailTexture(kit), opt);
  maps.close(); nor?.close(); return { geo, mat, dispose() { Object.values(geo).forEach(g => g.dispose()); map.dispose(); col.close(); orm.dispose(); nm?.dispose(); mat.dispose(); } };
}
