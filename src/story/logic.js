// Вибір реплік сюжету: чиста логіка, без DOM і THREE. Тексти – script.js, правила – docs/review/story/script.md.
// save.story = { seen: [id сказаних реплік], bag: [id ще не сказаних побутових], last, day: зерно рейсу, у якому побутова вже була, no: скільки разів партію не прийнято,
// rides: скільки було поїздок, trip: зерно останньої, road: { id дорожньої репліки: номер поїздки, коли вона звучала }, live: зерно поїздки, у якій уже була репліка про розворот чи яму, herd: те саме про череду,
// sit: { n – скільки дорожніх ситуацій траплялося, said – на якій з них Оля озивалася востаннє, key – остання }, jam – зерно поїздки, у якій уже була репліка в черзі біля робіт }
import { ROAD, STOPS, HOOKS, DAILY, REJECTED, STORY, SECOND, DRAWING, TOUR, TOWNS, LIVE, CLASS, KYIV, ERRANDS } from './script.js';
import east from '../world/regions/east.js';
import kyiv from '../world/regions/kyiv.js';
import { ORDERS } from '../core/orders.js';
import { missing } from '../core/knowledge.js';
import { holeGroups } from '../world/holes.js';

export const GAP = 75, MAX_STAGE = 5, HILL = { x: -1546, z: -2469 };   // с між репліками; станів вітряка; пагорб на М-03 (пікет 13042, 123 м ліворуч)
export const RARE = 3;   // про дорожню ситуацію – не частіше ніж на кожній третій
export const newStory = () => ({ seen: [], bag: [], last: null, day: null, no: 0, rides: 0, trip: null, road: {}, live: null, herd: null, sit: { n: 0, said: 1 - RARE, key: null }, jam: null });
/** Стан сюжету в збереженні: старе збереження його не має. Об'єкт завжди той самий: рація тримає на нього посилання й пише прямо в збереження */
export const storyOf = save => { const s = (save.story ??= {}); for (const [k, v] of Object.entries(newStory())) s[k] ??= v; return s; };
const doneCount = done => STORY.filter(id => done.includes(id)).length;
/** Номер епізоду для рейсу: скільки різних замовлень здано + 1; друга історія – 6, 7, 8, лише по черзі й після першої. 0 – повторне замовлення, узяте завчасно чи поїздка без вантажу */
export function episodeOf(orderId, done) {
  if (done.includes(orderId)) return 0; const k = SECOND.indexOf(orderId); if (k < 0) return STORY.includes(orderId) ? doneCount(done) + 1 : 0;
  return doneCount(done) === STORY.length && SECOND.slice(0, k).every(id => done.includes(id)) ? STORY.length + 1 + k : 0;
}
/** Берег у Світловодську: 0 – нічого, 1 – пірс і човен під брезентом, 2 – човен синій, 3 – щогла, вітрило, стіл. Пірс видно вже на під'їзді в шостому рейсі, а вітрило й стіл – лише коли здано восьмий: фінал не розкриваємо раніше */
export const shoreOf = (done, trip = null) => (trip?.stage === 'toCustomer' && trip.ep === 6 ? 1 : SECOND.filter(id => done.includes(id)).length);
export const stageOf = done => Math.min(MAX_STAGE, doneCount(done));
export const townOf = siteId => (siteId ?? '').split('_')[0];
/** Сліди сюжету у світі й кабіні: лише з того, що здано, тож вимкнена рація на них не впливає */
export function traces(save, trip = null) {
  const d = save.done, n = stageOf(d);
  return { mill: n, mug: d.includes('washer45') || !!save.story?.seen?.includes('1.8'), cord: d.includes('winch40x'), rack: d.includes('gear40x'), drawing: n >= 4, table: n >= 5 || (trip?.ep === 5 && trip.stage === 'toCustomer'), paper: d.includes(SECOND[0]), arm: d.includes(SECOND[1]) ? 1 : 0, boat: shoreOf(d, trip) };   // arm – рука у воротах цеху мехатроніки: 0 – ще немає, 1 – зібрана, стоїть і киває
}
const fits = (l, c) => (l.ep === undefined || l.ep === c.ep) && (l.order === undefined || l.order === c.order) && c.ep >= (l.min ?? 1) && c.ep <= (l.max ?? 99) && (l.to === undefined || l.to === c.to);
/** Чи приймуть партію: те саме правило, що в settle() */
export const passes = r => !r || (!r.scrap && r.quality >= 50);

