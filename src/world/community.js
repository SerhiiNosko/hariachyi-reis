// Містечка студентів: community/<тека>/town.json → рядки villages карти. Самі дані, без THREE і DOM. Як додати містечко – community/README.md.
// Збирання кладе тексти файлів у гру, мережі не треба. Хибний файл гра пропускає й пише про це в консоль. У Node (тести) список порожній: там файли дає dev/community/check.mjs.
let FILES = {}; try { FILES = import.meta.glob('../../community/*/town.json', { eager: true, query: '?raw', import: 'default' }); } catch { /* Node: import.meta.glob є лише у Vite */ }

/** Вільні місця: near – середина містечка біля осі дороги, half – півдовжина, м. «До середини» й «праворуч» – для того, хто їде так, як сказано в road */
export const PLACES = {
  1: { region: 'kremenchuk', near: [1863, -1662], half: 150, road: 'від виїзду на Полтаву до Кременчука' },
  2: { region: 'kremenchuk', near: [2039, 963], half: 150, road: 'від Світловодська лісом до мосту' },
  3: { region: 'kremenchuk', near: [1607, 1880], half: 150, road: 'від Світловодська лісом до мосту' }
};
export const LIMIT = { bytes: 4096, name: 20, marks: 5, list: 4, sign: 12, gap: 6 };
/** Прикмети: w – ширина вздовж дороги, м; lat – від осі до середини споруди. Вигляд будує towns.js */
export const MARKS = {
  shops: { uk: 'крамниці', lat: 21, list: ['look', ['pink', 'mint', 'lilac', 'ochre', 'dark', 'bank']], each: 15, step: 20 },
  stalls: { uk: 'ятки', lat: 14.6, list: ['goods', ['pots', 'plums', 'toys']], each: 3.4, step: 4.6 },
  khata: { uk: 'розписана хата', lat: 22, w: 22.2 }, church: { uk: 'церква', lat: 34, w: 21 }, bell: { uk: 'дзвіниця', lat: 26, w: 9.6 },
  station: { uk: 'автостанція', lat: 27, w: 30.4 }, tower: { uk: 'вежа', lat: 30, w: 9 }
};
const TINT = { pots: '#b5452f', plums: '#3f7d58', toys: '#c08a2c' };

