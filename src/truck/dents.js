// Пошкодження вантажівки: де вм'ятини, які деталі зламано. Лише логіка й форма, без THREE: її перевіряють тести, а малює model/damage.js.
// Система координат – частини, у яку влучили: тягач (0) від задньої осі, напівпричіп (1) від шворня; x праворуч, y угору, z назад.
export const MAX = 8, KMH5 = 5 / 3.6, KMH25 = 25 / 3.6;
/** Вид перешкоди вирішує, на якій висоті й заввишки якою є вм'ятина: легкове авто, низька огорожа, стовп чи стіна, складений напівпричіп */
const CAR = 0, LOW = 1, TALL = 2, FOLD = 3;
const HIGH = [[[0.66, 0.16], [0.78, 0.18], [1.05, 0.75], [2.1, 0.8]], [[0.80, 0.22], [0.85, 0.22], [1.45, 0.75], [1.5, 0.6]]];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = x => x * x * (3 - 2 * x), near = v => Math.round(v * 1000) / 1000;

export function shapeOf(kind, target) {
  if (kind === 'car') return CAR; if (kind === 'trailer') return FOLD; if (kind !== 'barrier') return TALL;
  return target && Math.max(target.hw, target.hl) < 0.4 ? TALL : LOW;                     // флагшток чи опора – стовп; відбійник – низький
}
/** Глибина за швидкістю зближення: до 5 км/год лише подряпина, до 25 – вм'ятина до 15 см, далі зминання до 36 см. */
export const depthOf = v => (v < KMH5 ? 0 : v < KMH25 ? 0.02 + 0.13 * (v - KMH5) / (KMH25 - KMH5) : Math.min(0.36, 0.15 + 0.21 * (v - KMH25) / KMH25));

const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };

/** Поле зсуву однієї частини машини. at(x, y, z, out) – зсув точки; mask(x, y, z) – наскільки там подряпано, 0…1. folds – складки (на low їх немає). */
export function createField(list, part, folds = true) {
  const F = list.filter(q => q.p === part).map(q => {
    const [cy, tall] = HIGH[part][q.k], D = q.d, hv = D ? tall : tall * 0.35, crush = clamp((D - 0.05) / 0.15, 0, 1);
    return { ...q, cy, hv, dx: Math.cos(q.a), dz: Math.sin(q.a), R: 0.24 + 1.3 * D, Rv: 0.16 + 0.9 * D, a0: 0.34, La: Math.max(0.45, 2.4 * D), fold: folds ? 0.42 * crush : 0, seed: q.x * 3.1 + q.z * 1.7, w: D ? Math.min(1, 0.62 + 1.6 * D) : 0.72 };
  });
  // вище бампера кабіна мнеться менше, а спереду вище 1,7 м стоїть лобове скло: його не гнемо, там тріщина
  const high = (y, q) => (part || q.k === FOLD ? 1 : y > 2.9 ? 0 : (1 - 0.8 * smooth(clamp((y - 1.0) / 0.55, 0, 1))) * (Math.abs(q.dz) > 0.7 ? 1 - smooth(clamp((y - 1.5) / 0.2, 0, 1)) : 1)), mirror = (x, y) => !part && Math.abs(x) > 1.3 && y > 1.7;
  function reach(q, x, y, z) {
    const X = x - q.x, Z = z - q.z, t = -X * q.dz + Z * q.dx, v = y - q.cy, rt = Math.max(0, Math.abs(t) - q.half * 0.9) / q.R, rv = Math.max(0, Math.abs(v) - q.hv) / q.Rv, r2 = rt * rt + rv * rv;
    return r2 >= 1 ? 0 : (1 - r2) * (1 - r2);
  }
  return {
    list: F,
    /** Чи може ділянка дістати до коробки з центром (x, y, z) і радіусом r */
    size: q => ({ x: q.x, y: q.cy, z: q.z, tx: -q.dz, tz: q.dx, ht: q.half * 0.9 + q.R, hv: q.hv + q.Rv, ha: q.a0 + q.La, dx: q.dx, dz: q.dz }),
    at(x, y, z, out) {
      const plate = part ? z > 11.9 && Math.abs(x) < 0.34 && y < 1.1 : Math.abs(x) < 0.34 && y > 0.47 && y < 0.66;     // номерний знак прогинається, але не складається
      let sx = 0, sz = 0; if (mirror(x, y)) { out.x = out.z = 0; return out; }      // дзеркала на кронштейнах не чіпаємо
      for (const q of F) {
        if (!q.d) continue; const X = x - q.x, Z = z - q.z, a = X * q.dx + Z * q.dz; if (a >= q.a0 + q.La) continue; const s = reach(q, x, y, z); if (!s) continue; const g = a <= q.a0 ? 1 : a >= q.a0 + q.La ? 0 : 1 - smooth((a - q.a0) / q.La); if (!g) continue;
        let k = q.d * s * g * high(y, q);
        if (q.fold && !(plate && Math.abs(q.dz) > 0.7)) { const t = -X * q.dz + Z * q.dx, u = (t * 0.7 + (y - q.cy) * 1.2) * 3.4 + noise(t * 2.3 + q.seed, y * 2.3) * 2.6, e = u - Math.floor(u); k *= 1 - q.fold * Math.abs(2 * e - 1) * (0.6 + 0.8 * noise(t * 5 - q.seed, y * 5)); }
        sx += q.dx * k; sz += q.dz * k;
      }
      const l = Math.hypot(sx, sz); if (l > 0.42) { sx *= 0.42 / l; sz *= 0.42 / l; } out.x = sx; out.z = sz; return out;
    },
    mask(x, y, z) { let m = 0; if (mirror(x, y)) return 0; for (const q of F) { const a = (x - q.x) * q.dx + (z - q.z) * q.dz; if (a > q.a0 + 0.12) continue; const s = reach(q, x, y, z); if (s) m = Math.max(m, q.w * Math.min(1, s * 1.6)); } return m; },
    /** Найбільша глибина удару в точці: щоб погасити розбитий ліхтар */
    depth(x, y, z) { let m = 0; for (const q of F) m = Math.max(m, q.d * reach(q, x, y, z)); return m; }
  };
}