/** Частка шляху для ділянок без прив'язки до місця. calm – посеред тиші: від кузні до пагорба далеко, а з Полтави він одразу, тож дорогою до Харкова вона в другій половині */
const span = (slot, to) => ({ early: [0, 0.32], late: [0.52, 0.76], calm: to === 'kharkiv' ? [0.55, 0.76] : [0.3, 0.5] })[slot];
/** Репліки перегону з ділянками. then – другий перегін: якщо перший закороткий для рації або його не було (після перерви чи з іншої карти рейс починається вже з металом), репліка прозвучить там. ok: false – партія не вдалася, тож про здачу мовчимо до наступної спроби. Дві на одну ділянку: про пагорб лишається, про метал іде на вільну */
export function planLeg(leg, c) {
  const list = [...ROAD, ...KYIV.ride].filter(l => (l.leg === leg || l.then === leg) && fits(l, c) && !c.seen.includes(l.id) && (c.ok !== false || l.slot === 'hill')).sort((a, b) => (b.ep !== undefined) - (a.ep !== undefined)), out = [], busy = new Set();
  const spare = { early: list.some(l => l.leg !== leg) ? ['calm', 'late'] : ['late'], late: ['early'] };   // чужа репліка з пропущеного перегону стає першою, своя рання – посередині: інакше третя, про сюжет, загубилася б
  for (const line of list) {
    const slot = [line.slot, ...(spare[line.slot] ?? [])].find(q => !busy.has(q));
    if (slot) { busy.add(slot); out.push({ line, slot }); }
  }
  return out;
}
/** Гачок другої історії: наступне замовлення по черзі, якщо воно вже є в грі */
const nextHook = (save, ep) => { const id = SECOND[ep - STORY.length], h = HOOKS[id], o = ORDERS.find(q => q.id === id); return h && o ? { id: 'hook:' + id, who: h.who, radio: h.radio, text: h.study && missing(o.ops, save) ? h.study : h.ready } : null; };
/** Перше ще не здане замовлення після цього рейсу */
export function hookFor(save, orderId) {
  const id = STORY.find(q => q !== orderId && !save.done.includes(q)); if (!id) return null;
  const h = HOOKS[id], o = ORDERS.find(q => q.id === id); if (!h) return null;   // першим здали не washer45: кликати на нього нема чим
  return { id: 'hook:' + id, text: h.study && o && missing(o.ops, save) ? h.study : h.ready };
}
/** Репліки зупинки, не більше чотирьох. at: before | after | handover; c: { ep, order, to, accepted } */
export function stopLines(at, c, save) {
  const st = storyOf(save), host = c.to === 'kharkiv' ? 'hnat' : 'taras';
  if (at === 'handover' && c.accepted === false) { const list = REJECTED[c.to] ?? REJECTED.poltava; return [list[st.no % list.length]]; }
  if (!c.ep) return [...KYIV.ride, ...ERRANDS].filter(l => l.at === at && fits(l, c) && !st.seen.includes(l.id));   // рейс до Києва й побічні замовлення – не епізоди, але свої слова на здачі в них є
  const fresh = STOPS.filter(l => l.at === at && fits(l, c)); if (at !== 'handover') return fresh.filter(l => !st.seen.includes(l.id)).slice(0, 4);
  const metal = fresh.filter(l => l.order && (c.ep < 4 || l.key)), hill = fresh.filter(l => l.ep), hook = c.ep < 4 ? hookFor(save, c.order) : c.ep >= STORY.length ? nextHook(save, c.ep) : null;   // п'ята партія кличе вже до другої історії
  return [...metal, ...hill, ...(hook ? [{ ...hook, who: hook.who ?? host }] : [])].slice(0, 4);
}
/** Що написано на кресленні: чи є вже кожна частина. Поточне замовлення вважаємо зданим */
export function drawingParts(save, orderId) {
  return DRAWING.parts.map(p => { const o = ORDERS.find(q => q.id === p.order), have = p.order === orderId || save.done.includes(p.order); return { text: p.text, state: have ? 'done' : o && missing(o.ops, save) ? 'study' : 'todo' }; });
}
/** Чи ми біля перехрестя або кола: рядок має зникнути раніше, ніж доведеться дивитися на дорогу. HOLD – найдовший рядок, с; ROOM – м до центра вузла, де вже тихо, і після нього теж. at: { x, z, heading, speed } */
export const HOLD = 8, ROOM = 45;
export const nearHub = (net, at) => (net?.junctions ?? []).some(q => { const dx = q.x - at.x, dz = q.z - at.z, ahead = -(dx * Math.sin(at.heading) + dz * Math.cos(at.heading)) > 0; return Math.hypot(dx, dz) < ROOM + (ahead ? Math.max(10, Math.abs(at.speed ?? 0)) * HOLD : 0); });
/** Чи краще зараз помовчати. s: { note – на екрані вже є інший напис або машина у дворі, lateral – праворуч від осі за ходом, м; hub – перехрестя чи коло поруч } */
export const busy = s => !!s.note || !!s.hub || s.lateral < 0.4;

