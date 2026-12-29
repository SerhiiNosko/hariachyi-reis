// Дороги 2 + 2: де середина смуги на пікеті s. Без THREE й без залежностей: її беруть дорога, потік, автопілот і тести.
// Карта задає map.lanes = [{ near: [x, z], near2: [x, z], median? }] – від near до near2 за зростанням s, разом з обома переходами.
const LANE = 1.875, W = 3.75;
/** Довжина переходу 1 + 1 ↔ 2 + 2, м: на 120 м автопоїзд переходить у праву смугу без гальмування. Середня смуга за замовчуванням – бар'єр, м */
export const TAPER = 120, MEDIAN = 1.2;
const NONE = [];

/**
 * Перевірені відрізки: [{ s0, s1, median }]. sAt(x, z) → пікет найближчої точки осі; blocks – [{ s, half, id }] вузли, примикання, двори, кишені, переходи:
 * там дорога лишається 1 + 1. Помилка в карті – виняток, а не тиха дорога з бар'єром посеред перехрестя.
 */
export function planLanes(list, { L, sAt, blocks = NONE }) {
  if (!list?.length) return NONE; const mod = v => ((v % L) + L) % L, out = [];
  for (const [i, q] of list.entries()) {
    const s0 = sAt(...q.near), len = mod(sAt(...q.near2) - s0), median = q.median ?? MEDIAN, name = `lanes[${i}] (s ${Math.round(s0)}, ${Math.round(len)} м)`;
    if (!(median >= 0)) throw new RangeError(`${name}: median ${median}`);
    if (len < 2 * TAPER + 100) throw new RangeError(`${name}: закороткий, самі переходи займають ${2 * TAPER} м`);
    if (len > L / 2) throw new RangeError(`${name}: довший за пів кільця – чи не переставлено near і near2?`);
    for (const b of blocks) if (mod(b.s + b.half - s0) < len + 2 * b.half) throw new RangeError(`${name}: заходить на «${b.id}», s ${Math.round(b.s)} ± ${Math.round(b.half)}`);
    for (const p of out) if (mod(p.s0 - s0) < len || mod(s0 - p.s0) < p.s1 - p.s0) throw new RangeError(`${name}: перекривається з відрізком від s ${Math.round(p.s0)}`);
    out.push({ s0, s1: s0 + len, median });
  }
  return out.sort((a, b) => a.s0 - b.s0);
}

/**
 * lane(s, dir, out) → out: lat – середина правої смуги зі знаком; inner – середина лівої попутної або null; rest – скільки метрів за рухом до кінця лівої;
 * k – частка розширення 0…1; edge – на скільки метрів край асфальту далі, ніж на 1 + 1. На переходах inner = null: обгону там не починають.
 * Де inner не null, посередині бар'єр: на зустрічний бік не виїжджає ніхто.
 */
export function createLanes(spans, L) {
  const one = (dir, out) => { out.lat = LANE * dir; out.inner = null; out.rest = 0; out.k = 0; out.edge = 0; return out; };
  if (!spans?.length) return (s, dir, out) => one(dir, out);
  return (s, dir, out) => {
    for (let i = 0; i < spans.length; i++) {
      const q = spans[i], len = q.s1 - q.s0; let d = (s - q.s0) % L; if (d < 0) d += L; if (d <= 0 || d >= len) continue;
      const u = Math.min(1, d / TAPER, (len - d) / TAPER), k = u * u * (3 - 2 * u), half = q.median / 2;
      out.k = k; out.edge = (half + W) * k; out.lat = (LANE + out.edge) * dir;
      if (u < 1) { out.inner = null; out.rest = 0; } else { out.inner = (half + LANE) * dir; out.rest = dir > 0 ? len - TAPER - d : d - TAPER; }
      return out;
    }
    return one(dir, out);
  };
}
