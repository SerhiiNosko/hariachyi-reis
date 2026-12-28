// Велика карта України (клавіша M, меню): обрис, річки, дороги регіонів і всі об'єкти. Повертає рядок HTML; без DOM, без THREE.
import { OUTLINE, RIVERS, CITIES } from './ukraine.js';
import { OBJECTS, KINDS, REGIONS, RINGS, LINKS, stateOf } from './objects.js';
const X = (uk, en, de) => ({ uk, en, de });
export const NAMES = {
  dnipro: X('Дніпро', 'Dnipro', 'Dnipro'), kharkiv: X('Харків', 'Kharkiv', 'Charkiw'), poltava: X('Полтава', 'Poltava', 'Poltawa'), kyiv: X('Київ', 'Kyiv', 'Kyjiw'), lviv: X('Львів', 'Lviv', 'Lwiw'), odesa: X('Одеса', 'Odesa', 'Odessa'),
  simferopol: X('Сімферополь', 'Simferopol', 'Simferopol'), sevastopol: X('Севастополь', 'Sevastopol', 'Sewastopol'), donetsk: X('Донецьк', 'Donetsk', 'Donezk'), luhansk: X('Луганськ', 'Luhansk', 'Luhansk'),
  zaporizhzhia: X('Запоріжжя', 'Zaporizhzhia', 'Saporischschja'), frankivsk: X('Івано-Франківськ', 'Ivano-Frankivsk', 'Iwano-Frankiwsk'), yaremche: X('Яремче', 'Yaremche', 'Jaremtsche'),
  kremenchuk: X('Кременчук', 'Kremenchuk', 'Krementschuk'), svitlovodsk: X('Світловодськ', 'Svitlovodsk', 'Switlowodsk')
};
/** Міста, яких немає в наборі ukraine.js: довгота, широта */
export const MORE = { zaporizhzhia: [35.14, 47.84], frankivsk: [24.71, 48.92], yaremche: [24.55, 48.46], kremenchuk: [33.42, 49.07], svitlovodsk: [33.05, 49.02] };   // Світловодськ посунуто приблизно на 14 км на захід, бо кружечки злилися б
const GEO = { ...CITIES, ...MORE };
export const SITE_CITY = Object.fromEntries(OBJECTS.map(o => [o.id, o.city]));
export const pt = id => { const [lon, lat] = GEO[id]; return [Math.round((lon - 22) * 66.262), Math.round((52.5 - lat) * 100)]; };
/** Куди ставити підпис: l – ліворуч, r – праворуч, t – над точкою, b – під нею */
const SIDE = { svitlovodsk: 'l', poltava: 't', sevastopol: 'l', luhansk: 'l', simferopol: 'l', kharkiv: 't', kyiv: 't', odesa: 'b', yaremche: 'b', lviv: 't' };
/** Значки 24 × 24: прутки, молот, валки, шапка випускника, ящик, екран */
const ICON = {
  metalbase: 'M4 17h16M6 12.5h12M8 8h8', forge: 'M5 6h9v5H5zM14 8.5h5M9.5 11v8M6 19h7', plant: 'M4 19V9l5 3V9l5 3V5h5v14z',
  university: 'M2.5 9.5 12 5l9.5 4.5L12 14zM6.5 11.6V16c3 2.4 8 2.4 11 0v-4.4', customer: 'M4.5 8.5 12 5l7.5 3.5v8L12 20l-7.5-3.5zM4.5 8.5 12 12l7.5-3.5M12 12v8',
  cinema: 'M3.5 5.5h17v11h-17zM8 20h8M10.3 8.4v5.2l4.4-2.6z'
};
export const icon = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
const line = ids => ids.map(id => pt(id).join(' ')).join('L');
/**
 * text – (об'єкт мов) → рядок; built – id збудованих сайтів, courses – складені курси;
 * at – { from, to, k } місце вантажівки на відрізку; goal – id сайту-цілі; pick – id вибраного місця (клік: data-ob)
 */
export function mapSvg(text, { at = null, goal = null, built = Object.keys(SITE_CITY), courses = [], pick = null } = {}) {
  const st = Object.fromEntries(OBJECTS.map(o => [o.id, stateOf(o, built, courses)])), aim = SITE_CITY[goal], live = c => OBJECTS.some(o => o.city === c && st[o.id] !== 'soon');
  const ways = Object.values(RINGS).map(r => `<path class="ways${r.every(live) ? '' : ' soon'}" d="M${line(r)}Z"/>`).join('') + LINKS.map(l => `<path class="ways ${l.every(live) ? '' : 'soon'}" d="M${line(l)}"/>`).join('');
  const dots = Object.keys(GEO).map(id => {
    const [x, y] = pt(id), here = OBJECTS.filter(o => o.city === id), on = here.length > 0, s = SIDE[id] ?? 'r', n = here.length, dx = s === 'l' ? -17 : s === 'r' ? 17 : 0, dy = s === 't' ? -20 : s === 'b' ? 36 : 9;
    const x0 = s === 'l' ? x - 20 - n * 34 : s === 'r' ? x + 16 : x - n * 17, y0 = s === 't' ? y - 82 : s === 'b' ? y + 46 : y + 18;
    const badges = here.map((o, i) => `<g class="ob ${st[o.id]}${o.id === goal ? ' aim' : ''}${o.id === pick ? ' pick' : ''}" data-ob="${o.id}" transform="translate(${x0 + i * 34} ${y0})"><title>${text(o.name)}</title><rect width="31" height="31" rx="5"/><path transform="translate(3.5 3.5)" d="${ICON[o.kind]}"/></g>`).join('');
    return `<circle cx="${x}" cy="${y}" r="${on ? 10 : 5}" class="${id === aim ? 'aim' : on ? 'on' : ''}"/><text x="${x + dx}" y="${y + dy}" text-anchor="${s === 'l' ? 'end' : s === 'r' ? 'start' : 'middle'}" class="${on ? 'on' : ''}">${text(NAMES[id])}</text>${badges}`;
  }).join('');
  let me = ''; if (at && SITE_CITY[at.from] && SITE_CITY[at.to]) { const a = pt(SITE_CITY[at.from]), b = pt(SITE_CITY[at.to]), k = Math.min(1, Math.max(0, at.k)); me = `<circle cx="${Math.round(a[0] + (b[0] - a[0]) * k)}" cy="${Math.round(a[1] + (b[1] - a[1]) * k)}" r="11" class="me"/>`; }
  return `<svg class="ua" viewBox="-10 -5 1235 835" role="img"><path class="land" d="${OUTLINE}"/>${Object.values(RIVERS).map(d => `<path class="river" d="${d}"/>`).join('')}${ways}${dots}${me}</svg>`;
}
/** Перелік об'єктів поруч із картою. say – { study, soon, goal } готові підписи, course – id курсу → назва */
export function mapList(text, { built, courses = [], goal = null, say, course }) {
  return Object.keys(REGIONS).map(r => `<section><h3>${text(REGIONS[r])}</h3><ul>${OBJECTS.filter(o => o.region === r).map(o => {
    const s = stateOf(o, built, courses), note = o.id === goal ? say.goal : s === 'soon' ? say.soon : s === 'sale' ? say.sale : s === 'study' ? `${say.study}: ${course(o.course)}` : text(KINDS[o.kind]);
    return `<li class="${s}${o.id === goal ? ' aim' : ''}"><button data-ob="${o.id}">${icon(o.kind)}<b>${text(o.name)}</b><span>${text(NAMES[o.city])} · ${note}</span></button></li>`; }).join('')}</ul></section>`).join('');
}