const draw = (st, count, rnd) => {
  const ok = DAILY.filter(l => (l.from ?? 0) <= count); let left = st.bag.filter(id => ok.some(l => l.id === id)); if (!left.length) left = ok.map(l => l.id).filter(id => id !== st.last);
  const id = left[Math.min(left.length - 1, Math.floor(rnd() * left.length))]; st.bag = left.filter(q => q !== id); st.last = id; return ok.find(l => l.id === id);
};
/** Вільна їзда й містечка: метрів між репліками; скільки поїздок та сама репліка мовчить; за скільки метрів до сюжетної мовчать решта; FAR – метрів між репліками в рейсі Києвом; у вільній їзді мить на дорозі – не ближче ніж за SOON до попередньої репліки */
export const FAR = 2000, REST = 3000, AGAIN = 5, CLEAR = 1500, SOON = 1000;
/** Де стоять містечка: крізь які їде траса – з половиною довжини, решта – вказівники на них */
export const SPOTS = TOWNS.map(line => { const v = east.villages.find(q => q.name.uk === line.town), p = v ?? east.sides.find(q => q.to?.uk === line.town); return p && { line, x: p.near[0], z: p.near[1], half: v?.half ?? 0 }; }).filter(Boolean);
const newRide = (st, seed) => { if (st.trip !== seed) { st.trip = seed; st.rides++; } }, fresh = (st, id) => !(st.rides - st.road[id] < AGAIN), knowsNina = (st, save) => doneCount(save.done) >= 3 || st.seen.includes('3.2');
/** Містечко попереду, до в'їзду чи вказівника 250–700 м. Рейс, який закінчиться раніше (left), його не згадує */
const townAhead = (st, save, c) => SPOTS.find(t => { const dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, dz) - t.half; return d > 250 && d < Math.min(700, c.left ?? 700) && -(dx * Math.sin(c.heading) + dz * Math.cos(c.heading)) > 0.4 * (d + t.half) && fresh(st, t.line.id) && (t.line.who !== 'nina' || knowsNina(st, save)); })?.line;
/** Місця Києва – з даних карти (regions/kyiv.js). at: { x, z, heading } → чи про місце можна говорити просто зараз */
const KY = id => kyiv.places.find(p => p.id === id).at, toward = ([x, z], c) => { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || 1; return { d, cos: -(dx * Math.sin(c.heading) + dz * Math.cos(c.heading)) / d, side: dx * Math.cos(c.heading) - dz * Math.sin(c.heading) > 0 ? 'right' : 'left' }; };
const beside = ({ from: [a, b], to: [c, d] }, p) => { const x = c - a, z = d - b, t = Math.max(0, Math.min(1, ((p.x - a) * x + (p.z - b) * z) / (x * x + z * z))); return Math.hypot(p.x - a - t * x, p.z - b - t * z); }, water = c => c.z - kyiv.river.z(c.x) - kyiv.river.half(c.x);   // water – м від урізу правого берега
/** Де місце справді видно з кабіни (звірено знімками 29.12.2026): ванти – з 310 м, доти їх закривають дерева проспекту; Лавру – на повороті за Південним мостом, поки вона прямо попереду: далі її закриває сама панель рації, а потім схил */
const PLACE = {
  pines: c => kyiv.pines.some(p => Math.hypot(p.near[0] - c.x, p.near[1] - c.z) < 190), towers: c => kyiv.avenues.some(a => beside(a, c) < 60),
  south: c => { const q = toward(KY('kyiv_south'), c); return q.d > 130 && q.d < 310 && q.cos > 0.9; }, lavra: c => { const q = toward(KY('kyiv_lavra'), c); return water(c) > 0 && q.d > 590 && q.d < 650 && q.cos > 0.8; }, bank: c => water(c) > 0 && water(c) < 110 && c.x < 700 && c.x > -900
};
/** Дорожня репліка Києва: та, що мовчала найдовше, або null */
const kyivNow = (st, save, c) => { if (c.region !== 'kyiv') return null; const line = KYIV.road.filter(l => PLACE[l.at](c) && fresh(st, l.id) && (l.who !== 'nina' || knowsNina(st, save))).sort((a, b) => (st.road[a.id] ?? 0) - (st.road[b.id] ?? 0))[0]; return line ? { line, side: toward(KY('kyiv_lavra'), c).side } : null; };
/** Перед знаком «КИЇВ» */
const atSign = c => { if (c.region !== 'kyiv') return false; const q = toward(KY('kyiv_sign'), c); return q.d > 110 && q.d < 215 && q.cos > 0.6; };   // раніше літер ще не видно за лісом і вигином
/** Чи ми на ділянці біля міста. ahead(назва) → { d – метрів до середини міста за ходом, half } або null, якщо на цій карті його немає; early – за скільки метрів до ділянки вважати, що вона вже скоро */
const BY_TOWN = {
  entry: ['Кременчук', (near, far, early) => near < 900 + early && near > 100], avenue: ['Кременчук', (near, far, early) => near < early && far > 0],   // near – до ближнього краю міста, far – до дальнього
  shore: ['Кременчук', (near, far, early) => far < early && far > -1500], pier: ['Білецьківка', (near, far, early) => far < early && far > -700]   // shore – ще й лише там, де воду видно (sea)
};
function atTown(slot, ahead, early = 0) { const [town, ok] = BY_TOWN[slot], t = ahead?.(town); return !!t && ok(t.d - t.half, t.d + t.half, early); }
/** Що довкола на трасі: (world, { x, z, heading }, world.nearestRoad(x, z), herd.gate) → { home, ahead, sea, herd, holes } для рації. Чого світ не знає, того немає */
export function createAround() {
  let net = null, groups = [];
  return (w, at, road, gate) => {
    const n = w?.network, s = road?.dist < 9 ? road.s : undefined, home = !n?.towns || n.towns.some(t => t.name.uk === 'Валки'); if (!n?.length || !Number.isFinite(s)) return { home };
    if (net !== n) { net = n; groups = holeGroups(n.holes ?? []).filter(g => g.holes.length > 1); }
    const way = Math.cos(at.heading - road.heading) < 0 ? -1 : 1, to = q => { const d = (((q - s) * way) % n.length + n.length) % n.length; return d > n.length / 2 ? d - n.length : d; };   // метрів уперед за ходом
    const next = groups.filter(g => g.dir === way).map(g => to(way > 0 ? g.s0 : g.s1)).filter(d => d > 0), shore = w.roads?.rivers?.shore ?? (() => Infinity), [right, left] = [1, -1].map(k => shore(at.x + Math.cos(at.heading) * 300 * k, at.z - Math.sin(at.heading) * 300 * k)), open = shore(at.x, at.z) < 200 && shore(at.x - Math.sin(at.heading) * 100, at.z - Math.cos(at.heading) * 100) < 60;   // за 160 м до води її видно на пів екрана, а за 500 м із дороги – ні: поле й серпанок
    return { home, holes: next.length ? Math.min(...next) : undefined, herd: gate?.on ? Math.abs(to(gate.s)) : undefined, sea: open ? (right < left ? 'right' : 'left') : null, ahead: name => { const t = n.towns?.find(q => q.name.uk === name); return t ? { d: to(t.s), half: t.half } : null; } };
  };
}
/** Дорожні ситуації (src/core/situations.js): за скільки метрів до місця про них говорити; туман – будь-коли, доки він є. c.situation = { id, d – метрів до неї за ходом } або null */
export const SITS = { fog: [-Infinity, Infinity], works: [150, 500], bump: [150, 500], wedding: [0, 400], fair: [150, 500] };
/** Миті на дорозі: череда перейняла шлях, щойно розвернулися, попереду ями, колесо в ямі, дорожня ситуація. Лічильники йдуть завжди, а pick() каже, чи є що сказати просто зараз */
export const WAIT = 3, NEAR = 60, CALM = 20;   // CALM – с тиші перед реплікою про череду: вона рідкісна, тож довгої паузи не чекає
function createMoments(st, save) {
  let stood = 0, stuck = 0, turn = Infinity, hit = Infinity, seed = null;
  const NOW = { herd: () => stood >= WAIT, turn: () => turn >= 3 && turn < 12, holes: c => c.holes >= 200 && c.holes <= 350 && c.speed > 14, hit: () => hit >= 2 && hit < 8 }, sees = (id, c) => c.situation?.id === id && (c.situation.d ?? 0) >= SITS[id][0] && (c.situation.d ?? 0) <= SITS[id][1];
  return {
    step(dt, c) {
      if (c.seed !== seed) { seed = c.seed; turn = hit = Infinity; }   // нова поїздка: колишній розворот уже ні до чого
      const key = c.situation ? `${c.seed}:${c.leg ?? ''}:${c.situation.id}` : null; if (key && key !== st.sit.key) st.sit = { ...st.sit, key, n: st.sit.n + 1 };
      stood = Number.isFinite(c.herd) && c.herd < NEAR && Math.abs(c.speed) < 1 ? stood + dt : 0;
      const w = c.situation?.id === 'works' ? c.situation.d ?? 0 : null; stuck = w !== null && w > -20 && w < 400 && Math.abs(c.speed) < 1 ? stuck + dt : 0;
      turn = c.turned ? 0 : turn + dt; hit = c.hole > 0 ? 0 : hit + dt;   // у гурті ям відлік починається з останньої
    },
    /** herd – лише про череду або лише про решту: лічать їх окремо, бо ями трапляються майже щоразу й забирали б у череди місце */
    pick(c, herd) {
      if (st[herd ? 'herd' : 'live'] === c.seed || (c.ep && c.ep < 3)) return null; const nina = knowsNina(st, save);
      return LIVE.filter(l => !SITS[l.when] && l.when !== 'jam' && (l.when === 'herd') === herd && NOW[l.when](c) && fresh(st, l.id) && (l.who !== 'nina' || nina)).sort((a, b) => (st.road[a.id] ?? 0) - (st.road[b.id] ?? 0))[0] ?? null;
    },
    /** Стоїмо в черзі біля робіт: одна заспокійлива репліка на поїздку, по колу; і в перших рейсах теж, бо саме там черга дивує */
    queue: c => (stuck < 5 || st.jam === c.seed ? null : LIVE.filter(l => l.when === 'jam').sort((a, b) => (st.road[a.id] ?? 0) - (st.road[b.id] ?? 0))[0]),
    /** Репліка про дорожню ситуацію: своя черга, бо ями забирали б у неї місце */
    sight: c => ((c.ep && c.ep < 3) || st.sit.n - st.sit.said < RARE ? null : LIVE.find(l => SITS[l.when] && sees(l.when, c) && fresh(st, l.id)) ?? null)
  };
}
/**
 * Рація. step(dt, c) → { line, side } або null; c: { leg, ep, order, to, ok, seed, left, speed, x, z, heading, quiet }.
 * left – до кінця ділянки в цьому регіоні: до місця або до виїзду в інший регіон; region – id регіону: з новим регіоном шлях лічимо спочатку.
 * Необов'язкові: home – false, якщо це не карта з вітряком; ahead(місто) – див. atTown; sea – з якого боку вода, доки її видно просто попереду, або null; herd – метрів до череди, що переходить; turned – щойно розвернулися; hole – сила щойно пропущеного удару або 0; holes – метрів до групи ям
 */
