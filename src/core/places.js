// Альбом місць: табличка з одним фактом, коли гравець проїжджає повз. Факти звірено з uk.wikipedia.org 28.12.2026.
const X = (uk, en, de) => ({ uk, en, de });
export const PLACES = {
  shevchenko_island: [X('Кобзар на Монастирському острові', 'Kobzar on Monastyrskyi Island', 'Kobsar auf der Klosterinsel'), X('Дніпро, 1959. Фігура заввишки 9,5 м – це 55 тонн чавуну.', 'Dnipro, 1959. The 9.5 m figure is 55 tonnes of cast iron.', 'Dnipro, 1959. Die 9,5 m hohe Figur wiegt 55 Tonnen Gusseisen.')],
  samar_cathedral: [X('Троїцький собор', 'Trinity Cathedral', 'Dreifaltigkeitskathedrale'), X('Самар, 1775–1778. Найбільший дерев\'яний храм України. Будував Яким Погрібняк.', 'Samar, 1775–1778. Ukraine\'s largest surviving wooden church, built by Yakym Pohribniak.', 'Samar, 1775–1778. Die größte erhaltene Holzkirche der Ukraine, erbaut von Jakym Pohribnjak.')],
  derzhprom: [X('Держпром', 'Derzhprom', 'Derschprom'), X('Харків, 1925–1928. Висота 63 м, вежі з\'єднано переходами завдовжки 26 м.', 'Kharkiv, 1925–1928. 63 m tall; its towers are joined by 26 m bridges.', 'Charkiw, 1925–1928. 63 m hoch, die Türme verbinden 26 m lange Brücken.')],
  khpi_main: [X('Харківський політех', 'Kharkiv Polytechnic', 'Polytechnikum Charkiw'), X('Відкрито 1885 року з двома відділеннями: механічним і хімічним.', 'Opened in 1885 with two departments: mechanical and chemical.', '1885 mit zwei Abteilungen eröffnet: Mechanik und Chemie.')],
  ozerianska_church: [X('Озерянський храм', 'Ozerianska Church', 'Oserjanska-Kirche'), X('Холодна Гора, Харків, 1892–1901. Червона цегла, архітектор Володимир Нємкін.', 'Kholodna Hora, Kharkiv, 1892–1901. Red brick, architect Volodymyr Niemkin.', 'Cholodna Hora, Charkiw, 1892–1901. Roter Backstein, Architekt Wolodymyr Njemkin.')],
  poltava_monastery: [X('Хрестовоздвиженський монастир', 'Exaltation of the Cross Monastery', 'Kreuzerhöhungskloster'), X('Полтава. Заснований 1650 року, собор будували з 1689-го до 1709-го.', 'Poltava. Founded in 1650; the cathedral was built from 1689 to 1709.', 'Poltawa. Gegründet 1650, die Kathedrale entstand 1689–1709.')],
  bila_altanka: [X('Біла альтанка', 'White Rotunda', 'Weiße Rotunde'), X('Полтава, 1909. Вісім доричних колон, 9 м заввишки. Відбудував Лев Вайнгорт 1954 року.', 'Poltava, 1909. Eight Doric columns, 9 m tall. Rebuilt by Lev Vainhort in 1954.', 'Poltawa, 1909. Acht dorische Säulen, 9 m hoch. 1954 von Lew Wainhort wiederaufgebaut.')],
  kytaihorod: [X('Три козацькі церкви', 'Three Cossack churches', 'Drei Kosakenkirchen'), X('Китайгород, 1754, 1756 і 1757. Гору Калитву поруч насунув льодовик.', 'Kytaihorod, 1754, 1756 and 1757. Kalytva hill beside them was pushed up by a glacier.', 'Kytaihorod, 1754, 1756 und 1757. Den Berg Kalytwa daneben schob ein Gletscher auf.')],
  stop_petrykivka: [X('Петриківський розпис', 'Petrykivka painting', 'Petrykiwka-Malerei'), X('Перше надбання України в списку нематеріальної спадщини ЮНЕСКО, 2013.', 'Ukraine\'s first entry on UNESCO\'s intangible heritage list, 2013.', 'Der erste ukrainische Eintrag auf der UNESCO-Liste des immateriellen Erbes, 2013.')]
};
/** Кобзаря, монастиря й альтанки з теперішньої дороги не видно (до двох останніх понад 440 м): табличок немає, доки не стануть ближче. Політех закривають будинки, тож його табличка – лише в самому дворі */
const HIDDEN = ['shevchenko_island', 'poltava_monastery', 'bila_altanka'], YARD = { khpi_main: 90 }, AHEAD = { bila_altanka: 40 };   // AHEAD – наскільки раніше, ніж порівнявся з місцем; мала альтанка здалеку не видна
export const OPEN = Object.keys(PLACES).filter(id => !HIDDEN.includes(id)), seenOf = list => OPEN.filter(id => list.includes(id)).length;
/** Коли показати табличку: найближча відстань від кільця до місця + запас. places – [{ id, x, z }], net – world.network */
export function placeSpots(places, net, margin = 12) {
  const o = {}, out = places.filter(p => OPEN.includes(p.id)).map(p => ({ id: p.id, x: p.x, z: p.z, r: Infinity }));
  for (let s = 0; s < net.length; s += 20) { net.at(s, o); for (const p of out) p.r = Math.min(p.r, Math.hypot(o.x - p.x, o.z - p.z)); }
  for (const p of out) { p.r += margin; if (YARD[p.id]) { p.r = YARD[p.id]; p.yard = true; } } return out;
}
/** Перше ще не бачене місце або null: коли воно справді перед очима – не далі ніж за 170 м до найближчої точки й у межах ± 30° від курсу; місце біля самої дороги – ще й поруч. open – ми на дорозі й надворі світло: з двору за дахами чи вночі місця не роздивитися */
export function spotNear(spots, seen, x, z, heading = null, open = true) {
  for (const p of spots) { if (seen.includes(p.id) || (!open && !p.yard)) continue; const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < p.r && (p.yard || p.r < 60 || heading === null)) return p.id; if (!p.yard && heading !== null && d < p.r + (AHEAD[p.id] ?? 170) && -(dx * Math.sin(heading) + dz * Math.cos(heading)) > d * 0.87) return p.id; }
  return null;
}
