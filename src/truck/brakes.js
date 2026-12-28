// Нагрів робочих гальм автопоїзда і порада водієві. Лише показ: на силу гальм температура не впливає. Чиста логіка.
/** Навчальне наближення (перелік для викладача – docs/VYKLADACHU.md): 10 чавунних дисків по 40 кг, 500 Дж/(кг·К); остигання за Ньютоном, на ходу швидше */
export const HEAT = { cap: 10 * 40 * 500, air: 20, still: 1500, moving: 480 };
/** °C: від WARM стрічка жовтіє й з'являється порада, від OVER гальма вважаємо перегрітими */
export const WARM = 200, OVER = 350, SCALE = 500;
/** Температура через h секунд. force – сила саме робочих гальм, Н (без моторного гальма й сповільнювача); v – швидкість, м/с */
export function heatBrakes(t, force, v, h) {
  const sp = Math.abs(v), k = 1 / HEAT.still + Math.min(1, sp / 22) * (1 / HEAT.moving - 1 / HEAT.still);
  return t + (force * sp / HEAT.cap - (t - HEAT.air) * k) * h;
}
/** Яку пораду показати; was – попередня, щоб напис не блимав біля межі. slope – похил дороги за рухом (спуск від'ємний), cruise – чи ввімкнено круїз */
export function brakeTip(t, slope, cruise, was = null) {
  if (t >= OVER || (was === 'brakeOver' && t > OVER - 25)) return 'brakeOver';
  if (t < WARM && !(was && t > WARM - 25)) return null;
  return cruise ? 'brakeCool' : slope < -0.025 ? 'brakeDown' : 'brakeEarly';
}
