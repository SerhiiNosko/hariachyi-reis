// Стан гри та економіка. Без DOM — лише дані й правила.
import { BASE_MODULE, RESEARCH, BUILDINGS } from './content/base.js';
import { MATERIALS, COAL } from './sim/materials.js';
import { PROCESSES, PROCESS_CONTENT } from './processes/index.js';
import { PLOTS } from './world/world.js';
import { storage } from './storage.js';
import { RIVALS, newRivals, rivalBid, rivalDay } from './rivals.js';
import { COUNCIL } from './content/council.js';
import { SUPPLIERS, FORMS, formFor, metalPerUnit, take, pickActual, unitPrice } from './supply.js';

export const DAY_SEC = 90;            // реальних секунд на ігрову добу при 1×
export const TRAVEL_DAYS = 0.3;       // доставка підводою
export const RIVALS_FROM_DAY = 3;     // перші дні — без конкурентів (навчання)
export const BID_LEVELS = [0.85, 0.95, 1.0, 1.1];
const MOD_KEY = 'sloboda.modules.v1';
export const LAB_COST = 60;           // хіманаліз партії в лабораторії, ₴
/** Стартовий склад: пруток Ст3 із сертифікатом — щоб перша поковка не чекала підводи */
const startLots = () => [{ uid: 'L0', mat: 'st3', actual: 'st3', form: 'bar', kg: 300, price: 20, supplier: 'kombinat', cert: true, verified: true }];

export function newState() {
  return {
    v: 3, day: 1, dayFrac: 0.38, money: 1500, coal: 150, rep: 10, know: 0, speed: 1,
    plots: PLOTS.map((_, i) => (i === 0 ? 'hall' : i === 1 ? 'store' : i === 2 ? 'forge' : null)),
    researched: [], quizDone: [], tips: {},
    available: [], active: [], shipments: [], piles: {}, uid: 1, lots: startLots(),
    rivals: newRivals(), debtDays: 0, over: false, won: false, council: [],
    stats: { done: 0, earned: 0, trials: 0, scrapTrials: 0, lost: 0, won: 0 },
    log: []
  };
}

/** Міграція збережень старих версій */
function migrate(s) {
  if (!s) return null;
  if (s.v === 1) {
    Object.assign(s, { v: 2, shipments: [], piles: {}, rivals: newRivals(), debtDays: 0, over: false, won: false, log: [] });
    Object.assign(s.stats, { trials: 0, scrapTrials: 0, lost: 0, won: 0 });
  }
  if (s.v === 2) Object.assign(s, { v: 3, lots: startLots() });
  s.council ||= [];
  if (s.log?.length > 150) s.log = s.log.slice(-150);
  return s.v === 3 ? s : null;
}

export class Game {
  constructor(profile = { id: 'default', name: '' }) {
    this.listeners = new Set();
    this.profile = profile;
    const bundle = storage.load(profile.id);
    const saved = bundle?.save ? bundle.save : bundle; // старий формат — сам стан
    this.modules = bundle?.modules ?? loadLocalModules();
    this.s = migrate(saved) || newState();
    if (!this.s.available.length && !this.s.active.length && this.s.day === 1) this.seedOrders();
  }
  on(f) { this.listeners.add(f); }
  emit(ev, data) { this.listeners.forEach(f => f(ev, data)); }

  // ---------- контент ----------
  allModules() { return [BASE_MODULE, ...PROCESS_CONTENT, ...this.modules]; }
  research() { return [...RESEARCH, ...PROCESS_CONTENT.flatMap(c => c.research || [])]; }
  templates() { return this.allModules().flatMap(m => (m.orders || []).filter(o => PROCESSES[o.process]).map(o => ({ ...o, moduleId: m.id }))); }
  articles() { return this.allModules().flatMap(m => (m.articles || []).map(a => ({ ...a, moduleId: m.id }))); }
  tpl(order) { return this.templates().find(t => t.id === order.tplId && t.moduleId === order.moduleId); }
  has(r) { return !r || this.s.researched.includes(r); }
  rivalsActive() { return this.s.day >= RIVALS_FROM_DAY; }

  // журнал обмежений: стан має вміщатися у збереження (localStorage, cmi.suspend_data ≤ 64 000 символів)
  logEvent(type, data) { this.s.log.push({ day: this.s.day, type, ...data }); if (this.s.log.length > 150) this.s.log.shift(); }

