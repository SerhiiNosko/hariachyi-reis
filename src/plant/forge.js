// Кузня: хід робіт із гарячою заготовкою. Рух, камеру й покажчики веде shell.js, станції – у stations/.
import * as THREE from 'three';
import { createMaterials, glowRGB, glowCss } from './build.js';
import { createHall, createEnvironment, HALL } from './hall.js';
import { createBillet } from './billet.js';
import { loadSet } from './models/load.js';
import { createShell, NONE } from './shell.js';
import { prepare } from './warm.js';
import { createWorker } from './worker.js';
import { createFx } from './fx.js';
import { createAudio } from './audio.js';
import { createUi, btn, el, num, pointsText } from './ui.js';
import { STATIONS } from './stations/index.js';
import { timeline } from './stations/base.js';
import { UI, DROP, HEAT, COIL, STATION_NAME, OP_NAME, CARDS, glowName } from './texts.js';
import { L, fill } from './i18n.js';
import { normalizeJob, newPiece, createFlow, packState, fits, summary, rejected, redoOp, coolStep, muAt, robotCarries, hasInductor } from './logic.js';
import { DIE_PARTS } from './sim.js';
import { partSize } from './partmesh.js';
import { MATERIALS } from '../ported/sim/materials.js';
import { createNotes } from './notes.js';

const TRANSFER = 5;       // с: стільки перенесення вже закладено в simulateDieForging

