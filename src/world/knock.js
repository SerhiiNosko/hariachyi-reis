// Предмети, що падають від удару: знаки, напрямні стовпчики, паркани, кущі. Чистий модуль, без THREE.
// Деталі предмета лежать у спільних сітках; тут – лише проміжки їхніх вершин. Поки ударів немає, сітки не чіпаємо: кадр не дорожчає.
import { hash2 } from './noise.js';
const C = 12, KEY = (i, j) => (i + 4096) * 8192 + j + 4096, MIN = 0.3;        // повільніше 0,3 м/с предмет не падає
export const MASS = { post: 3, sign: 18, board: 60, fence: 25, bush: 10, cone: 2 };

/** Проміжок вершин: від позначки mark() до цієї миті */
export const mark = (...srcs) => srcs.map(src => ({ src, from: src.count }));
export const since = marks => marks.map(m => ({ src: m.src, from: m.from, to: m.src.count })).filter(p => p.to > p.from);

export function createKnock({ heightAt }) {
  const items = [], cells = new Map(), live = [], fallen = [], subs = [], evt = { kind: '', soft: true, x: 0, z: 0, nx: 0, nz: 0, speed: 0, mass: 0, target: null };
  /** h – курс нормалі; half – піврозмір уздовж (0 – стовпчик); H – висота; r – запас, м; parts – проміжки вершин або { set(k), reset() }; when() – чи предмет зараз є (зимові віхи) */
  function add({ kind, x, y, z, h = 0, half = 0, H = 1, r = 0.05, flat = half > 0, when = null }, parts) {
    const t = { kind, x, y, z, h, half, H, r, flat, when, parts, down: false, th: 0, w: 0, max: 1.5, dx: 0, dz: 0, t: 0, go: 0, turn: 0, rest: 0 }, e = half + r; items.push(t);
    for (let i = Math.floor((x - e) / C); i <= Math.floor((x + e) / C); i++) for (let j = Math.floor((z - e) / C); j <= Math.floor((z + e) / C); j++) { const k = KEY(i, j), a = cells.get(k); a ? a.push(t) : cells.set(k, [t]); }
    return t;
  }
  function touch(t, b) {
    const c = Math.cos(b.heading), s = Math.sin(b.heading), n = Math.ceil(t.half / 0.4), ax = Math.cos(t.h), az = -Math.sin(t.h);
    for (let k = -n; k <= n; k++) {
      const q = n ? k / n * t.half : 0, dx = t.x + ax * q - b.x, dz = t.z + az * q - b.z, u = dx * c - dz * s, v = dx * s + dz * c, eu = b.hw + t.r - Math.abs(u), ev = b.hl + t.r - Math.abs(v); if (eu < 0 || ev < 0) continue;
      // куди штовхає: вперед чи назад за рухом, а боком машини – ще й убік
      const go = b.speed < 0 ? 1 : -1, side = eu < ev && Math.abs(v) < b.hl - 0.4, su = Math.sign(u) || 1, pu = su * (side ? 1 : 0.3), pv = go * (side ? 0.5 : 1), l = Math.hypot(pu, pv); fall(t, (pu * c + pv * s) / l, (-pu * s + pv * c) / l, Math.abs(b.speed)); return;
    }
  }
  function fall(t, px, pz, speed) {
    t.down = true; t.t = 0; t.th = 0; const nx = Math.sin(t.h), nz = Math.cos(t.h); let dx = px, dz = pz; if (t.flat) { const k = px * nx + pz * nz < 0 ? -1 : 1; dx = nx * k; dz = nz * k; }   // площина лягає плазом
    const R = hash2(Math.round(t.x * 10), Math.round(t.z * 10), 5); t.dx = dx; t.dz = dz; t.w = Math.min(9, 1.6 + speed / 2.2); t.turn = (R - 0.5) * Math.min(0.9, speed * 0.05); t.go = Math.max(0, Math.min(3.5, (speed - 5) * 0.2)) * (t.kind === 'fence' ? 0.5 : 1); t.px = px; t.pz = pz;
    const bx = t.x + px * t.go, bz = t.z + pz * t.go, y = heightAt(bx, bz); t.rest = y - t.y; t.max = Math.max(1.1, Math.min(2, Math.PI / 2 - Math.atan2(heightAt(bx + dx * t.H, bz + dz * t.H) + 0.06 - y, t.H)));
    live.push(t); fallen.push(t); evt.kind = t.kind; evt.x = t.x; evt.z = t.z; evt.nx = -px; evt.nz = -pz; evt.speed = speed; evt.mass = MASS[t.kind] ?? 10; evt.target = t; for (const f of subs) f(evt);
  }
  /** Поза предмета: v → поворот на th у бік (dx, dz) навколо основи, розворот turn, зсув */
  function pose(t, th, k) {
    for (const p of t.parts) {
      if (p.set) { p.set(k, t); continue; }
      const g = p.src.out?.geometry; if (!g) continue; const P = g.attributes.position, N = g.attributes.normal, n = N.itemSize, q = N.array instanceof Int8Array ? 127 : 1;
      if (!p.p0) { p.p0 = P.array.slice(p.from * 3, p.to * 3); p.n0 = N.array.slice(p.from * n, p.to * n); }
      const c = Math.cos(th), s = Math.sin(th), ct = Math.cos(t.turn * k), st = Math.sin(t.turn * k), { dx, dz } = t, ox = t.x + (t.px ?? 0) * t.go * k, oy = t.y + t.rest * k, oz = t.z + (t.pz ?? 0) * t.go * k;
      const put = (a, i, x, y, z, X, Y, Z, m) => { const d = x * dx + z * dz, e = x * -dz + z * dx, D = d * c + y * s, vx = D * dx - e * dz, vz = D * dz + e * dx; a[i] = X + (vx * ct + vz * st) * m; a[i + 1] = Y + (y * c - d * s) * m; a[i + 2] = Z + (vz * ct - vx * st) * m; };
      for (let i = p.from, j = 0; i < p.to; i++, j++) { put(P.array, i * 3, p.p0[j * 3] - t.x, p.p0[j * 3 + 1] - t.y, p.p0[j * 3 + 2] - t.z, ox, oy, oz, 1); put(N.array, i * n, p.n0[j * n] / q, p.n0[j * n + 1] / q, p.n0[j * n + 2] / q, 0, 0, 0, q); }
      send(P, p.from * 3, (p.to - p.from) * 3); send(N, p.from * n, (p.to - p.from) * n);
    }
  }
  const send = (a, from, n) => { a.addUpdateRange?.(from, n); a.needsUpdate = true; };
  return {
    items, add, /** Прибрати предмет назавжди (тимчасові знаки й конуси) */
    remove(t) { for (const a of [items, live, fallen]) { const i = a.indexOf(t); if (i >= 0) a.splice(i, 1); } for (const a of cells.values()) { const i = a.indexOf(t); if (i >= 0) a.splice(i, 1); } },
    get down() { return fallen.length; }, on(f) { subs.push(f); return () => { const i = subs.indexOf(f); if (i >= 0) subs.splice(i, 1); }; },
    /** Предмети поблизу, що ще стоять (для перевірок) */
    near(x, z, r, out) { let n = 0; for (const t of items) if (!t.down && Math.hypot(t.x - x, t.z - z) < r + t.half + t.r) out[n++] = t; return n; },
    /** box, trailer – коробки машини { x, z, heading, hw, hl, speed }; швидкість причепа – як у тягача */
    update(dt, box, trailer) {
      for (let m = 0; m < 2; m++) {
        const b = m ? trailer : box; if (!b || !box || !(Math.abs(box.speed) > MIN)) continue; b.speed = box.speed; const R = b.hl + 1.5;
        for (let i = Math.floor((b.x - R) / C), i1 = Math.floor((b.x + R) / C); i <= i1; i++) for (let j = Math.floor((b.z - R) / C), j1 = Math.floor((b.z + R) / C); j <= j1; j++) { const a = cells.get(KEY(i, j)); if (a) for (let k = 0; k < a.length; k++) if (!a[k].down && (!a[k].when || a[k].when())) touch(a[k], b); }
      }
      for (let i = live.length - 1; i >= 0; i--) {
        const t = live[i]; t.t += dt; t.w += 7 * Math.sin(Math.min(t.th + 0.1, 1.6)) * dt; t.th += t.w * dt; if (t.th >= t.max) { t.th = t.max; t.w = t.w > 1.4 ? -0.22 * t.w : 0; }
        const k = 1 - Math.exp(-4.5 * t.t), end = t.t > 1.6 && t.w >= 0 && t.th >= t.max; pose(t, end ? t.max : t.th, end ? 1 : k); if (end) live.splice(i, 1);
      }
    },
    /** Усе знову стоїть: після майстра або з новим рейсом */
    reset() {
      for (const t of fallen) { t.down = false; for (const p of t.parts) { if (p.set) { p.reset(); continue; } const g = p.src.out?.geometry; if (!g || !p.p0) continue; const P = g.attributes.position, N = g.attributes.normal, n = N.itemSize; P.array.set(p.p0, p.from * 3); N.array.set(p.n0, p.from * n); send(P, p.from * 3, p.p0.length); send(N, p.from * n, p.n0.length); } }
      fallen.length = live.length = 0;
    }
  };
}
