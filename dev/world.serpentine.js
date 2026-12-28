// Пробний регіон «serpentine»: підйом до 8 % і повороти радіусом від 35 м, щоб перевірити вантажівку, автопілот і потік до Карпат.
// У збірку гри не входить: підключається лише в тестах і на dev-сторінці. import './world.serpentine.js' → createLayout('serpentine').
// Точки рейсу: trial_low (долина) → trial_high (плато) – угору серпантином; назад – униз.
import { REGIONS } from '../src/world/layout.js';
import { clamp, lerp, noise2, smoothstep } from '../src/world/noise.js';
const N = (uk, en, de) => ({ uk, en, de });

export const R = 38, GAP = 2 * R, LEGS = 6, X = 130, Z0 = 440;        // радіус повороту, відстань між витками, кількість прольотів, їхня півдовжина, перший проліт
/** Точки B-сплайна: чверті кола радіусом R зменшуються до R·(2 + cos 45°)/3, тож беремо коло більше */
const legs = () => {
  const out = [], Q = R / ((2 + Math.SQRT1_2) / 3);
  for (let i = 0; i < LEGS; i++) {
    const z = Z0 - i * GAP, e = i % 2 ? 1 : -1; for (const x of [-X + 50, 0, X - 50]) out.push([e * x, z]);      // парні прольоти – на захід, непарні – на схід
    if (i + 1 < LEGS) for (const a of [-90, -45, 0, 45, 90]) { const t = a * Math.PI / 180; out.push([e * (X + Math.cos(t) * Q), z - R - Math.sin(t) * Q]); }
  }
  return out;
};
const slope = (x, z) => clamp((Z0 + 40 - z) / lerp(460, 2250, smoothstep(320, 1150, x)), 0, 1);

export default REGIONS.serpentine = {
  id: 'serpentine', half: 3840, grade: 0.076, folds: true,
  bends: [{ r: 215, limit: 70, pad: 55, join: 260 }, { r: 90, limit: 40, pad: 25, join: 40 }],
  sites: [
    { id: 'trial_low', kind: 'customer', at: [-600, 640], dir: [1, 0], road: 'Т-00-01', town: [-200, 200], city: N('Долина', 'Valley', 'Tal'), name: N('Пробний двір унизу', 'Trial yard, valley', 'Testhof im Tal'),
      via: [[-150, 640], [100, 640], [260, 620], [330, 540], [270, 455], [170, 440], ...legs(), [210, 58], [310, 20], [350, -90], [350, -220]] },
    { id: 'trial_high', kind: 'customer', at: [350, -600], dir: [0, -1], road: 'Т-00-02', town: [-200, 200], city: N('Плато', 'Plateau', 'Hochebene'), name: N('Пробний двір нагорі', 'Trial yard, plateau', 'Testhof oben'),
      via: [[380, -1000], [560, -1330], [950, -1500], [1350, -1480], [1640, -1250], [1720, -800], [1720, -300], [1680, 200], [1560, 640], [1250, 950], [750, 1080], [100, 1100], [-600, 1100], [-1100, 1060], [-1350, 880], [-1220, 690]] }
  ],
  relief: (x, z) => 12 + 124 * slope(x, z) + 5 * noise2(x / 420, z / 420, 3) + 1.2 * noise2(x / 90, z / 90, 5),
  river: { level: -6, deck: 11.5, z: x => 2500 + 60 * Math.sin(x / 700), half: () => 45, banks: [400, 400] },
  nature: { trees: ['spruce', 'beech'] }
};
