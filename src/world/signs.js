// Обличчя дорожніх знаків (за зразком ДСТУ 4100): усе намальовано кодом в один атлас.
import * as THREE from 'three';
import { U, worldMat } from './shared.js';
const RED = '#c8141d', BLUE = '#1450a0', F = '"Arial Narrow", Arial, "Helvetica Neue", sans-serif';

/** Великий напис (| – новий рядок), малий напис, тло, літери, смуга, малюнок */
const BOARDS = [
  ['ПРИСТЕБНИСЬ|САМ', 'І вантаж теж: ремені – на кожен рулон', '#f3b61f', '#17191c', '#17191c', 'belt'],
  ['КУЙ, ПОКИ|ГАРЯЧЕ', 'А їдь – поки не спиш. Втомився – зупинись', '#7d1f17', '#fff3dc', '#f0a13a', 'anvil'],
  ['МЕТАЛ ГНЕТЬСЯ,|ПДР – НІ', 'Тримай швидкість за знаком', '#12406e', '#ffffff', '#ffd23c', 'gauge'],
  ['ШУКАЄМО|КОВАЛЯ', 'Характер гартуємо на місці', '#23282d', '#f4f1ea', '#e8622c', 'hammer'],
  ['БОРЩ НЕ|ОБГАНЯЄ', 'І ти на підйомі не поспішай', '#efe6d2', '#8e1c22', '#8e1c22', 'bowl'],
  ['ТЕБЕ ЧЕКАЮТЬ|УДОМА', 'Їдь так, щоб доїхати', '#2f6b4a', '#ffffff', '#f3d34a', 'home'],
  ['40 ТОНН|НЕ СПИНИШ РАПТОМ', 'Тримай відстань', '#e9edf0', '#16324f', '#c8141d', 'truck'],
  ['СОНЯШНИК|ГРІЄ КРАЩЕ', 'Олія першого віджиму від сусіда через поле', '#2b6fb0', '#ffffff', '#ffcc2e', 'flower']
];
const disc = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, path = (c, p, f) => { c.fillStyle = f; c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.fill(); };
/** Малюнки щитів: центр – (0, 0), розмах ± 78 */
const ICONS = {
  belt: (c, f, a) => { disc(c, 0, -46, 24, f); c.fillStyle = f; c.beginPath(); c.roundRect(-44, -16, 88, 92, 22); c.fill(); c.strokeStyle = '#f3b61f'; c.lineWidth = 13; c.beginPath(); c.moveTo(-34, -12); c.lineTo(40, 62); c.stroke(); },
  anvil: (c, f, a) => { path(c, [[-78, -26], [70, -26], [70, 0], [34, 12], [26, 40], [46, 58], [46, 72], [-40, 72], [-40, 58], [-20, 40], [-26, 10], [-56, 2]], f); path(c, [[-20, -40], [44, -40], [44, -30], [-20, -30]], a); },
  gauge: (c, f, a) => { c.lineCap = 'round'; c.strokeStyle = f; c.lineWidth = 13; c.beginPath(); c.arc(0, 26, 66, Math.PI * 0.95, Math.PI * 2.05); c.stroke(); for (let i = 0; i < 7; i++) { const t = Math.PI * (1 + i / 6); c.lineWidth = 6; c.beginPath(); c.moveTo(Math.cos(t) * 44, 26 + Math.sin(t) * 44); c.lineTo(Math.cos(t) * 52, 26 + Math.sin(t) * 52); c.stroke(); } c.strokeStyle = a; c.lineWidth = 10; c.beginPath(); c.moveTo(0, 26); c.lineTo(-24, -14); c.stroke(); disc(c, 0, 26, 13, a); },
  hammer: (c, f, a) => { c.save(); c.rotate(-0.7); c.fillStyle = f; c.fillRect(-7, -30, 14, 108); c.fillStyle = a; c.beginPath(); c.roundRect(-52, -66, 104, 42, 6); c.fill(); c.restore(); },
  bowl: (c, f, a) => { c.fillStyle = f; c.beginPath(); c.arc(0, 6, 70, 0, Math.PI); c.fill(); c.fillRect(-28, 70, 56, 9); c.strokeStyle = f; c.lineWidth = 7; for (const x of [-28, 0, 28]) { c.beginPath(); c.moveTo(x, -8); c.quadraticCurveTo(x + 14, -26, x, -42); c.quadraticCurveTo(x - 14, -56, x, -72); c.stroke(); } },
  home: (c, f, a) => { path(c, [[-76, 0], [0, -66], [76, 0]], a); c.fillStyle = f; c.fillRect(-52, 0, 104, 72); c.fillStyle = a; c.fillRect(-14, 28, 28, 44); c.fillRect(24, 16, 18, 18); c.fillRect(-42, 16, 18, 18); },
  truck: (c, f, a) => { c.fillStyle = f; c.fillRect(-78, -38, 100, 72); c.fillStyle = a; c.beginPath(); c.roundRect(28, -18, 48, 52, 8); c.fill(); c.fillStyle = '#e9edf0'; c.fillRect(50, -8, 20, 18); for (const x of [-56, -28, 50]) { disc(c, x, 40, 16, '#16181a'); disc(c, x, 40, 6, '#c9ced2'); } },
  flower: (c, f, a) => { for (let i = 0; i < 14; i++) { c.save(); c.rotate(i / 14 * 6.283); c.fillStyle = a; c.beginPath(); c.ellipse(0, -52, 12, 27, 0, 0, 7); c.fill(); c.restore(); } disc(c, 0, 0, 34, '#5a3413'); }
};

