// Вільна їзда: ні замовлення, ні часу, ні штрафів, і дорога, що не закінчується.
// Маршрут веде до наступного двору за ходом руху, а перед з'їздом до нього ціль переходить далі, тож у двір гра не завертає.
const NAME = { uk: 'Вільна їзда', en: 'Free driving', de: 'Freie Fahrt' };
export const tourOrder = to => ({ id: 'free', title: NAME, from: null, via: null, to });
/** Ближче за TURN м до двору ціль переходить далі: автопілот ще не почав гальмувати перед з'їздом */
export const TURN = 450;
const mod = (a, n) => ((a % n) + n) % n, P = {}, Q = {};
/** Куди їхати далі. world: { sites, network }, s: { x, z, heading }, to – теперішня ціль або null */
export function nextStop(world, s, to = null) {
  const net = world.network, L = net.length, here = net.project(s.x, s.z, P); if (!here && to) return to;   // у дворі чи на полі – ціль та сама
  let from = here?.s, dir = 1; if (here) { net.at(here.s, Q); const c = Math.cos(s.heading - Q.heading); if (to && Math.abs(c) < 0.7) return to; dir = c < 0 ? -1 : 1; }
  const list = world.sites.map(q => ({ id: q.id, s: ringAt(net, q) }));
  if (!here) { let best = Infinity; for (const q of world.sites) { const d = Math.hypot(q.dock.x - s.x, q.dock.z - s.z); if (d < best) { best = d; from = ringAt(net, q); } } }
  const ahead = q => mod((q.s - from) * dir, L), good = q => ahead(q) > TURN && ahead(q) < L * 0.45;   // далі за пів кільця маршрут пішов би назад
  const now = list.find(q => q.id === to); if (now && good(now)) return to;
  return list.filter(good).sort((a, b) => ahead(b) - ahead(a))[0]?.id ?? to ?? world.sites[0].id;   // найдальший: ціль змінюється рідше
}
/** Місце двору на кільці: док стоїть осторонь, тому йдемо від нього до найближчої точки дороги */
const known = new WeakMap(), at = {};
function ringAt(net, q) {
  if (known.has(q)) return known.get(q); let s = 0, best = Infinity;
  for (let k = 0; k < net.length; k += 10) { net.at(k, at); const d = (at.x - q.dock.x) ** 2 + (at.z - q.dock.z) ** 2; if (d < best) { best = d; s = k; } }
  known.set(q, s); return s;
}
