// Свято-Благовіщенський катедральний собор (Харків, вул. Різдвяна, 12; 1888–1901, арх. М. Ловцов).
// План – контур стін з OpenStreetMap. Висоти: джерела різні (дзвіниця 80 або 75 м, головна баня 59 м); узято 80 і 59 м –
// їх підтверджує перспектива чотирьох фото, прив'язана до плану (вийшло ≈ 81 і ≈ 58 м). Решту висот і радіусів знято з тих самих фото.
// Смуги, вікна й архівольти – не накладки, а розрізана на клаптики стіна: збіжних площин немає, тож здалеку нічого не миготить.
// Робоча рамка – симетрична: x – північ, z – схід, вісь собору x = 0; наприкінці SKEW повертає її на вісь контуру OSM.
import * as THREE from 'three';

export const INFO = {
  id: 'blahovishchenskyi_sobor',
  name: {
    uk: 'Свято-Благовіщенський катедральний собор',
    en: 'Holy Annunciation Cathedral',
    de: 'Mariä-Verkündigungs-Kathedrale',
  },
  footprint: [35.5, 70.9],
  height: 80,
};

const SKEW = { x0: 0.35, xz: -0.021, zx: -0.009 }; // x' = x + x0 + xz·z, z' = z + zx·x

const lin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const rgb = hex => [lin((hex >> 16 & 255) / 255), lin((hex >> 8 & 255) / 255), lin((hex & 255) / 255)];
const C = {
  red: rgb(0x9a3a30),      // цегла
  cream: rgb(0xe9dcbf),    // тинькований ряд, архівольти, карнизи
  stone: rgb(0x8d857a),    // цоколь
  glass: rgb(0x27303a),    // шибки (glow = 1)
  void: rgb(0x17151a),     // прорізи дзвіниці
  door: rgb(0x4a2c1c),
  roof: rgb(0x5d6d62),     // мідь дахів
  dome: rgb(0x66775f),     // мідь бань, світліша
  dark: rgb(0x2b302f),     // темні пояси бань і шатро
  tymp: rgb(0x8a4a3a),     // тимпан рамен
  gold: rgb(0xd4a43f),
};
C.mix = C.red.map((v, i) => v * 0.45 + C.cream[i] * 0.55); // середній тон смуг: вузькі бічні грані

// Рівні й розміри, м
const Z0 = 4.35, HT = 10.45;                 // середохрестя: центр і піврозмір рамена вздовж осі
const XB = 15.3, XT = 17.75;                 // стіни наріжних частин і рамен
const ZE = 25.4, ZWB = -14.5, ZW = -35.4;    // східна стіна, західний край наріжних частин, головний фасад
const EAVE = 14.7, EAVE_T = 17.6;            // карнизи наріжних частин і рамен
const ZTOW = -28.7, KX = 11.3, KZ = 13;      // вісь дзвіниці; малі бані: ±KX, Z0 ± KZ
const LOW = 9.6, ZC = -28.6, ZCH = -22;       // низька західна частина: карниз, вісь каплиць, їхній східний край
const BASE = 1;                              // верх цоколя, від нього рахуються смуги