export function createSignAtlas() {
  const W = 2048, H = 3072, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), map = new Map(); let x = 4, y = 4, row = 0;
  const cell = (key, w0, h0, fn) => { if (map.has(key)) return map.get(key); const k = w0 > 250 ? 0.7 : 0.8, w = Math.round(w0 * k), h = Math.round(h0 * k); if (x + w + 8 > W) { x = 4; y += row + 8; row = 0; } if (y + h > H) throw new Error('Атлас знаків переповнено'); c.save(); c.translate(x, y); c.beginPath(); c.rect(-1, -1, w + 2, h + 2); c.clip(); c.scale(w / w0, h / h0); fn(w0, h0); c.restore(); const r = { u0: x / W, u1: (x + w) / W, v0: 1 - (y + h) / H, v1: 1 - y / H, a: w / h }; x += w + 8; row = Math.max(row, h); map.set(key, r); return r; };
  const text = (s, px, py, size, col, max, al = 'center', wt = 700) => { c.fillStyle = col; c.textAlign = al; c.textBaseline = 'middle'; c.font = `${wt} ${size}px ${F}`; const w = c.measureText(s).width; if (max && w > max) c.font = `${wt} ${size * max / w}px ${F}`; c.fillText(s, px, py); };
  const poly = (p, col) => { c.fillStyle = col; c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.fill(); };
  const round = (w, h, r, col, inset = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(inset, inset, w - 2 * inset, h - 2 * inset, r); c.fill(); };
  const S = 192, circle = inner => cell.bind(null)(inner.key, S, S, () => { c.fillStyle = '#fff'; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 1, 0, 7); c.fill(); c.strokeStyle = RED; c.lineWidth = 21; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 13, 0, 7); c.stroke(); inner.draw(); });
  const triangle = (key, draw) => cell(key, S, S * 0.88, (w, h) => { const t = i => [[w / 2, i * 1.9 + 2], [w - i * 1.75 - 2, h - i - 2], [i * 1.75 + 2, h - i - 2]]; c.lineJoin = 'round'; c.fillStyle = c.strokeStyle = RED; c.lineWidth = 8; const p = t(5); c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.fill(); c.stroke(); poly(t(19), '#fff'); draw(w, h); });
  const man = (px, py, k, col) => { c.save(); c.translate(px, py); c.scale(k, k); c.strokeStyle = c.fillStyle = col; c.lineCap = 'round'; c.lineWidth = 7; c.beginPath(); c.arc(2, -34, 6.5, 0, 7); c.fill(); for (const p of [[[0, -24], [0, -4]], [[0, -4], [12, 8], [14, 24]], [[0, -4], [-9, 10], [-18, 22]], [[0, -21], [13, -12], [20, -4]], [[0, -21], [-12, -14], [-17, -4]]]) { c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.stroke(); } c.restore(); };
  const curve = d => (w, h) => { c.save(); if (d < 0) { c.translate(w, 0); c.scale(-1, 1); } c.strokeStyle = '#111'; c.lineWidth = 15; c.beginPath(); c.moveTo(w * 0.42, h * 0.84); c.lineTo(w * 0.42, h * 0.64); c.quadraticCurveTo(w * 0.42, h * 0.52, w * 0.55, h * 0.46); c.stroke(); poly([[w * 0.5, h * 0.36], [w * 0.67, h * 0.38], [w * 0.58, h * 0.54]], '#111'); c.restore(); };
  const board = (key, w, h, bg, fg, draw) => cell(key, w, h, () => { round(w, h, 14, fg); round(w, h, 11, bg, 5); draw(w, h); });
  const face = {
    limit: n => circle({ key: 'l' + n, draw: () => text(String(n), S / 2, S / 2 + 6, 104, '#111', 118) }),
    noPass: () => circle({ key: 'np', draw: () => { const car = (px, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(px, 84, 42, 34, 6); c.fill(); c.beginPath(); c.roundRect(px + 6, 66, 30, 24, 7); c.fill(); c.fillRect(px + 3, 114, 9, 12); c.fillRect(px + 30, 114, 9, 12); }; car(48, RED); car(102, '#111'); } }),
    bend: d => triangle('b' + Math.sign(d), curve(-Math.sign(d))),
    /** 1.12 «Вибоїна» */
    pothole: () => triangle('ph', (w, h) => { c.lineWidth = 11; c.lineCap = 'butt'; c.lineJoin = 'round'; c.strokeStyle = '#111'; c.beginPath(); c.moveTo(w * 0.24, h * 0.7); c.lineTo(w * 0.37, h * 0.7); c.bezierCurveTo(w * 0.42, h * 0.7, w * 0.41, h * 0.84, w * 0.5, h * 0.84); c.bezierCurveTo(w * 0.59, h * 0.84, w * 0.58, h * 0.7, w * 0.63, h * 0.7); c.lineTo(w * 0.76, h * 0.7); c.stroke(); }),
    lightAhead: () => triangle('la', (w, h) => ['#d9161f', '#f2b600', '#1a9b46'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(w / 2, h * (0.43 + i * 0.185), 12.5, 0, 7); c.fill(); })),
    walkAhead: () => triangle('wa', (w, h) => { man(w / 2, h * 0.66, 0.82, '#111'); }),
    side: d => triangle('sd' + d, (w, h) => { poly([[w / 2 - 9, h * 0.86], [w / 2 - 9, h * 0.44], [w / 2 - 17, h * 0.44], [w / 2, h * 0.27], [w / 2 + 17, h * 0.44], [w / 2 + 9, h * 0.44], [w / 2 + 9, h * 0.86]], '#111'); c.fillStyle = '#111'; if (d >= 0) c.fillRect(w / 2, h * 0.6, 38, 8); if (d <= 0) c.fillRect(w / 2 - 38, h * 0.6, 38, 8); }),
    giveWay: () => cell('gw', S, S * 0.88, (w, h) => { poly([[2, 2], [w - 2, 2], [w / 2, h - 2]], RED); poly([[33, 20], [w - 33, 20], [w / 2, h - 38]], '#fff'); }),
    main: () => cell('mr', S, S, () => { poly([[S / 2, 2], [S - 2, S / 2], [S / 2, S - 2], [2, S / 2]], '#fff'); poly([[S / 2, 10], [S - 10, S / 2], [S / 2, S - 10], [10, S / 2]], '#111'); poly([[S / 2, 15], [S - 15, S / 2], [S / 2, S - 15], [15, S / 2]], '#fff'); poly([[S / 2, 42], [S - 42, S / 2], [S / 2, S - 42], [42, S / 2]], '#f4b400'); }),
    walk: () => cell('wk', S, S, () => { round(S, S, 14, '#fff'); round(S, S, 11, BLUE, 5); poly([[S / 2, 22], [S - 22, S - 26], [22, S - 26]], '#fff'); man(S / 2, S * 0.63, 1.05, '#111'); }),
    bus: () => cell('bs', 144, 208, (w, h) => { round(w, h, 12, '#fff'); round(w, h, 9, BLUE, 5); c.fillStyle = '#fff'; c.fillRect(22, 50, 100, 106); c.fillStyle = '#111'; c.beginPath(); c.roundRect(34, 66, 76, 66, 8); c.fill(); c.fillStyle = '#fff'; c.fillRect(42, 74, 60, 26); c.fillStyle = '#111'; c.fillRect(42, 130, 14, 14); c.fillRect(88, 130, 14, 14); c.fillStyle = '#fff'; for (const q of [50, 94]) { c.beginPath(); c.arc(q, 116, 5, 0, 7); c.fill(); } }),
    chevron: d => cell('ch' + Math.sign(d), 300, 104, (w, h) => { round(w, h, 8, RED); c.save(); if (d > 0) { c.translate(w, 0); c.scale(-1, 1); } for (let i = 0; i < 3; i++) { const q = 26 + i * 92; poly([[q, 8], [q + 40, 8], [q + 84, h / 2], [q + 40, h - 8], [q, h - 8], [q + 44, h / 2]], '#fff'); } c.restore(); }),
    town: (name, end) => cell((end ? 'e' : 't') + name.uk, Math.max(300, 90 + name.uk.length * 46), 128, (w, h) => { round(w, h, 12, '#111'); round(w, h, 9, '#f6f6f2', 5); text(name.uk, w / 2, h * 0.41, 66, '#111', w - 40); text(name.en, w / 2, h * 0.79, 27, '#111', w - 40, 'center', 400); if (end) { c.strokeStyle = RED; c.lineWidth = 11; c.beginPath(); c.moveTo(14, h - 14); c.lineTo(w - 14, 14); c.stroke(); } }),
    river: n => board('rv' + n.uk, 300, 116, BLUE, '#fff', (w, h) => { text('р. ' + n.uk, w / 2, h * 0.41, 54, '#fff', w - 34); text(n.en, w / 2, h * 0.78, 26, '#fff', w - 40, 'center', 400); }),
    km: n => board('km' + n, 88, 72, BLUE, '#fff', (w, h) => text(String(n), w / 2, h / 2 + 3, 48, '#fff', 68)),
    label: (str, bg, fg) => cell('L' + str, Math.max(200, 56 + str.length * 50), 104, (w, h) => { round(w, h, 8, bg); text(str, w / 2, h / 2 + 4, 74, fg, w - 28); }),
    /** Щити вздовж траси: вигадані написи, без справжніх марок, телефонів і адрес */
    billboard: i => { const [big, small, bg, fg, ac, icon] = BOARDS[i % BOARDS.length]; return cell('bb' + big, 640, 320, (w, h) => {
      c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = ac; c.fillRect(0, h - 74, w, 74); c.save(); c.translate(w - 108, 122); ICONS[icon](c, fg, ac); c.restore();
      big.split('|').forEach((s, k, a) => text(s, 30, a.length > 1 ? 74 + k * 82 : 118, a.length > 1 ? 74 : 92, fg, w - 236, 'left', 800)); text(small, 30, h - 35, 36, bg, w - 60, 'left', 600); }); },
    /** Покажчик напрямків: rows = [{ name, arrow: 'up'|'left'|'right' }] */
    guide: (road, rows) => board('g' + road + rows.map(r => r.name.uk + r.arrow).join(), 560, 74 + rows.length * 104, BLUE, '#fff', w => {
      c.fillStyle = '#fff'; c.beginPath(); c.roundRect(22, 16, 126, 54, 9); c.fill(); c.fillStyle = /^[МН]/.test(road) ? RED : BLUE; c.beginPath(); c.roundRect(26, 20, 118, 46, 6); c.fill(); text(road, 85, 45, 37, '#fff', 104);
      rows.forEach((r, i) => { const y0 = 74 + i * 104, left = r.arrow === 'left', ax = left ? 62 : w - 62, ay = y0 + 46; c.save(); c.translate(ax, ay); c.rotate({ up: 0, left: -Math.PI / 2, right: Math.PI / 2 }[r.arrow]); poly([[-7, 38], [-7, -8], [-25, -8], [0, -40], [25, -8], [7, -8], [7, 38]], '#fff'); c.restore(); const tx = left ? 118 : 30; text(r.name.uk, tx, y0 + 34, 56, '#fff', w - 160, 'left'); text(r.name.en, tx, y0 + 77, 27, '#fff', w - 160, 'left', 400); }); })
  };
  return {
    face, material() {
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
      const m = worldMat({ map: t, alphaTest: 0.5, roughness: 0.42, side: THREE.FrontSide }, { fEmit: '{float d=length(vWP-cameraPosition);totalEmissiveRadiance+=diffuseColor.rgb*uNight*(.05+.42*smoothstep(130.,18.,d));}' }); m.userData.dispose = () => t.dispose(); return m;   // світлоповертальна плівка: уночі світиться, коли близько
    }
  };
}
/** Накопичувач граней знаків: один меш на весь світ */
export class SignMesh {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  get count() { return this.p.length / 3; }
  /** Центр знака (x,y,z), h – напрямок руху водія, якому його показують */
  add(r, x, y, z, h, w, hgt = w / r.a) { const c = Math.cos(h), s = Math.sin(h), b = this.p.length / 3, nx = s, nz = c; for (const [a, q, u, v] of [[-1, -1, r.u0, r.v0], [1, -1, r.u1, r.v0], [1, 1, r.u1, r.v1], [-1, 1, r.u0, r.v1]]) { this.p.push(x + c * a * w / 2 + nx * 0.035, y + q * hgt / 2, z - s * a * w / 2 + nz * 0.035); this.n.push(nx, 0, nz); this.u.push(u, v); } this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); return hgt; }
  mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); const m = this.out = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; return m; }
}
