// Текстури рослин, намальовані кодом: гілки з листям, пучки трави, ряди соняшнику й кукурудзи.
import * as THREE from 'three';
import { rng } from './noise.js';

/** Полотно → текстура: під прозорими точками лежить середній колір, тож країв із чорною облямівкою немає */
function toTexture(cv, repeatX = false) { return dataTexture(bleed(cv), cv.width, cv.height, repeatX); }
function bleed(cv) {
  const w = cv.width, h = cv.height, d = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4), B = 64, bw = Math.ceil(w / B), bh = Math.ceil(h / B), sum = new Float32Array(bw * bh * 4); const all = [0, 0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, a = d[i + 3]; if (a < 128) continue; const k = ((y / B | 0) * bw + (x / B | 0)) * 4; for (let c = 0; c < 3; c++) { sum[k + c] += d[i + c]; all[c] += d[i + c]; } sum[k + 3]++; all[3]++; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4, a = d[i + 3], k = ((y / B | 0) * bw + (x / B | 0)) * 4, n = sum[k + 3]; for (let c = 0; c < 3; c++) out[o + c] = a > 40 ? d[i + c] : n > 30 ? sum[k + c] / n : all[c] / Math.max(1, all[3]); out[o + 3] = a; }
  return out;
}
function dataTexture(out, w, h, repeatX) {
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; if (repeatX) t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const hsl = (h, s, l) => `hsl(${h} ${s}% ${l}%)`;
function leaf(c, x, y, a, len, wid, h, s, l) {
  c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = hsl(h, s, l); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.45, -wid, len, 0); c.quadraticCurveTo(len * 0.45, wid, 0, 0); c.fill();
  c.fillStyle = hsl(h + 4, s, l + 6); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.45, -wid, len, 0); c.lineTo(0, 0); c.fill(); c.restore();
}
/** Клітини 512²: 0 – широке листя, 1 – перисте (акація, ясен), 2 – дрібне (тополя), 3 – звисле (береза, верба), 4 і 5 – хвоя, 6 – високі бур'яни, 7 – очерет із рогозом (6 і 7 стоять на нижньому краю) */
export function leafAtlas() {
  const [cv, c] = canvas(1024, 2048), R = rng(11), r = (a, b) => a + R() * (b - a);
  const cell = (k, fn) => { c.save(); c.beginPath(); c.rect((k % 2) * 512, (k >> 1) * 512, 512, 512); c.clip(); c.translate((k % 2) * 512 + 256, (k >> 1) * 512 + 256); fn(); c.restore(); };
  const twig = (x0, y0, x1, y1, w) => { c.strokeStyle = 'hsl(30 22% 20%)'; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + r(-18, 18), (y0 + y1) / 2 + r(-18, 18), x1, y1); c.stroke(); };
  const layers = (n, fn) => { for (let i = 0; i < n; i++) fn(i / n); };
  cell(0, () => { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; twig(0, 0, Math.cos(a) * 170, Math.sin(a) * 170, 4); } layers(760, t => { const a = r(0, 6.28), d = 232 * Math.sqrt(R()) * (0.74 + 0.16 * Math.sin(a * 5 + 1) + 0.1 * Math.sin(a * 11)); leaf(c, Math.cos(a) * d, Math.sin(a) * d, a + r(-1.3, 1.3), r(20, 33), r(7, 11.5), r(68, 100), r(27, 44), 15 + t * 18 + r(-4, 6)); }); });
  cell(1, () => { layers(110, t => { const a = r(0, 6.28), d = r(10, 172), x = Math.cos(a) * d, y = Math.sin(a) * d, b = a + r(-0.7, 0.7), L = r(52, 84); twig(x, y, x + Math.cos(b) * L, y + Math.sin(b) * L, 1.6); for (let q = 0; q < 9; q++) for (const s of [-1, 1]) leaf(c, x + Math.cos(b) * L * (q + 1) / 9, y + Math.sin(b) * L * (q + 1) / 9, b + s * 1.15, r(12, 18), r(3.6, 5.4), r(68, 94), r(27, 42), 17 + t * 20 + r(-4, 6)); }); });
  cell(2, () => { layers(420, t => { const a = r(0, 6.28), d = 220 * Math.sqrt(R()), x = Math.cos(a) * d * 0.8, y = Math.sin(a) * d; leaf(c, x, y, -1.57 + r(-1.2, 1.2), r(22, 34), r(9, 14), r(72, 106), r(23, 39), 14 + t * 19 + r(-4, 7)); }); });
  cell(3, () => { layers(46, t => { const x = r(-190, 190), y = r(-230, -40), L = r(170, 300), sw = r(-26, 26); twig(x, y, x + sw, y + L, 1.3); for (let q = 0; q < 17; q++) { const f = q / 17; leaf(c, x + sw * f, y + L * f, 1.57 + r(-1, 1), r(16, 26), r(6, 9), r(62, 88), r(28, 45), 20 + t * 21 + r(-4, 6)); } }); });
  // хвоя: пучки голок на гілочках
  for (const k of [4, 5]) cell(k, () => { const M = k === 4 ? 44 : 26; layers(M, t => { const a = r(0, 6.28), d = r(0, k === 4 ? 165 : 190), x = Math.cos(a) * d, y = Math.sin(a) * d * 0.72, b = a + r(-0.6, 0.6), L = r(34, 62); twig(x, y, x + Math.cos(b) * L, y + Math.sin(b) * L, 2.2); for (let q = 0; q < 74; q++) { const f = R(), n = b + r(-1.25, 1.25), l = r(18, 34), px = x + Math.cos(b) * L * f, py = y + Math.sin(b) * L * f; c.strokeStyle = hsl(r(94, 142), r(14, 28), 12 + t * 16 + r(-3, 7)); c.lineWidth = r(1.1, 1.9); c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(n) * l, py + Math.sin(n) * l); c.stroke(); } }); });
  // високі бур'яни: полин, золотушник, дика морква, щавель і сухі стебла над темною гичкою
  const stalk = (x, h, bend, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, 262); c.quadraticCurveTo(x + bend * 0.15, 256 - h * 0.6, x + bend, 256 - h); c.stroke(); }, on = (x, h, bend, f) => [x + bend * f * f, 256 - h * f];
  cell(6, () => {
    for (let i = 0; i < 150; i++) { const x = r(-205, 205), h = r(90, 270) * (1 - 0.45 * Math.abs(x) / 256); leaf(c, x, 262, -1.57 + r(-0.55, 0.55), h, r(6, 13), r(58, 88), r(26, 42), 20 + 18 * i / 150 + r(-4, 7)); }
    for (let i = 0; i < 40; i++) {
      const x = r(-200, 200), h = r(270, 488) * (1 - 0.3 * Math.abs(x) / 256), b = r(-34, 34), k = i % 10, dry = k === 4 || k === 9; stalk(x, h, b, r(3.4, 5), dry ? hsl(43, 32, 50) : hsl(r(56, 76), 26, r(30, 40)));
      if (!dry) for (let q = 0; q < 26; q++) { const f = r(0.12, 0.86), [px, py] = on(x, h, b, f); leaf(c, px, py, -1.57 + (R() < 0.5 ? -1 : 1) * r(0.5, 1.4), r(22, 52) * (1.15 - f), r(3.6, 7), r(64, 96), r(16, 32), r(22, 42)); }
      const tuft = (n, a0, sp, w, col) => { for (let q = 0; q < n; q++) { const f = r(a0, 1), [px, py] = on(x, h, b, f), s = sp * (1.12 - f); c.fillStyle = col(); c.beginPath(); c.ellipse(px + r(-s, s), py + r(-4, 4), r(w * 0.6, w), r(w, w * 1.7), r(-0.6, 0.6), 0, 7); c.fill(); } };
      if (k === 0) tuft(150, 0.62, 46, 2.5, () => hsl(r(46, 54), r(38, 56), r(38, 54))); else if (k === 2) { const [px, py] = on(x, h, b, 1); for (let q = 0; q < 95; q++) { const a = r(-1, 1), y = py + 26 * a * a - r(0, 7); c.strokeStyle = hsl(74, 18, 34); c.lineWidth = 1.2; if (q % 5 === 0) { c.beginPath(); c.moveTo(px, py + 40); c.lineTo(px + a * 46, y); c.stroke(); } c.fillStyle = hsl(58, 10, r(62, 80)); c.beginPath(); c.arc(px + a * 46, y, r(1.8, 3.4), 0, 7); c.fill(); } }
      else if (k === 7) tuft(150, 0.5, 30, 2.7, () => hsl(r(16, 30), r(24, 38), r(24, 38))); else if (dry) tuft(90, 0.74, 24, 2.2, () => hsl(r(40, 48), r(28, 40), r(48, 64))); else tuft(140, 0.42, 42, 2.4, () => hsl(r(58, 80), r(18, 30), r(40, 55)));
    }
  });
  // очерет: рівні стебла, листя в один бік за вітром, бурі волоті; зрідка – качани рогозу
  cell(7, () => {
    for (let i = 0; i < 88; i++) {
      const t = i / 88, x = r(-200, 188), h = r(300, 455) * (1 - 0.22 * (Math.abs(x) / 256) ** 2) * (0.82 + 0.18 * t), b = r(4, 38); stalk(x, h, b, r(3, 4.6), hsl(r(52, 76), r(22, 34), 22 + t * 18));
      for (let q = 0; q < 8; q++) { const f = r(0.16, 0.9), [px, py] = on(x, h, b, f), d = R() < 0.72 ? 1 : -1, L = r(44, 100) * (1 - 0.3 * Math.abs(px + d * 60) / 256), up = r(0.35, 0.95) * L; c.strokeStyle = hsl(r(58, 92), r(24, 38), 19 + t * 20 + r(-3, 6)); c.lineWidth = r(3, 5.4); c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + d * L * 0.16, py - up * 1.1, px + d * L * 0.72, py - up * 0.72 + r(0, 26)); c.stroke(); }
      const [px, py] = on(x, h, b, 1); if (i % 11 === 3) { c.strokeStyle = hsl(22, 44, 20); c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(px, py + 8); c.lineTo(px - 3, py + 52); c.stroke(); c.lineCap = 'butt'; }
      else if (i % 5 < 3) for (let q = 0; q < 60; q++) { const f = R(), s = 10 * Math.sin(Math.PI * Math.min(1, f + 0.15)); c.fillStyle = hsl(r(22, 40), r(14, 26), r(32, 52)); c.beginPath(); c.ellipse(px + f * f * 24 + r(-s, s), py - 6 + f * 62, 1.9, 5.2, r(0.1, 0.8), 0, 7); c.fill(); }
    }
  });
  return toTexture(cv);
}
/** Зимовий атлас того самого розкладу: замість листя – голе гілля з інеєм; хвоя, бур'яни й очерет (два нижні ряди) – з літнього атласу leafs без змін. */
export function bareAtlas(leafs) {
  const [cv, c] = canvas(1024, 1024), R = rng(23), r = (a, b) => a + R() * (b - a), LIMIT = 236;
  const cell = (k, fn) => { c.save(); c.beginPath(); c.rect((k % 2) * 512, (k >> 1) * 512, 512, 512); c.clip(); c.translate((k % 2) * 512 + 256, (k >> 1) * 512 + 256); fn(); c.restore(); };
  c.lineCap = 'round'; c.lineJoin = 'round'; const frost = [];
  /** Гілка з точки під кутом a: ламана з n колін, від кожного – бічні пагони; тонке вкрите інеєм більше */
  function branch(x, y, a, L, w, deep, o) {
    const n = deep > 1 ? 6 : 4, pts = [[x, y]]; for (let i = 0; i < n; i++) { a += r(-o.wave, o.wave) + (o.droop ? 0.10 * Math.sin(1.571 - a) : 0); x += Math.cos(a) * L / n; y += Math.sin(a) * L / n; if (Math.abs(x) > LIMIT || Math.abs(y) > LIMIT) break; pts.push([x, y]); if (deep > 0) for (const s of i % 2 ? [1] : [-1]) if (R() < o.fork) branch(x, y, a + s * r(o.open * 0.7, o.open * 1.3), L * r(0.38, 0.62) * (1 - 0.45 * i / n), w * 0.58, deep - 1, o); }
    for (let i = 1; i < pts.length; i++) { const k = w * (1 - 0.55 * (i - 1) / n); c.strokeStyle = hsl(r(22, 34), r(9, 17), r(19, 31)); c.lineWidth = Math.max(1.7, k); c.beginPath(); c.moveTo(...pts[i - 1]); c.lineTo(...pts[i]); c.stroke(); frost.push([pts[i - 1], pts[i], k]); }
  }
  const rime = () => { for (const [p, q, k] of frost) { if (R() < (k > 4 ? 0.35 : 0.14)) continue; const d = k > 3 ? -k * 0.28 : 0; c.strokeStyle = hsl(r(205, 222), r(10, 20), r(74, 90)); c.lineWidth = Math.max(1.1, k * 0.46); c.beginPath(); c.moveTo(p[0], p[1] + d); c.lineTo(q[0], q[1] + d); c.stroke(); } frost.length = 0; };
  const star = (n, L, w, deep, o) => { for (let i = 0; i < n; i++) branch(r(-26, 26), r(-26, 26), i / n * 6.283 + r(-0.25, 0.25), L * r(0.82, 1.1), w, deep, o); rime(); };
  cell(0, () => star(6, 236, 6, 3, { wave: 0.34, open: 0.8, fork: 0.72 }));                                    // дуб, кущі: криві, густі
  cell(1, () => star(6, 240, 5.4, 2, { wave: 0.24, open: 0.62, fork: 0.85 }));                                     // акація, ясен: рідші
  cell(2, () => star(8, 234, 4.6, 2, { wave: 0.16, open: 0.42, fork: 0.85 }));                                       // тополя: прямі, гострий кут
  cell(3, () => { for (let i = 0; i < 24; i++) branch(r(-205, 205), r(-232, -110), 1.571 + r(-0.35, 0.35), r(190, 370), 3.2, 1, { wave: 0.12, open: 0.38, fork: 0.7, droop: true }); rime(); });   // береза, верба: звислі
  const top = bleed(cv), out = new Uint8Array(1024 * 2048 * 4); out.set(leafs.image.data.subarray(0, 1024 * 1024 * 4)); out.set(top, 1024 * 1024 * 4); return dataTexture(out, 1024, 2048);
}
/** 4 смужки трави, кожна 1024 × 512 px ≈ 1,3 × 0,65 м: 0 – зелена, 1 – сухий типчак, 2 – різнотрав'я з квітами, 3 – полин і високі стебла */
export function grassAtlas() {
  const W = 1024, H = 512, [cv, c] = canvas(2 * W, 2 * H), R = rng(5), r = (a, b) => a + R() * (b - a);
  const blade = (x, h, bend, w, hue, s, l) => { const g = c.createLinearGradient(0, H, 0, H - h); g.addColorStop(0, hsl(hue, s, l * 0.4)); g.addColorStop(0.55, hsl(hue, s, l * 0.85)); g.addColorStop(1, hsl(hue - 7, s, l * 1.06)); c.fillStyle = g; c.beginPath(); c.moveTo(x - w, H); c.quadraticCurveTo(x - w * 0.5 + bend * 0.2, H - h * 0.62, x + bend, H - h); c.quadraticCurveTo(x + w * 0.6 + bend * 0.2, H - h * 0.56, x + w, H); c.fill(); };
  const at = (k, fn) => { c.save(); c.beginPath(); c.rect((k % 2) * W, (k >> 1) * H, W, H); c.clip(); c.translate((k % 2) * W, (k >> 1) * H); fn(); c.restore(); };
  // нерівний верх: кілька кущиків різної висоти замість рівної щітки
  const tufts = Array.from({ length: 11 }, (_, i) => ({ x: 70 + i * 88 + r(-26, 26), k: r(0.45, 1), w: r(26, 58) })), put = () => { const t = tufts[(R() * tufts.length) | 0], q = (R() + R() + R() - 1.5) / 1.5; return [t.x + q * t.w * 1.6, t.k * (1 - 0.35 * Math.abs(q)), q * 60]; };
  at(0, () => { for (let i = 0; i < 520; i++) { const [x, k, b] = put(); blade(x, r(170, 470) * k, b + r(-58, 58), r(2.2, 4.4), r(68, 94), r(32, 50), r(25, 47)); } });
  at(1, () => { for (let i = 0; i < 480; i++) { const [x, k, b] = put(); blade(x, r(170, 480) * k, b + r(-70, 70), r(1.6, 3.1), r(42, 62), r(28, 46), r(40, 62)); } for (let i = 0; i < 26; i++) { const x = r(60, 964), h = r(300, 490), b = r(-50, 50); blade(x, h, b, 1.7, 44, 36, 56); c.fillStyle = hsl(41, 36, 60); for (let q = 0; q < 12; q++) { c.beginPath(); c.ellipse(x + b * (1 - q * 0.02) + r(-6, 6), H - h + q * 6, 2.6, 6.5, r(-0.5, 0.5), 0, 7); c.fill(); } } });
  at(2, () => { for (let i = 0; i < 330; i++) { const [x, k, b] = put(); blade(x, r(120, 360) * k, b + r(-50, 50), r(2.4, 5), r(74, 100), r(28, 44), r(24, 40)); } for (let i = 0; i < 26; i++) { const x = r(50, 974), h = r(230, 480), b = r(-40, 40), k = i % 4; blade(x, h, b, 2, 84, 30, 34); for (let q = 0; q < (k === 1 ? 16 : 5); q++) { const px = x + b * (1 - q * 0.05) + r(-20, 20), py = H + 6 - h + (k === 1 ? r(-8, 14) : r(0, h * 0.35)); c.fillStyle = k === 0 ? hsl(224, 58, r(60, 72)) : k === 1 ? hsl(48, 86, r(48, 57)) : k === 2 ? hsl(320, 34, r(56, 68)) : hsl(50, 14, r(80, 90)); c.beginPath(); c.arc(px, py, k === 1 ? 4 : 5.4, 0, 7); c.fill(); } } });
  at(3, () => { for (let i = 0; i < 210; i++) { const [x, k, b] = put(); blade(x, r(100, 300) * k, b + r(-50, 50), r(2, 4), r(64, 90), r(22, 38), r(26, 42)); } for (let i = 0; i < 38; i++) { const x = r(50, 974), h = r(260, 495), b = r(-46, 46); blade(x, h, b, 2.4, 62, 18, 40); for (let q = 0; q < 30; q++) { const f = r(0.2, 1); leaf(c, x + b * f * f, H - h * f, -1.57 + r(-1.2, 1.2), r(14, 34), r(2, 4.4), r(66, 88), r(14, 28), r(30, 50)); } } });
  return toTexture(cv);
}
/** Ряди культур, тайлова ширина: верхня половина – соняшник (6 рослин на 1024 px = 4,2 м), нижня – кукурудза */
export function cropAtlas() {
  const [cv, c] = canvas(1024, 1024), R = rng(23), r = (a, b) => a + R() * (b - a);
  const wrap = fn => { for (const dx of [-1024, 0, 1024]) { c.save(); c.translate(dx, 0); fn(); c.restore(); } };
  const big = (x, y, a, L, W, h, s, l) => { c.save(); c.translate(x, y); c.rotate(a); const g = c.createLinearGradient(0, 0, L, 0); g.addColorStop(0, hsl(h, s, l * 0.6)); g.addColorStop(1, hsl(h, s, l)); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(L * 0.2, -W, L * 0.7, -W * 0.8, L, W * 0.35); c.bezierCurveTo(L * 0.7, W * 0.9, L * 0.2, W, 0, 0); c.fill(); c.strokeStyle = hsl(h, s, l + 9); c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.5, 0, L, W * 0.35); c.stroke(); c.restore(); };
  c.save(); c.beginPath(); c.rect(0, 0, 1024, 512); c.clip();
  const plants = Array.from({ length: 9 }, (_, i) => ({ x: (i + r(0.15, 0.85)) * 1024 / 9, h: r(395, 455), back: R() < 0.3, z: R() })).sort((a, b) => a.z - b.z);
  for (const p of plants) { const st = { a: Array.from({ length: 13 }, () => [r(0.05, 0.86), R() < 0.5 ? -1 : 1, r(0, 0.55), r(52, 88), r(20, 32), r(76, 96), r(20, 33)]), tilt: r(-0.25, 0.25), hr: r(34, 44) }; const petal = Array.from({ length: 24 }, () => r(-0.12, 0.12));
    wrap(() => { c.strokeStyle = hsl(80, 32, 27); c.lineWidth = 8; c.beginPath(); c.moveTo(p.x, 512); c.quadraticCurveTo(p.x + 6, 512 - p.h * 0.6, p.x, 512 - p.h); c.stroke();
      for (const [f, s, a, L, W, h, l] of st.a) big(p.x, 512 - p.h * f, s > 0 ? -0.35 + a : Math.PI + 0.35 - a, L, W, h, 36, l);
      const y = 512 - p.h, R0 = st.hr; c.save(); c.translate(p.x, y); c.rotate(st.tilt); c.scale(1, 0.92);
      for (let i = 0; i < 24; i++) { c.save(); c.rotate(i / 24 * 6.283 + petal[i]); c.fillStyle = hsl(43 + (i % 3) * 3, 94, p.back ? 42 : 50 + (i % 4) * 2.5); c.beginPath(); c.ellipse(R0 * 1.02, 0, R0 * 0.55, R0 * 0.17, 0, 0, 7); c.fill(); c.restore(); }
      if (p.back) { c.fillStyle = hsl(78, 36, 30); c.beginPath(); c.arc(0, 0, R0 * 0.8, 0, 7); c.fill(); for (let i = 0; i < 14; i++) { c.save(); c.rotate(i / 14 * 6.283); c.fillStyle = hsl(80, 38, 26 + (i % 3) * 4); c.beginPath(); c.ellipse(R0 * 0.7, 0, R0 * 0.36, R0 * 0.14, 0, 0, 7); c.fill(); c.restore(); } }
      else { const g = c.createRadialGradient(0, 0, 2, 0, 0, R0 * 0.78); g.addColorStop(0, hsl(40, 38, 26)); g.addColorStop(0.55, hsl(24, 44, 14)); g.addColorStop(1, hsl(30, 62, 23)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R0 * 0.78, 0, 7); c.fill(); }
      c.restore(); }); }
  c.restore(); c.save(); c.beginPath(); c.rect(0, 512, 1024, 512); c.clip();
  for (let i = 0; i < 15; i++) { const x = (i + r(0.1, 0.9)) * 1024 / 15, h = r(400, 480), L = Array.from({ length: 11 }, (_, q) => [0.08 + q * 0.082, q % 2 ? 1 : -1, r(70, 125), r(0.35, 0.8), r(52, 84), r(28, 44)]), dry = R();
    wrap(() => { c.strokeStyle = hsl(66, 34, 34); c.lineWidth = 6; c.beginPath(); c.moveTo(x, 1024); c.lineTo(x, 1024 - h); c.stroke();
      for (const [f, s, len, up, hue, l] of L) { const y = 1024 - h * f, hh = f < 0.35 ? 46 : hue; c.strokeStyle = hsl(hh, 34, l); c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * len * 0.5, y - len * up, x + s * len, y - len * 0.1 + len * 0.35); c.stroke(); }
      c.strokeStyle = hsl(44, 44, 56); c.lineWidth = 3; for (let q = -3; q <= 3; q++) { c.beginPath(); c.moveTo(x, 1024 - h + 6); c.quadraticCurveTo(x + q * 5, 1024 - h - 20, x + q * 11, 1024 - h - 26); c.stroke(); }
      if (dry < 0.6) { c.fillStyle = hsl(52, 40, 46); c.beginPath(); c.ellipse(x + 12, 1024 - h * 0.45, 9, 27, 0.25, 0, 7); c.fill(); } }); }
  c.restore(); return toTexture(cv, true);
}