const ABC = 'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя', NAME = new RegExp(`^[${ABC.toUpperCase()}][${ABC}'-]+([ -][${ABC.toUpperCase()}${ABC}][${ABC}'-]*)*$`), SIGN = new RegExp(`^[${ABC.toUpperCase()}']+$`), LATIN = /^[A-ZÄÖÜ][A-Za-zÄÖÜäöüß' -]+$/;
const has = Object.hasOwn, isMap = v => !!v && typeof v === 'object' && !Array.isArray(v), plain = s => s.replace(/[’ʼ`]/g, "'").replace(/\s+/g, ' ').trim();
/** Чуже значення в повідомленні: коротке, без переносів рядка */
const show = v => { const s = (typeof v === 'string' ? v : JSON.stringify(v) ?? 'нічого').replace(/[\p{C}\s]+/gu, ' ').replaceAll('::', ': :'); return `«${s.length > 40 ? s.slice(0, 40) + '…' : s}»`; };
const or = list => list.map(q => `"${q}"`).join(', ');

/** Латиниця за українськими правилами (постанова КМУ № 55, 2010): для знака, якщо англійської назви не дали */
const LAT = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia', "'": '' }, FIRST = { є: 'ye', ї: 'yi', й: 'y', ю: 'yu', я: 'ya' };
export const latin = uk => uk.split(/([ -])/).map(w => { let t = ''; const s = w.toLowerCase().replaceAll('зг', 'з\u0001'); for (let i = 0; i < s.length; i++) t += s[i] === '\u0001' ? 'gh' : (i === 0 && FIRST[s[i]]) || (LAT[s[i]] ?? s[i]); return w && w[0] !== w[0].toLowerCase() ? t[0].toUpperCase() + t.slice(1) : t; }).join('');

/** Де в JSON помилка: дві найчастіші описки шукаємо самі, решту – за словами браузера */
function slip(text, message) {
  const row = i => text.slice(0, i).split('\n').length, extra = /,(?=\s*[\]}])/.exec(text), miss = /["\]}\de](?=[ \t]*\r?\n\s*["{])/.exec(text), at = /position (\d+)/.exec(message);
  return extra ? `У рядку ${row(extra.index)} зайва кома: перед ] і } кома не потрібна.` : miss ? `У кінці рядка ${row(miss.index)} бракує коми.` : at ? `Помилка в рядку ${row(+at[1])} або в кінці попереднього: перевір лапки, коми й дужки.` : 'Перевір лапки, коми й дужки.';
}

/** Ширина прикмети вздовж дороги, м */
const wide = m => MARKS[m.kind].w ?? (m.list.length - 1) * MARKS[m.kind].step + MARKS[m.kind].each;

/** Текст файла → { town, errors }. errors – що не так і як виправити; є хоч одна – town = null */
export function readTown(text) {
  const errors = [], bad = s => void errors.push(s), no = () => ({ town: null, errors });
  if (new TextEncoder().encode(text).length > LIMIT.bytes) { bad(`Файл завеликий: можна до ${LIMIT.bytes / 1024} КБ. Лиши тільки поля зі зразка.`); return no(); }
  let d; try { d = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (e) { bad(`Файл не читається. ${slip(text, e.message)} Порівняй зі зразком.`); return no(); }
  if (/[<>]/.test(text)) { bad('У файлі є знаки < або >. Прибери їх: теги й код тут не потрібні.'); return no(); }
  if (!isMap(d)) { bad('Файл має починатися з { і закінчуватися на }, як у зразку.'); return no(); }
  const only = (o, keys, where) => { for (const k of Object.keys(o)) if (!keys.includes(k)) bad(`${where}: невідоме поле ${show(k)}. Можна: ${or(keys)}.`); };
  only(d, ['name', 'place', 'marks', 'source'], 'Файл');

  // назва
  const name = {}; if (!isMap(d.name) || typeof d.name.uk !== 'string' || !plain(d.name.uk)) bad('Немає української назви. Додай: "name": { "uk": "Назва" }.');
  else {
    only(d.name, ['uk', 'en', 'de'], 'Назва'); name.uk = plain(d.name.uk);
    if (/[A-Za-z]/.test(name.uk) && /[а-яіїєґ]/i.test(name.uk)) bad(`У назві ${show(name.uk)} є латинські літери, схожі на українські (часто i, o, a, e). Набери назву українською розкладкою.`);
    else if (!NAME.test(name.uk)) bad(`Назва ${show(name.uk)} має бути українською: перша літера велика, далі малі, без цифр і знаків.`);
    for (const l of ['en', 'de']) { const v = d.name[l]; if (v === undefined) name[l] = NAME.test(name.uk) ? latin(name.uk) : ''; else if (typeof v !== 'string' || !LATIN.test(name[l] = plain(v))) bad(`Назва "${l}" має бути латиницею. Не знаєш, як писати, – прибери "${l}", гра напише сама.`); }
    const long = ['uk', 'en', 'de'].find(l => name[l]?.length > LIMIT.name); if (long) bad(d.name[long] === undefined ? `Латиницею назва виходить задовга для дорожнього знака: ${show(name[long])}. Візьми коротшу або сам напиши "en" і "de" – до ${LIMIT.name} знаків.` : `Назва "${long}" задовга для дорожнього знака: можна до ${LIMIT.name} знаків, а є ${name[long].length}.`);
  }
  // місце й джерело
  const place = has(PLACES, String(d.place)) && Number.isInteger(d.place) ? d.place : null, half = PLACES[place ?? 1].half; if (!place) bad(`"place" – номер вільного місця без лапок: ${Object.keys(PLACES).join(', ')}. Зараз ${show(d.place)}.`);
  if (typeof d.source !== 'string' || !d.source.trim()) bad('Немає "source": напиши, звідки знаєш про ці прикмети (посилання або назва книжки), чи "вигадане містечко".'); else if (d.source.length > 300) bad('"source" задовге: можна до 300 знаків.');

  // прикмети
  const marks = []; if (!Array.isArray(d.marks) || !d.marks.length) bad(`Немає прикмет. Додай у "marks" хоча б одну: ${or(Object.keys(MARKS))}.`);
  else if (d.marks.length > LIMIT.marks) bad(`Забагато прикмет: ${d.marks.length}, можна до ${LIMIT.marks}. Лиши ті, за якими містечко впізнають.`);
  else d.marks.forEach((m, i) => {
    const was = errors.length, who = `Прикмета ${i + 1}`; if (!isMap(m) || typeof m.kind !== 'string' || !has(MARKS, m.kind)) return bad(`${who}: "kind" має бути одним із: ${or(Object.keys(MARKS))}. Зараз ${show(isMap(m) ? m.kind : m)}.`);
    const K = MARKS[m.kind], me = `${who} (${K.uk})`; only(m, ['kind', 'before', 'after', 'side', ...(K.list ? ['list'] : [])], me);
    const s = has(m, 'before') === has(m, 'after') ? NaN : has(m, 'before') ? -m.before : m.after; if (typeof (m.before ?? m.after) !== 'number' || !Number.isFinite(s) || (m.before ?? m.after) < 0) bad(`${me}: напиши одне з двох – "before": 70 (за 70 м до середини) або "after": 40 (через 40 м після неї).`);
    if (m.side !== 'right' && m.side !== 'left') bad(`${me}: "side" має бути "right" (праворуч) або "left" (ліворуч). Зараз ${show(m.side)}.`);
    let list; if (K.list) {
      const [key, can] = K.list; if (!Array.isArray(m.list) || !m.list.length || m.list.length > LIMIT.list) return bad(`${me}: у "list" має бути від 1 до ${LIMIT.list} записів.`);
      list = m.list.map((t, k) => {
        const it = `${me}, запис ${k + 1}`; if (!isMap(t)) { bad(`${it}: має бути в дужках { }, як у зразку.`); return null; } only(t, [key, 'sign'], it);
        if (!can.includes(t[key])) bad(`${it}: "${key}" має бути одним із: ${or(can)}. Зараз ${show(t[key])}.`);
        if (t.sign === undefined) return t; const sign = typeof t.sign === 'string' ? plain(t.sign) : '';
        if (!SIGN.test(sign) || sign.length > LIMIT.sign) bad(`${it}: вивіска ${show(t.sign)} не підходить. Одне слово великими українськими літерами, до ${LIMIT.sign}: "ХЛІБ", "КНИГИ". Без назв справжніх закладів.`); return { ...t, sign };
      });
    }
    if (errors.length > was) return; const q = { kind: m.kind, s, side: m.side, list, i }, w = wide(q); if (Math.abs(s) + w / 2 > half) return bad(`${me} виходить за край містечка: від середини можна не далі ніж ${Math.floor(half - w / 2)} м.`);
    for (const o of marks) if (o.side === q.side) { const need = Math.ceil((wide(o) + w) / 2 + LIMIT.gap), is = Math.abs(o.s - s); if (is < need) bad(`${me} налазить на прикмету ${o.i + 1} (${MARKS[o.kind].uk}). Між їхніми серединами треба щонайменше ${need} м, а є ${Math.round(is)}. Розсунь їх або перенеси одну на інший бік.`); }
    marks.push(q);
  });
  return errors.length ? no() : { town: { name, place, marks }, errors };
}

/** Усі файли { шлях: текст } → { towns: [{ file, name, place, marks }], problems: [{ file, text }] }. На одному місці – одне містечко, перше за назвою теки; taken – назви, які на карті вже є */
export function readAll(files, taken = []) {
  const towns = [], problems = [], good = [], names = new Map(taken.map(n => [n.toLowerCase(), 'на карті гри']));
  for (const file of Object.keys(files).sort()) { const { town, errors } = readTown(String(files[file])); for (const text of errors) problems.push({ file, text }); if (town) good.push({ file, town }); }
  const free = Object.keys(PLACES).filter(p => !good.some(g => g.town.place === +p));
  for (const { file, town } of good) {
    const busy = towns.find(t => t.place === town.place), key = town.name.uk.toLowerCase(); let ok = true;
    if (busy) { ok = false; problems.push({ file, text: `На місці № ${town.place} два містечка: «${busy.name.uk}» (${busy.file}) і «${town.name.uk}». Новому потрібне інше: ${free.length ? `вільне № ${free.join(' або № ')}.` : 'зараз вільних немає, напиши викладачеві.'}` }); }
    if (names.has(key)) { ok = false; problems.push({ file, text: `Назва «${town.name.uk}» вже є: ${names.get(key)}. Новому містечку потрібна інша.` }); }
    if (ok) { towns.push({ file, ...town }); names.set(key, file); }
  }
  return { towns, problems };
}

/** Точка осі за d метрів від near уздовж кільця. Рушій потім сам стає на найближчий пікет, тож ламаної за вузлами карти досить */
function along(map, near, d) {
  const P = map.sites.filter(s => s.at).flatMap(s => [s.at, ...s.via]), n = P.length, L = i => Math.hypot(P[(i + 1) % n][0] - P[i][0], P[(i + 1) % n][1] - P[i][1]); let best = 1e9, i = 0, u = 0;
  for (let k = 0; k < n; k++) { const [a, b] = P[k], [p, q] = P[(k + 1) % n], l = L(k) || 1, t = Math.max(0, Math.min(1, ((near[0] - a) * (p - a) + (near[1] - b) * (q - b)) / l / l)), r = Math.hypot(a + (p - a) * t - near[0], b + (q - b) * t - near[1]); if (r < best) { best = r; i = k; u = t * l; } }
  u += d; while (u < 0) { i = (i + n - 1) % n; u += L(i); } while (u > L(i)) { u -= L(i); i = (i + 1) % n; }
  const [a, b] = P[i], [p, q] = P[(i + 1) % n], t = u / (L(i) || 1); return [a + (p - a) * t, b + (q - b) * t];
}

/** Містечко студента → рядок villages (поля – як у regions/east.js). guest – шлях файла: за ним towns.js знає, що помилку в прикметі треба пропустити, а не зупиняти світ */
export function toVillage(map, { file, name, place, marks }) {
  const { near, half } = PLACES[place];
  return { near, half, name, guest: file, marks: marks.map(m => ({ kind: m.kind, near: along(map, near, m.s), lat: MARKS[m.kind].lat * (m.side === 'right' ? 1 : -1),
    ...(m.kind === 'shops' && { list: m.list.map(t => ({ look: t.look, w: MARKS.shops.each, sign: t.sign })) }), ...(m.kind === 'stalls' && { list: m.list.map(t => [t.goods, TINT[t.goods], t.sign]) }) })) };
}

/** Карта регіону з містечками студентів. Сама карта не змінюється; без файлів повертаємо її ж */
export function withTowns(map, files = FILES, warn = t => console.warn(t)) {
  if (!Object.keys(files).length) return map;
  try {
    const { towns, problems } = readAll(files, map.villages.map(v => v.name.uk)); for (const p of problems) warn(`Містечко пропущено, ${p.file}: ${p.text}`);
    const mine = towns.filter(t => PLACES[t.place].region === map.id); return mine.length ? { ...map, villages: [...map.villages, ...mine.map(t => toVillage(map, t))] } : map;
  } catch (e) { warn(`Містечка студентів пропущено: ${e.message}`); return map; }
}