export function createDents() {
  const list = [], broke = [];
  /** lamp – [ліва, права]: 0 ціла, 1 тріснута, 2 розбита; glass 0…1 і де тріщина; hang – на який бік звисає бампер: −1, 0, 1; steam – пара з радіатора */
  const s = { lamp: [0, 0], glass: 0, glassX: 0, hang: 0, steam: 0, list, version: 0 };
  function parts(e, a) {
    broke.length = 0; if (e.part) return; const l = e.local, front = l.dz > 0.5, corner = l.z < -4.3 && Math.abs(l.dx) > 0.5; if (!front && !corner) return;
    const D = depthOf(a), crush = a >= KMH25;
    for (let i = 0; i < 2; i++) { const side = i ? 1 : -1, hit = front ? Math.abs(l.x - side * 1.0) < e.half + 0.36 + D : Math.sign(l.x) === side; if (!hit || a < 2.2 || s.lamp[i] === 2) continue; const v = crush || (s.lamp[i] && a > 4) ? 2 : 1; if (v > s.lamp[i]) { s.lamp[i] = v; broke.push(i ? 'lampR' : 'lampL'); } }
    if (!crush) return; const side = Math.abs(l.x) > 0.15 ? Math.sign(l.x) : 1;
    if (!s.hang) { s.hang = side; broke.push('bumper'); } if (!s.steam && front && Math.abs(l.x) < 0.75 + e.half) { s.steam = 1; broke.push('radiator'); }
    const g = Math.min(1, Math.max(s.glass + 0.12, 0.55 + 0.45 * (a - KMH25) / KMH25)); if (!s.glass) { s.glassX = side * (side < 0 ? 0.98 : 0.62); broke.push('glass'); } s.glass = g;      // ліворуч сидить водій: тріщина біля стійки, а не перед очима
  }
  return Object.assign(s, {
    /** e – подія impact (part, half, local, speed, kind, target). Повертає { level: 1 подряпина | 2 вм'ятина | 3 зминання, broke: що зламалося цього разу, changed } */
    hit(e) {
      const a = e.speed * (e.kind === 'car' ? 0.75 : 1), d = depthOf(a), k = shapeOf(e.kind, e.target), l = e.local, ang = Math.atan2(l.dz, l.dx), half = clamp(e.half, 0.06, 1.3); parts(e, a);
      const level = a < KMH5 ? 1 : a < KMH25 ? 2 : 3, old = list.find(q => q.p === e.part && q.k === k && Math.hypot(q.x - l.x, q.z - l.z) < 0.35 + 0.5 * Math.max(q.half, half) && Math.cos(q.a - ang) > 0.8);
      let changed = broke.length > 0;
      if (old) { const n = Math.min(0.36, Math.hypot(old.d, d)); if (n > old.d + 0.012 || half > old.half + 0.1) { old.d = n; old.half = Math.max(old.half, half); changed = true; } }
      else {
        const q = { p: e.part, k, x: l.x, z: l.z, a: ang, d, half }; changed = true;
        if (list.length < MAX) list.push(q); else { let i = 0; for (let j = 1; j < MAX; j++) if (list[j].d < list[i].d) i = j; if (d >= list[i].d) { list.splice(i, 1); list.push(q); } else changed = broke.length > 0; }
      }
      if (changed) s.version++; return { level, broke, changed };
    },
    /** Короткий масив чисел для збереження гри; порожній, якщо машина ціла */
    toArray() { if (!list.length && !s.lamp[0] && !s.lamp[1] && !s.glass && !s.hang && !s.steam) return []; return [s.lamp[0], s.lamp[1], near(s.glass), near(s.glassX), s.hang, s.steam, ...list.flatMap(q => [q.p, q.k, near(q.x), near(q.z), near(q.a), near(q.d), near(q.half)])]; },
    fromArray(a) {
      s.clear(); if (!Array.isArray(a) || a.length < 6 || (a.length - 6) % 7 || !a.every(Number.isFinite)) return false;
      s.lamp[0] = clamp(Math.round(a[0]), 0, 2); s.lamp[1] = clamp(Math.round(a[1]), 0, 2); s.glass = clamp(a[2], 0, 1); s.glassX = clamp(a[3], -1.1, 1.1); s.hang = Math.sign(a[4]); s.steam = a[5] ? 1 : 0;
      for (let i = 6; i < a.length && list.length < MAX; i += 7) list.push({ p: a[i] ? 1 : 0, k: clamp(Math.round(a[i + 1]), 0, 3), x: clamp(a[i + 2], -1.3, 1.3), z: clamp(a[i + 3], -5.2, 12.1), a: a[i + 4], d: clamp(a[i + 5], 0, 0.36), half: clamp(a[i + 6], 0.06, 1.3) });
      return true;
    },
    clear() { list.length = 0; s.lamp[0] = s.lamp[1] = s.glass = s.glassX = s.hang = s.steam = 0; s.version++; }
  });
}
