// Перешкоди в сітці 24 м: статичні – один раз, рухомі авто – окремим списком. Чистий модуль, без виділення пам'яті в запиті.
const C = 24, KEY = (i, j) => (i + 2048) * 4096 + (j + 2048);
export function createColliders() {
  const cells = new Map(), movers = []; let stamp = 0, count = 0;
  return {
    movers,
    get count() { return count; },
    /** { x, z, hw, hl, heading, kind } – прямокутник, повернутий на heading */
    add(x, z, hw, hl, heading, kind) {
      const c = { x, z, hw, hl, heading, kind, speed: 0, _s: 0 }, r = Math.hypot(hw, hl); count++;
      const sn = Math.abs(Math.sin(heading)), cs = Math.abs(Math.cos(heading)), ex = hw * cs + hl * sn, ez = hw * sn + hl * cs;
      c.r = r;
      for (let i = Math.floor((x - ex) / C); i <= Math.floor((x + ex) / C); i++) for (let j = Math.floor((z - ez) / C); j <= Math.floor((z + ez) / C); j++) { const k = KEY(i, j), a = cells.get(k); a ? a.push(c) : cells.set(k, [c]); }
      return c;
    },
    /** Прибрати тимчасову перешкоду */
    remove(c) { let was = false; for (const a of cells.values()) { const i = a.indexOf(c); if (i >= 0) { a.splice(i, 1); was = true; } } if (was) count--; },
    near(x, z, r, out) {
      let n = 0; stamp++;
      for (let i = Math.floor((x - r) / C), i1 = Math.floor((x + r) / C); i <= i1; i++) for (let j = Math.floor((z - r) / C), j1 = Math.floor((z + r) / C); j <= j1; j++) {
        const a = cells.get(KEY(i, j)); if (!a) continue;
        for (let k = 0; k < a.length; k++) { const c = a[k]; if (c._s === stamp) continue; c._s = stamp; const d = r + c.r; if ((c.x - x) ** 2 + (c.z - z) ** 2 <= d * d) out[n++] = c; }
      }
      for (let k = 0; k < movers.length; k++) { const c = movers[k]; if (!c.active) continue; const d = r + c.r; if ((c.x - x) ** 2 + (c.z - z) ** 2 <= d * d) out[n++] = c; }
      return n;
    }
  };
}
/** Межі стовбурів там, куди доїде вантажівка: 60 м від кільця, 25 м від під'їзду, двори. Кущі (вид 4) м'які */
export function addTrunks(colliders, roads, { n, d }) {
  const byBranch = (x, z) => roads.branches.some(f => { const { u, b } = roads.local(f, x, z); return b > -5 && (Math.abs(u) < 25 && b < f.len + 25 || !!f.yard && u > -92 && u < 52 && b > 74 && b < 222); });
  for (let i = 0; i < n; i++) { const o = i * 8, x = d[o], z = d[o + 2]; if (d[o + 4] === 4) continue; const r = roads.nearestRing(x, z, 60); if (r && r.dist < 60 || byBranch(x, z)) colliders.add(x, z, 0.3 * d[o + 3], 0.3 * d[o + 3], 0, 'tree'); }
}
