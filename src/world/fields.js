// Поля: повернута сітка 460 × 310 м зі зсувом рядів. Той самий розрахунок є в шейдері землі (FIELD_GLSL). Чистий модуль.
import { hash2 } from './noise.js';
export const FX = 460, FY = 310, TH = 0.32, CT = Math.cos(TH), ST = Math.sin(TH);
export const TRACK = 2.4;   // м: вісь польової дороги від межі поля
export const CROP = { sunflower: 0, stubble: 1, plough: 2, corn: 3, meadow: 4, rape: 5 };
const DECK = [0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 3, 4, 5];
/** Посіви регіону: випадкові, крім заданих у map.crops */
export function createFields(map) {
  const FIX = new Map(), cropAt = (i, j) => FIX.get((j & 63) * 64 + (i & 63)) ?? DECK[(hash2(i & 63, j & 63, 77) * DECK.length) | 0];
  /** Поле в точці: вид, метри всередині (mx уздовж рядків, my упоперек), відстань до межі, номер клітини */
  function field(x, z, out = {}) {
    const px = (CT * x + ST * z) / FX, py = (-ST * x + CT * z) / FY, j = Math.floor(py), qx = px + j * 0.37, i = Math.floor(qx);
    out.i = i; out.j = j; out.mx = (qx - i) * FX; out.my = (py - j) * FY; out.type = cropAt(i, j); out.edge = Math.min(out.mx, FX - out.mx, out.my, FY - out.my); return out;
  }
  for (const c of map.crops ?? []) { const f = field(...c.at); FIX.set((f.j & 63) * 64 + (f.i & 63), CROP[c.crop]); }
  /** Та сама таблиця для шейдера землі */
  function table() { const d = new Uint8Array(64 * 64 * 4); for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const k = (j * 64 + i) * 4; d[k] = cropAt(i, j); d[k + 1] = hash2(i, j, 5) * 255; d[k + 2] = hash2(i, j, 6) * 255; d[k + 3] = 255; } return d; }
  /** Чи йде вздовж меж цього поля польова дорога (те саме правило, що в шейдері землі: L.g ≥ 0,5) */
  const tracked = (i, j) => (hash2(i & 63, j & 63, 5) * 255 | 0) >= 128;
  return { field, table, tracked };
}
/** Обернено: точка поля (i, j, mx, my) → світ */
export function fieldPoint(i, j, mx, my) { const px = (i + mx / FX - j * 0.37) * FX, py = (j + my / FY) * FY; return { x: CT * px - ST * py, z: ST * px + CT * py }; }
