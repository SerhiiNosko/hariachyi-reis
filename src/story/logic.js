// Вибір реплік сюжету: чиста логіка, без DOM і THREE. Тексти – script.js, правила – docs/review/story/script.md.
// save.story = { seen: [id сказаних реплік], bag: [id ще не сказаних побутових], last, day: зерно рейсу, у якому побутова вже була, no: скільки разів партію не прийнято,
// rides: скільки було поїздок, trip: зерно останньої, road: { id дорожньої репліки: номер поїздки, коли вона звучала } }
import { ROAD, STOPS, HOOKS, DAILY, REJECTED, STORY, DRAWING, TOUR, TOWNS } from './script.js';
import east from '../world/regions/east.js';
import { ORDERS } from '../core/orders.js';
import { missing } from '../core/knowledge.js';

export const GAP = 75, MAX_STAGE = 5, HILL = { x: -1546, z: -2469 };   // с між репліками; станів вітряка; пагорб на М-03 (пікет 12669, 87 м ліворуч)
export const newStory = () => ({ seen: [], bag: [], last: null, day: null, no: 0, rides: 0, trip: null, road: {} });
/** Стан сюжету в збереженні: старе збереження його не має. Об'єкт завжди той самий: рація тримає на нього посилання й пише прямо в збереження */
export const storyOf = save => { const s = (save.story ??= {}); for (const [k, v] of Object.entries(newStory())) s[k] ??= v; return s; };
const doneCount = done => STORY.filter(id => done.includes(id)).length;
/** Номер епізоду для рейсу: скільки різних замовлень здано + 1. 0 – повторне замовлення чи поїздка без вантажу */
export const episodeOf = (orderId, done) => (!STORY.includes(orderId) || done.includes(orderId) ? 0 : doneCount(done) + 1);
export const stageOf = done => Math.min(MAX_STAGE, doneCount(done));
export const townOf = siteId => (siteId ?? '').split('_')[0];
/** Сліди сюжету у світі й кабіні: лише з того, що здано, тож вимкнена рація на них не впливає */
export function traces(save, trip = null) {
  const d = save.done, n = stageOf(d);
  return { mill: n, mug: d.includes('washer45') || !!save.story?.seen?.includes('1.8'), cord: d.includes('winch40x'), rack: d.includes('gear40x'), drawing: n >= 4, table: n >= 5 || (trip?.ep === 5 && trip.stage === 'toCustomer') };
}
const fits = (l, c) => (l.ep === undefined || l.ep === c.ep) && (l.order === undefined || l.order === c.order) && c.ep >= (l.min ?? 1) && c.ep <= (l.max ?? 99) && (l.to === undefined || l.to === c.to);
/** Чи приймуть партію: те саме правило, що в settle() */
export const passes = r => !r || (!r.scrap && r.quality >= 50);

/** Репліки перегону з ділянками. ok: false – партія не вдалася, тож про здачу мовчимо до наступної спроби. Дві на одну ділянку: про пагорб лишається, про метал іде на вільну */
export function planLeg(leg, c) {
  const list = ROAD.filter(l => l.leg === leg && fits(l, c) && !c.seen.includes(l.id) && (c.ok !== false || l.slot === 'hill')).sort((a, b) => (b.ep !== undefined) - (a.ep !== undefined)), out = [], busy = new Set();
  for (const line of list) {
    const other = { early: 'late', late: 'early' }[line.slot], slot = !busy.has(line.slot) ? line.slot : other && !busy.has(other) ? other : null;
    if (slot) { busy.add(slot); out.push({ line, slot }); }
  }
  return out;
}
/** Перше ще не здане замовлення після цього рейсу */
export function hookFor(save, orderId) {
  const id = STORY.find(q => q !== orderId && !save.done.includes(q)); if (!id) return null;
  const h = HOOKS[id], o = ORDERS.find(q => q.id === id); return { id: 'hook:' + id, text: h.study && o && missing(o.ops, save) ? h.study : h.ready };
}
/** Репліки зупинки, не більше чотирьох. at: before | after | handover; c: { ep, order, to, accepted } */
export function stopLines(at, c, save) {
  const st = storyOf(save), host = c.to === 'kharkiv' ? 'hnat' : 'taras';
  if (at === 'handover' && c.accepted === false) { const list = REJECTED[c.to] ?? REJECTED.poltava; return [list[st.no % list.length]]; }
  if (!c.ep) return [];
  const fresh = STOPS.filter(l => l.at === at && fits(l, c)); if (at !== 'handover') return fresh.filter(l => !st.seen.includes(l.id)).slice(0, 4);
  const metal = fresh.filter(l => l.order && (c.ep < 4 || l.key)), hill = fresh.filter(l => l.ep), hook = c.ep < 4 ? hookFor(save, c.order) : null;
  return [...metal, ...hill, ...(hook ? [{ ...hook, who: host }] : [])].slice(0, 4);
}
/** Що написано на кресленні: чи є вже кожна частина. Поточне замовлення вважаємо зданим */
export function drawingParts(save, orderId) {
  return DRAWING.parts.map(p => { const o = ORDERS.find(q => q.id === p.order), have = p.order === orderId || save.done.includes(p.order); return { text: p.text, state: have ? 'done' : o && missing(o.ops, save) ? 'study' : 'todo' }; });
}
/** Чи краще зараз помовчати. s: { note – на екрані вже є інший напис або машина у дворі, lateral – праворуч від осі за ходом, м } */
export const busy = s => !!s.note || s.lateral < 0.4;