  // ---------- замовлення і тендери ----------
  seedOrders() {
    ['wheel-hubs', 'cu-contacts', 'nail-wire'].forEach(id => this.addOrder(this.templates().find(t => t.id === id)));
  }
  eligible() {
    const busy = new Set([...this.s.available, ...this.s.active].map(o => o.moduleId + ':' + o.tplId));
    return this.templates().filter(t => this.has(t.requires) && !busy.has(t.moduleId + ':' + t.id));
  }
  addOrder(t) {
    if (!t) return;
    const rnd = 0.8 + Math.random() * 0.4;
    this.s.available.push({
      uid: this.s.uid++, tplId: t.id, moduleId: t.moduleId,
      qty: Math.max(5, Math.round(t.qty * rnd)), price: Math.round(t.price * (0.95 + Math.random() * 0.15)),
      days: t.days, offeredDay: this.s.day, bid: null
    });
  }
  /** Подати пропозицію на тендер. До появи конкурентів — замовлення одразу ваше. */
  bid(uid, level) {
    const o = this.s.available.find(x => x.uid === uid); if (!o) return;
    o.bid = BID_LEVELS[level] ?? 1;
    if (!this.rivalsActive()) { o.price = Math.round(o.price * o.bid); this.take(o); return; }
    this.emit('change'); this.save();
  }
  take(o) {
    this.s.available = this.s.available.filter(x => x !== o);
    Object.assign(o, { dueDay: this.s.day + o.days, card: null, producing: false, made: 0, good: 0, scrap: 0, spent: 0, plot: null });
    this.s.active.push(o); this.emit('change'); this.save();
  }
  decline(uid) { this.s.available = this.s.available.filter(o => o.uid !== uid); this.emit('change'); }

  /** Ранок: тендери вирішуються. Оцінка замовника: ціна з поправкою на репутацію (менше — краще). */
  resolveTenders() {
    const s = this.s, news = [];
    for (const o of [...s.available]) {
      const t = this.tpl(o); if (!t) continue;
      const offers = [];
      if (o.bid) offers.push({ who: 'me', price: o.bid, rep: s.rep });
      for (const r of s.rivals) { const b = rivalBid(r, t, s.day); if (b) offers.push({ who: r.id, price: b, rep: r.rep }); }
      const ageOk = s.day - o.offeredDay >= 1;
      if (!offers.length || (!o.bid && !ageOk)) continue;
      const score = x => x.price * (1.15 - Math.min(100, x.rep) / 250);
      offers.sort((a, b) => score(a) - score(b));
      const win = offers[0];
      if (win.who === 'me') { o.price = Math.round(o.price * o.bid); this.take(o); s.stats.won++; news.push({ kind: 'won', title: t.title }); }
      else {
        s.available = s.available.filter(x => x !== o);
        const r = s.rivals.find(x => x.id === win.who); r.rep += t.rep; r.money += Math.round(o.qty * o.price * win.price * 0.25); r.orders++;
        if (o.bid) { s.stats.lost++; news.push({ kind: 'lost', title: t.title, rival: r.id, price: win.price }); }
      }
    }
    return news;
  }

  /** Будівлі, що виконують процес */
  plotsFor(process) { const b0 = PROCESSES[process]?.building; return this.s.plots.map((b, i) => [b, i]).filter(([b]) => b && b === b0).map(([, i]) => i); }
  busyPlot(i) { return this.s.active.find(o => o.producing && o.plot === i); }

