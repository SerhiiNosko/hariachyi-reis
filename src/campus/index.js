// Кафедра в ХПІ: контракт campus (docs/ARCHITECTURE.md, «Версія 2»). Лекція → дослід → запитання → залік; дослід на приладі кафедри (enter({ study })) – сама лабораторія. Тут лише хід заняття, камера і світло.
import * as THREE from 'three';
import { createKit } from './kit.js';
import { createAuditorium, createLabRoom, createEnvironment, sunPatches } from './rooms.js';
import { createPerson } from './people.js';
import { createScreen } from './schemes/index.js';
import { RIGS, createMonitor } from './rigs/index.js';
import { ease } from './schemes/draw.js';
import { labOf, studyOf } from './labs.js';
import { createSession } from './logic.js';
import { createUi } from './ui.js';
import { UI, OPENS } from './texts.js';
import { L, fill } from './i18n.js';
import { createAudio } from '../plant/audio.js';
import { COURSES, PASS } from '../core/knowledge.js';
import { OBJECTS } from '../core/objects.js';
import { NAMES } from '../core/bigmap.js';

const NONE = { steer: 0, pressed: new Set() }, LOOK = { die: 0, extrude: 0, roll: 1, draw: 2, deep: 3, profile: 4 }, LAB_HEAD = 2, STAGE_Y = 0.14;
const SEAT = { pos: [0.35, 1.72, 6.5], at: [0.2, 1.98, 0], fov: 40 }, DOOR = { pos: [3.1, 2.5, 11.2], at: [-0.9, 2.1, 1.5], fov: 54 };
const SLIDES = [SEAT, { pos: [0.75, 1.74, 5.7], at: [0.6, 2.02, 0], fov: 39 }, { pos: [0.55, 1.72, 5.3], at: [0.75, 2.05, 0], fov: 41 }], QUIZ = { pos: [0.6, 1.74, 5.6], at: [0.62, 1.86, 0], fov: 40 }, SPOT = [-0.32, -0.12, -0.42], MONITOR = [[0.86, 1.5, -0.12], -0.38];