export function build(detail = 'hi') {
  const hi = detail !== 'lo';
  const P = hi ? 1.3 : 4.5, RED = 0.45;     // крок смуг (у натурі ≈ 0,85 м) і частка червоного
  const pos = [], nor = [], col = [], glo = [];

  // --- Найнижчий рівень -------------------------------------------------------
  function tri(a, b, c, color, glow, hint, na, nb, nc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return;
    nx /= l; ny /= l; nz /= l;
    let q = [a, b, c], m = na ? [na, nb, nc] : null;
    if (hint && nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { nx = -nx; ny = -ny; nz = -nz; q = [a, c, b]; m = m && [na, nc, nb]; }
    for (let i = 0; i < 3; i++) {
      pos.push(q[i][0], q[i][1], q[i][2]); col.push(color[0], color[1], color[2]); glo.push(glow || 0);
      if (m) nor.push(m[i][0], m[i][1], m[i][2]); else nor.push(nx, ny, nz);
    }
  }
  const quad = (a, b, c, d, color, glow, hint) => { tri(a, b, c, color, glow, hint); tri(a, c, d, color, glow, hint); };
  const UP = [0, 1, 0];

  // --- Стіна з візерунком -------------------------------------------------------
  // Фігура візерунка – межі l(y), r(y), ламані між ys; c = null означає «смуги».
  const poly = (ys, ls, rs, c, g = 0) => {
    const at = v => y => { let i = 1; while (i < ys.length - 1 && y > ys[i]) i++; return v[i - 1] + (v[i] - v[i - 1]) * (y - ys[i - 1]) / (ys[i] - ys[i - 1]); };
    return { ys, l: at(ls), r: at(rs), c, g };
  };
  const rect = (l, r, y0, y1, c, g) => poly([y0, y1], [l, l], [r, r], c, g);
  // Дуги – половинки правильних многокутників із плоским верхом: n ламаних на бік, верхівка точно на заданій висоті
  const bow = n => { const st = Math.PI / (2 * n + 1), k = 1 / Math.sin(n * st); return Array.from({ length: n + 1 }, (_, i) => [Math.cos(i * st), Math.sin(i * st) * k]); };
  const arch = (cx, w, y0, spring, c, g, n = 3, rise = w / 2) => {
    const p = bow(n).map(q => [q[0] * w / 2, spring + q[1] * rise]); if (y0 < spring) p.unshift([w / 2, y0]); return poly(p.map(q => q[1]), p.map(q => cx - q[0]), p.map(q => cx + q[0]), c, g);
  };
  const disc = (cx, cy, r, c, g, n = 2) => { const p = bow(n), q = [...p.slice(1).reverse().map(v => [v[0], -v[1]]), ...p]; return poly(q.map(v => cy + v[1] * r), q.map(v => cx - v[0] * r), q.map(v => cx + v[0] * r), c, g); };
  /** Концентричні півкола зі спільними переломами по висоті: [[радіус, колір, glow], …] від зовнішнього */
  const arcs = (cx, y0, list, n) => {
    const base = bow(n).map(q => q[1] * list[0][0] * 0.97);
    return list.map(([q, c, g]) => { const ys = [...base.filter(v => v < q * 0.88), q * 0.97], e = ys.map(v => Math.sqrt(q * q - v * v)); return poly(ys.map(v => y0 + v), e.map(v => cx - v), e.map(v => cx + v), c, g); });
  };
  const stripe = y => { if (y < BASE) return C.stone; const f = (y - BASE) / P; return f - Math.floor(f) < RED ? C.red : C.cream; };
  const edges = (y0, y1) => { const e = []; if (y0 < BASE && y1 > BASE) e.push(BASE); for (let k = Math.max(0, Math.floor((y0 - BASE) / P) - 1); BASE + k * P < y1; k++) for (const y of [BASE + k * P, BASE + (k + RED) * P]) if (y > y0 && y < y1 && y > BASE) e.push(y); return e; };

  /** Стіна: put(s, y) → точка; body – контур, paint – фігури поверх; усе ріжеться по висоті й зшивається назад у найбільші трапеції */
  function panel(put, body, paint = [], hint) {
    const y0 = body.ys[0], y1 = body.ys[body.ys.length - 1];
    const cut = edges(y0, y1), thin = hi ? 0.3 : 0.9; if (cut.length && cut[0] > BASE && cut[0] - y0 < thin) cut.shift(); if (cut.length && y1 - cut[cut.length - 1] < thin) cut.pop(); // тоненький крайній обрізок смуги віддаємо сусідній
    const tone = y => { let u = y0, v = y1; for (const e of cut) if (e <= y) u = e; else { v = e; break; } return stripe((u + v) / 2); };
    const ys = [...new Set([...body.ys, ...cut, ...paint.flatMap(f => f.ys)].filter(y => y >= y0 && y <= y1).map(y => +y.toFixed(4)))].sort((a, b) => a - b);
    let open = []; const flush = q => quad(put(q.a, q.y), put(q.b, q.y), put(q.d, q.t), put(q.c, q.t), q.k, q.g, hint);
    for (let i = 1; i < ys.length; i++) {
      const y = ys[i - 1], t = ys[i], m = (y + t) / 2, stripeColor = tone(m); let seg = [{ l: body.l, r: body.r, k: body.c || stripeColor, g: 0 }];
      for (const f of paint) {
        if (m < f.ys[0] || m > f.ys[f.ys.length - 1]) continue;
        const L = f.l(m) <= body.l(m) + 1e-6 ? body.l : f.l, R = f.r(m) >= body.r(m) - 1e-6 ? body.r : f.r, next = [];
        for (const s of seg) {
          if (s.l(m) < L(m) - 1e-6) next.push({ ...s, r: s.r(m) < L(m) ? s.r : L });
          if (s.r(m) > R(m) + 1e-6) next.push({ ...s, l: s.l(m) > R(m) ? s.l : R });
        }
        next.push({ l: L, r: R, k: f.c || stripeColor, g: f.g || 0 }); seg = next;
      }
      const now = [];
      for (const s of seg) {
        const q = { y, t, a: s.l(y), b: s.r(y), c: s.l(t), d: s.r(t), k: s.k, g: s.g };
        const j = open.findIndex(o => o.k === q.k && o.g === q.g && Math.abs(o.c - q.a) < 1e-4 && Math.abs(o.d - q.b) < 1e-4 && Math.abs((o.c - o.a) / (o.t - o.y) - (q.c - q.a) / (t - y)) < 1e-3 && Math.abs((o.d - o.b) / (o.t - o.y) - (q.d - q.b) / (t - y)) < 1e-3);
        if (j >= 0) { const o = open.splice(j, 1)[0]; o.t = t; o.c = q.c; o.d = q.d; now.push(o); } else now.push(q);
      }
      open.forEach(flush); open = now;
    }
    open.forEach(flush);
  }
  /** Пряма стіна від p до q ([x, z], назовні – ліворуч від руху, якщо дивитися згори з x праворуч і z униз); s – метри від p */
  const wall = (p, q, y0, y1, paint, body) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / L, tz = (q[1] - p[1]) / L;
    panel((s, y) => [p[0] + tx * s, y, p[1] + tz * s], body || rect(0, L, y0, y1), paint, [-tz, 0, tx]);
  };
  /** Стіна в рамці сторони: центр (cx, cz), кут нормалі a, відстань d від центра, s від s0 до s1 */
  const side = (cx, cz, a, d, s0, s1, y0, y1, paint, body) => {
    const n = [Math.sin(a), Math.cos(a)], t = [n[1], -n[0]];
    panel((s, y) => [cx + n[0] * d + t[0] * s, y, cz + n[1] * d + t[1] * s], body || rect(s0, s1, y0, y1), paint, [n[0], 0, n[1]]);
  };
  const at = (cx, cz, a, d, s, y) => [cx + Math.sin(a) * d + Math.cos(a) * s, y, cz + Math.cos(a) * d - Math.sin(a) * s];

  // --- Тіла обертання, дахи, карнизи ----------------------------------------------
  const ring = (cx, cz, r, n, a0 = 0, a1 = Math.PI * 2) => { const p = [], full = a1 - a0 > 6.28; for (let i = 0; i < (full ? n : n + 1); i++) { const a = a0 + (a1 - a0) * i / n; p.push([cx + Math.sin(a) * r, cz + Math.cos(a) * r]); } return p; };
  /** Поверхня крізь однакові за кількістю точок контури [[точки, y], …] */
  function loft(levels, color, closed = true, middle = null) {
    for (let k = 1; k < levels.length; k++) {
      const [A, ya, own] = levels[k - 1], [B, yb] = levels[k], n = A.length, c = own || color; let mx = 0, mz = 0; for (const p of A) { mx += p[0] / n; mz += p[1] / n; } if (middle) [mx, mz] = middle;
      for (let i = 0; i < (closed ? n : n - 1); i++) {
        const j = (i + 1) % n, ox = (A[i][0] + A[j][0] + B[i][0] + B[j][0]) / 4 - mx, oz = (A[i][1] + A[j][1] + B[i][1] + B[j][1]) / 4 - mz, ol = Math.hypot(ox, oz) || 1;
        const w = Math.hypot(A[i][0] - B[i][0], A[i][1] - B[i][1]) > 1e-3, h = Math.abs(yb - ya) > 1e-3; // полиця: назовні дивиться вгору або вниз
        const hint = !h ? [0, Math.hypot(A[i][0] - mx, A[i][1] - mz) > Math.hypot(B[i][0] - mx, B[i][1] - mz) ? 1 : -1, 0] : w ? [ox / ol, 0.02, oz / ol] : [ox / ol, 0, oz / ol];
        quad([A[i][0], ya, A[i][1]], [A[j][0], ya, A[j][1]], [B[j][0], yb, B[j][1]], [B[i][0], yb, B[i][1]], c, 0, hint);
      }
    }
  }
  /** Баня: профіль [[r, y, колір?], …] знизу вгору, гладкі нормалі */
  function dome(cx, cz, prof, n, color, a0 = 0, a1 = Math.PI * 2) {
    const N = prof.map((p, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
    for (let k = 1; k < prof.length; k++) for (let i = 0; i < n; i++) {
      const u = a0 + (a1 - a0) * i / n, v = a0 + (a1 - a0) * (i + 1) / n, [r0, y0, c] = prof[k - 1], [r1, y1] = prof[k];
      const pt = (a, r, y) => [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r], nn = (a, m) => [Math.sin(a) * m[0], m[1], Math.cos(a) * m[0]], h = [Math.sin((u + v) / 2) * 0.9, 0.3, Math.cos((u + v) / 2) * 0.9];
      tri(pt(u, r0, y0), pt(v, r0, y0), pt(v, r1, y1), c || color, 0, h, nn(u, N[k - 1]), nn(v, N[k - 1]), nn(v, N[k]));
      if (r1 > 1e-3) tri(pt(u, r0, y0), pt(v, r1, y1), pt(u, r1, y1), c || color, 0, h, nn(u, N[k - 1]), nn(v, N[k]), nn(u, N[k]));
    }
  }
  const grow = (p, d) => p.map((q, i) => { // контур, відсунутий назовні на d
    const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], e = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]); return [-(v[1] - u[1]) / l, (v[0] - u[0]) / l]; }, m = e(a, q), n = e(q, b), k = d / (1 + m[0] * n[0] + m[1] * n[1]);
    return [q[0] + (m[0] + n[0]) * k, q[1] + (m[1] + n[1]) * k];
  });
  const cornice = (p, y0, y1, d, color = C.cream, top = color) => { const q = grow(p, d); loft([[p, y0], [q, y0], [q, y1, top], [p, y1]], color); };
  const square = (cx, cz, h, ch = 0) => (ch
    ? [[-h + ch, h], [h - ch, h], [h, h - ch], [h, -h + ch], [h - ch, -h], [-h + ch, -h], [-h, -h + ch], [-h, h - ch]]
    : [[-h, h], [h, h], [h, -h], [-h, -h]]).map(q => [cx + q[0], cz + q[1]]);
  const box = (x0, x1, y0, y1, z0, z1, color) => {
    const p = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; loft([[p, y0], [p, y1]], color);
    quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], color, 0, UP);
  };
  /** Яблуко й хрест; рамена – впоперек осі собору */
  function cross(x, z, y0, y1, rOrb, arm, main = false) {
    const w = arm * (hi ? 0.055 : 0.07), yo = y0 + rOrb * 0.8, b = yo + rOrb * 0.8, h = y1 - b, ym = b + h * 0.62;
    if (hi) dome(x, z, main ? [[0.05, yo - rOrb], [rOrb * 0.87, yo - rOrb * 0.5], [rOrb, yo], [rOrb * 0.87, yo + rOrb * 0.5], [0, yo + rOrb]] : [[0.05, yo - rOrb], [rOrb, yo], [0, yo + rOrb]], main ? 8 : 6, C.gold);
    else if (main) dome(x, z, [[0, yo - rOrb], [rOrb, yo], [0, yo + rOrb]], 4, C.gold);
    if (!hi) { const f = (x0, z0, x1, z1, u, v) => quad([x0, u, z0], [x1, u, z1], [x1, v, z1], [x0, v, z0], C.gold, 0, [Math.abs(z1 - z0), 0, Math.abs(x1 - x0)]); const e = main ? w : w * 0.37, g = main ? w : w * 1.37; f(x - e, z - g, x + e, z + g, b, y1); if (main) f(x + e, z - g, x - e, z + g, b, y1); /* щогла малого хреста – одна площина, найширша з півдня й південного сходу */ f(x - arm / 2, z, x + arm / 2, z, ym - w, ym + w); return; }
    box(x - w, x + w, b, y1, z - w, z + w, C.gold); box(x - arm / 2, x + arm / 2, ym - w, ym + w, z - w * 0.8, z + w * 0.8, C.gold); if (!main) return;
    for (const k of [0.86, 0.22]) box(x - arm * 0.17, x + arm * 0.17, b + h * k, b + h * k + w * 1.5, z - w * 0.7, z + w * 0.7, C.gold);
  }

  const S = Math.PI * 1.5, N = Math.PI / 2, E = 0, W = Math.PI;
  const belt = (l, r, y0, y1, c, g) => rect(l, r, y0, y1, c, g);
  // Світлі пояси: межі сідають на краї червоних смуг, щоб поряд не лишалося тоненьких обрізків; crown – пояс до самого верху стіни
  const crown = (l, r, y0, y1) => rect(l, r, Math.min(BASE + (Math.round((y0 - BASE) / P - RED) + RED) * P, y1 - 0.3), y1, C.cream);
  const sill = (l, r, y0, y1) => { const u = BASE + (Math.round((y0 - BASE) / P - RED) + RED) * P; return rect(l, r, u, Math.max(BASE + Math.round((y1 - BASE) / P) * P, u + (1 - RED) * P), C.cream); };
  /** Дуговий фронтон (закомара) над карнизом: стіна-сегмент і, якщо deep > 0, коробовий дашок углиб */
  function hump(cx, cz, a, d, s, half, y0, rise, deep, n, color, paint = []) {
    side(cx, cz, a, d, 0, 0, 0, 0, paint, arch(s, half * 2, y0, y0, color, 0, n, rise)); if (!deep) return;
    const h = bow(n), p = [...h.map(v => [s - v[0] * half, y0 + v[1] * rise]), ...h.reverse().map(v => [s + v[0] * half, y0 + v[1] * rise])];
    for (let i = 1; i < p.length; i++) quad(at(cx, cz, a, d, ...p[i - 1]), at(cx, cz, a, d, ...p[i]), at(cx, cz, a, d - deep, ...p[i]), at(cx, cz, a, d - deep, ...p[i - 1]), C.roof, 0, UP);
  }
  /** Гранований барабан: n граней між кутами a0…a1, r – радіус описаного кола; paint(i, w) – візерунок грані півширини w */
  const drum = (cx, cz, r, n, y0, y1, paint, a0 = 0, a1 = Math.PI * 2) => {
    const da = (a1 - a0) / n, w = r * Math.sin(da / 2), d = r * Math.cos(da / 2); for (let i = 0; i < n; i++) side(cx, cz, a0 + da * (i + 0.5), d, -w, w, y0, y1, paint ? paint(i, w) : []);
  };
  /** Вікна на ребрах барабана: у кожної грані дві половинки, простінок лишається цілим – удвічі менше клаптиків */
  const halves = (w, g, y0, spring, c, glow, n = 2, left = true, right = true, rise = g) => {
    const h = n ? bow(n) : [[1, 0]], ys = h.map(v => spring + v[1] * rise), e = h.map(v => v[0] * g); if (y0 < spring) { ys.unshift(y0); e.unshift(g); }
    const one = ys.map(() => -w), two = ys.map(() => w); return [...(left ? [poly(ys, one, e.map(q => q - w), c, glow)] : []), ...(right ? [poly(ys, e.map(q => w - q), two, c, glow)] : [])];
  };

  const pair = (u, v) => [Math.min(u, v), Math.max(u, v)], half = [-Math.PI / 2, Math.PI / 2], TAU = Math.PI * 2;
  /** Дах рамена: від дуги фронтону вгору до барабана */
  function armRoof(a, n, over) {
    const h = bow(n), arc = (w, r) => [[-HT, EAVE_T], ...h.map(v => [-v[0] * w, EAVE_T + v[1] * r]), ...[...h].reverse().map(v => [v[0] * w, EAVE_T + v[1] * r]), [HT, EAVE_T]], out = arc(8.2, 4.4), inn = arc(8.6, 6.3);
    for (let i = 1; i < out.length; i++) quad(at(0, Z0, a, XT + over, ...out[i - 1]), at(0, Z0, a, XT + over, ...out[i]), at(0, Z0, a, 4.5, ...inn[i]), at(0, Z0, a, 4.5, ...inn[i - 1]), C.roof, 0, UP);
  }
  /** Схили дахів корпусу, притвору й галереї на боці m; o – звис */
  function roofs(m, o) {
    const r = (x, y, z) => [m * x, y, z], x = XB + o, q = (...p) => quad(...p, C.roof, 0, UP), zT = ZTOW + 6.7, e = 10.4 + o;
    q(r(x, EAVE, ZE + o), r(x, EAVE, 11.7), r(7.5, 18.4, 11.7), r(7.5, 18.4, 18)); q(r(x, EAVE, ZE + o), r(7.5, 18.4, 18), r(0, 18.4, 18), r(0, EAVE, ZE + o));
    q(r(x, EAVE, -3), r(x, EAVE, ZWB - o), r(7.5, 18.4, -9), r(7.5, 18.4, -3)); q(r(7.5, 18.4, -9), r(x, EAVE, ZWB - o), r(0, EAVE, ZWB - o), r(0, 18.4, -9)); if (m > 0) for (const [u, v] of [[18, 10], [-9, -1]]) q(r(-7.5, 18.4, u), r(7.5, 18.4, u), r(7.5, 18.4, v), r(-7.5, 18.4, v));
    q(r(e, EAVE, zT), r(e, EAVE, ZWB), r(0, 18.3, -8.8), r(0, 18.6, zT)); q(r(x, LOW, ZCH), r(x, LOW, ZWB), r(10.4, 11.1, ZWB), r(10.4, 11.1, ZCH));
    tri(r(x, LOW, ZCH), r(10.4, LOW, ZCH), r(10.4, 11.1, ZCH), C.roof, 0, [0, 0, -1]); tri(r(e, EAVE, zT), r(6.7, EAVE, zT), r(6.7, 18.6 - 3.9 * 6.7 / e, zT), C.cream, 0, [0, 0, -1]);
    { const [u, v] = pair(-m * 6.7, -m * 10.4); side(0, 0, W, -zT, u, v, LOW, EAVE, [belt(u, v, EAVE - 1, EAVE)]); }
  }

  // ============================ ДОКЛАДНА МОДЕЛЬ ============================
  function full() {
    const cap = (l, r, top) => [sill(l, r, 11.45, 12.15), crown(l, r, top - 0.9, top)];
    const win = (s, w, y0, spring, f = 0.3) => [...(f ? [arch(s, w + 2 * f, y0 - f, spring, C.cream, 0, 2)] : []), arch(s, w, y0, spring, C.glass, 1, w > 1.3 ? 2 : 1)];
    /** Стіна наріжної частини: пара малих вікон під закомарою, нижче – висока арка (вікно або глуха) */
    const bay = (c, w, blind) => [...cap(c - w / 2, c + w / 2, EAVE), ...win(c - 0.95, 1.1, 12.6, 13.8, 0), ...win(c + 0.95, 1.1, 12.6, 13.8, 0), arch(c, 3.5, 4.9, 9.3, C.cream, 0, 2), arch(c, 2.5, 5.3, 9.3, blind ? null : C.glass, blind ? 0 : 1, 2)];
    const gable = (a, d, s, h = 3) => hump(0, 0, a, d, s, h, EAVE, 2.3, 5.4, 3, C.cream, [arch(s, h * 1.45, EAVE, EAVE, C.red, 0, 2, 1.6)]);
    for (const m of [1, -1]) {
      const a = m > 0 ? N : S, sg = -m, s = z => sg * z; // на північній стіні s росте до заходу, на південній – до сходу
      // Рамено
      side(0, Z0, a, XT, -HT, HT, -2, EAVE_T, [...cap(-HT, HT, EAVE_T), ...[-3.1, 0, 3.1].flatMap(q => win(q, 1.75, 4.9, 9.5, 0.35)), belt(-6.2, 6.2, 12.6, 16.5, C.cream), ...[-5, -3, -1, 1, 3, 5].flatMap(q => win(q, 1, 12.9, 15.2, 0))]);
      hump(0, Z0, a, XT, 0, 8.2, EAVE_T, 4.4, 0, 4, C.cream, [arch(0, 10.6, EAVE_T, EAVE_T, C.tymp, 0, 3, 2.9)]); armRoof(a, 4, 0.35);
      for (const [z, b, q] of [[Z0 + HT, E, m], [Z0 - HT, W, -m]]) { const [l, r] = pair(q * XB, q * XT), [u, v] = pair(q * 8, q * XT); side(0, z, b, 0, l, r, -2, EAVE, [sill(l, r, 11.45, 12.15)]); side(0, z, b, 0, u, v, EAVE, EAVE_T, [crown(u, v, EAVE_T - 0.9, EAVE_T)]); }
      // Наріжні частини: східна (z 14,8…25,4) й західна (z −6,1…−14,5)
      const zE = (Z0 + HT + ZE) / 2, zV = (Z0 - HT + ZWB) / 2, wE = ZE - Z0 - HT, wW = Z0 - HT - ZWB;
      side(0, 0, a, XB, s(zE) - wE / 2, s(zE) + wE / 2, -2, EAVE, bay(s(zE), wE, false)); gable(a, XB, s(zE));
      side(0, 0, a, XB, s(zV) - wW / 2, s(zV) + wW / 2, LOW, EAVE, bay(s(zV), wW, true).filter(f => f.ys[0] > LOW)); gable(a, XB, s(zV));
      const [eL, eR] = pair(m * 8.9, m * XB), [wL, wR] = pair(-m * 9, -m * XB); side(0, 0, E, ZE, eL, eR, -2, EAVE, bay(m * 11.9, eR - eL, true)); gable(E, ZE, m * 11.9, 2.9);
      side(0, 0, W, -ZWB, wL, wR, LOW, EAVE, [...cap(wL, wR, EAVE), ...win(-m * 12.2 - 0.9, 1, 12.6, 13.8, 0), ...win(-m * 12.2 + 0.9, 1, 12.6, 13.8, 0)]); gable(W, -ZWB, -m * 12.2, 2.7);
      roofs(m, 0.3);
      // Притвор між дзвіницею й наріжною частиною, із закомарою
      { const [l, r] = pair(s(ZTOW + 6.7), s(ZWB)), c = s(-18.4); side(0, 0, a, 10.4, l, r, 10.4, EAVE, [...cap(l, r, EAVE), ...win(c - 1.15, 1.2, 11.3, 13.3, 0.2), ...win(c + 1.15, 1.2, 11.3, 13.3, 0.2)]); hump(0, 0, a, 10.4, c, 3, EAVE, 2.9, 8, 3, C.cream, [disc(c, EAVE + 1.35, 1, C.red, 0, 1), disc(c, EAVE + 1.35, 0.6, C.cream, 0, 1)]); }
      // Низ західної частини: наріжна частина, галерея й каплиця одним муром, скошений ріг, фасад до дзвіниці
      { const [l, r] = pair(s(-33.1), s(Z0 - HT)), [u, v] = pair(s(-33.1), s(ZWB)), c = s(ZC), d = s(-18.6), k = s(zV);
        side(0, 0, a, XB, l, r, -2, LOW, [crown(u, v, LOW - 0.8, LOW), arch(d, 4, 0, 5, C.cream, 0, 2), arch(d, 3, 0, 5, C.door, 0, 2), arch(c, 5.4, 5.8, 5.8, C.red, 0, 2), arch(c, 3.6, 6, 6, C.glass, 1, 2), ...[-1.5, 0, 1.5].flatMap(q => win(c + q, 0.9, 1.7, 4.2, 0)), arch(k, 2.5, 5.3, 8.6, C.glass, 1, 2, 1)]); }
      const p1 = [m * XB, -33.1], p2 = [m * 14, ZW], p3 = [m * 6.7, ZW], fr = [crown(0, 7.3, LOW - 0.8, LOW), arch(3.65, 4.6, 5.8, 5.8, C.red, 0, 2), arch(3.65, 3, 6, 6, C.glass, 1, 2), ...win(2.65, 0.9, 1.7, 4.2, 0), ...win(4.65, 0.9, 1.7, 4.2, 0)];
      if (m > 0) { wall(p1, p2, -2, LOW); wall(p2, p3, -2, LOW, fr); } else { wall(p2, p1, -2, LOW); wall(p3, p2, -2, LOW, fr); }
      const q = [[XB + 0.35, ZCH], [XB + 0.35, -33.1], [14.35, ZW - 0.35], [6.7, ZW - 0.35], [6.7, ZCH]].map(u => [m * u[0], u[1]]), ov = q.map(u => { const b = Math.atan2(u[0] - m * 11, u[1] - ZC); return [m * 11 + Math.sin(b) * 3.85, ZC + Math.cos(b) * 3.85]; }); loft([[q, LOW], [ov, 11.3]], C.roof);
      dome(m * 11, ZC, [[4.1, 11.1, C.dark], [3.95, 11.9], [3.4, 13.4], [2, 14.7], [0.3, 15.9]], 10, C.roof); cross(m * 11, ZC, 15.8, 18, 0.22, 1.1);
      // Мала апсида
      drum(m * 10.2, 26.6, 1.9, 3, -2, 4.4, null, ...half); for (const u of [1, -1]) side(m * 10.2, 0, u > 0 ? N : S, 1.9, u > 0 ? -26.6 : ZE, u > 0 ? -ZE : 26.6, -2, 4.4); dome(m * 10.2, 26.3, [[2.15, 4.4], [1.6, 5.6], [0, 6.3]], 3, C.tymp, ...half);
      // Нижня апсида: пряма ділянка
      side(0, 0, a, 8.9, m > 0 ? -26.55 : ZE, m > 0 ? -ZE : 26.55, -2, 5.7); quad([m * 8.9, 5.7, ZE], [m * 8.9, 5.7, 26.55], [m * 5.4, 7.3, ZE], [m * 5.4, 7.3, ZE - 0.05], C.roof, 0, UP);
    }
    // Середина східної стіни з великою аркою, верхня й нижня апсиди
    side(0, 0, E, ZE, -8.9, 8.9, 5, EAVE, cap(-8.9, 8.9, EAVE)); hump(0, 0, E, ZE, 0, 6.6, EAVE, 3.5, 7.6, 4, C.cream, [arch(0, 11, EAVE, EAVE, C.roof, 0, 3, 2.7)]);
    drum(0, ZE, 5.45, 8, 7, EAVE - 0.1, (i, w) => [sill(-w, w, 7.4, 8.7), crown(-w, w, 14, 14.6), ...halves(w, 0.52, 9.6, 12.6, C.glass, 1, 2, i > 0, i < 7)], ...half); dome(0, ZE, [[6, 14.5], [4.4, 16.1], [0, 17.3]], 12, C.roof, ...half);
    drum(0, 26.55, 8.9, 9, -2, 5.7, (i, w) => [crown(-w, w, 4.9, 5.7), ...halves(w, 0.6, 1.7, 3.7, C.glass, 1, 1, i > 0, i < 8)], ...half); loft([[ring(0, 26.55, 9.25, 9, ...half), 5.7], [ring(0, ZE, 5.4, 9, ...half), 7.3]], C.roof, false, [0, ZE - 1]);
    // Східна й західна екседри з круглими вікнами
    for (const [a0, z] of [[-Math.PI / 2, Z0 + 7.2], [Math.PI / 2, Z0 - 7.2]]) { const arc = [a0, a0 + Math.PI]; drum(0, z, 6.3, 7, 17, 21.6, (i, w) => [crown(-w, w, 18.9, 21.6), ...(a0 < 0 ? [arch(0, 2 * w - 0.2, 20, 20, C.red, 0, 2, 1.3)] : []), disc(0, 20.1, 0.75, C.glass, 1, 1)], ...arc); dome(0, z, [[6.65, 21.6], [4.1, 22.8, C.dark], [3.9, 23.2], [0, 24.3]], 7, C.roof, ...arc);
      const zi = z - (a0 < 0 ? 2.4 : -2.4), pr = [[6.65, 21.6], [4.1, 22.8], [3.9, 23.2], [0, 24.3]]; for (const u of [1, -1]) { quad([u * 6.3, 17, z], [u * 6.3, 17, zi], [u * 6.3, 21.6, zi], [u * 6.3, 21.6, z], C.cream, 0, [u, 0, 0]); for (let i = 1; i < 4; i++) quad([u * pr[i - 1][0], pr[i - 1][1], z], [u * pr[i - 1][0], pr[i - 1][1], zi], [u * pr[i][0], pr[i][1], zi], [u * pr[i][0], pr[i][1], z], C.roof, 0, UP); } }

    // Головний барабан: восьмигранний поклад, кільце, 16 вікон з арками, аркатура, баня
    { const f = Math.PI / 8; drum(0, Z0, 9.9, 8, 18.3, 22.6, (i, w) => [crown(-w, w, 21.8, 22.6)], f, f + TAU); dome(0, Z0, [[10.3, 22.6], [8.4, 23.6]], 8, C.roof, f, f + TAU);
      const n = 16, r = 8.7, w = r * Math.sin(Math.PI / n), d = r * Math.cos(Math.PI / n), sp = 33.1; drum(0, Z0, 8.55, n, 23.4, 27.6, (i, v) => [crown(-v, v, 26.6, 27.6)]); dome(0, Z0, [[8.95, 27.55], [8.6, 27.8]], n, C.roof);
      for (let i = 0; i < n; i++) {
        const a = TAU * (i + 0.5) / n; side(0, Z0, a, d, -w, w, 27.7, sp, [belt(-w, w, 27.7, 28.3, C.cream), crown(-w, w, 32.4, sp), ...halves(w, 0.62, 28.3, sp, C.glass, 1, 0)]);
        for (const q of [0, 1]) { const o = q ? w : -w, [lip, ...in2] = arcs(o, sp, [[w, C.cream], [w - 0.35, C.red], [0.62, C.glass, 1]], 2).map(f => ({ ...f, ...(q ? { r: () => w } : { l: () => -w }) })); side(0, Z0, a, d, 0, 0, 0, 0, in2, lip);
          const top = lip.ys[lip.ys.length - 1], mid2 = lip.ys[1], o1 = q ? lip.l(mid2) : lip.r(mid2), o2 = q ? lip.l(top) : lip.r(top), P4 = (u, y) => quad(at(0, Z0, a, d, u[0], y[0]), at(0, Z0, a, d, u[1], y[1]), at(0, Z0, a, d - 1.7, u[1] * 0.8, y[1]), at(0, Z0, a, d - 1.7, u[0] * 0.8, y[0]), C.roof, 0, UP); P4([o1, o2], [mid2, top]); P4([o2, o], [top, top]); }
      }
      dome(0, Z0, [[8.5, 33.2], [7.2, 35.9]], n, C.roof);
      drum(0, Z0, 7.2, n, 35.9, 39.5, (i, v) => [belt(-v, v, 35.9, 39.5, C.cream), belt(-v, v, 36.35, 38.8, C.red), belt(-0.25, 0.25, 36.35, 38.8, C.cream), ...halves(v, 0.25, 36.35, 38.8, C.cream, 0, 0)]);
      dome(0, Z0, [[7.2, 39.2, C.cream], [7.55, 39.35, C.cream], [7.55, 39.7, C.dark], [6.75, 39.8, C.dark], [6.62, 42.1], [6.2, 43.5], [5.3, 45], [4, 46.1], [2.75, 46.8]], 18, C.dome);
      dome(0, Z0, [[2.75, 46.8, C.dark], [2.5, 47.8, C.gold], [2.5, 48.4], [0.95, 50], [0.55, 51.3]], 10, C.dark); cross(0, Z0, 51.1, 59, 0.78, 4.4, true); }

    // Малі бані
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * KX, z = Z0 + sz * KZ; drum(x, z, 4, 12, 14.8, 25, (i, w) => [rect(-w, w, 14.8, BASE + Math.round((16.6 - BASE) / P) * P, C.cream), sill(-w, w, 19.2, 20.1), ...halves(w, 0.42, 20.1, 23.1, C.glass, 1, 0), belt(-w, w, 23.1, 25, C.cream), belt(-w, w, 24, 24.4, C.red)]);
      dome(x, z, [[4.2, 24.8, C.roof], [3.5, 25.2, C.dark], [3.4, 26], [2.9, 27.2], [1.7, 28.3], [0.3, 29.2]], 12, C.dome); cross(x, z, 29.1, 33.4, 0.42, 2.3);
    }

    // Дзвіниця: чотири квадратні яруси, кожен вужчий за нижній; bottom – звідки починати стіну на сході, півночі, заході й півдні
    const tier = (h, bottom, y1, paint) => { for (let k = 0; k < 4; k++) side(0, ZTOW, k * Math.PI / 2, h, -h, h, Array.isArray(bottom) ? bottom[k] : bottom, y1, paint(k)); };
    const sq = (h, ch) => square(0, ZTOW, h, ch), wide = (y0, y1) => crown(-9, 9, y0, y1), foot = (y0, y1) => rect(-9, 9, y0, BASE + Math.round((y1 - BASE) / P) * P, C.cream), shelf = (h0, h1, y) => { cornice(sq(h0), y - 0.45, y, 0.28, C.cream, C.dark); loft([[sq(h0), y], [sq(h1), y + 0.4]], C.dark); };
    const rings = (y, w, inner, c) => arcs(0, y, [[w / 2, C.cream], [w / 2 - 0.6, C.red], [inner / 2, c]], 3), twin = (g, w, y0, y1) => [belt(-g - w, -g, y0, y1, C.void), belt(g, g + w, y0, y1, C.void)];
    // I – портал, велика арка з потрійним вікном, трикутний щипець
    tier(6.7, [14.5, 9.4, -2, 9.4], 22.4, k => (k === 0 ? [wide(21.3, 22.4)] : [sill(-9, 9, 9.2, 9.9), poly([20, 22.4], [-6, -0.6], [6, 0.6], C.cream), poly([20, 21.4], [-4.2, -0.5], [4.2, 0.5], null), wide(21.6, 22.4), ...rings(15.4, 8.6, 5.8, C.cream), ...[-1.45, 0, 1.45].map(q => arch(q, 1.1, k === 2 ? 10.8 : 12, 15.6, C.glass, 1, 1)), ...(k === 2 ? [belt(-3.2, 3.2, -2, 5.2, C.cream), belt(-2.2, 2.2, -2, 5.2, C.void), ...rings(5.2, 6.4, 4.4, C.void)] : [])]));
    shelf(6.7, 6, 22.4);
    // II – ярус дзвонів
    tier(6, 22.6, 33.6, () => [foot(22.6, 23.6), wide(32.8, 33.6), ...rings(29.3, 6, 3.8, C.cream), belt(-1.3, 1.3, 23.9, 28.7, C.void)]);
    shelf(6, 4.4, 33.6);
    // III – вужчий ярус із чотирма наріжними стовпчиками під темними маківками
    tier(4.5, 33.8, 43.3, () => [foot(33.8, 34.6), wide(42.5, 43.3), ...rings(39.7, 4.8, 2.6, C.void), ...twin(0.25, 1.05, 35.2, 39.3)]);
    for (const x of [-4.8, 4.8]) for (const z of [-4.8, 4.8]) {
      const h = 0.85; for (let k = 0; k < 4; k++) side(x, ZTOW + z, k * Math.PI / 2, h, -h, h, 33.7, 40.7, [foot(33.7, 34.6), wide(39.7, 40.7)]);
      dome(x, ZTOW + z, [[1.1, 40.6], [0.75, 41], [0.7, 42], [0, 43.1]], 6, C.dark);
    }
    shelf(4.5, 3.6, 43.3);
    // IV – верхній ярус, угорі глуха аркатура
    tier(3.65, 43.5, 55.2, () => [foot(43.5, 44.4), wide(52.2, 55.2), ...rings(50.2, 4, 2.2, C.void), ...twin(0.2, 0.95, 45.2, 50), belt(-3, 3, 52.9, 54.6, C.red), ...[-2.1, -0.7, 0.7, 2.1].map(q => belt(q - 0.24, q + 0.24, 52.9, 54.6, C.cream))]);
    // Шатро: темний пояс, вигнутий схил, карниз, позолочена огорожа, ліхтар
    loft([[sq(3.65, 0.5), 55.2], [sq(3.75, 0.6), 55.2], [sq(3.6, 0.6), 57], [sq(3.25, 0.6), 57.3], [sq(2.8, 0.7), 59.1], [sq(2.2, 0.6), 60.8], [sq(1.8, 0.55), 62.4], [sq(2.45, 0.7), 63.1], [sq(2.45, 0.7), 63.8], [sq(1.55, 0.45), 63.9], [sq(1.5, 0.45), 65.1, C.gold], [sq(1.5, 0.45), 66, C.dark], [sq(1.15, 0.4), 66], [sq(1.1, 0.4), 68.8], [sq(1.6, 0.5), 69.3], [sq(1.6, 0.5), 69.8], [sq(0.9, 0.3), 70.2], [sq(0.45, 0.15), 72.6]], C.dark);
    cross(0, ZTOW, 72.5, 80, 0.78, 3.9, true);
  }

  // ============================ СПРОЩЕНА МОДЕЛЬ: ті самі об'єми й рівні, смуги ширші ============================
  function light() {
    const snap = y => { const e = edges(BASE, 60); return e.reduce((b, v) => (Math.abs(v - y) < Math.abs(b - y) ? v : b), e[0]); };
    const pane = (h, y0, y1, c = C.glass, g = 1) => rect(-h, h, y0 < BASE ? y0 : snap(y0), snap(y1), c, g), zT = ZTOW + 6.7, top = (h, y0, y1) => rect(-h, h, y0, y1, C.cream);
    // Довгі стіни йдуть одним полотном крізь рамено – так удвічі менше смуг
    for (const m of [1, -1]) {
      const a = m > 0 ? N : S, s = z => -m * z, run = (d, z0, z1, y0, y1, paint) => { const [l, r] = pair(s(z0), s(z1)); side(0, 0, a, d, l, r, y0, y1, paint); };
      side(0, Z0, a, XT, -HT, HT, -2, EAVE_T, [top(HT, snap(14.6), EAVE_T), ...[-3.1, 0, 3.1].map(q => belt(q - 0.95, q + 0.95, snap(5.4), snap(10), C.glass, 1))]);
      hump(0, Z0, a, XT, 0, 8.2, EAVE_T, 4.4, 0, 2, C.cream, [arch(0, 10.6, EAVE_T, EAVE_T, C.tymp, 0, 1, 2.9)]); armRoof(a, 2, 0);
      run(XB, -33.1, ZE, -2, LOW); run(XB, ZWB, ZE, LOW, EAVE, [top(40, 13.6, EAVE)]); run(10.4, zT, ZWB, 10.4, EAVE, [top(40, 13.6, EAVE)]);
      const p1 = [m * XB, -33.1], p2 = [m * 13.6, ZW], skew = [belt(0, 9, -2, LOW, C.mix)]; if (m > 0) wall(p1, p2, -2, LOW, skew); else wall(p2, p1, -2, LOW, skew);
      roofs(m, 0); const c = [m * 11, 11.6, ZC], q = [[XB, ZCH], [XB, -33.1], [13.6, ZW], [6.7, ZW], [6.7, ZCH]].map(u => [m * u[0], LOW, u[1]]); for (let i = 0; i < 5; i++) tri(q[i], q[(i + 1) % 5], c, C.roof, 0, UP);
      dome(m * 11, ZC, [[4.3, 10.4], [3.4, 13.4], [0, 15.9]], 5, C.roof);
    }
    side(0, 0, E, Z0 + HT, -XT, XT, -2, EAVE_T, [top(XT, snap(14.6), EAVE_T)]); side(0, 0, W, HT - Z0, -XT, XT, -2, EAVE_T, [top(XT, snap(14.6), EAVE_T)]);
    side(0, 0, E, ZE, -XB, XB, -2, EAVE, [top(XB, 13.6, EAVE)]); side(0, 0, W, -ZWB, -XB, XB, LOW, EAVE, [top(XB, 13.6, EAVE)]); side(0, 0, W, -ZW, -13.6, 13.6, -2, LOW, [pane(2.3, -2, 6.6, C.void, 0)]); hump(0, 0, E, ZE, 0, 6.6, EAVE, 3.5, 7.4, 1, C.cream);
    drum(0, ZE, 5.6, 4, 7, EAVE - 0.1, (i, w) => [belt(-w, w, 7, snap(8.8), C.cream), ...halves(w, 0.9, snap(8.8), snap(12.8), C.glass, 1, 0, i > 0, i < 3), belt(-w, w, snap(12.8), 14.6, C.cream)], ...half); dome(0, ZE, [[5.9, 14.5], [0, 17.3]], 4, C.roof, ...half);
    drum(0, 26.4, 9.1, 4, -2, 5.7, null, ...half); loft([[ring(0, 26.4, 9.1, 4, ...half), 5.7], [ring(0, ZE, 5.5, 4, ...half), 7.3]], C.roof, false, [0, ZE - 1]);
    drum(0, Z0 + 6.4, 6.5, 3, 18, 21.6, (i, w) => [belt(-w, w, 18, 21.6, C.cream)], ...half); dome(0, Z0 + 6.4, [[6.5, 21.6], [0, 24.3]], 3, C.roof, ...half);
    dome(0, Z0, [[11, 18.4], [8.6, 23.2]], 8, C.roof); drum(0, Z0, 8.8, 8, 23.2, 35, (i, w) => [...halves(w, 0.95, snap(28.2), 35, C.glass, 1, 0)]);
    dome(0, Z0, [[8.8, 35], [7.4, 35.9, C.mix], [7.4, 38.9, C.dark], [6.7, 42.1], [5.2, 45.2], [2.6, 46.8, C.dark], [0, 51.8]], 8, C.dome); cross(0, Z0, 51.1, 59, 0.78, 4.4, true);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * KX, z = Z0 + sz * KZ; drum(x, z, 4.25, 6, 14.8, 25, (i, w) => [belt(-w, w, 14.8, snap(19), C.cream), belt(-w, w, snap(21), 25, C.cream)]); dome(x, z, [[4.25, 25, C.dark], [3.5, 26.1], [2.3, 28], [0, 29.4]], 6, C.dome); cross(x, z, 29.1, 33.4, 0.42, 2.3); }
    // Дзвіниця
    const sq = h => square(0, ZTOW, h), tier = (h, bottom, y1, paint) => { for (let k = 0; k < 4; k++) side(0, ZTOW, k * Math.PI / 2, h, -h, h, Array.isArray(bottom) ? bottom[k] : bottom, y1, paint(k)); }, gap = (w, y0, y1) => pane(w, y0, y1, C.void, 0);
    tier(6.7, [14.5, 9.4, LOW, 9.4], 22.4, k => (k > 1 ? [pane(2.2, 12.6, 16.8)] : [])); loft([[sq(6.7), 22.4], [sq(6), 22.6]], C.dark);
    tier(6, 22.6, 33.6, k => (k === 1 ? [] : [gap(1.4, 24.2, 29.8)])); loft([[sq(6), 33.6], [sq(5.4), 33.7]], C.dark);
    tier(5.4, 33.7, 40.8, () => []); loft([[sq(5.4), 40.8], [sq(3.65), 43.6]], C.dark);
    tier(3.65, 43.6, 55.2, k => (k === 1 ? [] : [gap(1.1, 45.4, 51)]));
    loft([[sq(3.75), 55.2], [sq(3.3), 57.9], [sq(1.9), 62.2], [sq(2.4), 63.4], [sq(1.3), 64.4], [sq(1.15), 69.4], [sq(0.4), 72.6]], C.dark); cross(0, ZTOW, 72.5, 80, 0.78, 3.9, true);
  }
  if (hi) full(); else light();

  // ============================ У рамку OSM ============================
  const geo = new THREE.BufferGeometry(), n = pos.length / 3;
  for (let i = 0; i < n; i++) {
    const o = i * 3, x = pos[o], z = pos[o + 2]; pos[o] = x + SKEW.x0 + SKEW.xz * z; pos[o + 2] = z + SKEW.zx * x;
    const nx = nor[o] - SKEW.zx * nor[o + 2], nz = nor[o + 2] - SKEW.xz * nor[o], l = Math.hypot(nx, nor[o + 1], nz) || 1; nor[o] = nx / l; nor[o + 1] /= l; nor[o + 2] = nz / l;
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('glow', new THREE.Float32BufferAttribute(glo, 1));
  geo.computeBoundingBox(); geo.computeBoundingSphere(); return geo;
}

/** Перешкоди: довгий корпус, рамена, апсида */
export function solids() {
  const s = (z, hw, hl) => ({ x: SKEW.x0 + SKEW.xz * z, z, hw, hl, a: SKEW.xz });
  return [s((ZW + ZE) / 2, XB, (ZE - ZW) / 2), s(Z0, XT, HT), s(29.5, 7.6, 5.2)];
}