  /** Затвердити техкарту за результатом проби */
  approveCard(uid, params, res) {
    const o = this.s.active.find(x => x.uid === uid); if (!o) return;
    const t = this.tpl(o);
    const proc = PROCESSES[t.process];
    const eco = proc.economics(res, params);
    const { unitCost, coalPerUnit = 0, scrapRate } = eco;
    // метал береться зі складу (уже оплачений постачальнику) — у собівартості серії лишається обробка
    const metalKg = metalPerUnit(proc, res, eco, t.material);
    const process = Math.max(0.2, unitCost - metalKg * MATERIALS[t.material].pricePerKg);
    o.card = { params, quality: res.quality, unitCost: process, fullCost: unitCost, metalKg, form: formFor(proc, t), coalPerUnit, scrapRate, manual: !!res.manual };
    this.emit('change'); this.save();
  }
  logTrial(process, res) {
    this.s.stats.trials++; if (res.scrap) this.s.stats.scrapTrials++;
    this.logEvent('trial', { process, q: res.quality, defects: res.defects.map(d => d.key) });
  }
  startSeries(uid) {
    const o = this.s.active.find(x => x.uid === uid); if (!o || !o.card) return false;
    const t = this.tpl(o);
    const free = this.plotsFor(t.process).find(i => !this.busyPlot(i));
    if (free == null) return false;
    o.plot = free; o.producing = true; o.acc = 0;
    this.s.piles[free] = { good: 0, scrap: 0, product: PROCESSES[t.process].product?.(t) || { shape: 'disc', d: 50, h: 20 } };
    this.logEvent('series', { process: t.process, q: o.card.quality });
    // перша серія нового процесу — технічна рада слободи ставить питання
    if (!this.s.tips['council-' + t.process]) { this.s.tips['council-' + t.process] = 1; const q = this.pickCouncil(t.process); if (q) setTimeout(() => this.emit('council', q), 1200); }
    this.emit('change'); this.save();
    return true;
  }

  // ---------- технічна рада (питання з реальних захистів) ----------
  pickCouncil(process) {
    const done = new Set(this.s.council.map(c => c.id));
    const built = new Set(this.s.plots.map(b => Object.values(PROCESSES).find(p => p.building === b)?.id).filter(Boolean));
    const pool = COUNCIL.filter(c => !done.has(c.id) && (process ? c.process === process : built.has(c.process) || ['materials', 'presses', 'general'].includes(c.process)));
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  }
  /** Відповідь студента: текст (для викладача) і ключові пункти, які він сам відмітив */
  answerCouncil(id, text, got = [], skipped = false) {
    const c = COUNCIL.find(x => x.id === id); if (!c) return 0;
    const ratio = skipped ? 0 : got.length / c.keys.length;
    const know = skipped ? 0 : Math.round(3 + 7 * ratio);
    this.s.know += know; if (ratio >= 0.6) this.s.rep += 1;
    this.s.council.push({ id, day: this.s.day, answer: String(text || '').slice(0, 800), got, of: c.keys.length, skipped });
    if (this.s.council.length > 30) this.s.council.shift();
    this.logEvent('council', { id, ratio: Math.round(ratio * 100) / 100 });
    this.emit('change'); this.save(); return know;
  }

  // ---------- будівництво і дослідження ----------
  canBuild(type) {
    const b = BUILDINGS[type];
    if (b.soon) return { ok: false, why: 'soon' };
    if (b.process && !Object.values(PROCESSES).some(p => p.building === type)) return { ok: false, why: 'soon' };
    if (b.research && !this.has(b.research)) return { ok: false, why: 'research' };
    if (b.unique && this.s.plots.includes(type)) return { ok: false, why: 'built' };
    if (this.s.money < b.cost) return { ok: false, why: 'money' };
    return { ok: true };
  }
  build(plot, type) {
    if (this.s.plots[plot] || !this.canBuild(type).ok) return false;
    this.s.money -= BUILDINGS[type].cost; this.s.plots[plot] = type;
    this.emit('change'); this.emit('built', { plot, type }); this.save(); return true;
  }
  doResearch(id) {
    const r = this.research().find(x => x.id === id);
    if (!r || r.soon || this.has(id) || !this.has(r.req) || this.s.know < r.cost || this.s.money < (r.money || 0)) return false;
    this.s.know -= r.cost; this.s.money -= r.money || 0; this.s.researched.push(id);
    this.logEvent('research', { id });
    this.emit('change'); this.emit('researched', r); this.save(); return true;
  }
  answerQuiz(articleKey, correct, reward = 5) {
    if (this.s.quizDone.includes(articleKey)) return;
    this.logEvent('quiz', { id: articleKey, ok: correct });
    if (correct) { this.s.quizDone.push(articleKey); this.s.know += reward; this.emit('change'); this.save(); }
  }
  buyCoal(kg = 50) {
    const cost = kg * COAL.price; if (this.s.money < cost) return false;
    this.s.money -= cost; this.s.coal += kg; this.emit('change'); return true;
  }
  furnace() { return this.has('chamber') ? 'chamber' : 'base'; }

