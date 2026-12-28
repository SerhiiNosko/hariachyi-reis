// Реєстр рухомих схем: id зі слайда → малюнок. Нова схема = рядок у файлі свого курсу.
import { pen, C, W, H } from './draw.js';
import die from './die.js';
import profile from './profile.js';
import roll from './roll.js';
export const SCHEMES = { ...die, ...profile, ...roll };
/** Полотно екрана. draw(id, t) малює кадр і повертає точку [u, v], на яку показує викладач */
export function createScreen(canvas) {
  const p = pen(canvas.getContext('2d'));
  return { draw(id, t) { p.clear(); const f = SCHEMES[id]; if (!f) { p.rect(60, 60, W - 120, H - 120, null, C.grid, 4); return null; } return f(p, t); } };
}
