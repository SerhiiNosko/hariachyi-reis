// Тріщина на лобовому склі: малюнок готуємо один раз під час завантаження, у мить удару лише вмикаємо й ставимо на місце.
import * as THREE from 'three';
import { canvasTexture, rng } from './kit.js';

/** Павутиння: промені з центра, дуги між ними, посередині побіліле скло. */
function draw(c, w) {
  const r = rng(29), o = w / 2, N = 15, ray = [], R = w * 0.47; c.clearRect(0, 0, w, w); c.lineCap = 'round';
  const line = (pts, a, lw) => { for (const [d, s, k] of [[0, '255,255,255', 1], [lw * 0.9, '10,14,16', 0.55]]) { c.strokeStyle = `rgba(${s},${a * k})`; c.lineWidth = lw; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0] + d, p[1] + d) : c.moveTo(p[0] + d, p[1] + d))); c.stroke(); } };
  for (let i = 0; i < N; i++) { const a = (i + r() * 0.7) / N * Math.PI * 2, L = R * (0.42 + 0.58 * r() ** 0.7), n = 14, pts = [[o, o]]; let b = a; for (let k = 1; k <= n; k++) { b += (r() - 0.5) * 0.10; const d = L * k / n; pts.push([o + Math.cos(b) * d, o + Math.sin(b) * d]); } ray.push({ pts, n, L }); for (let k = 0; k < n; k++) line([pts[k], pts[k + 1]], 0.95 * (1 - 0.55 * k / n), w * (0.0034 - 0.0018 * k / n)); if (r() < 0.6) { const k = 5 + (r() * 6 | 0), p = pts[k], g = a + (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.4), q = L * 0.3; line([p, [p[0] + Math.cos(g) * q * 0.5, p[1] + Math.sin(g + 0.1) * q * 0.5], [p[0] + Math.cos(g - 0.1) * q, p[1] + Math.sin(g) * q]], 0.55, w * 0.0016); } }
  for (const f of [0.10, 0.17, 0.27, 0.41]) for (let i = 0; i < N; i++) { if (r() < 0.22 + f * 0.9) continue; const p = q => { const s = f * R / q.L * q.n, k = Math.min(q.n - 1, s | 0), t = Math.min(1, s - k); return [q.pts[k][0] + (q.pts[k + 1][0] - q.pts[k][0]) * t, q.pts[k][1] + (q.pts[k + 1][1] - q.pts[k][1]) * t]; }, a = p(ray[i]), b = p(ray[(i + 1) % N]), m = [(a[0] + b[0]) / 2 + (r() - 0.5) * w * 0.012, (a[1] + b[1]) / 2 + (r() - 0.5) * w * 0.012]; line([a, m, b], 0.8 - f, w * 0.0020); }
  for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = w * 0.035 * r() ** 0.6; c.fillStyle = `rgba(235,242,245,${0.12 + 0.4 * r()})`; c.beginPath(); c.arc(o + Math.cos(a) * d, o + Math.sin(a) * d, w * (0.001 + 0.004 * r()), 0, 7); c.fill(); }
}

export function createCrack({ cab, glass, low }) {
  const tex = canvasTexture(low ? 512 : 1024, low ? 512 : 1024, draw, { srgb: true, repeat: false }); tex.matrixAutoUpdate = false;
  const g = new THREE.BufferGeometry(), p = glass.attributes.position, uv = new Float32Array(p.count * 2); g.setAttribute('position', p); g.setAttribute('normal', glass.attributes.normal); g.setIndex(glass.index); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 })); mesh.name = 'crack'; mesh.renderOrder = 3; tex.matrix.set(0, 0, 0, 0, 0, 0, 0, 0, 1); let warm = 6;   // перші кадри видима, але порожня: щоб текстура й шейдер були готові до удару
  mesh.castShadow = mesh.receiveShadow = false; cab.add(mesh);
  return {
    mesh,
    /** k 0…1 – розмір павутиння, x – де воно, м */
    set(k, x) { warm = 0; mesh.visible = k > 0; if (!k) return; const s = 0.65 + 0.75 * k, a = x * 2.1, c = Math.cos(a) / s, n = Math.sin(a) / s, y = 2.06; tex.matrix.set(c, n, 0.5 - c * x - n * y, -n, c, 0.5 + n * x - c * y, 0, 0, 1); },
    step() { if (warm && !--warm) mesh.visible = false; },
    dispose() { tex.dispose(); g.dispose(); mesh.material.dispose(); }
  };
}