export function createForge({ renderer, quality, uiRoot, audioCtx = null, bus }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80), kit = createMaterials(quality);
  const env = createEnvironment(renderer); scene.environment = env.texture; scene.environmentIntensity = 0.55;
  const hall = createHall(scene, kit, quality), worker = createWorker(scene, kit, quality), fx = createFx(scene, quality), audio = createAudio(audioCtx);
  const hot = new THREE.PointLight(0xff8a3a, 0, 9, 1.7); scene.add(hot);
  const carried = createBillet(kit), held = carried.mesh; held.visible = false; scene.add(held);
  // власні моделі: розпаковуються у фоні, поки гравець читає креслення
  let dead = false, warm = null; const sets = [], loadModel = (pack, opt) => { const p = loadSet(pack, kit, quality, opt).then(m => { if (dead) { m.dispose(); return null; } return m; }); sets.push(p); return p; };

  let job = null, flow = null, piece = null, afterHeat = null, needHeat = false, spoiled = 0, carryTime = 0, finished = null, sent = false, onStep = null, auto = false; const names = { ...STATION_NAME };   // auto – заготовку до преса несе робот
  const tip = new THREE.Vector3(), hotAt = new THREE.Vector3(); let hotT = 20;

  // ---------- зв'язок станцій із цехом ----------
  let hints = new Set(); const ctx = {
    scene, kit, quality, fx, audio, worker, timeline, loadModel,
    job: () => job, piece: () => piece, active: () => shell.active?.op ?? null, near: () => shell.near?.op ?? null, held: () => held.visible && !auto,
    /** Нагріта заготовка чекає на робота біля нагрівача; spot – де саме */
    waiting: () => held.visible && auto, spot: () => stations.find(s => s.op === 'heat').spot(),
    steps: () => flow.steps, result: op => flow.result(op), params: op => flow.params(op), flowDone: op => !!flow.result(op),
    /** Креслення поковки, якщо далі (або вже) молот чи прес: за ним піч судить, чи вистачить тепла */
    forging: () => (job.ops.includes('hammer') ? job.spec : job.ops.includes('die') ? { ...job.spec, die: true } : null),
    /** Підказка, яку відкрила лабораторія кафедри: forecastDie, degrees, forecastHrc */
    hint: k => hints.has(k),
    paused: () => ui.docOpen || ui.reviewOpen, shake: a => shell.shake(a),
    /** Бочкоподібність для вигляду: як у «Слободі», тертя × ступінь деформації */
    barrel(h = piece.h) { return h >= piece.h0 ? 0 : Math.min(0.24, muAt(MATERIALS[piece.material], Math.max(piece.T, 900)) * Math.log(piece.h0 / h) * 0.45); },
    setHot(p, T) { hotAt.copy(p); hotT = T; },
    setHeld(v) { if (v && !held.visible) { carried.shape(piece.d, piece.h, ctx.barrel(), piece.d0, piece.h0); carried.setScale(piece.skin && !piece.clean ? 1 : 0.05); carried.setPits(piece.pits); carried.setCrack(piece.cracked); worker.setGrip(piece.d / 2000); } held.visible = v; },
    complete, reopen(op) { if (flow.current !== op) flow.back(op); else { const s = flow.steps[flow.index]; s.res = null; s.status = 'wait'; } ui.panelOpen && shell.active?.open(); ui.closeReview(); },
    reheat() { needHeat = true; const s = flow.steps[flow.index]; if (s && s.op !== 'heat') s.res = null; leaveStation(true); go('heat'); }
  };
  const ui = createUi(uiRoot, { action: () => shell.action(), escape: () => shell.escape(), exit: () => ui.reviewOpen && flow?.finished ? leave() : shell.exit(), go: op => { if (!ctx.paused() && !shell.active?.busy()) { leaveStation(true); go(op); } }, drawing: () => showDrawing(), passport: back => ui.passport(job.material, job.spec, typeof back === 'function' ? back : null) }, { op: OP_NAME, station: names, cards: CARDS });
  ctx.ui = ui; const notes = ctx.notes = createNotes({ show: n => ui.fact(n), bus });
  const stations = STATIONS.map(s => s.create(ctx, s)), known = STATIONS.map(s => s.op); stations.find(s => s.op === 'hammer').ownFocus = stations.find(s => s.op === 'hammer').ownKeys = true;

  const shell = createShell({ renderer, uiRoot, scene, camera, worker, audio, ui, stations, bounds: HALL, gate: { x: 0, z: HALL.z1 - 1.4 }, walls: [{ x: 6.1, z: 6.06, hx: 0.95, hz: 0.39 }], target: () => target(), finished: () => !!flow?.finished, foreign: op => ui.card(op), inRoute: op => job.ops.includes(op), name: op => names[op],
    path: (w, s) => [{ x: Math.max(-2.4, Math.min(2.4, w.x)), z: w.z }, { x: s.side * 2.4, z: s.stand.z }, { x: s.stand.x, z: s.stand.z }],
    atExit() { if (flow.finished) return showFinal(); chill(); save(); bus?.emit('plant:exit'); } }), { go, leaveStation } = shell;
  const target = () => (!flow || flow.finished ? null : needHeat || (held.visible && piece.T < MATERIALS[piece.material].forge.Tmin && flow.current !== 'heat') ? 'heat' : flow.current);

  // ---------- хід робіт ----------
  const usesDie = () => job.ops.includes('die') && DIE_PARTS[job.spec.part];
  function freshPiece(hotOne) {
    const d = usesDie(); let s = job.spec.stock; if (d) { const D = d.D * 0.62; s = { d: D, h: d.massKg * 1.2 / (MATERIALS[job.material].rho * 1e-9) / (Math.PI * D * D / 4) }; }
    piece = newPiece(job.material, s); if (job.tune?.clean) piece.clean = true; if (job.tune?.scale != null) piece.scaleK = job.tune.scale; if (hotOne && afterHeat) { Object.assign(piece, afterHeat); }
  }
  function complete(op, params, res, o) {
    const view = o.view ?? res, reheated = op === 'heat' && flow.current !== 'heat';
    if (reheated) { const s = flow.steps.find(q => q.op === 'heat'); s.res = res; if (!res.scrap && !o.again) { needHeat = false; piece.Tsim = piece.T; carryTime = 0; leaveStation(true); save(); go(flow.current); return; } } else flow.record(op, params, res);
    if (op === 'heat' && !res.scrap) { afterHeat = { T: piece.T, Tpeak: piece.Tpeak, heats: 1, scaleLoss: piece.scaleLoss, skin: true, Tsim: piece.T }; piece.Tsim = piece.T; carryTime = 0; }
    bus?.emit('plant:op', { jobId: job.id, op, params, res }); ui.setRoute(flow.steps, flow.index); audio.stamp();
    const forming = op === 'hammer' || op === 'die', b = [];
    const accept = (main, text = UI.accept) => btn(L(res.scrap ? UI.leave : text), () => { flow.accept(); leaveStation(true); ui.setRoute(flow.steps, flow.index); save(); next(); }, main ? 'main' : '');
    const retry = main => btn(L(forming || res.scrap ? UI.retryNew : UI.retry), () => { spoil(forming || res.scrap || op === 'heat' ? 1 : 0); ui.closeReview(); if (op === 'heat' || forming) freshPiece(forming); const s = flow.steps[flow.index]; s.res = null; s.status = 'wait'; ui.setRoute(flow.steps, flow.index); shell.active.open(); }, main ? 'main' : '');
    if (o.redo) { b.push(btn(o.redo.text, () => redo(o.redo.op, o.redo.fresh), 'main')); if (!view.scrap) b.push(accept(false, UI.leave)); }
    else if (o.again) { b.push(btn(L(o.again.text), o.again.fn, 'main')); if (!reheated) b.push(o.again.pass ? accept(false) : retry(false)); }
    else if (res.scrap) { b.push(retry(true)); if (forming) b.push(btn(L(UI.backHeat), () => redo('heat'))); if (op !== 'heat') b.push(accept(false)); }
    else { b.push(accept(true)); if (!o.noRetry) b.push(retry(false)); }
    ui.review({ title: o.title, res: view, facts: o.facts, pending: o.pending, lead: o.redo?.fresh ? L(fill(DROP.free, { n: spoiled + 2 })) : o.lead, stamp: o.stamp, buttons: b });
  }
  const spoil = n => { spoiled += n; };
  /** Повернутися до операції op. fresh – узяти наступну пробну заготовку з партії (далі рахуємо її в attempts) */
  function redo(op, fresh = false) {
    ui.closeDoc(true); ui.closeReview(); finished = null; const at = op, forging = op === 'hammer' || op === 'die'; flow.back(op); needHeat = false;
    if (fresh || op === 'heat' || op === 'die') spoil(1);
    if (op === 'heat') freshPiece(false); else if (forging && (fresh || op === 'die')) freshPiece(true); else if (op === 'hammer') { piece.T = 20; needHeat = true; }
    leaveStation(true); held.visible = false; if (forging && !needHeat) ctx.setHeld(true); ui.setRoute(flow.steps, flow.index); save(); go(target());
  }
  /** Віддати грі стан роботи: після кожної прийнятої операції, повернення до попередньої та виходу посеред роботи */
  const save = () => onStep?.(packState('forge', job, flow, { piece, afterHeat, needHeat, spoiled }));
  /** Що стоїть у залі: у чужій кузні все, у власному цеху – куплене */
  function equip() { auto = robotCarries(job); names.heat = hasInductor(job) ? COIL.name : STATION_NAME.heat; stations.forEach(s => s.equip?.(job)); const die = stations.find(s => s.op === 'die'); hall.free(!!die.absent); hall.zone(die.walls?.[0]); hall.bare(!!job.own); }
  /** Поки технолога не було, метал захолов */
  const chill = () => { if (piece.T > 60) piece.T = piece.Tsim = 20; };
  /** Продовжити з місця: гарячу заготовку – в кліщі, холодну перед куванням – у піч */
  function pickUp() { if (flow.current !== 'hammer' && flow.current !== 'die') return; if (piece.T < MATERIALS[piece.material].forge.Tmin) needHeat = true; if (!needHeat) ctx.setHeld(true); }
  function next() { if (flow.finished) { finished = summary(flow.steps); finished.spoiled = spoiled; showFinal(); } else go(target()); }
  function leave() { ui.closeDoc(true); ui.closeReview(); done(); bus?.emit('plant:exit'); }
  function showFinal() {
    const f = finished, bad = rejected(f), b = [btn(L(UI.exitBtn), leave, bad ? '' : 'main')]; if (bad) b.unshift(btn(L(UI.tryAgain), () => redo(redoOp(f.defects)), 'main'));
    ui.closePanel(); const free = !f.defects.length; ui.review({ title: L(UI.final), res: f, stamp: bad ? 'bad' : free ? 'ok' : 'note', lead: L(bad ? UI.finalBad : UI.finalGood), facts: [...(f.scale ? [[HEAT.loss, pointsText(f.scale)]] : []), ...(spoiled ? [[fill(UI.spoiled, { n: '' }), spoiled]] : [])], buttons: b });
  }
  function done() { if (sent) return; sent = true; bus?.emit('plant:done', { jobId: job.id, ops: flow.steps.map(({ op, params, res, attempts }) => ({ op, params, res, attempts })), quality: finished.quality, scrap: finished.scrap, defects: finished.defects, scale: finished.scale, attempts: 1 + spoiled }); }

  function showDrawing(first) {
    const s = job.spec, d = usesDie(), sz = d ? partSize(job, piece) : { d: s.stock.d * Math.sqrt(s.stock.h / s.h), h: s.h }, m = d ? d.massKg : Math.PI * s.stock.d ** 2 / 4 * s.stock.h * MATERIALS[job.material].rho * 1e-9;
    const rows = [[UI.material, L(MATERIALS[job.material].name)], ...(d ? [] : [[UI.stock, `⌀${s.stock.d} × ${s.stock.h} ${L(UI.mm)}`]]), [UI.mass, `${num(m, 2)} ${L(UI.kg)}`]];
    const reqs = [...(s.hrc && flow.steps.some(q => q.op === 'quench') ? [`${L(UI.hardness)} ${s.hrc[0]}…${s.hrc[1]} HRC`] : []), ...(d ? [] : [`${L(UI.height)} ${s.h} ± ${num(s.tol, s.tol % 1 ? 1 : 0)} ${L(UI.mm)}`]), L(UI.noFold), L(UI.refDim)];
    ui.drawing(job, d ? { kind: 'die', part: d } : { kind: 'puck', d: sz.d, h: s.h, tol: num(s.tol, s.tol % 1 ? 1 : 0) }, rows, reqs, first ? () => go(target()) : null, first);
  }

  // ---------- кадр ----------
  const EARS = ['hammer', 'die'];                          // тут працюють у навушниках
  function update(dt, input = NONE) {
    if (!shell.on) return; const v = shell.begin(dt, input); if (!shell.on || v == null) return;
    const active = shell.active; worker.setEars(EARS.includes((active ?? shell.near)?.op)); worker.setCarry(ctx.held() || (active && worker.state.carryT > 0)); worker.update(dt, v);
    shell.step(v);
    if (held.visible) {
      if (!active && !ctx.paused()) { coolStep(piece, dt); carryTime += dt; if (job.tune?.transfer == null && carryTime > TRANSFER && piece.Tsim) { const T = piece.T; piece.T = piece.Tsim; coolStep(piece, dt); piece.Tsim = piece.T; piece.T = T; } }
      if (auto) { tip.copy(ctx.spot()); tip.y += piece.h / 2000; } else worker.tipWorld(tip); held.position.set(tip.x, tip.y - piece.h / 2000, tip.z); held.rotation.y = worker.state.heading; carried.setT(piece.T); ctx.setHot(tip, piece.T); if (piece.T > 800 && Math.random() < dt * 3) fx.flakes(tip.x, tip.y - 0.03, tip.z, 1, piece.d / 2000);
    } else if (!active) hotT = 20;
    shell.stationsUpdate(dt, input); notes.tick(dt); ui.tickFact(dt);
    const [r, g, b] = glowRGB(hotT), I = Math.max(0, Math.min(1, (hotT - 520) / 650)); hot.position.copy(hotAt); hot.position.y += 0.16; if (active) { hot.position.x -= active.side * (active.hotOff ?? 0.34); hot.position.y += active.hotUp ?? 0; } hot.color.setRGB(r || 0.001, g, b); hot.intensity = (active ? 1.1 * (active.hotK ?? 1) : 5) * I ** 1.4 * (1 + 0.03 * Math.sin(shell.time() * 17));
    shell.lod(); hall.update(dt, shell.active ? shell.look : worker.root.position); fx.update(dt, shell.height, shell.fov, shell.viewH); shell.camera(dt);
    // підказки
    const tg = shell.guide(), near = shell.near;
    if (!shell.active) {
      const cold = held.visible && tg === 'heat'; ui.setGoal(flow.finished ? L(UI.goExit) : cold ? L(UI.tooCold) : '', ctx.held() ? `<span class="pl-swatch" style="background:${glowCss(piece.T)}"></span>${L(fill(UI.carrying, { c: L(glowName(piece.T)) }))}` : '');
    }
  }

  return {
    scene, camera, update,
    enter({ job: j, resume, onStep: cb = null, notes: tell = true, seen = null, hints: open = [] }) {
      if (!warm) { warm = prepare({ renderer, scene, camera, quality, ready: Promise.allSettled(sets), more: stations.flatMap(s => s.later ?? []) }); ui.hold(warm.done); }
      onStep = cb; hints = new Set(open ?? []); const same = job && flow && !sent && job.id === j.id && resume !== null; notes.start({ notes: tell, seen, fresh: !same });
      // вийшов посеред роботи й повернувся – продовжуємо з того самого місця; resume: null – почати спочатку
      if (same) { Object.assign(job, { own: j.own, kit: j.kit, tune: j.tune }); equip(); shell.start(); ui.setRoute(flow.steps, flow.index); chill(); pickUp(); return; }
      job = normalizeJob(j); job.ops = job.ops.filter(o => known.includes(o)); flow = createFlow(job); spoiled = 0; sent = false; finished = null; needHeat = false; afterHeat = null; held.visible = false; freshPiece(false);
      const back = fits(resume, 'forge', job, job.ops); if (back) { const s = structuredClone(resume); flow = createFlow(job, s); Object.assign(piece, s.piece); afterHeat = s.afterHeat; needHeat = !!s.needHeat; spoiled = s.spoiled ?? 0; }
      equip(); shell.start(); ui.setTools(); ui.setRoute(flow.steps, flow.index); update(0.001, NONE); if (!back) return showDrawing(true);
      if (flow.finished) next(); else { pickUp(); go(target()); }
    },
    leave() { shell.stop(); ui.closeFact(); held.visible = false; },
    /** Перемикач «Пояснення в цеху» з меню, коли гравець уже в цеху */
    setNotes(v) { notes.on = v; if (!v) ui.closeFact(); },
    /** Для перевірок: поточний стан без DOM */
    debug: { job: () => job, get state() { return { active: shell.active?.op ?? null, target: target(), piece: piece && { ...piece }, steps: flow?.steps, spoiled }; }, go, open: op => shell.openStation(shell.find(op)), stations, worker, ui, scene },
    dispose() { this.leave(); warm?.stop(); shell.dispose(); stations.forEach(s => s.dispose?.()); worker.dispose(); fx.dispose(); hall.dispose(); audio.dispose(); ui.dispose(); env.dispose(); kit.dispose(); carried.dispose(); dead = true; sets.forEach(p => p.then(m => m?.dispose())); }
  };
}