const draw = (st, count, rnd) => {
  const ok = DAILY.filter(l => (l.from ?? 0) <= count); let left = st.bag.filter(id => ok.some(l => l.id === id)); if (!left.length) left = ok.map(l => l.id).filter(id => id !== st.last);
  const id = left[Math.min(left.length - 1, Math.floor(rnd() * left.length))]; st.bag = left.filter(q => q !== id); st.last = id; return ok.find(l => l.id === id);
};
/** Вільна їзда й містечка: метрів між репліками; скільки поїздок та сама репліка мовчить; за скільки метрів до сюжетної мовчать решта */
export const REST = 3000, AGAIN = 5, CLEAR = 1500;
/** Де стоять містечка: крізь які їде траса – з половиною довжини, решта – вказівники на них */
export const SPOTS = TOWNS.map(line => { const v = east.villages.find(q => q.name.uk === line.town), p = v ?? east.sides.find(q => q.to?.uk === line.town); return p && { line, x: p.near[0], z: p.near[1], half: v?.half ?? 0 }; }).filter(Boolean);
const newRide = (st, seed) => { if (st.trip !== seed) { st.trip = seed; st.rides++; } }, fresh = (st, id) => !(st.rides - st.road[id] < AGAIN), knowsNina = (st, save) => doneCount(save.done) >= 3 || st.seen.includes('3.2');
/** Містечко попереду, до в'їзду чи вказівника 250–700 м */
const townAhead = (st, save, c) => SPOTS.find(t => { const dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, dz) - t.half; return d > 250 && d < 700 && -(dx * Math.sin(c.heading) + dz * Math.cos(c.heading)) > 0.4 * (d + t.half) && fresh(st, t.line.id) && (t.line.who !== 'nina' || knowsNina(st, save)); })?.line;
/** Рація. step(dt, c) → { line, side } або null; c: { leg, ep, order, to, ok, seed, left, speed, x, z, heading, quiet } */
export function createRadio(save, { hill = HILL, rnd = Math.random } = {}) {
  const st = storyOf(save); let key = '', total = 0, since = GAP, past = null, plan = [], daily = false, side = 'left', odo = 0, spoke = -Infinity;
  // Ділянка hill – 340–140 м до вітряка: раніше його закривають хати Валок і дерева
  const inSlot = slot => {
    if (total < 1500 || now.left < 450 || total - now.left < 450) return false; const k = 1 - now.left / total;
    if (slot === 'early') return k < 0.32; if (slot === 'late') return k > 0.52 && k < 0.76;
    if (slot === 'hill') return past === null && dist > 140 && dist < 340; return past !== null && past > 900 && past < 1800;
  };
  /** Скоро ділянка сюжетної репліки: містечко мовчить, щоб не забрати в неї паузу */
  const soon = () => plan.some(({ line, slot }) => {
    if (st.seen.includes(line.id)) return false; const m = total - now.left; if (slot === 'hill') return past === null && dist < 340 + CLEAR;
    if (slot === 'past') return past !== null && past < 1800 && (!line.after || st.seen.includes(line.after)); const [a, b] = slot === 'early' ? [450, 0.32 * total] : [0.52 * total, 0.76 * total]; return m > a - CLEAR && m < b;
  });
  let now = null, dist = Infinity, back = null;
  return {
    /** Репліку перебив інший напис: вважати не сказаною, прозвучить пізніше, якщо ще доречна */
    undo() { if (!back) return; Object.assign(st, back.st); since = back.since; daily = back.daily; spoke = back.spoke; back = null; },
    step(dt, c) {
      now = c; since += dt; odo += Math.abs(c.speed) * dt; newRide(st, c.seed); const k = `${c.seed}:${c.leg}:${c.order}`;
      if (k !== key) { if (c.leg !== 'toForge') spoke = -Infinity; key = k; total = 0; past = null; plan = planLeg(c.leg, { ...c, seen: st.seen }); daily = st.day !== c.seed && ((!c.ep && c.leg !== 'toMetal') || (c.leg === 'toForge' && !plan.length)); }
      if (!Number.isFinite(c.left)) return null; total = Math.max(total, c.left);
      const dx = hill.x - c.x, dz = hill.z - c.z, fx = -Math.sin(c.heading), fz = -Math.cos(c.heading); dist = Math.hypot(dx, dz);
      if (dx * fx + dz * fz > 0) { past = null; side = dz * fx - dx * fz > 0 ? 'right' : 'left'; } else if (past !== null) past += Math.abs(c.speed) * dt; else if (dist < 300) past = 0;
      if (c.quiet || since < GAP) return null;
      for (const p of plan) {
        if (st.seen.includes(p.line.id) || !inSlot(p.slot) || (p.line.after && !st.seen.includes(p.line.after))) continue;
        back = { st: { seen: [...st.seen] }, since, daily, spoke }; st.seen.push(p.line.id); since = 0; spoke = odo; return { line: p.line, side };
      }
      if (daily && (inSlot('early') || inSlot('late'))) { back = { st: { bag: [...st.bag], last: st.last, day: st.day }, since, daily, spoke }; daily = false; st.day = c.seed; since = 0; spoke = odo; return { line: draw(st, doneCount(save.done), rnd), side }; }
      if (c.ep && c.ep < 3) return null;   // у перших двох рейсах і так багато нового: таблички місць, події, знайомство
      const town = odo - spoke >= REST && !daily && !soon() && townAhead(st, save, c); if (!town) return null;
      back = { st: { road: st.road }, since, daily, spoke }; st.road = { ...st.road, [town.id]: st.rides }; since = 0; spoke = odo; return { line: town, side };
    }
  };
}
const MOMENT = {
  sunset: c => c.hours >= 18.25 && c.hours <= 19.25 && !c.wet && !c.snow && !c.town && c.nina, snow: c => c.snow && c.m >= 2000,
  start: c => c.m >= 1000 && c.m <= 2000, roll: c => c.m >= 5000
};
/** Рація у вільній їзді: рідко й лише про те, що видно. step(c) → { line } або null; c: { seed, m – метрів від початку, hours, snow, wet, town, quiet, x, z, heading } */
export function createTour(save) {
  const st = storyOf(save); let key = null, last = -Infinity, back = null;
  return {
    undo() { if (!back) return; st.road = back.road; last = back.last; back = null; },
    step(c) {
      if (c.seed !== key) { key = c.seed; newRide(st, c.seed); last = c.m > 500 ? c.m : -Infinity; back = null; }   // поїздку продовжено після перезапуску: спершу тиша
      if (c.quiet || c.m - last < REST) return null; const now = { ...c, nina: knowsNina(st, save) };
      const line = (Number.isFinite(c.x) && townAhead(st, save, c)) || TOUR.filter(l => MOMENT[l.when](now) && fresh(st, l.id)).sort((a, b) => (st.road[a.id] ?? 0) - (st.road[b.id] ?? 0))[0]; if (!line) return null;
      back = { road: st.road, last }; st.road = { ...st.road, [line.id]: st.rides }; last = c.m; return { line };
    }
  };
}
/** Скільки секунд рядок лишається на екрані */
export const holdTime = s => Math.min(8, Math.max(4.5, 2.5 + 0.06 * [...s].length));
