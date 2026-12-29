// Зіткнення повернутих прямокутників (OBB) у площині xz. Чисті функції, без THREE.
// Коробка: { x, z, heading, hw, hl }; heading = 0 дивиться в −Z.

const EPS_FACE = 0.06;

function contactOn(box, dx, dz, out) {
  // найдальші вершини box у напрямі (dx, dz); якщо грань паралельна – середина грані
  const s = Math.sin(box.heading), c = Math.cos(box.heading);
  let best = -Infinity, x = 0, z = 0, n = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 4; i++) {
    const a = (i & 1 ? 1 : -1) * box.hw, b = (i & 2 ? 1 : -1) * box.hl;
    const px = c * a - s * b, pz = -s * a - c * b, d = px * dx + pz * dz;
    if (pass === 0) { if (d > best) best = d; } else if (d > best - EPS_FACE) { x += px; z += pz; n++; }
  }
  out.px = box.x + x / n; out.pz = box.z + z / n;
}

/** Чи перетинаються a і b. out: нормаль (nx, nz) виштовхує a з b, depth, точка контакту (px, pz). */
export function obbHit(a, b, out) {
  const dx = a.x - b.x, dz = a.z - b.z;
  const ra = Math.hypot(a.hw, a.hl) + Math.hypot(b.hw, b.hl);
  if (dx * dx + dz * dz > ra * ra) return false;
  const sa = Math.sin(a.heading), ca = Math.cos(a.heading), sb = Math.sin(b.heading), cb = Math.cos(b.heading);
  let depth = Infinity, nx = 0, nz = 0, ofB = true;
  for (let i = 0; i < 4; i++) {
    // спершу осі перешкоди: за рівної глибини нормаль стіни надійніша
    const h = i < 2 ? b.heading : a.heading, s = Math.sin(h), c = Math.cos(h);
    const ux = i & 1 ? -s : c, uz = i & 1 ? -c : -s;
    const pa = a.hw * Math.abs(ca * ux - sa * uz) + a.hl * Math.abs(sa * ux + ca * uz);
    const pb = b.hw * Math.abs(cb * ux - sb * uz) + b.hl * Math.abs(sb * ux + cb * uz);
    const d = dx * ux + dz * uz, o = pa + pb - Math.abs(d);
    if (o <= 0) return false;
    if (o < depth - 1e-3) { depth = o; ofB = i < 2; const sg = d < 0 ? -1 : 1; nx = ux * sg; nz = uz * sg; }
  }
  out.depth = depth; out.nx = nx; out.nz = nz;
  contactOn(ofB ? a : b, ofB ? -nx : nx, ofB ? -nz : nz, out);
  // точка контакту завжди в межах a: середина довгого відбійника може лежати далеко від машини
  const lx = out.px - a.x, lz = out.pz - a.z;
  const r = Math.max(-a.hw, Math.min(a.hw, lx * ca - lz * sa)), f = Math.max(-a.hl, Math.min(a.hl, -lx * sa - lz * ca));
  out.px = a.x + ca * r - sa * f; out.pz = a.z - sa * r - ca * f;
  return true;
}

export const GRAZE = 0.15;   // м: вужче перекриття вздовж борту – дотик дзеркалом чи боком, а не удар у лоб
/** Дотик самим краєм борту box об рівно поставлену машину c: повертає нормаль вбік. to – 1: нормаль від box до c, −1 – від c до box. Повертає глибину або 0, якщо це не той випадок */
export function graze(box, c, to, out) {
  const e = c.heading - box.heading, s = Math.abs(Math.sin(e)), k = Math.abs(Math.cos(e)); if (Math.min(s, k) > 0.2) return 0;
  const cs = Math.cos(box.heading), sn = Math.sin(box.heading), side = (c.x - box.x) * cs - (c.z - box.z) * sn, w = box.hw + c.hw * k + c.hl * s - Math.abs(side); if (w <= 0 || w >= GRAZE) return 0;
  const g = (side < 0 ? -1 : 1) * to; out.nx = cs * g; out.nz = -sn * g; return out.depth = w;
}

/** Ділянка дотику на борту box: стовп дає вузьку смужку, стіна навпростець – усю грань, під кутом – ріг.
 *  hit – результат obbHit(box, c). out: x, z – середина у світі; half – піврозмах, м; r, f – та сама точка в системі коробки (праворуч, уперед); nr, nf – нормаль там само. */
export function contactPatch(box, c, hit, out) {
  const s = Math.sin(box.heading), k = Math.cos(box.heading), nr = hit.nx * k - hit.nz * s, nf = -hit.nx * s - hit.nz * k;
  const px = hit.px - box.x, pz = hit.pz - box.z; let r = px * k - pz * s, f = -px * s - pz * k;
  const nose = Math.abs(nf) >= Math.abs(nr), H = nose ? box.hw : box.hl, a = c.heading - box.heading, sa = Math.abs(Math.sin(a)), ca = Math.abs(Math.cos(a));
  const dx = c.x - box.x, dz = c.z - box.z, mid = nose ? dx * k - dz * s : -dx * s - dz * k, ext = nose ? c.hw * ca + c.hl * sa : c.hw * sa + c.hl * ca;
  const lo = Math.max(-H, mid - ext), hi = Math.min(H, mid + ext), w = lo < hi ? Math.max(0, 1 - Math.min(sa, ca) / 0.3) : 0;     // грані не паралельні – торкається лише ріг
  if (nose) { r += ((lo + hi) / 2 - r) * w; f = nf < 0 ? box.hl : -box.hl; } else { f += ((lo + hi) / 2 - f) * w; r = nr < 0 ? box.hw : -box.hw; }
  out.half = Math.max(0.06, (hi - lo) / 2 * w); out.r = r; out.f = f; out.nr = nr; out.nf = nf; out.x = box.x + k * r - s * f; out.z = box.z - s * r - k * f;
  return out;
}
