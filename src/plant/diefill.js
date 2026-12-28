// Форма металу між половинами штампа для показу: сталий об'єм + ступінь заповнення з simulateDieForging. Чиста геометрія, мм.
const at = (pts, r) => { if (r <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (r <= pts[i][0]) { const [a, A] = pts[i - 1], [b, B] = pts[i]; return A + (B - A) * (r - a) / Math.max(1e-6, b - a); } return 0; };
export const GUTTER = { w: 20, h: 3.5 };        // магазин облойної канавки
/** Поверхні штампа при r: [низ верхньої половини (без зазору), верх нижньої]; за контуром – місток і магазин */
export function cavity(part, r, flashT) {
  const R = part.D / 2, b = part.land.b;
  if (r <= R) return [at(part.profile.up, r) + flashT / 2, at(part.profile.lo, r) - flashT / 2];
  const g = r > R + b ? Math.min(1, (r - R - b) / 2) * (r < R + b + GUTTER.w ? 1 : 0) * GUTTER.h : 0; return [flashT / 2 + g, -flashT / 2 - g];
}
/**
 * gap – відстань половин від змикання, fill – 0…1, V – мм³. Заповнює out.r/top/bot (n точок), повертає зовнішній радіус.
 */
export function metalShape(part, { gap, fill, V, flashT, r0 }, out) {
  const n = out.r.length, R = part.D / 2, N = 160, lim = R + part.land.b + 60, dr = lim / N;
  let lowTop = 1e9, hiTop = -1e9, hiBot = -1e9, lowBot = 1e9;
  for (let i = 0; i <= 40; i++) { const r = i / 40 * Math.min(R * 0.97, Math.max(r0, 1)), [u, l] = cavity(part, r, flashT); lowTop = Math.min(lowTop, u + gap); hiBot = Math.max(hiBot, l); }
  for (let i = 0; i <= 40; i++) { const [u, l] = cavity(part, i / 40 * R, flashT); hiTop = Math.max(hiTop, u + gap); lowBot = Math.min(lowBot, l); }
  const k = Math.max(0, Math.min(1, fill)) ** 2.2, zt = lowTop + (hiTop - lowTop) * k, zb = hiBot + (lowBot - hiBot) * k;
  const T = r => Math.min(cavity(part, r, flashT)[0] + gap, zt), B = r => Math.max(cavity(part, r, flashT)[1], zb);
  let v = 0, Rm = lim; for (let i = 0; i < N; i++) { const r = (i + 0.5) * dr, dv = 2 * Math.PI * r * Math.max(0.2, T(r) - B(r)) * dr; if (v + dv >= V) { Rm = i * dr + dr * (V - v) / dv; break; } v += dv; }
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), r = Rm * u, t = T(r), b = B(r), mid = (t + b) / 2, H = Math.max(0.2, (t - b) / 2), e = Math.min(H, 7), q = Math.max(0, 1 - (Rm - r) / e), s = Math.sqrt(Math.max(0, 1 - q * q));
    out.r[i] = r; out.top[i] = mid + H * (q > 0 ? 1 - Math.min(1, e / H) * (1 - s) : 1); out.bot[i] = 2 * mid - out.top[i];
  }
  return Rm;
}
