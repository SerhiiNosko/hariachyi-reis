// Обстановка вузлів (hubs.js): розмітка, знаки пріоритету, покажчики напрямків, світлофори, ліхтарі, острівець кола. Викликає roadside.js, той самий набір інструментів.
import { lin } from './build.js';
import { hash2 } from './noise.js';
import { mark, since } from './knock.js';
import { ROUND } from './hubs.js';
import { T } from './surfaces.js';

/** tools: sign(s, dir, faces, lat, size), stand(x, z, h, faces, size), head(x, y, z, h, id, cross) – id плеча, з якого цей світлофор видно ('x_poltava:in'), band, lampAt(x, z, h), legCity(s, dir) */
export function furnishJunctions(ctx, { sign, spot, stand, head, lampAt, legCity }) {
  const { roads, terrain, props, decals, signs, atlas, colliders, knock } = ctx, F = atlas.face, q = {}, conc = { tex: T.concrete, rough: 0.95, scale: 3 }, ground = (x, z) => terrain.heightAt(x, z);
  for (const h of roads.hubs) {
    const arms = roads.sides.filter(f => f.hub === h), to = h.to ?? {}, Y = h.y + 0.012, P3 = p => [p[0], Y, p[1]];
    /** Смуга розмітки вздовж кривої fn(t) → [x, z, напрямок]; lat – зсув праворуч, w – ширина */
    const line = (fn, t0, t1, lat, w = 0.13, on = 0, off = 0, step = 2) => {
      const at = (t, l) => { const [x, z, hd] = fn(t); return [x + Math.cos(hd) * l, Y, z - Math.sin(hd) * l]; }, L = typeof lat === 'function' ? lat : () => lat;
      for (let t = t0; t < t1 - 0.01;) { const e = Math.min(t1, t + (on || step)), n = Math.max(1, Math.ceil((e - t) / step)); for (let i = 0; i < n; i++) { const a = t + (e - t) * i / n, b = t + (e - t) * (i + 1) / n; decals.add([at(a, L(a) - w / 2), at(b, L(b) - w / 2), at(b, L(b) + w / 2), at(a, L(a) + w / 2)]); } t = e + off; }
    };
    const ring = s => { roads.at(s, 0, q); return [q.x, q.z, q.h]; }, arm = f => b => { const w = f.world(0, b); return [w.x, w.z, f.heading]; };
    /** Поперечна смуга на плечі або кільці: стоп-лінія, «зебра», трикутники 1.13 (вістрям до того, хто під'їжджає; side – з якого боку від осі його смуга) */
    const cross = (fn, t, l0, l1, w = 0.4) => line(fn, t - w / 2, t + w / 2, (l0 + l1) / 2, l1 - l0, 0, 0, w), zebra = (fn, t, half = 4.2) => { for (let l = -half; l < half - 0.3; l += 1) line(fn, t - 2, t + 2, l + 0.25, 0.5, 0, 0, 4); };
    const teeth = (fn, t, l0, l1, e) => { const at = (d, l) => { const [x, z, hd] = fn(d); return [x + Math.cos(hd) * l, Y, z - Math.sin(hd) * l]; }; for (let l = l0; l < l1 - 0.3; l += 0.75) decals.add([at(t, l), at(t, l + 0.5), at(t + e * 0.65, l + 0.27), at(t + e * 0.65, l + 0.23)]); };
    /** Крайова лінія за 0,53 м від краю асфальту вздовж кривої fn(t) → [x, z]; малюється лише там, де край справді тут (інші плечі її розривають) */
    const edge = (fn, t0, t1, n) => { if (h.city) return; let prev = null; for (let i = 0; i <= n; i++) { const p = fn(t0 + (t1 - t0) * i / n), ok = Math.abs(h.edge(p[0], p[1]) + 0.53) < 0.16; if (prev && ok) { const dx = p[0] - prev[0], dz = p[1] - prev[1], l = Math.hypot(dx, dz), nx = -dz / l * 0.06, nz = dx / l * 0.06; decals.add([[prev[0] - nx, Y, prev[1] - nz], [p[0] - nx, Y, p[1] - nz], [p[0] + nx, Y, p[1] + nz], [prev[0] + nx, Y, prev[1] + nz]]); } prev = ok ? p : null; } };
    for (const [cx, cz, r, a, b] of h.corners) edge(t => [cx + Math.cos(t) * (r + 0.53), cz + Math.sin(t) * (r + 0.53)], a, b, Math.ceil(Math.abs(b - a) * r / 1.2));
    const W = (s, side) => h.width(s, side) - 0.53, s0 = h.s - h.half, s1 = h.s + h.half;

    if (!h.round) {
      const st = h.arcHalf + 9, a = h.mid - st, b = h.mid + st;
      // осьова: до стоп-ліній суцільна, крізь перехрестя – напрямна 1.7; крайка з боку, де немає бічних доріг, не переривається, з другого – до заокруглень
      line(ring, s0, a, 0); line(ring, b, s1, 0); line(ring, a + 1, b - 1, 0, 0.13, 0.5, 0.5);
      const inn = h.turn > 0 ? -1 : 1, open = h.legs[0].reach - h.tan + h.mid - h.arcHalf; if (!h.city) line(ring, s0, s1, s => inn * W(s, inn)), line(ring, s0, Math.min(a + 6, h.mid - h.arcHalf + 4), s => -inn * W(s, -inn)), line(ring, Math.max(b - 6, h.mid + h.arcHalf - 4), s1, s => -inn * W(s, -inn));
      for (const dir of [1, -1]) {
        const s = h.mid - dir * st, w = W(s, dir); if (h.light) { cross(ring, s, Math.min(dir * 0.1, dir * w), Math.max(dir * 0.1, dir * w)); zebra(ring, h.mid - dir * (h.arcHalf + 5.2)); }
        // куди веде головна для того, хто їде в напрямку dir: ліворуч чи праворуч; прямо й убік – бічні плечі
        const left = h.turn * dir > 0, straight = arms.find(f => f.key === (dir > 0 ? 'ahead' : 'back')), side = arms.find(f => f.key === (dir > 0 ? 'back' : 'ahead')), city = legCity(h.s + dir * 30, dir).city, others = [straight && 'N', side && (left ? 'E' : 'W')].filter(Boolean);
        const rows = [{ name: city, arrow: left ? 'left' : 'right' }, ...(straight && to[straight.key] ? [{ name: to[straight.key], arrow: 'up' }] : []), ...(side && to[side.key] ? [{ name: to[side.key], arrow: left ? 'right' : 'left' }] : [])];
        sign(spot(h.s - dir * h.half, dir, [78, 60, 100, 120, 45]), dir, [[F.guide(roads.legAt(h.s), rows), 3]], 9.2);
        if (h.light) sign(spot(h.s - dir * h.half, dir, [128, 105, 150]), dir, [[F.lightAhead()]]);
        sign(spot(h.s - dir * h.half, dir, h.light ? [40, 32, 24] : [108, 130, 150]), dir, [[F.priority('S', left ? 'W' : 'E', others), 0.8], [F.main(), 0.8]]);
        if (!h.light) sign(h.mid - dir * (st + 4), dir, [[F.priority('S', left ? 'W' : 'E', others), 0.8], [F.main(), 0.8]], 7.6 + W(s, dir) - 3.72);
        else for (const e of [dir, -dir]) { const p = roads.at(s - dir * 1.2, e * (h.width(s, e) + 2.75), {}); head(p.x, ground(p.x, p.z), p.z, dir > 0 ? p.h : p.h + Math.PI, `${h.id}:${dir > 0 ? 'in' : 'out'}`, false); }
      }
      for (const f of arms) {
        const fn = arm(f), stop = h.legs.find(t => t.id === f.id).stop, u = -3.72;     // смуга того, хто під'їжджає, – ліворуч від осі плеча (u < 0)
        line(fn, stop, h.tan, 0); if (!h.city) for (const e of [1, -1]) line(fn, 17.5, h.tan, e * 3.72);
        // для того, хто на бічному плечі: де головна (знизу – він сам)
        const main = h.legs.filter(t => t.ring).map(t => { const c = t.d[0] * f.V[0] + t.d[1] * f.V[1], r = t.d[0] * f.U[0] + t.d[1] * f.U[1]; return c < -0.7 ? 'N' : r > 0 ? 'W' : 'E'; }), rest = arms.filter(g => g !== f).map(g => { const c = g.V[0] * f.V[0] + g.V[1] * f.V[1], r = g.V[0] * f.U[0] + g.V[1] * f.U[1]; return c < -0.7 ? 'N' : r > 0 ? 'W' : 'E'; });
        const w = f.world(-7.7, h.light ? 24 : 21); stand(w.x, w.z, f.heading + Math.PI, [[F.priority(main[0], main[1], ['S', ...rest]), 0.8], [F.giveWay(), 0.9]]);
        if (h.light) { cross(fn, stop, u, -0.1); zebra(fn, 12.6, 4.6); for (const e of [-1, 1]) { const p = f.world(e * 7.1, stop + 1.2); head(p.x, ground(p.x, p.z), p.z, f.heading + Math.PI, f.id, false); } } else teeth(fn, stop, u, -0.2, 1);
      }
      // ліхтарі: на зовнішньому розі й усередині дуги
      const o = [h.legs[2].d[0] + h.legs[3]?.d[0], h.legs[2].d[1] + h.legs[3]?.d[1]], l = Math.hypot(...o); if (l) for (const [r, e] of [[21, 1], [h.R * 0.41 + 8.6, -1]]) { const x = h.x + o[0] / l * r * e, z = h.z + o[1] / l * r * e; lampAt(x, z, Math.atan2(o[0] * e, o[1] * e) - Math.PI / 2); }
      continue;
    }

    // ── коло: хто в'їжджає – поступається ──
    edge(t => [h.x + Math.cos(t) * (ROUND.edge - 0.53), h.z + Math.sin(t) * (ROUND.edge - 0.53)], 0, 2 * Math.PI, 110);
    for (const e of [1, -1]) { for (const f of arms) edge(b => { const w = f.world(e * (h.flare(b) - 0.53), b); return [w.x, w.z]; }, 32, h.tan, 14); for (const sd of [1, -1]) edge(d => { const p = roads.at(h.mid + sd * d, e * (h.flare(d) - 0.53), {}); return [p.x, p.z]; }, 32, h.half, 20); }
    for (const leg of h.legs) {
      const hd = Math.atan2(-leg.d[0], -leg.d[1]), U = [-leg.d[1], leg.d[0]], fn = b => [h.x + leg.d[0] * b, h.z + leg.d[1] * b, hd], P = (u, b) => [h.x + leg.d[0] * b + U[0] * u, h.z + leg.d[1] * b + U[1] * u];
      teeth(fn, 23.4, -5, -0.35, 1); if (!leg.ring) line(fn, 45, h.tan, 0); if (leg.ring) { const sgn = leg.ring === 'in' ? -1 : 1; line(d => ring(h.mid + sgn * d), 45, h.half, 0); }
      // острівець між в'їздом і виїздом – розміткою: тягач проходить за 0,4 м від осі плеча, тож нічого твердого тут немає
      for (const [b0, b1] of [[24.5, 25.6], [27, 28.1], [29.5, 30.6], [32, 33.1], [34.5, 35.6], [37, 38.1]]) { const wd = b => 2.3 * (45 - b) / 21; decals.add([P(0.15, b0), P(0.15, b1), P(0.15 + wd(b1 + 0.8), b1 + 0.8), P(0.15 + wd(b0 + 0.8), b0 + 0.8)].map(P3)); }
      line(fn, 24, 45, 0.08, 0.13); line(fn, 24, 45, b => 0.15 + 2.3 * (45 - b) / 21, 0.13);
      const w = P(-8.9, 26.5), y = w; stand(y[0], y[1], hd + Math.PI, [[F.round(), 0.9], [F.giveWay(), 0.9]]);
      // на острівці, лицем до в'їзду: рух праворуч
      const c = P(-1.6, 9.6); stand(c[0], c[1], hd + Math.PI, [[F.chevron(-1), 1.9]], 0.75);
      const l = P(-13, 25.5); lampAt(l[0], l[1], hd - Math.PI / 2 + 2.6);
    }
    for (const dir of [1, -1]) { const R = arms.find(f => f.key === (dir > 0 ? 'right' : 'left')), L = arms.find(f => f.key === (dir > 0 ? 'left' : 'right')); sign(spot(h.s - dir * h.half, dir, [105, 85, 125]), dir, [[F.roundAhead()]]);
      sign(spot(h.s - dir * h.half, dir, [40, 70, 25]), dir, [[F.guide(roads.legAt(h.s), [{ name: legCity(h.s + dir * 30, dir).city, arrow: 'up' }, ...(R && to[R.key] ? [{ name: to[R.key], arrow: 'right' }] : []), ...(L && to[L.key] ? [{ name: to[L.key], arrow: 'left' }] : [])]), 3]], 9.2); }
    for (const f of arms) { const w = f.world(-8, 105); stand(w.x, w.z, f.heading + Math.PI, [[F.roundAhead()]]); }
    { const b = props.at(h.x, h.z), y = h.y, C = (r, a) => [h.x + Math.cos(a) * r, h.z + Math.sin(a) * r], arc = (r0, y0, r1, y1, col, o, n = 60) => { for (let i = 0; i < n; i++) { const a0 = i / n * 2 * Math.PI, a1 = (i + 1) / n * 2 * Math.PI, [ax, az] = C(r0, a0), [bx, bz] = C(r0, a1), [cx, cz] = C(r1, a1), [dx, dz] = C(r1, a0); b.quad([ax, y + y0, az], [bx, y + y0, bz], [cx, y + y1, cz], [dx, y + y1, dz], col, o); } };
      // низька смуга для причепа – бруківка на рівні 6 см, бордюр клумби
      const E = ROUND.apron, I = ROUND.island; arc(I, 0.066, E - 0.25, 0.066, '#9a6b57', { tex: T.paving, rough: 0.9, scale: 2 }); arc(E - 0.25, 0.066, E - 0.02, 0.012, '#d6d2c8', conc);
      arc(I - 0.22, 0.235, I + 0.03, 0.235, '#d2cfc7', conc); arc(I + 0.03, 0.235, I + 0.04, 0.05, '#c4c1b8', conc);
      // клумба: шість пелюсток навколо горбка. Пелюстка – низька подушка листя, на ній дрібні квіти по 35–40 см із просвітами зелені: великих граней зблизька немає
      const top = r => 0.2 + 0.5 * (1 - (r / I) ** 2), soft = { rough: 0.95 }, leaf = lin('#3c5a2a'), fan = (n, at) => { for (let k = 0; k < n; k++) b.idx.push(at, at + 1 + k, at + 1 + (k + 1) % n); };
      const petal = (r0, r1, a0, a1, hex, H) => {
        const m = (r0 + r1) / 2, am = (a0 + a1) / 2, len = (a1 - a0) * m / 2, wide = (r1 - r0) / 2, c = lin(hex), P = (u, v) => C(m + v * wide, am + u * len / m), lift = (u, v) => H * (1 - 0.75 * (u * u + v * v)), up = (x, z) => y + top(Math.hypot(x - h.x, z - h.z)), at = b.count, n = 10;
        { const [x, z] = P(0, 0); b.vert(x, up(x, z) + H, z, 0, 1, 0, 0, 0, leaf, soft); for (let k = 0; k < n; k++) { const q = k / n * 2 * Math.PI, [X, Z] = P(Math.cos(q) * 1.05, Math.sin(q) * 1.05); b.vert(X, up(X, Z) - 0.04, Z, (X - x) * 0.25, 1, (Z - z) * 0.25, 0, 0, leaf, soft); } const s = P(1, 0), e = P(0, 1), w = (s[0] - x) * (e[1] - z) - (s[1] - z) * (e[0] - x) < 0; for (let k = 0; k < n; k++) { const A = at + 1 + k, B = at + 1 + (k + 1) % n; w ? b.idx.push(at, A, B) : b.idx.push(at, B, A); } }
        const nu = Math.round(2 * len / 0.56), nv = Math.round(2 * wide / 0.5); for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) {
          const q = hash2(i + a0 * 40 | 0, k, 77), q2 = hash2(k, i + a0 * 40 | 0, 78), u = (i + 0.5 + (k % 2 ? 0.25 : -0.25) + (q - 0.5) * 0.35) / nu * 2 - 1, v = (k + 0.5 + (q2 - 0.5) * 0.35) / nv * 2 - 1; if (u * u + v * v > 0.92) continue;
          const [x, z] = P(u, v), Y = up(x, z) + lift(u, v), R = 0.18 + 0.05 * q2, l = 0.72 + 0.5 * q, o = b.vert(x, Y + 0.1 + 0.05 * q, z, 0, 1, 0, 0, 0, c.map(s => s * l * 1.1), soft); for (let g = 0; g < 4; g++) { const a = (g + q) * Math.PI / 2, d = Math.cos(a), e = -Math.sin(a); b.vert(x + d * R, Y - 0.01, z + e * R, d * 0.6, 1, e * 0.6, 0, 0, c.map(s => s * l * 0.62), soft); } fan(4, o);
        }
      };
      for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * Math.PI; petal(5.4, 8.6, a - 0.42, a + 0.42, i % 2 ? '#c93a34' : '#e6b43a', 0.22); petal(3.5, 4.9, a + 0.2, a + 0.85, '#f2ebde', 0.18); }
      b.push(h.x, y + 0.62, h.z, 0).lathe(0, 0, 0, [[2.6, -0.2], [2.6, 0.42], [2.45, 0.5], [2.2, 0.5], [2.2, 0.4], [0, 0.55]], 24, '#cfcac0', conc).lathe(0, 0.36, 0, [[2.15, 0], [1.9, 0.34], [1.1, 0.55], [0, 0.62]], 18, '#7d9a4c', { rough: 0.95 }).pop();
      for (let i = 0; i < 6; i++) { const [x, z] = C(1.2, i / 6 * 2 * Math.PI + 0.4); b.push(x, y + 1.3, z, i).lathe(0, 0, 0, [[0.34, 0], [0.42, 0.35], [0.26, 0.95], [0.05, 1.6], [0, 1.62]], 8, i % 2 ? '#3f6b3a' : '#4a7741', { rough: 0.95 }).pop(); }
      colliders.add(h.x, h.z, 2.5, 2.5, 0, 'barrier'); }
  }
}