  // ---------- метал: закупівля, склад, вхідний контроль ----------
  /** Замовити метал у постачальника: гроші — одразу, метал приїде підводою */
  buyMetal(supId, mat, form, kg) {
    const sup = SUPPLIERS.find(x => x.id === supId); if (!sup || !sup.mats.includes(mat) || !FORMS[form]) return false;
    kg = Math.max(sup.minLot, kg);
    const price = unitPrice(sup, mat, form), cost = Math.round(kg * price);
    if (this.s.money < cost) return false;
    this.s.money -= cost;
    const lot = { uid: 'L' + this.s.uid++, mat, actual: pickActual(sup, mat), form, kg, price, supplier: sup.id, cert: sup.cert, verified: sup.cert };
    this.s.shipments.push({ uid: 'in' + lot.uid, dir: 'in', from: 1, t: 0, days: sup.days, side: SUPPLIERS.indexOf(sup) % 2,
      product: { shape: FORMS[form].shape, d: 40, h: 12 }, count: 8, lot });
    this.logEvent('buy', { mat, form, kg, sup: sup.id });
    this.emit('metalOrdered', { mat, form, kg }); this.emit('change'); this.save();
    return true;
  }
  receive(sh) {
    this.s.shipments = this.s.shipments.filter(x => x !== sh);
    this.s.lots.push(sh.lot);
    this.emit('metalArrived', { mat: sh.lot.mat, kg: sh.lot.kg }); this.emit('change'); this.save();
  }
  /** Результат вхідного контролю партії (іскрова проба або лабораторія). guess — названа марка. */
  inspectLot(uid, guess, { lab = false } = {}) {
    const l = this.s.lots.find(x => x.uid === uid); if (!l) return null;
    if (lab) { if (this.s.money < LAB_COST) return null; this.s.money -= LAB_COST; guess = l.actual; }
    this.logEvent('inspect', { mat: l.mat, actual: l.actual, guess, lab });
    if (guess !== l.actual) { this.emit('change'); return { correct: false }; }
    const res = { correct: true, mat: l.mat, actual: l.actual };
    if (l.actual !== l.mat) {
      // постачальник визнає пересортицю: повертає різницю в ціні і 20 % компенсації
      const fair = unitPrice(SUPPLIERS.find(x => x.id === l.supplier), l.actual, l.form);
      res.refund = Math.round(l.kg * (Math.max(0, l.price - fair) + 0.2 * l.price));
      this.s.money += res.refund; l.mat = l.actual; l.price = fair;
      if (!lab) this.s.know += 3;
    }
    l.verified = true;
    this.emit('change'); this.save();
    return res;
  }

  /** Щоденні витрати: зарплата й утримання будівель */
  upkeep() {
    const prod = this.s.plots.filter(b => b && BUILDINGS[b]?.process).length;
    const value = this.s.plots.reduce((a, b) => a + (b ? BUILDINGS[b].cost : 0), 0);
    return Math.round(30 + 15 * prod + value * 0.003);
  }

