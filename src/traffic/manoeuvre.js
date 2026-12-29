// Як машині виїхати з незручної пози (упоперек дороги після удару): пошук короткого шляху вперед і назад із найменшим радіусом повороту.
// Чистий модуль. Шукає частинами – step(n) за кадр, щоб не було затримки.
import { obbHit } from '../truck/collide.js';
const H = {}, B = {}, TAU = Math.PI * 2, norm = a => { a = ((a % TAU) + TAU) % TAU; return a > Math.PI ? a - TAU : a; };
/**
 * start: { x, z, heading }, body: { hw, hl }; road: { x, z, heading, k } – точка осі дороги поруч; walls – прямокутники, яких не торкатися;
 * clear – досить просто звільнити смуги, хоч би як машина стала (side – з якого боку від осі, 0 – байдуже); lane – м від осі до середини смуги; edge – далі за цю відстань від осі не виїжджати; aside – true: годиться й узбіччя, м від осі до борту (3,9)
 * Повертає { step(n) → null (ще шукає) | false (шляху немає) | { path: [{ x, z, h, g }], dir, aside } }
 */
export function createManoeuvre(start, body, road, walls, { lane = 1.875, edge = 6.4, aside = false, clear = false, side = 0, gap = 0.22, max = 5000 } = {}) {
  const R = body.hl * 2.5, L = Math.max(0.9, R * 0.16), DH = L / R, CELL = L * 0.55, s0 = Math.sin(road.heading), c0 = Math.cos(road.heading), nodes = [], heap = [], best = new Map(), e = {};
  const local = (x, z, h) => { const dx = x - road.x, dz = z - road.z, a = -dx * s0 - dz * c0; e.along = a; e.lat = dx * c0 - dz * s0 + road.k * a * a / 2; e.ang = norm(h - road.heading - road.k * a); return e; };
  /** e.hit – глибина в когось із запасом gap, e.out – скільки кузова за краєм */
  const look = (x, z, h) => { B.x = x; B.z = z; B.heading = h; B.hw = body.hw + gap; B.hl = body.hl + gap; let d = 0; for (const w of walls) if (obbHit(B, w, H) && H.depth > d) d = H.depth; local(x, z, h); e.hit = d; e.out = Math.max(0, Math.abs(e.lat) + Math.abs(Math.sin(e.ang)) * body.hl + Math.abs(Math.cos(e.ang)) * body.hw - edge); };
  /** Скільки ще до мети: 0 – стоїть рівно у смузі (або на узбіччі) */
  function left(x, z, h) {
    local(x, z, h); const dir = Math.cos(e.ang) >= 0 ? 1 : -1, turn = Math.abs(norm(dir > 0 ? e.ang : e.ang - Math.PI)), off = Math.abs(e.lat * dir - lane), wide = Math.abs(e.lat) - body.hw * Math.cos(turn) - body.hl * Math.sin(turn); e.dir = dir; e.done = ''; if (clear) { const over = side && e.lat * side < 0 ? 2 * Math.abs(e.lat) + 2 * body.hw : 0; if (wide > 3.95 && !over) e.done = 'aside'; return Math.max(0, 3.95 - wide) + over; }
    if (turn < DH * 0.75) { if (off < 0.5) e.done = 'lane'; else if (aside && wide > 3.9 && e.lat * dir > 0) e.done = 'aside'; } return turn * R * 0.8 + Math.max(0, off - 0.4) * 1.2;
  }
  const less = (a, b) => nodes[a].f < nodes[b].f, push = i => { heap.push(i); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (!less(heap[k], heap[p])) break; [heap[k], heap[p]] = [heap[p], heap[k]]; k = p; } }, pop = () => { const t = heap[0], q = heap.pop(); if (heap.length) { heap[0] = q; let k = 0; for (;;) { let m = k; for (const c of [2 * k + 1, 2 * k + 2]) if (c < heap.length && less(heap[c], heap[m])) m = c; if (m === k) break; [heap[k], heap[m]] = [heap[m], heap[k]]; k = m; } } return t; };
  const key = (x, z, h, g) => `${Math.round((x - start.x) / CELL)},${Math.round((z - start.z) / CELL)},${Math.round(norm(h - start.heading) / DH)},${g}`, add = (x, z, h, g, k, cost, from) => { const id = key(x, z, h, g); if ((best.get(id) ?? 1e9) <= cost) return; best.set(id, cost); nodes.push({ x, z, h, g, k, cost, from, hit: e.hit, out: e.out, f: cost + left(x, z, h) }); push(nodes.length - 1); };
  look(start.x, start.z, start.heading); add(start.x, start.z, start.heading, 0, 0, 0, -1); let spent = 0;
  return { step(n) {
    while (n-- > 0) {
      if (!heap.length || spent++ > max) return false; const i = pop(), q = nodes[i]; if ((best.get(key(q.x, q.z, q.h, q.g)) ?? 0) < q.cost - 1e-9) continue; left(q.x, q.z, q.h);
      if (e.done) { const path = [], res = { path, dir: e.dir, aside: e.done === 'aside' }; for (let j = i; j >= 0; j = nodes[j].from) path.push(nodes[j]); path.reverse(); return res; }
      for (const g of [1, -1]) for (const k of [0, 1, -1]) {
        const h = q.h + k * DH, m = q.h + k * DH / 2, x = q.x - Math.sin(m) * L * g, z = q.z - Math.cos(m) * L * g; look(x, z, h); if (e.hit > q.hit + 0.005 || e.out > q.out + 0.02) continue;   // торкатися глибше, ніж уже торкається, чи ще далі з'їжджати не можна
        add(x, z, h, g, k, q.cost + L * (g > 0 ? 1 : 1.3) + (q.g && g !== q.g ? 2.2 : 0) + (k !== q.k ? 0.15 : 0), i);
      }
    }
    return null;
  } };
}
