// Кінотеатр: список фільмів, афіша на день, «Обране», розбір посилань, запитання після сеансу. Чиста логіка, без DOM.
// save.films = { seen: [id], fav: [id], own: [{ id, title }], asked: [id] }. Перша відповідь у films.json – правильна, гра перемішує.
export const SHOWS = 5, BONUS = 400, MAX_OWN = 30;
const LANG = ['uk', 'en', 'de'], ID = /^[\w-]{11}$/, text = (s, n = 220) => (typeof s === 'string' && s.trim() ? s.trim().slice(0, n) : null);
const tri = (o, n) => { const uk = text(o?.uk, n); return uk ? Object.fromEntries(LANG.map(k => [k, text(o[k], n) ?? uk])) : null; };
export const newFilms = () => ({ seen: [], fav: [], own: [], asked: [] });
export const filmsOf = save => (save.films = { ...newFilms(), ...save.films });

/** Список із файла чи мережі: зіпсовані записи пропускаємо. null – файл непридатний, беремо вшиту копію */
export function readFilms(data) {
  if (data?.v !== 1 || !Array.isArray(data.films)) return null; const ids = new Set(), out = [];
  for (const f of data.films.slice(0, 200)) {
    if (!ID.test(f?.id ?? '') || ids.has(f.id)) continue; const title = text(f.title, 120), process = text(f.process, 24); if (!title || !process) continue; ids.add(f.id);
    const q = tri(f.ask?.q), a = Array.isArray(f.ask?.a) ? f.ask.a.map(x => tri(x, 140)) : [], ask = q && a.length === 3 && a.every(Boolean) ? { q, a } : null;   // новий ролик може ще не мати запитання
    out.push({ id: f.id, title, by: text(f.by, 60) ?? '', min: Number.isFinite(f.min) ? f.min : null, process, date: text(f.date, 10) ?? '', about: tri(f.about), ask });
  }
  return out.length ? out : null;
}
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
/** Номер дня за місцевим часом: афіша міняється опівночі */
export const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Афіша: до SHOWS фільмів, спершу не переглянуті на початок дня, процеси не повторюються. Той самий день – та сама афіша */
export function programme(films, day, seen = [], n = SHOWS) {
  const order = films.map(f => ({ f, k: (seen.includes(f.id) ? 1 : 0) + hash(day + f.id) })).sort((a, b) => a.k - b.k).map(x => x.f), out = [], used = new Set();
  for (const f of order) if (out.length < n && !used.has(f.process)) { used.add(f.process); out.push(f); } return out;
}
/** Номер ролика з посилання YouTube: watch, youtu.be, shorts, embed, live. Інше – null */
export function parseLink(s) {
  let u; try { u = new URL(/^https?:\/\//i.test(String(s).trim()) ? String(s).trim() : 'https://' + String(s).trim()); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, ''), p = u.pathname.split('/').filter(Boolean); let id = null;
  if (host === 'youtu.be') id = p[0]; else if (host === 'youtube.com' || host === 'youtube-nocookie.com') id = p[0] === 'watch' ? u.searchParams.get('v') : ['shorts', 'embed', 'live'].includes(p[0]) ? p[1] : null;
  return ID.test(id ?? '') ? id : null;
}
export const playerUrl = (id, lang = 'uk') => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&hl=${lang}`;
export const watchUrl = id => `https://www.youtube.com/watch?v=${id}`;

/** Зірочка: додати чи прибрати. Повертає, чи фільм тепер в «Обраному» */
export function toggleFav(save, id) { const s = filmsOf(save), on = !s.fav.includes(id); s.fav = on ? [...s.fav, id] : s.fav.filter(q => q !== id); if (!on) s.own = s.own.filter(o => o.id !== id); return on; }
/** Своє посилання на полицю: 'ok' | 'bad' – не YouTube | 'have' – уже є | 'full' */
export function addOwn(save, link, title, films = []) {
  const s = filmsOf(save), id = parseLink(link); if (!id) return 'bad'; if (s.fav.includes(id)) return 'have'; if (!films.some(f => f.id === id)) { if (s.own.length >= MAX_OWN) return 'full'; s.own = [...s.own, { id, title: text(title, 80) ?? '' }]; } s.fav = [...s.fav, id]; return 'ok';
}
/** Полиця: фільми зі списку й свої, у порядку додавання. Фільм, що зник зі списку, лишається доступним за номером */
export const shelf = (save, films) => { const s = filmsOf(save); return s.fav.map(id => films.find(f => f.id === id) ?? { id, own: true, title: s.own.find(o => o.id === id)?.title ?? '', by: '', min: null, process: null, about: null, ask: null }); };

/** Запитання після сеансу, раз на фільм: { q, a: [{ text, right }] } або null */
export function question(save, film) { if (!film?.ask || filmsOf(save).asked.includes(film.id)) return null; return { q: film.ask.q, a: film.ask.a.map((t, i) => ({ text: t, right: i === 0 })).sort((x, y) => hash(film.id + x.text.uk) - hash(film.id + y.text.uk)) }; }
/** Сеанс закінчено (або закрито): фільм переглянуто */
export function watched(save, id) { const s = filmsOf(save); if (!s.seen.includes(id)) s.seen = [...s.seen, id]; }
/** Відповідь: запитання закрито назавжди, бонус лише за правильну. Штрафів немає */
export function answer(save, film, right) { const s = filmsOf(save); if (s.asked.includes(film.id)) return 0; s.asked = [...s.asked, film.id]; const sum = right ? BONUS : 0; save.money += sum; return sum; }