  // ---------- час ----------
  tick(dtReal) {
    const s = this.s; if (!s.speed || s.over) return;
    const dt = dtReal * s.speed;
    s.dayFrac += dt / DAY_SEC;
    if (s.dayFrac >= 1) { s.dayFrac -= 1; this.newDay(); }
    for (const o of s.active) {
      if (!o.producing) continue;
      const t = this.tpl(o); if (!t) continue;
      const perUnit = PROCESSES[t.process]?.cycle ?? 1;
      o.acc += dt / perUnit;
      while (o.acc >= 1 && o.producing) {
        o.acc -= 1;
        if (s.coal < o.card.coalPerUnit) { o.producing = false; this.emit('warn', 'noCoal'); break; }
        if (s.money < o.card.unitCost) { o.producing = false; this.emit('warn', 'noMoney'); break; }
        const form = o.card.form || 'bar', kg = o.card.metalKg ?? 1;
        const got = take(s.lots, t.material, form, kg);
        if (!got) { o.producing = false; this.emit('noMetal', { mat: t.material, form, kg: Math.ceil(kg * (o.qty - o.good)) }); break; }
        const wrong = got.find(g => g.lot.actual !== g.lot.mat);
        s.coal -= o.card.coalPerUnit; s.money -= o.card.unitCost;
        o.spent += o.card.unitCost + got.reduce((a, g) => a + g.kg * g.lot.price, 0);
        o.made++;
        const pile = s.piles[o.plot];
        if (wrong && !o.wrongSeen) { o.wrongSeen = true; this.logEvent('wrongGrade', { mat: wrong.lot.mat, actual: wrong.lot.actual }); this.emit('wrongGrade', { mat: wrong.lot.mat, actual: wrong.lot.actual, supplier: wrong.lot.supplier }); }
        if (!wrong && Math.random() > o.card.scrapRate) { o.good++; if (pile) pile.good++; } else { o.scrap = (o.scrap || 0) + 1; if (pile) pile.scrap++; }
        if (o.good >= o.qty) this.ship(o);
      }
    }
    // доставка
    for (const sh of [...s.shipments]) {
      sh.t += dt / DAY_SEC / (sh.days || TRAVEL_DAYS);
      if (sh.t >= 1) sh.dir === 'in' ? this.receive(sh) : this.deliver(sh);
    }
    this.emit('tick');
  }
  /** Серія готова: брак — у металобрухт, придатні вироби вантажать на підводу */
  ship(o) {
    const t = this.tpl(o);
    o.producing = false;
    const mat = MATERIALS[t.material];
    const scrapValue = Math.round((o.scrap || 0) * (PROCESSES[t.process].unit === 'kg' ? 1 : 0.6) * mat.pricePerKg * 0.3);
    this.s.money += scrapValue;
    const pile = this.s.piles[o.plot];
    this.s.shipments.push({ uid: o.uid, from: o.plot, t: 0, product: pile?.product, count: o.qty, side: hashSide(t.client) });
    delete this.s.piles[o.plot];
    o.shipping = true;
    this.emit('shipped', { title: t.title, scrap: o.scrap || 0, scrapValue });
    this.emit('change'); this.save();
  }
  deliver(sh) {
    this.s.shipments = this.s.shipments.filter(x => x !== sh);
    const o = this.s.active.find(x => x.uid === sh.uid); if (!o) return;
    const t = this.tpl(o);
    const late = this.s.day > o.dueDay;
    const qf = 0.6 + 0.4 * o.card.quality / 100;
    const bonus = o.card.manual ? 1.1 : 1; // ручна робота майстра цінується
    const pay = Math.round(o.qty * o.price * qf * bonus * (late ? 0.7 : 1));
    this.s.money += pay; this.s.rep += late ? 0 : t.rep; this.s.know += Math.round(t.know * qf);
    this.s.stats.done++; this.s.stats.earned += pay;
    this.s.active = this.s.active.filter(x => x !== o);
    this.logEvent('done', { process: t.process, q: o.card.quality, pay, profit: pay - o.spent, late });
    this.emit('completed', { title: t.title, pay, profit: pay - o.spent, late });
    this.checkWin();
    this.emit('change'); this.save();
  }
  newDay() {
    const s = this.s; s.day++;
    if (s.plots.includes('coal')) s.coal += 40;
    const cost = this.upkeep(); s.money -= cost;
    for (const o of [...s.active]) {
      if (s.day > o.dueDay + Math.ceil(o.days / 2) && !o.producing && !o.shipping) {
        s.active = s.active.filter(x => x !== o); s.rep = Math.max(0, s.rep - 5);
        this.emit('cancelled', { title: this.tpl(o)?.title });
      }
    }
    s.rivals.forEach(r => rivalDay(r, s.day));
    const news = this.rivalsActive() ? this.resolveTenders() : [];
    s.available = s.available.filter(o => s.day - o.offeredDay < 4);
    const want = 3 + Math.min(2, Math.floor(s.rep / 25));
    const pool = this.eligible();
    while (s.available.length < want && pool.length) this.addOrder(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    // борги і банкрутство
    if (s.money < 0) { s.debtDays++; if (s.debtDays >= 3) { s.over = true; this.emit('bankrupt'); } else this.emit('debt', { days: 3 - s.debtDays }); }
    else s.debtDays = 0;
    if (s.day === RIVALS_FROM_DAY) this.emit('rivalsArrive');
    if (s.day % 4 === 0) { const q = this.pickCouncil(null); if (q) setTimeout(() => this.emit('council', q), 2500); }
    this.emit('day', { day: s.day, upkeep: cost, news }); this.emit('change'); this.save();
  }
  /** Рейтинг слобод губернії */
  ranking() {
    const me = { id: 'me', name: this.profile.name, rep: this.s.rep, money: this.s.money, orders: this.s.stats.done, me: true };
    return [me, ...this.s.rivals.map(r => ({ ...RIVALS.find(x => x.id === r.id), ...r }))].sort((a, b) => b.rep - a.rep);
  }
  checkWin() {
    if (this.s.won) return;
    const r = this.ranking();
    if (r[0].me && this.s.rep >= 100) { this.s.won = true; this.emit('won'); }
  }

  // ---------- модулі викладача ----------
  importModule(json) {
    const m = validateModule(json);
    this.modules = this.modules.filter(x => x.id !== m.id).concat(m);
    saveLocalModules(this.modules);
    this.eligible().filter(t => t.moduleId === m.id).slice(0, 2).forEach(t => this.addOrder(t));
    this.emit('change'); this.save(); return m;
  }
  removeModule(id) {
    this.modules = this.modules.filter(x => x.id !== id);
    this.s.available = this.s.available.filter(o => o.moduleId !== id);
    saveLocalModules(this.modules);
    this.emit('change'); this.save();
  }

  /** Оцінка для журналу LMS, 0–100: знання (тести), виконані замовлення, репутація */
  score() {
    const quizzes = this.articles().filter(a => a.quiz).length || 1;
    const main = this.s.quizDone.filter(k => !k.includes('#')).length; // додаткові питання (#n) дають знання, а не оцінку
    return Math.round(Math.min(100, 40 * main / quizzes + Math.min(35, this.s.stats.done * 3.5) + Math.min(25, this.s.rep / 4)));
  }
  bundle() { return { save: this.s, modules: storage.kind === 'local' ? undefined : this.modules }; }
  save() {
    storage.save(this.profile.id, this.bundle());
    storage.score?.(this.score(), this.s.won);
  }
  reset() { this.s = newState(); this.seedOrders(); this.save(); this.emit('reset'); this.emit('change'); }
  loadState(state) { const s = migrate(state?.save ?? state); if (!s) throw new Error('state'); this.s = s; if (state?.modules) this.modules = state.modules; this.save(); this.emit('reset'); this.emit('change'); }
}

function hashSide(client) { const s = JSON.stringify(client); let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 2; }

export function hasSave(pid) { const b = storage.load(pid); return !!(b && (b.save || b.v)); }
function loadLocalModules() {
  try { const m = JSON.parse(localStorage.getItem(MOD_KEY)); return Array.isArray(m) ? m : []; } catch { return []; }
}
function saveLocalModules(m) { try { localStorage.setItem(MOD_KEY, JSON.stringify(m)); } catch { /* */ } }

const ML = o => o && typeof o === 'object' && typeof (o.uk ?? o.en ?? o.de) === 'string';
/** Перевірка модуля викладача. Кидає зрозумілу помилку. */
export function validateModule(input) {
  const m = typeof input === 'string' ? JSON.parse(input) : input;
  if (!m || typeof m !== 'object') throw new Error('not an object');
  if (!/^[a-z0-9-]{2,40}$/.test(m.id || '')) throw new Error('id: a-z, 0-9, "-"');
  if (m.id === 'base' || m.id.startsWith('proc-')) throw new Error(`id "${m.id}" is reserved`);
  if (!ML(m.title)) throw new Error('title {uk,en,de}');
  m.orders = m.orders || []; m.articles = m.articles || [];
  m.orders.forEach((o, i) => {
    const where = `orders[${i}]`;
    if (!o.id || !ML(o.title) || !ML(o.client)) throw new Error(where + ': id, title, client');
    if (!MATERIALS[o.material]) throw new Error(where + '.material: ' + Object.keys(MATERIALS).join('|'));
    if (!PROCESSES[o.process]) throw new Error(where + '.process: ' + Object.keys(PROCESSES).join('|'));
    for (const k of ['qty', 'price', 'days']) if (!(o[k] > 0)) throw new Error(where + '.' + k + ' > 0');
    o.rep = o.rep ?? 3; o.know = o.know ?? 6;
    try { PROCESSES[o.process].validate(o); } catch (e) { throw new Error(where + '.' + e.message); }
  });
  m.articles.forEach((a, i) => {
    if (!a.id || !ML(a.title) || !ML(a.body)) throw new Error(`articles[${i}]: id, title, body`);
    if (a.quiz && !(ML(a.quiz.q) && Array.isArray(a.quiz.options) && a.quiz.options[a.quiz.answer])) throw new Error(`articles[${i}].quiz`);
  });
  return m;
}
