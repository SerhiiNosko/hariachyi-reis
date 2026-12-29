// Тролейбусні дроти вздовж міської вулиці: поле карти trolley: [{ from: [x, z], to: [x, z] }] – точки біля осі, далі все за курсом осі. Сюди ж вулиці avenues із wires: true.
// Нових викликів малювання немає: стовпи лягають у спільні сітки props, дроти – у wires. На Сумській дроти свої (streetlife.js): там стіни будинків і перехрестя центру.
import { WIRE } from './streetlife.js'; import { wiredAvenues } from './avenues.js';
const REACH = 28, KERB = 2.5, POLE = 7.4, TOP = 7.4, H = 8.2, GALV = '#8c9295', zinc = { rough: 0.42, metal: 0.75 };
/** Відстань між опорами: у кривій частіше, щоб дріт не зрізав дугу більш як на 0,4 м */
export const stride = k => Math.max(11, Math.min(36, Math.sqrt(3.2 / Math.max(1e-4, Math.abs(k)))));

/** Де стоять опори: [{ s, ends: [праворуч, ліворуч] }]; lamps – [{ s, lat }] ліхтарів, до них дроти чіпляють, якщо вони поруч; free(x, z) – чи вільно */
export function trolleyRows(roads, { from, to }, lamps, free) {
  const { L } = roads, wrap = d => ((d % L) + L * 1.5) % L - L / 2, s0 = roads.nearestRing(...from).s, len = (((roads.nearestRing(...to).s - s0) % L) + L) % L, rows = [], o = {};
  const end = (s, side) => {
    let best = null; if (!roads.hubAt?.(s)) for (const l of lamps) { const d = Math.abs(wrap(l.s - s)); if (l.lat * side > 0 && Math.abs(l.lat) < 6 && d < 3 && (!best || d < best.d)) best = { d, s: l.s }; }
    if (best) { const p = roads.at(best.s, side * POLE, {}); return { x: p.x, z: p.z, lamp: true }; }
    // біля перехресть і кіл дорога ширша: опора відступає, доки не стане за тротуаром
    for (let lat = POLE; lat <= (roads.hubAt?.(s) ? REACH : POLE); lat += 1.2) { const p = roads.at(s, side * lat, {}); if ((roads.hubGap?.(p.x, p.z) ?? 9) > KERB && free(p.x, p.z)) return { x: p.x, z: p.z, lamp: false }; } return null;
  };
  const crowd = (s, side, e) => !e.lamp && lamps.some(l => l.lat * side > 0 && Math.abs(wrap(l.s - s)) < 9);
  for (let d = 0, last = -99, last0 = -99; d <= len;) {
    roads.at(s0 + d, 0, o); const k = o.k ?? 0, step = stride(k); let row = null;
    // ряд ставимо там, де на обох боках є за що зачепитися: ліхтар кращий за власну опору, а опора впритул до ліхтаря – найгірше
    // немає місця в усьому вікні (ворота) – шукаємо ближче до попередньої опори: пропущений ряд дав би прогін 72 м
    let best = -99; for (const [lo, hi] of [[-9, 9], [-24, -10.5]]) if (!row) for (let e = lo; e <= hi; e += 1.5) { const q = d + e; if (q < 0 || q > len || q - last0 < 6) continue; const a = end(s0 + q, 1), b = a && end(s0 + q, -1); if (!a || !b) continue; const v = 6 * (a.lamp + b.lamp) - 9 * (crowd(s0 + q, 1, a) + crowd(s0 + q, -1, b)) - 0.5 * Math.abs(e); if (v > best) { best = v; row = { s: s0 + q, ends: [a, b] }; last = q; } }
    last0 = last;
    if (row) rows.push(row); d = (row ? last : d) + step;
  }
  return rows;
}

export function furnishTrolley(ctx, taken) {
  const { roads, terrain, props, wires, pools, colliders, low } = ctx, out = [], lines = [...(roads.map.trolley ?? []), ...wiredAvenues(roads.map)]; if (!lines.length || !wires) return out;
  const free = (x, z) => { for (const t of taken) if ((t.x - x) ** 2 + (t.z - z) ** 2 < (t.r + 0.4) ** 2) return false; for (const f of roads.branches) { const { u, b } = roads.local(f, x, z); if (Math.abs(u) < 9 && b > 0 && b < 30) return false; } return roads.nearestRing(x, z).dist > POLE - 0.6; };
  for (const line of lines) {
    const rows = trolleyRows(roads, line, pools.filter(p => p.lat !== undefined), free), o = {}, at = (s, lat, y) => { roads.at(s, lat, o); return [o.x, y, o.z]; }, road = s => { roads.at(s, 0, o); return terrain.heightAt(o.x, o.z); };
    for (const r of rows) {
      const y = road(r.s), E = r.ends.map(e => { const g = terrain.heightAt(e.x, e.z); if (!e.lamp) { props.at(e.x, e.z).lathe(e.x, g - 0.4, e.z, [[0.15, 0], [0.15, 1.2], [0.105, 1.3], [0.075, H + 0.4], [0, H + 0.5]], low ? 5 : 7, GALV, zinc); colliders.add(e.x, e.z, 0.15, 0.15, 0, 'barrier'); taken.push({ x: e.x, z: e.z, r: 0.4 }); } return [e.x, g + TOP, e.z]; });
      r.y = y; const mids = [WIRE.lat + WIRE.gap, WIRE.lat - WIRE.gap, WIRE.gap - WIRE.lat, -WIRE.gap - WIRE.lat].map(l => at(r.s, l, y + WIRE.y + 0.3)), P = [E[0], ...mids, E[1]];
      for (let i = 0; i + 1 < P.length; i++) wires.span(P[i], P[i + 1], 0, 1); if (!low) for (const m of mids) wires.span(m, [m[0], m[1] - 0.3, m[2]], 0, 1);
    }
    for (const side of [1, -1]) for (const g of [WIRE.gap, -WIRE.gap]) for (let i = 0; i + 1 < rows.length; i++) { const a = rows[i], b = rows[i + 1], d = b.s - a.s; wires.span(at(a.s, side * WIRE.lat + g, a.y + WIRE.y), at(b.s, side * WIRE.lat + g, b.y + WIRE.y), Math.min(0.14, d * 0.0035), d > 20 && !low ? 4 : 1); }
    out.push(rows);
  }
  return out;
}