export function createRadio(save, { hill = HILL, rnd = Math.random } = {}) {
  const st = storyOf(save); let key = '', land, total = 0, since = GAP, past = null, plan = [], daily = false, side = 'left', odo = 0, spoke = -Infinity; const live = createMoments(st, save);
  // Ділянка hill – 340–140 м до вітряка: раніше його закривають хати Валок і дерева
  const inSlot = slot => {
    if (total < 1500 || now.left < 450 || total - now.left < 450) return false; if (BY_TOWN[slot]) return atTown(slot, now.ahead) && (slot !== 'shore' || !!now.sea); if (slot === 'sign') return atSign(now); const k = 1 - now.left / total;
    const part = span(slot, now.leg === 'toCustomer' ? now.to : ''); if (part) return k > part[0] && k < part[1];
    if (slot === 'hill') return past === null && dist > 140 && dist < 340; return past !== null && past > 900 && past < 1800;
  };
  /** Скоро ділянка сюжетної репліки: містечко мовчить, щоб не забрати в неї паузу */
  const soon = () => plan.some(({ line, slot }) => {
    if (st.seen.includes(line.id)) return false; if (BY_TOWN[slot]) return atTown(slot, now.ahead, CLEAR); if (slot === 'sign') return now.region === 'kyiv' && total - now.left < 1200; const m = total - now.left; if (slot === 'hill') return past === null && dist < 340 + CLEAR;
    if (slot === 'past') return past !== null && past < 1800 && (!line.after || st.seen.includes(line.after)); const [a, b] = span(slot, now.leg === 'toCustomer' ? now.to : ''); return m > Math.max(450, a * total) - CLEAR && m < b * total;
  });
  let now = null, dist = Infinity, back = null;
  const moment = (line, slot, c) => { back = { st: { road: st.road, [slot]: st[slot] }, since, daily, spoke }; st.road = { ...st.road, [line.id]: st.rides }; st[slot] = slot === 'sit' ? { ...st.sit, said: st.sit.n } : c.seed; since = 0; spoke = odo; return { line, side }; };
  return {
    /** Репліку перебив інший напис: вважати не сказаною, прозвучить пізніше, якщо ще доречна */
    undo() { if (!back) return; Object.assign(st, back.st); since = back.since; daily = back.daily; spoke = back.spoke; back = null; },
    step(dt, c) {
      now = c; live.step(dt, c); since += dt; odo += Math.abs(c.speed) * dt; newRide(st, c.seed); const k = `${c.seed}:${c.leg}:${c.order}`;
      if (k !== key) { if (c.leg !== 'toForge' || !key.startsWith(`${c.seed}:`)) spoke = -Infinity; key = k; total = 0; past = null; plan = planLeg(c.leg, { ...c, seen: st.seen }); daily = st.day !== c.seed && ((!c.ep && c.leg !== 'toMetal') || (c.leg === 'toForge' && !plan.length)); }
      if (c.region !== land) { land = c.region; total = 0; past = null; }
      if (!Number.isFinite(c.left)) return null; total = Math.max(total, c.left);
      const dx = hill.x - c.x, dz = hill.z - c.z, fx = -Math.sin(c.heading), fz = -Math.cos(c.heading); dist = c.home === false ? Infinity : Math.hypot(dx, dz);
      if (c.home === false) past = null; else if (dx * fx + dz * fz > 0) { past = null; side = dz * fx - dx * fz > 0 ? 'right' : 'left'; } else if (past !== null) past += Math.abs(c.speed) * dt; else if (dist < 300) past = 0;
      if (c.quiet) return null; const cows = since >= CALM && !soon() && live.pick(c, true); if (cows) return moment(cows, 'herd', c);
      const wait = since >= CALM && !soon() && live.queue(c); if (wait) return moment(wait, 'jam', c);
      const sight = since >= CALM && !soon() && live.sight(c); if (sight) return moment(sight, 'sit', c);
      if (since < GAP) return null;
      for (const p of plan) {
        if (st.seen.includes(p.line.id) || (p.line.away && c.region === 'kyiv') || !inSlot(p.slot) || (p.line.after && !st.seen.includes(p.line.after))) continue;
        back = { st: { seen: [...st.seen] }, since, daily, spoke }; st.seen.push(p.line.id); since = 0; spoke = odo; return { line: p.line, side: p.slot === 'shore' ? c.sea : side };
      }
      if (daily && c.region !== 'kyiv' && (inSlot('early') || inSlot('late'))) { back = { st: { bag: [...st.bag], last: st.last, day: st.day }, since, daily, spoke }; daily = false; st.day = c.seed; since = 0; spoke = odo; return { line: draw(st, doneCount(save.done), rnd), side }; }
      if (c.ep && c.ep < 3) return null;   // у перших двох рейсах і так багато нового: таблички місць, події, знайомство
      if (soon()) return null; const other = live.pick(c, false); if (other) return moment(other, 'live', c);
      const seen = odo - spoke >= FAR && kyivNow(st, save, c); if (seen) { back = { st: { road: st.road }, since, daily, spoke }; st.road = { ...st.road, [seen.line.id]: st.rides }; since = 0; spoke = odo; return seen; }
      const town = odo - spoke >= REST && !daily && c.home !== false && townAhead(st, save, c); if (!town) return null;
      back = { st: { road: st.road }, since, daily, spoke }; st.road = { ...st.road, [town.id]: st.rides }; since = 0; spoke = odo; return { line: town, side };
    }
  };
}
const MOMENT = {
  sunset: c => c.hours >= 18.25 && c.hours <= 19.25 && !c.wet && !c.snow && !c.town && c.nina, snow: c => c.snow && c.m >= 2000,
  start: c => c.m >= 1000 && c.m <= 2000, roll: c => c.m >= 5000
};
/** Рація у вільній їзді: рідко й лише про те, що видно. step(c) → { line } або null; c: { dt, seed, m – метрів від початку, hours, snow, wet, town, quiet, x, z, heading } і ті самі необов'язкові поля, що в рації */
export function createTour(save) {
  const st = storyOf(save), live = createMoments(st, save); let key = null, last = -Infinity, since = CALM, back = null;
  return {
    undo() { if (!back) return; Object.assign(st, back.st); last = back.last; since = CALM; back = null; },
    step(c) {
      if (c.seed !== key) { key = c.seed; newRide(st, c.seed); last = c.m > 500 ? c.m : -Infinity; back = null; }   // поїздку продовжено після перезапуску: спершу тиша
      live.step(c.dt ?? 0, c); since += c.dt ?? 0; if (c.quiet) return null;
      const cows = since >= CALM && live.pick(c, true), moment = cows || (c.m - last >= SOON && live.pick(c, false)), slot = cows ? 'herd' : 'live';
      if (moment) { back = { st: { road: st.road, [slot]: st[slot] }, last }; st.road = { ...st.road, [moment.id]: st.rides }; st[slot] = c.seed; last = c.m; since = 0; return { line: moment }; }
      if (c.m - last < REST) return null; const ky = kyivNow(st, save, c); if (ky) { back = { st: { road: st.road }, last }; st.road = { ...st.road, [ky.line.id]: st.rides }; last = c.m; since = 0; return ky; } const now = { ...c, nina: knowsNina(st, save) };
      const line = (Number.isFinite(c.x) && c.home !== false && townAhead(st, save, c)) || TOUR.filter(l => MOMENT[l.when](now) && fresh(st, l.id)).sort((a, b) => (st.road[a.id] ?? 0) - (st.road[b.id] ?? 0))[0]; if (!line) return null;
      back = { st: { road: st.road }, last }; st.road = { ...st.road, [line.id]: st.rides }; last = c.m; since = 0; return { line };
    }
  };
}
/** Рація дорогою на кафедру: чотири репліки на поїздку, рівно вздовж шляху. Кожна звучить раз; не встигла – прозвучить іншою поїздкою, поки курс не складено. step(c) → { line } або null; c: { seed, left – м до кафедри, quiet } */
export const KHPI = 'khpi_kmit';
export function createClass(save) {
  const st = storyOf(save); let key = null, total = 0, next = 0, back = null;
  return {
    undo() { if (!back) return; Object.assign(st, back.st); next = back.next; back = null; },
    step(c) {
      if (c.seed !== key) { key = c.seed; total = next = 0; back = null; }
      if (!Number.isFinite(c.left)) return null; total = Math.max(total, c.left); next ||= Math.max(600, 0.1 * total); const gone = total - c.left;
      if (c.quiet || gone < next || c.left < 700 || !doneCount(save.done)) return null;
      const job = STORY.find(id => !save.done.includes(id) && missing(ORDERS.find(o => o.id === id).ops, save)), line = CLASS.find(l => l.order === job && !st.seen.includes(l.id) && (l.who !== 'nina' || knowsNina(st, save))); if (!line) return null;
      back = { st: { seen: st.seen }, next }; st.seen = [...st.seen, line.id]; next = gone + Math.max(1200, 0.24 * total); return { line };
    }
  };
}
/** Скільки секунд рядок лишається на екрані */
export const holdTime = s => Math.min(HOLD, Math.max(4.5, 2.5 + 0.06 * [...s].length));
