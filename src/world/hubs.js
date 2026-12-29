// Перехрестя, де траса повертає (kind 'X' або 'T'), і кола ('round'). Уся форма вузла – одна функція edge(x, z): відстань до краю асфальту, < 0 – на ньому.
// З неї беруться сітка, висота, вид покриття й рельєф, тож вони не розходяться. Чистий модуль: без THREE і DOM.
import { clamp, lerp, smoothstep } from './noise.js';

export const ARM = 160;                                   // довжина бічного плеча від центра, м
/**
 * Плече, далі якого вантажівці не можна (junctions[].ends: { ключ плеча: 'gate' | 'ban' }): розворотний майданчик, за ним габаритні ворота ('gate') чи знак 3.3 ('ban'), а далі дорога повертає за посадку.
 * Прибрати рядок ends – плече знову звичайне. b – середина майданчика від центра вузла, half, taper, pave – як у кишень траси (docs/review/turns.md), stop – де ворота чи знак, len – де починається поворот, bend і tail – його радіус і довжина, м
 */
export const TURN = { half: 35, taper: 14, pave: 12.8, bend: 75, tail: 50 };
const endOf = (kind, round, side = 1) => { const b = round ? 160 : 130; return { ...TURN, kind, b, side, stop: b + 56, len: b + 66 }; };
/** Те саме для бічних доріг (sides[].end: 'gate' | 'ban' | 'yard' або { kind, b, side }). 'yard' – під'їзд до ферми, елеватора, кар'єру: за майданчиком зачинені ворота, а дорога йде за них прямо */
export const sideEnd = q => { const { kind, b = 115, side = 1 } = q.kind ? q : { kind: q }, yard = kind === 'yard'; return { ...TURN, kind, b, side, stop: b + 56, len: b + (yard ? 116 : 66), ...(yard ? { tail: 0 } : {}) }; };
export const ROUND = { island: 11.9, apron: 13.6, edge: 21, rc: 17, entry: 24 };   // клумба, низька смуга для причепа, край асфальту, вісь смуги, радіус в'їзду (docs/review/turns.md)
const HALF_W = 4.25, LANE_C = 1.875, FIL = 12, FLARE = 5.2, RF = 22;               // півширина полотна, вісь смуги, заокруглення кутів, півширина плеча біля кола, дуга його краю
/** Розширення смуг на дузі радіуса R: [усередині, зовні], м. Виміряно автопоїздом (docs/review/turns.md, таблиця 1) */
const WIDE = [[25, 2.2, 2], [30, 1.8, 1.6], [40, 1.4, 1.3], [50, 1.1, 1], [60, 0.9, 0.8], [80, 0.6, 0.5], [100, 0.5, 0.4]];
export function widening(R) { if (R <= 25) return [2.2, 2]; if (R >= 100) return [0.5, 0.4]; const i = WIDE.findIndex(w => w[0] >= R), a = WIDE[i - 1], b = WIDE[i], t = (R - a[0]) / (b[0] - a[0]); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

/** at(s, lat, out), nearestRing(x, z, max), wrapD – з roads.js; ring – { n, ds, k } */
export function createHubs(list, { ring, at, nearestRing, wrapD }) {
  const { n, ds, L } = ring, mod = (a, b) => ((a % b) + b) % b, K = i => { let v = 0; for (let j = -2; j <= 2; j++) v += ring.k[mod(i + j, n)]; return v / 5; };
  const fwd = h => [-Math.sin(h), -Math.cos(h)], angle = d => Math.atan2(-d[0], -d[1]);
  return list.map(q => {
    const s = nearestRing(...q.at).s, c = Math.round(s / ds), round = q.kind === 'round', o = {}; let i0 = c, i1 = c;
    if (round) { i0 = c - Math.round(40 / ds); i1 = c + Math.round(40 / ds); } else { while (c - i0 < 60 / ds && Math.abs(K(i0)) > 1 / 75) i0--; while (i1 - c < 60 / ds && Math.abs(K(i1)) > 1 / 75) i1++; }
    const u = fwd(at(i0 * ds, 0, o).h), A = [o.x, o.z], v = fwd(at(i1 * ds, 0, o).h), B = [o.x, o.z];     // куди їдемо до вузла й після нього
    // центр – точка, де сходяться прямі плечей; на колі, яке вісь проходить прямо, – сам вузол
    const cr = u[0] * v[1] - u[1] * v[0], k = ((B[0] - A[0]) * v[1] - (B[1] - A[1]) * v[0]) / (cr || 1), C = round && Math.abs(cr) < 0.05 ? [at(s, 0, o).x, o.z] : [A[0] + u[0] * k, A[1] + u[1] * k];
    let R = 1e9; if (!round) for (let i = i0; i < i1; i++) R = Math.min(R, 1 / Math.max(1e-6, Math.abs(K(i))));
    const sg = Math.sign(cr), arcHalf = (i1 - i0) / 2 * ds, mid = mod((i0 + i1) / 2 * ds, L), grow = round ? [0, 0] : widening(R), half0 = round ? 64 : arcHalf + 22;
    // межі вузла – на вузлах сітки, кратних 4: там до нього стикується полотно кільця
    const j0 = Math.floor((mid - half0) / ds / 4) * 4, j1 = Math.ceil((mid + half0) / ds / 4) * 4, sc = (j0 + j1) / 2 * ds, half = (j1 - j0) / 2 * ds;
    const hub = { ...q, s: mod(sc, L), at: C, x: C[0], z: C[1], y: 0, half, i0: j0, i1: j1, round, R, turn: round ? 0 : -sg, arcHalf, mid, r: half + 14, fil: FIL };   // turn: 1 – ліворуч, −1 – праворуч (як знак кривини осі)
    /** Асфальт праворуч (side 1) або ліворуч (−1) від осі: 4,25 м + розширення; повна ширина на дузі, перехід по 20 м */
    hub.width = (p, side) => round ? HALF_W : HALF_W + grow[Math.sign(side) === -hub.turn ? 0 : 1] * smoothstep(0, 20, arcHalf + 20 - Math.abs(wrapD(p, mid)));
    const dirs = round ? { back: [-u[0], -u[1]], ahead: v } : { back: [-v[0], -v[1]], ahead: u };
    const arms = round ? { right: [-(u[1] + v[1]), u[0] + v[0]], left: [u[1] + v[1], -(u[0] + v[0])] } : dirs, names = q.arms ?? (q.kind === 'T' ? ['ahead'] : Object.keys(arms));
    hub.arms = (Array.isArray(names) ? names : Object.keys(names)).map(key => { const l = Math.hypot(...arms[key]), d = arms[key].map(t => t / l); const e = q.ends?.[key], end = e ? endOf(e.kind ?? e, round, e.side) : null; return { key, id: names[key] ?? `${q.id}:${key}`, d, heading: angle(d), len: end ? end.len : q.len ?? ARM, end }; });
    // усі плечі назовні. reach – звідки плече кільця йде своєю віссю; stop – де чекають: на колі за 3 м до його краю, на перехресті так далеко, щоб причіп, який звертає ліворуч на плече, не зачепив того, хто чекає (з 10 м заходив на нього до 1 м); зі світлофором – перед переходом
    const far = P => Math.hypot(P[0] - C[0], P[1] - C[1]), wait = round ? 24 : q.light ? 16.5 : 16;
    hub.legs = [{ ring: 'in', d: [-u[0], -u[1]], reach: far(A), stop: round ? wait : far(A) + 9 }, { ring: 'out', d: v, reach: far(B), stop: round ? wait : far(B) + 9 }, ...hub.arms.map(a => Object.assign(a, { reach: 0, stop: wait }))];
    const legs = hub.legs.map(t => t.d), wedge = [];
    if (round) { wedge.Y = FLARE + RF; wedge.X = Math.sqrt((ROUND.edge + RF) ** 2 - wedge.Y ** 2); }
    else {   // три зовнішні кути: коло, дотичне до країв сусідніх плечей; четвертий кут закриває сама дуга траси
      const by = [...legs].sort((a, b) => angle(a) - angle(b)); by.forEach((a, i) => { const b = by[(i + 1) % by.length], th = Math.acos(clamp(a[0] * b[0] + a[1] * b[1], -1, 1)); if (th > 2.4 || (a === legs[0] && b === legs[1]) || (a === legs[1] && b === legs[0])) return; const m = (FIL + HALF_W) / Math.sin(th); wedge.push({ a, b, cx: C[0] + (a[0] + b[0]) * m, cz: C[1] + (a[1] + b[1]) * m }); });
    }
    hub.tan = round ? 58 : Math.max(26, ...wedge.flatMap(w => [w.a, w.b].map(d => (w.cx - C[0]) * d[0] + (w.cz - C[1]) * d[1]))) + 2;      // звідси плече – звичайна дорога
    const T = round ? 0 : R * Math.tan(Math.acos(clamp(u[0] * v[0] + u[1] * v[1], -1, 1)) / 2);
    const flare = b => lerp(FLARE, HALF_W, smoothstep(0, 22, b - wedge.X));
    /** Дуги країв: [cx, cz, r, кут від, кут до] – заокруглення кутів; для крайової лінії */
    const turnTo = (a, b) => { let d = mod(b - a + Math.PI, 2 * Math.PI) - Math.PI; return a + d; };
    hub.corners = round ? legs.flatMap(d => [1, -1].map(sd => { const cx = C[0] + d[0] * wedge.X - d[1] * sd * wedge.Y, cz = C[1] + d[1] * wedge.X + d[0] * sd * wedge.Y, a = Math.atan2(C[1] - cz, C[0] - cx), b = Math.atan2(-d[0] * sd, d[1] * sd); return [cx, cz, RF, a, turnTo(a, b)]; }))
      : wedge.map(w => { const [a, b] = [w.a, w.b].map(d => { const t = (w.cx - C[0]) * d[0] + (w.cz - C[1]) * d[1]; return Math.atan2(C[1] + d[1] * t - w.cz, C[0] + d[0] * t - w.cx); }); return [w.cx, w.cz, FIL, a, turnTo(a, b)]; });
    hub.flare = flare;
    /** Відстань до краю асфальту вузла; near – уже знайдена найближча точка осі (або null) */
    hub.edge = (x, z, near) => {
      const dx = x - C[0], dz = z - C[1]; let e = 1e9;
      if (round) {
        e = Math.hypot(dx, dz) - ROUND.edge; const p = near === undefined ? nearestRing(x, z, 12) : near, a = p ? wrapD(p.s, mid) : 0;
        for (let i = 0; i < legs.length; i++) for (let sd = -1; sd < 2; sd += 2) {
          const d = legs[i], b = dx * d[0] + dz * d[1], w = (-dx * d[1] + dz * d[0]) * sd; if (b < 0) continue;
          if (b < wedge.X) { if (w >= 0 && w * wedge.X <= wedge.Y * b) e = Math.min(e, RF - Math.hypot(b - wedge.X, w - wedge.Y)); }
          else if (i > 1) e = Math.min(e, Math.abs(w) - flare(b));
          else if (p && (i ? a : -a) > 0 && Math.abs(a) <= half + 6) e = Math.min(e, p.dist - flare(b));          // плечі самого кільця – за віссю: далі від центра вона вже може повертати
        }
        return e;
      }
      const p = near === undefined ? nearestRing(x, z, 40) : near; if (p && Math.abs(wrapD(p.s, sc)) <= half + 6) e = p.dist - hub.width(p.s, p.lat);
      for (let i = 2; i < legs.length; i++) { const d = legs[i]; e = Math.min(e, Math.max(Math.abs(-dx * d[1] + dz * d[0]) - HALF_W, -T - dx * d[0] - dz * d[1])); }
      e = Math.min(e, Math.hypot(dx, dz) - 8);                                                            // трикутник між дугою траси й бічними плечима
      for (const w of wedge) { const px = x - w.cx, pz = z - w.cz; if (px * w.a[0] + pz * w.a[1] > 0 || px * w.b[0] + pz * w.b[1] > 0) continue; const D = w.a[0] * w.b[1] - w.a[1] * w.b[0], m = (dx * w.b[1] - dz * w.b[0]) / D, k = (w.a[0] * dz - w.a[1] * dx) / D; if (m > 0 && k > 0) e = Math.min(e, FIL - Math.hypot(px, pz)); }
      return e;
    };
    hub.near = (x, z, m = 0) => (x - C[0]) ** 2 + (z - C[1]) ** 2 < (hub.r + m) ** 2;
    /** Чи належить точка вузлу: не далі його меж на кожному плечі */
    const cap = hub.legs.map((t, i) => { if (i > 1) return { x: C[0] + t.d[0] * hub.tan, z: C[1] + t.d[1] * hub.tan, d: t.d }; at((i ? j1 : j0) * ds, 0, o); const f = fwd(o.h); return { x: o.x, z: o.z, d: i ? f : [-f[0], -f[1]] }; }); hub.caps = cap;
    hub.inside = (x, z) => { if (!hub.near(x, z)) return false; for (const c of cap) { const px = x - c.x, pz = z - c.z; if (px * c.d[0] + pz * c.d[1] > 1e-6 && Math.abs(-px * c.d[1] + pz * c.d[0]) < 13.2) return false; } return true; };
    /** На скільки метрів точка далі за межі вузла (уздовж плеча): там висоту веде вже саме плече */
    hub.beyond = (x, z) => { let v = 0; for (const c of cap) v = Math.max(v, (x - c.x) * c.d[0] + (z - c.z) * c.d[1]); return v; };
    /** Шлях правою смугою крізь коло: від плеча за напрямком t1 до плеча за напрямком t2 (обидва – куди їдемо) → [[x, z], …] */
    hub.path = (t1, t2, step = 2) => {
      const Re = ROUND.entry, off = LANE_C + Re, ya = Math.sqrt((Re + ROUND.rc) ** 2 - off * off), P = (t, f, r) => [C[0] + t[0] * f - t[1] * r, C[1] + t[1] * f + t[0] * r], pts = [];     // f – уперед за рухом, r – праворуч
      const E = P(t1, -ya, off), X = P(t2, ya, off), ang = (p, q) => Math.atan2(p[1] - q[1], p[0] - q[0]), arc = (c, a0, a1, r, cw) => { let da = mod((a1 - a0) * cw, 2 * Math.PI); const m = Math.max(2, Math.ceil(da * r / step)); for (let i = pts.length ? 1 : 0; i <= m; i++) { const a = a0 + cw * da * i / m; pts.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); } };
      arc(E, ang(P(t1, -ya, LANE_C), E), ang(C, E), Re, 1); arc(C, ang(E, C), ang(X, C), ROUND.rc, -1); arc(X, ang(C, X), ang(P(t2, ya, LANE_C), X), Re, 1); pts.from = ya; return pts;
    };
    return hub;
  });
}