export function createCampus({ renderer, quality, uiRoot, audioCtx = null, bus }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 0.05, 60); scene.background = new THREE.Color(0xdfe8ee);
  const audio = createAudio(audioCtx, { room: 0.035 }), ui = createUi(uiRoot, { leave: exit, next, back, preview, test, again, toQuiz, answer, nextQ, retake, exit });
  let R = null, on = false, course = null, s = null, d = null, proto = null, t = 0, slideT = 0, odd = 0, steer = 0, swap = null, sent = false, intro = 0;
  const look = new THREE.Vector3(), wantP = new THREE.Vector3(), wantL = new THREE.Vector3(), tmp = new THREE.Vector3(), foc = new THREE.Vector3(); let shot = DOOR, fov = 50, snap = true, ox = 0, oy = 0, speedK = 2.2;

  // ---------- сцена будується під час першого заходу: старт гри вона не сповільнює ----------
  function build() {
    const kit = createKit(quality), env = createEnvironment(renderer), hall = createAuditorium(kit), lab = createLabRoom(kit); scene.environment = env.texture; scene.environmentIntensity = 0.62;
    const sun = new THREE.DirectionalLight(0xffedcf, quality.shadows ? 3.6 : 0.7), sky = new THREE.HemisphereLight(0xe6eef6, 0x8d6f50, 0.75), glow = new THREE.PointLight(0xe4ecff, 2.2, 7, 1.8), dir = new THREE.Vector3(0.66, -0.66, -0.28).normalize(); glow.position.set(1.5, 2.3, 1.3);
    sun.position.copy(dir).multiplyScalar(-13).add(tmp.set(-1, 1, 5)); sun.target.position.set(-1, 1, 5); if (quality.shadows) { sun.castShadow = true; sun.shadow.mapSize.setScalar(quality.shadowMap); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 7, bottom: -7, near: 1, far: 28 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = 2.5; }
    const patches = quality.shadows ? [] : [hall, lab].map(r => { const m = sunPatches(r, dir); r.group.add(m); return m; }); scene.add(hall.group, lab.group, sun, sun.target, sky, glow); lab.group.visible = false;
    return { kit, env, hall, lab, lights: [sun, sky, glow], patches, screen: createScreen(hall.screen.canvas), monitor: createMonitor(lab.group, kit, ...MONITOR), head: createPerson(lab.group, kit, LAB_HEAD, { quality }), teacher: null, teacherLook: -1, rig: null, kind: null };
  }
  function cast() {                                          // викладач і стенд цього курсу; у досліді на приладі викладача немає
    const lk = LOOK[course.id] ?? 0; if (!course.study && R.teacherLook !== lk) { R.teacher?.dispose(); R.teacher = createPerson(R.hall.group, R.kit, lk, { stick: true, quality }); R.teacherLook = lk; }
    if (R.kind !== course.lab.kind) { R.rig?.dispose(); R.rig = RIGS[course.lab.kind]?.(R.lab.group, R.kit, { ...d.setup, start: d.start }) ?? null; R.kind = course.lab.kind; R.monitor.place(...(R.rig?.monitor ?? MONITOR)); }
  }
  const room = lab => { R.hall.group.visible = !lab; R.lab.group.visible = lab; };

  // ---------- хід заняття ----------
  function showSlide(i) { const q = course.slides[i]; slideT = 0; ui.slide(q, i, course.slides.length); R.teacher.walk(SPOT[i % 3], 1.15, Math.PI + 0.06); R.teacher.talk(L(q.text).split(/\s+/).length * 0.36); shot = SLIDES[i % 3]; }
  function next() { if (swap || !s?.next()) return; audio.click(); if (s.stage === 'lab') go(openLab); else showSlide(s.slide); }
  function back() { if (!swap && s?.back()) { audio.click(); showSlide(s.slide); } }
  function openLab() {
    room(true); ui.header(course.title, UI.lab, true); proto = ui.lab(d, s); R.rig?.reset(); R.rig?.preview(d.start); R.head.place(-0.86, 0, 0.02, Math.PI - 0.32); R.head.talk(5); shot = R.rig?.cam.wide ?? SEAT; snap = true; blankMonitor(); live(d.start); proto.setup();
  }
  const blankMonitor = () => { const x = R.monitor.canvas.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#e8ede9'; x.fillRect(0, 0, 1e4, 1e4); R.monitor.refresh(); };
  /** Прилад зі своєю картинкою (rig.live) показує зразок ще до випробування */
  const paint = (u, v) => { const c = R.monitor.canvas, x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); R.rig.screen(x, c.width, c.height, u, v); R.monitor.refresh(); }, live = v => { if (R.rig?.live) paint(0, v); };
  function preview(v) { R.rig.preview(v); live(v); }
  const curves = n => s.trials.slice(0, n).map(q => q.data).filter(Boolean);
  function test(v, guess) {
    if (!R.rig || R.rig.busy || !guess || !s.canTry) return; const q = d.run(v), ch = d.chart(q), trial = s.trial(v, guess, q.outcome); if (!trial) return; trial.row = q.row; const prev = ch.upto == null ? curves(s.trials.length - 1).slice(-2) : []; if (ch.upto == null) trial.data = ch.data;
    proto.running(ch, prev); shot = R.rig.cam.close; speedK = 2.6; audio.press(); let n = 0;
    R.rig.start(q, u => { ui.curve(u); if (n++ % 3 && u < 1) return; if (R.rig.screen) paint(u, v); else { ui.monitor(R.monitor.canvas, ch, prev, ch.upto != null ? ch.x[0] + (ch.upto - ch.x[0]) * u : ch.x[1] * u); R.monitor.refresh(); } }, () => { if (!on) return; proto.result(q, trial); q.outcome === 'ok' ? audio.stamp() : audio.click(); R.head.talk(4); });
  }
  function again() { if (R.rig.busy) return; shot = R.rig.cam.wide; preview(s.trials.at(-1).value); proto.setup(); }
  function toQuiz() { if (swap) return; if (course.study) endStudy(); else if (s.toQuiz()) go(openQuiz); }
  function endStudy() { if (R.rig?.busy || !s.finish()) return; audio.stamp(); bus?.emit('campus:study', { id: course.study }); exit(); }
  function openQuiz() { room(false); ui.header(course.title, UI.quiz); slideT = 0; R.teacher.place(-0.38, STAGE_Y, 1.35, Math.PI + 0.05); R.teacher.point(null); shot = QUIZ; snap = true; ask(); }
  function ask() { ui.quiz(course.quiz[s.q], s.q, course.quiz.length, s.answers[s.q]); if (!s.answers[s.q]) R.teacher.talk(3); }
  function answer(k) { const ok = s?.answer(k); if (ok == null) return; ok ? audio.stamp() : audio.click(); ask(); R.teacher.talk(5); }
  function nextQ() { if (!s.nextQ()) return; audio.click(); s.stage === 'done' ? showBook() : ask(); }
  function showBook() {
    const k = s.trials.findIndex(q => q.outcome === 'ok'), o = OBJECTS.find(q => q.id === course.opens), own = OPENS[course.id];
    ui.book({ course, score: s.score, passed: s.passed, pass: PASS, labText: L(k < 0 ? UI.notFound : fill(UI.found, { n: k + 1 })), quizText: L(fill(UI.of, { i: s.right, n: course.quiz.length })), place: o ? `${L(o.name)}, ${L(NAMES[o.city])}` : L(own?.[0] ?? course.title), text: o ? UI.openText : own?.[1] ?? '' }); s.passed ? audio.stamp() : audio.click(); if (!s.sent) { s.sent = true; bus?.emit('campus:done', { courseId: course.id, score: s.score }); }
  }
  function retake() { course = course.again?.() ?? course; s = createSession(course); go(openHall); }   // again() дає ті самі слайди й дослід, але інші запитання
  function openHall() { room(false); ui.header(course.title, course.teacher.role); R.teacher.place(SPOT[s.slide], STAGE_Y, 1.15, Math.PI); showSlide(s.slide); snap = true; }
  function exit() { if (!on || sent) return; sent = true; bus?.emit('campus:exit'); }
  /** Перехід між кімнатами через затемнення */
  function go(fn) { swap = { k: 0, fn, done: false }; ui.clear(); }

  // ---------- кадр ----------
  const onKey = e => { if (!on || swap || s?.stage !== 'quiz' || !/^(Digit|Numpad)[1-4]$/.test(e.code)) return; answer(+e.code.at(-1) - 1); };
  addEventListener('keydown', onKey);
  function cameraUpdate(dt) {
    const W = renderer.domElement.clientWidth || 1, H = renderer.domElement.clientHeight || 1, a = W / H, wide = W > 900, lab = R.lab.group.visible; let q = shot, e;
    if (intro > 0 && !lab) { intro = Math.max(0, intro - dt); const u = ease(1 - intro / 3.4); wantP.set(...DOOR.pos).lerp(tmp.set(...q.pos), u); wantL.set(...DOOR.at).lerp(tmp.set(...q.at), u); camera.position.copy(wantP); look.copy(wantL); fov = DOOR.fov + (q.fov - DOOR.fov) * u; }
    else { wantP.set(...q.pos); wantL.set(...q.at); wantP.x += 0.012 * Math.sin(t * 0.31); wantP.y += 0.008 * Math.sin(t * 0.43); e = snap ? 1 : 1 - Math.exp(-speedK * dt); camera.position.lerp(wantP, e); look.lerp(wantL, e); fov += (q.fov * (a < 1.5 ? 1 + (1.5 - a) * 0.45 : 1) - fov) * e; }
    camera.lookAt(look); camera.fov = fov; const tx = lab && wide ? 208 : 0, ty = lab ? (wide ? 0 : H * 0.28) : H * (s?.stage === 'quiz' ? 0.17 : 0.09), k = snap ? 1 : 1 - Math.exp(-4 * dt); snap = false; ox += (tx - ox) * k; oy += (ty - oy) * k; camera.setViewOffset(W, H, ox, oy, W, H);
  }
  function update(dt, input = NONE) {
    if (!on || !R) return; t += dt; const press = input.pressed ?? NONE.pressed;
    if (swap) { swap.k += dt / 0.32; if (swap.k >= 1 && !swap.done) { swap.done = true; swap.fn(); } ui.setFade(swap.k < 1 ? swap.k : Math.max(0, 2 - swap.k)); if (swap.k >= 2) { swap = null; ui.setFade(0); } }
    if (press.has('action')) { press.delete('action'); if (!swap && !ui.keyClick) ui.pressMain(); } if (!on) return;
    const st = Math.sign(Math.round(input.steer ?? 0)); if (st !== steer) { steer = st; if (st && s.stage === 'slides' && !swap) st > 0 ? s.slide < course.slides.length - 1 && next() : back(); }
    if (!R.lab.group.visible) {
      slideT += dt; if (odd++ % 2 === 0) { const uv = R.screen.draw(course.slides[s.stage === 'slides' ? s.slide : s.stage === 'quiz' ? s.q % course.slides.length : 0].scheme, slideT); R.hall.screen.tex.needsUpdate = true; if (uv) R.hall.screen.at(uv[0], uv[1], foc); }
      R.teacher.watch(camera.position); R.teacher.point(s.stage === 'slides' && slideT > 1.3 ? foc : null); R.teacher.update(dt);
    } else { R.rig?.update(dt); if (!on) return; R.head.watch(R.rig?.busy ? tmp.set(R.lab.group.position.x, 1.05, 0.1) : camera.position); R.head.update(dt); }
    cameraUpdate(dt);
  }
  return {
    scene, camera, update,
    /** course – об'єкт із knowledge.js або його id; study – id приладу з core/growth.js: лише дослід. Незавершене продовжується з того самого місця */
    enter({ course: c, study }) {
      const q = study ? studyOf(study) : typeof c === 'string' ? COURSES.find(o => o.id === c) : c; if (!q) return; const same = course?.id === q.id && s && !s.sent; if (!same) course = q; d = labOf(course.lab); R ??= build(); cast(); on = true; sent = false; swap = null; ui.setFade(0); ui.show(true); audio.enter(); if (!same) s = createSession(course);
      if (s.stage === 'lab') { openLab(); if (s.trials.length && s.labDone) { const l = s.trials.at(-1), r = d.run(l.value); proto.running(d.chart(r), []); proto.result(r, l); } } else if (s.stage === 'quiz') openQuiz(); else { intro = same ? 0 : 3.4; openHall(); snap = same; } update(0.001, NONE);
    },
    leave() { on = false; R?.rig?.reset(); ui.clear(); ui.show(false); audio.leave(); },
    debug: { get s() { return s; }, get R() { return R; }, get shot() { return shot; }, skipIntro() { intro = 0; snap = true; }, look(q) { shot = q; snap = true; intro = 0; }, get lab() { return d; } },
    dispose() {
      this.leave(); removeEventListener('keydown', onKey); ui.dispose(); audio.dispose(); if (!R) return; R.teacher?.dispose(); R.head.dispose(); R.rig?.dispose(); R.monitor.dispose(); R.patches.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); R.lights[0].shadow?.map?.dispose(); R.lights.forEach(l => l.dispose?.()); R.hall.dispose(); R.lab.dispose(); R.kit.dispose(); R.env.dispose(); R = null; scene.clear();
    }
  };
}
