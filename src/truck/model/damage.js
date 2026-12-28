// Вм'ятини на моделі: один раз у мить удару дрібнимо трикутники біля місця дотику й зсуваємо вершини на процесорі.
// Кадр після цього не дорожчає, тінь м'ється сама, а матеріали не компілюються заново. Початкові сітки лишаються в пам'яті, тож ремонт – миттєвий.
import * as THREE from 'three';
import { createField } from '../dents.js';

const BUDGET = 3.5, PAUSE = 0.45, HANG = 0.062, TILT = 0.05;       // мс на кадр; с між перерахунками; рад – як звисає бампер
const NAMES = ['paint', 'plast', 'dark', 'metal', 'lamp', 'lens', 'chrome', 'decal', 'glass', 'wood'];   // спершу найпомітніше

/** groups – [{ part, meshes }]: сітки однієї частини машини, як їх віддав Kit.build */
export function createDamage({ groups, low }) {
  const items = []; for (const name of NAMES) for (const g of groups) { const m = g.meshes[name]; if (m) items.push({ mesh: m, base: m.geometry, part: g.part, name, tags: m.userData.parts?.bumper ?? null, bent: null }); }
  let queue = [], dents = null, seen = 0, wait = 0, field = [null, null];
  const O = { x: 0, z: 0 }, A = { t: 0, v: 0, a: 0 }, B = { t: 0, v: 0, a: 0 }, EDGE = low ? 0.2 : 0.085, COARSE = { plast: 1.25, dark: 1.8, metal: 1.8, chrome: 1.6, lamp: 1.8, glass: 2.6, wood: 2 };   // що ховається за бампером, дрібнимо грубіше
  // спільна пам'ять на всі удари: таблиця ребер і нові вершини
  const MASK = (1 << 15) - 1, TAB = new Int32Array((MASK + 1) * 3), SLOT = new Int32Array(MASK + 1), POS = new Float32Array(20000 * 3), SRC = new Int32Array(20000 * 2); let stamp = 0;

  /** Чи близько відрізок до місця удару. Залежить лише від кінців ребра, тому сусідні трикутники діляться однаково й щілин немає. */
  function touches(z, ax, ay, az, bx, by, bz, len) {
    const f = (x, y, w, o) => { const X = x - z.x, Z = w - z.z; o.t = (X * z.tx + Z * z.tz); o.v = y - z.y; o.a = X * z.dx + Z * z.dz; }; f(ax, ay, az, A); f(bx, by, bz, B); const pad = len * 0.5;
    const ht = 1 / (z.ht + pad), hv = 1 / (z.hv + pad), ha = 1 / (z.ha + pad), px = A.t * ht, py = A.v * hv, pz = A.a * ha, dx = B.t * ht - px, dy = B.v * hv - py, dz = B.a * ha - pz, l = dx * dx + dy * dy + dz * dz, k = l > 0 ? Math.max(0, Math.min(1, -(px * dx + py * dy + pz * dz) / l)) : 0;
    return Math.max(Math.abs(px + dx * k), Math.abs(py + dy * k), Math.abs(pz + dz * k)) < 1.0;
  }

  function bend(it) {
    const F = field[it.part], g = it.base, P = g.attributes.position.array, I = g.index.array, n0 = P.length / 3, zones = F.list.map(F.size), tag = it.tags, hang = it.part ? 0 : dents.hang;
    const broken = it.part ? [0, 0] : dents.lamp, lens = it.name === 'lens' && !it.part, lamp = it.name === 'lamp', bowl = it.name === 'chrome' && it.tags, dead = (lens || lamp || bowl) && !it.part && (broken[0] || broken[1]);
    if (!zones.length && !(hang && tag) && !dead) return null;
    let n = n0, pos = POS, src = SRC; const X = i => (i < n0 ? P[i * 3] : pos[(i - n0) * 3]), Y = i => (i < n0 ? P[i * 3 + 1] : pos[(i - n0) * 3 + 1]), Z = i => (i < n0 ? P[i * 3 + 2] : pos[(i - n0) * 3 + 2]);
    // трикутники, чия коробка дістає до місця удару
    const box = zones.map(z => { const ex = Math.abs(z.tx) * z.ht + Math.abs(z.dx) * z.ha, ez = Math.abs(z.tz) * z.ht + Math.abs(z.dz) * z.ha; return [z.x - ex, z.x + ex, z.y - z.hv, z.y + z.hv, z.z - ez, z.z + ez]; });
    const keep = new Uint32Array(I.length); let nk = 0, tris = [], ready = [];
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3; let hit = false;
      for (let j = 0; j < box.length && !hit; j++) { const q = box[j], z0 = P[a + 2], z1 = P[b + 2], z2 = P[c + 2], x0 = P[a], x1 = P[b], x2 = P[c], y0 = P[a + 1], y1 = P[b + 1], y2 = P[c + 1]; hit = !((z0 < q[4] && z1 < q[4] && z2 < q[4]) || (z0 > q[5] && z1 > q[5] && z2 > q[5]) || (x0 < q[0] && x1 < q[0] && x2 < q[0]) || (x0 > q[1] && x1 > q[1] && x2 > q[1]) || (y0 < q[2] && y1 < q[2] && y2 < q[2]) || (y0 > q[3] && y1 > q[3] && y2 > q[3])); }
      if (hit) tris.push(I[i], I[i + 1], I[i + 2]); else { keep[nk++] = I[i]; keep[nk++] = I[i + 1]; keep[nk++] = I[i + 2]; }
    }
    if (!tris.length && !(hang && tag) && !dead) return null;
    const limit = EDGE * (COARSE[it.name] ?? 1), L2 = limit * limit;
    // середина ребра: спільна для обох сусідів, тому шукаємо її в таблиці
    const M = (i, j) => {
      const ax = X(i), ay = Y(i), az = Z(i), bx = X(j), by = Y(j), bz = Z(j), dx = ax - bx, dy = ay - by, dz = az - bz, l2 = dx * dx + dy * dy + dz * dz; if (l2 < L2) return -1; const len = Math.sqrt(l2);
      let near = false; for (let k = 0; k < zones.length && !near; k++) near = touches(zones[k], ax, ay, az, bx, by, bz, len); if (!near) return -1;
      const lo = i < j ? i : j, hi = i < j ? j : i; let h = (Math.imul(lo, 73856093) ^ Math.imul(hi, 19349663)) & MASK; while (TAB[h * 3 + 2] === stamp) { if (TAB[h * 3] === lo && TAB[h * 3 + 1] === hi) return SLOT[h]; h = (h + 1) & MASK; }
      const o = (n - n0) * 3; if (o + 3 > pos.length || used > MASK * 0.7) return -1; TAB[h * 3] = lo; TAB[h * 3 + 1] = hi; TAB[h * 3 + 2] = stamp; SLOT[h] = n; used++; pos[o] = (ax + bx) / 2; pos[o + 1] = (ay + by) / 2; pos[o + 2] = (az + bz) / 2; src[(n - n0) * 2] = i; src[(n - n0) * 2 + 1] = j; return n++;
    };
    stamp++; let used = 0;
    // трикутник, якого не поділили, уже готовий: його ребра близькі й короткі, тож наступні проходи його не чіпають
    for (let pass = 0; pass < 9 && tris.length; pass++) {
      const out = [];
      for (let i = 0; i < tris.length; i += 3) {
        const a = tris[i], b = tris[i + 1], c = tris[i + 2], ab = M(a, b), bc = M(b, c), ca = M(c, a), k = (ab >= 0) + (bc >= 0) + (ca >= 0); if (!k) { ready.push(a, b, c); continue; }
        if (k === 3) out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
        else if (k === 1) { if (ab >= 0) out.push(a, ab, c, ab, b, c); else if (bc >= 0) out.push(b, bc, a, bc, c, a); else out.push(c, ca, b, ca, a, b); }
        else if (ab < 0) out.push(c, ca, bc, ca, a, bc, a, b, bc); else if (bc < 0) out.push(a, ab, ca, ab, b, ca, b, c, ca); else out.push(b, bc, ab, bc, c, ab, c, a, ab);
      }
      tris = out;
    }
    for (let i = 0; i < tris.length; i++) ready.push(tris[i]); tris = ready; const ns = (n - n0) * 2;
    // нові масиви: початкові вершини без змін, далі – середини ребер
    const geo = new THREE.BufferGeometry(); for (const k in g.attributes) { const s = g.attributes[k], w = s.itemSize, d = new Float32Array(n * w); d.set(s.array); for (let i = 0; i < ns; i += 2) { const o = (n0 + i / 2) * w, a = src[i] * w, b = src[i + 1] * w, flat = k === 'lampId' || k === 'zone'; for (let q = 0; q < w; q++) d[o + q] = flat ? d[a + q] : (d[a + q] + d[b + q]) / 2; } geo.setAttribute(k, new THREE.BufferAttribute(d, w)); }
    // на тонкому канті нормалі кінців ребра майже протилежні: тоді беремо одну з них, а не середню
    { const q = geo.attributes.normal.array; for (let i = 0; i < ns; i += 2) { const o = (n0 + i / 2) * 3, l = Math.hypot(q[o], q[o + 1], q[o + 2]), a = src[i] * 3; if (l > 0.5) { q[o] /= l; q[o + 1] /= l; q[o + 2] /= l; } else { q[o] = q[a]; q[o + 1] = q[a + 1]; q[o + 2] = q[a + 2]; } } }
    const p = geo.attributes.position.array, nr = geo.attributes.normal.array, hurt = new Float32Array(n * 2), done = new Uint8Array(n), E = 0.004;
    for (const i of tris) {
      if (done[i]) continue; done[i] = 1; const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; F.at(x, y, z, O); hurt[i * 2] = F.mask(x, y, z); if (lamp && F.depth(x, y, z) > 0.05) hurt[i * 2 + 1] = 1; const ox = O.x, oz = O.z;
      // нормаль – через похідні зсуву: він лише горизонтальний, тож у матриці вісім чисел, а не дев'ять
      F.at(x + E, y, z, O); const xx = 1 + (O.x - ox) / E, zx = (O.z - oz) / E; F.at(x, y + E, z, O); const xy = (O.x - ox) / E, zy = (O.z - oz) / E; F.at(x, y, z + E, O); const xz = (O.x - ox) / E, zz = 1 + (O.z - oz) / E;
      if (!ox && !oz && xx === 1 && zz === 1 && !xy && !zy) continue; const a = nr[i * 3], b = nr[i * 3 + 1], c = nr[i * 3 + 2];
      // алгебраїчні доповнення матриці [[xx, xy, xz], [0, 1, 0], [zx, zy, zz]]
      let u = zz * a - zx * c, v = (xz * zy - xy * zz) * a + (xx * zz - xz * zx) * b + (xy * zx - xx * zy) * c, w = -xz * a + xx * c; const l = Math.hypot(u, v, w) || 1; nr[i * 3] = u / l; nr[i * 3 + 1] = v / l; nr[i * 3 + 2] = w / l; p[i * 3] = x + ox; p[i * 3 + 2] = z + oz;
    }
    if (hang && tag) {
      // бампер зірвано з одного кріплення: повертається навколо іншого й трохи відхиляється вперед
      const on = new Uint8Array(n); for (let k = 0; k < tag.length; k += 2) on.fill(1, tag[k], tag[k + 1]); for (let i = 0; i < ns; i += 2) on[n0 + i / 2] = on[src[i]] & on[src[i + 1]];
      const c = Math.cos(HANG), s = -Math.sin(HANG) * hang, px = -hang * 0.95, py = 0.95;
      for (let i = 0; i < n; i++) { if (!on[i]) continue; const x = p[i * 3] - px, y = p[i * 3 + 1] - py, far = Math.max(0, x * hang) / 2.2; p[i * 3] = px + c * x - s * y; p[i * 3 + 1] = py + s * x + c * y; p[i * 3 + 2] -= far * TILT * (1.3 - y * 1.1); const a = nr[i * 3], b = nr[i * 3 + 1]; nr[i * 3] = c * a - s * b; nr[i * 3 + 1] = s * a + c * b; }
    }
    let index = new (n > 65535 ? Uint32Array : Uint16Array)(nk + tris.length); for (let i = 0; i < nk; i++) index[i] = keep[i]; for (let i = 0; i < tris.length; i++) index[nk + i] = tris[i];
    if (dead) {
      for (let i = 0; i < n; i++) { const x = i < n0 ? P[i * 3] : p[i * 3], z = i < n0 ? P[i * 3 + 2] : p[i * 3 + 2]; if (z < -4.2 && broken[x < 0 ? 0 : 1] >= (lens ? 1 : 2)) hurt[i * 2 + 1] = 1; }
      // розбита фара: скла немає, від відбивача лишилися шматки
      if (lens || bowl) { const q = []; for (let i = 0; i < index.length; i += 3) { const a = index[i] * 3, x = p[a], y = p[a + 1], z = p[a + 2]; if (!(z < -3.8 && broken[x < 0 ? 0 : 1] === 2 && (lens || (Math.abs(x) > 0.72 && Math.sin(x * 31 + y * 17) + Math.sin(y * 43 - x * 11) > -0.35)))) q.push(index[i], index[i + 1], index[i + 2]); } index = new (n > 65535 ? Uint32Array : Uint16Array)(q); }
    }
    geo.setAttribute('hurt', new THREE.BufferAttribute(hurt, 2)); geo.setIndex(new THREE.BufferAttribute(index, 1));
    if (!g.boundingSphere) g.computeBoundingSphere(); geo.boundingSphere = g.boundingSphere.clone(); geo.boundingSphere.radius += 0.5; return geo;
  }
  /** Прогріти код під час завантаження: перший справжній удар тоді не довший за наступні. */
  function warm() {
    const L = [[0.8, -5.1, 0, 1, 0], [-0.8, -5.1, 0, 1, 0], [1.25, -4, -1, 0, 0], [1.27, 5, -1, 0, 1], [0, 12, 0, -1, 1]].map(([x, z, dx, dz, p]) => ({ p, k: 2, x, z, a: Math.atan2(dz, dx), d: 0.3, half: 0.5 })); dents = { lamp: [2, 1], hang: 1, list: L };
    for (let r = 0; r < 3; r++) for (const l of L) { field = [createField([l], 0, !low), createField([l], 1, !low)]; for (const it of items) if (it.part === l.p) bend(it)?.dispose(); } dents = null; field = [null, null];
  }
  warm();
  function put(it, geo) { it.mesh.geometry = geo ?? it.base; it.bent?.dispose(); it.bent = geo; }

  return {
    items,
    get busy() { return queue.length > 0; },
    /** Новий стан пошкоджень d (createDents). now = true – одразу все, без розкладання на кадри: під час завантаження збереженої гри */
    set(d, now = false) {
      dents = d; if (d.version === seen && !now) return; seen = d.version;
      if (!d.toArray().length) { queue = []; wait = 0; for (const it of items) if (it.bent) put(it, null); return; }          // ціла машина – початкові сітки, без роботи
      field = [createField(d.list, 0, !low), createField(d.list, 1, !low)]; queue = items.slice(); if (now) { wait = 0; while (queue.length) { const it = queue.shift(); put(it, bend(it)); } }
    },
    /** Щокадру: порція роботи до BUDGET мс; повертає витрачений час */
    step(dt) {
      wait -= dt; if (!queue.length || (wait > 0 && queue.length === items.length)) return 0; const t0 = performance.now(); if (queue.length === items.length) wait = PAUSE; let t = 0;
      while (queue.length && t < BUDGET) { const it = queue.shift(); put(it, bend(it)); t = performance.now() - t0; } return t;
    },
    dispose() { for (const it of items) if (it.bent) put(it, null); }
  };
}
