// Динаміка автопоїзда: чисті функції без THREE і DOM, фіксований крок 1/120 с.
// Велосипедна модель тягача + напівпричіп на шворні, двигун, 12-ступенева автоматична коробка, гальма, зчеплення, удари.
import { heatBrakes } from './brakes.js';
import { DIM, TRACTOR_BOX, TRAILER_BOX, MASS, ENGINE, SURFACES, SNOW, DRIVE, UPGRADES, CARGO } from './config.js';
import { obbHit, contactPatch, graze } from './collide.js';

export const STEP = 1 / 120;
const SOFT = { from: 0.84, last: 0.5 };   // м/с, м/с²: звідки й до якого сповільнення відпускати гальма перед зупинкою
/** Удар об машину потоку. stop – від якої швидкості зближення (м/с) водій сам гальмує до зупинки; take – частка її, яку фура втрачає одразу (ігрове рішення: за масами легковик забрав би 5 %), повна від full м/с;
 *  brake – натиск педалі; ready – тиск, який гальма мають одразу; wait – скільки секунд автопілот стоїть після зупинки */
export const BLOW = { stop: 3, take: 0.25, from: 2, full: 6, brake: 0.92, ready: 0.45, wait: 2.5 };
const G = 9.81, RPM = 60 / (2 * Math.PI), L = DIM.wheelbase, LT = DIM.tr.axle, HI = DIM.hitch;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const chase = (v, t, tau, h) => t + (v - t) * Math.exp(-h / tau);

/** Момент двигуна за повної подачі, Н·м. */
export function engineTorque(rpm) {
  const c = ENGINE.curve;
  if (rpm <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++) if (rpm <= c[i][0]) return c[i - 1][1] + (c[i][1] - c[i - 1][1]) * (rpm - c[i - 1][0]) / (c[i][0] - c[i - 1][0]);
  return 0;
}
export const ratioOf = gear => (gear < 0 ? ENGINE.reverse : ENGINE.ratios[clamp(gear, 1, 12) - 1]) * ENGINE.final;
export function grip(surface, wetness) { const s = SURFACES[surface] ?? SURFACES.asphalt; return s.dry + (s.wet - s.dry) * clamp(wetness || 0, 0, 1); }
/** Зчеплення, коли лежить сніг: track 0 – суцільний сніг, 1 – колія до асфальту. Під снігом байдуже, яке там покриття. */
export const snowGrip = track => SURFACES.asphalt.dry * (SNOW.cover + (SNOW.track - SNOW.cover) * clamp(track, 0, 1));
/** Скільки асфальту під двома колесами осі: колії вужчі за машину, тож посередині між ними сніг */
const under = (env, x, z, psi) => { const cx = Math.cos(psi) * SNOW.wheel, cz = -Math.sin(psi) * SNOW.wheel; return (env.trackAt(x + cx, z + cz) + env.trackAt(x - cx, z - cz)) / 2; };

/** Поля, які малювання інтерполює між двома кроками фізики. */
export const POSE = ['rx', 'rz', 'psi', 'psiT', 'y', 'yT', 'pitch', 'roll', 'pitchT', 'rollT', 'dive', 'lean', 'leanT', 'cabPitch', 'cabRoll', 'heave', 'delta', 'spin', 'spinT'];

export function createSim() {
  const s = {
    // положення: rx, rz – задня вісь тягача
    rx: 0, rz: 0, psi: 0, psiT: 0, y: 0, yT: 0, pitch: 0, roll: 0, pitchT: 0, rollT: 0,
    // нахили від прискорень: dive/lean – рама, cabPitch/cabRoll – кабіна на власній підвісці, leanT – напівпричіп
    dive: 0, lean: 0, leanT: 0, cabPitch: 0, cabRoll: 0, heave: 0, vDive: 0, vLean: 0, vLeanT: 0, vCabPitch: 0, vCabRoll: 0, vHeave: 0,
    delta: 0, kappa: 0, spin: 0, spinT: 0,
    v: 0, ax: 0, ay: 0, dir: 1, dirT: 0, gear: 1, shiftT: 0, sinceShift: 9, toGear: 0, clutch: 1 /* частка тяги: перед перемиканням спадає, після нього повертається */, rpm: ENGINE.idle, boost: 0, load: 0, pressure: 0, handbrake: 0,
    fuel: 1, damage: 0, stress: 0, cargoKg: 0, dist: 0, tick: 0,
    mu: 0.78, cr: 0.0065, bump: 0.0025, surface: 'asphalt', snow: 0 /* 0 – снігу під колесами немає, 1 – суцільний */, offroad: false, slip: 0, wheelSlip: 0, braking: false, hitT: 0, artT: 0,
    hold: 0, sag: 0, panic: false, steerK: 1, gLat: 0, brakeT: 20, cruise: 0, cruiseI: 0, halt: 0 /* після сильного удару: напрям, у якому водій гальмує до зупинки й не їде, доки не відпустять газ */, haltT: 0 /* скільки вже стоїть, с */, took: 0, up: { engine: 0, brakes: 0, lashing: 0 },
    assist: true, prev: {}, events: Array.from({ length: 8 }, () => ({ impulse: 0, kind: '', vn: 0, target: null })), nEvents: 0
  };
  for (const k of POSE) s.prev[k] = s[k];
  return s;
}

/** Круїз: увімкнути на поточній швидкості (від 30 км/год, з кроком 5) або вимкнути. Повертає км/год або 0. */
export function toggleCruise(s) { s.cruiseI = s.load * 0.6; s.cruise = s.cruise > 0 || s.dir < 0 || s.v < 7.6 ? 0 : Math.min(90, Math.round(s.v * 3.6 / 5) * 5) / 3.6; return Math.round(s.cruise * 3.6); }
export function setUpgrades(s, o = {}) { for (const k of ['engine', 'brakes', 'lashing']) if (Number.isFinite(o[k])) s.up[k] = clamp(Math.round(o[k]), 0, 2); }
export const totalMass = s => MASS.tractor + MASS.trailer + s.cargoKg;
export const startGear = s => (totalMass(s) < 20000 ? 4 : totalMass(s) < 32000 ? 3 : 2);

/** Поставити автопоїзд рівно; x, z – центр тягача. Пальне, пошкодження й вантаж не змінюються. */
export function placeSim(s, x, z, heading, env) {
  s.psi = s.psiT = heading; s.rx = x + Math.sin(heading) * TRACTOR_BOX.c; s.rz = z + Math.cos(heading) * TRACTOR_BOX.c;
  for (const k of ['v', 'ax', 'ay', 'delta', 'kappa', 'pressure', 'load', 'boost', 'dive', 'lean', 'leanT', 'cabPitch', 'cabRoll', 'heave', 'vDive', 'vLean', 'vLeanT', 'vCabPitch', 'vCabRoll', 'vHeave', 'shiftT', 'dirT', 'slip', 'abs', 'wheelSlip', 'nEvents', 'hitT', 'artT', 'spin', 'spinT', 'hold', 'sag', 'toGear', 'gLat', 'cruise', 'cruiseI', 'halt', 'haltT', 'took']) s[k] = 0; s.clutch = 1; s.panic = false;
  s.dir = 1; s.gear = startGear(s); s.rpm = ENGINE.idle; s.tick = 0;
  ground(s, env, 0);
  for (const k of POSE) s.prev[k] = s[k];
}

export function tractorBox(s, out) {
  out.x = s.rx - Math.sin(s.psi) * TRACTOR_BOX.c; out.z = s.rz - Math.cos(s.psi) * TRACTOR_BOX.c;
  out.heading = s.psi; out.hw = TRACTOR_BOX.hw; out.hl = TRACTOR_BOX.hl; out.speed = s.v; return out;
}
export function trailerBox(s, out) {
  out.x = s.rx - Math.sin(s.psi) * HI - Math.sin(s.psiT) * TRAILER_BOX.c; out.z = s.rz - Math.cos(s.psi) * HI - Math.cos(s.psiT) * TRAILER_BOX.c;
  out.heading = s.psiT; out.hw = TRAILER_BOX.hw; out.hl = TRAILER_BOX.hl; out.speed = s.v; return out;
}

const toward = (v, t, d) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));
function heightSide(env, x, z, psi, half) { return env.heightAt(x + Math.cos(psi) * half, z - Math.sin(psi) * half); }

/** Висоти й нахили з рельєфу під осями. h = 0 – одразу, без згладжування. */
function ground(s, env, h) {
  const sn = Math.sin(s.psi), cs = Math.cos(s.psi), fx = s.rx - sn * L, fz = s.rz - cs * L;
  const fr = heightSide(env, fx, fz, s.psi, 1), fl = heightSide(env, fx, fz, s.psi, -1), rr = heightSide(env, s.rx, s.rz, s.psi, 0.95), rl = heightSide(env, s.rx, s.rz, s.psi, -0.95);
  const kx = s.rx - sn * HI, kz = s.rz - cs * HI, tx = kx + Math.sin(s.psiT) * LT, tz = kz + Math.cos(s.psiT) * LT;
  const tr = heightSide(env, tx, tz, s.psiT, 1), tl = heightSide(env, tx, tz, s.psiT, -1);
  const yr = (rr + rl) / 2, yf = (fr + fl) / 2, yt = (tr + tl) / 2, yk = yr + (yf - yr) * HI / L;
  const p = Math.atan((yf - yr) / L), r = Math.atan(((fr - fl) / 2 + (rr - rl) / 1.9) / 2), pt = Math.atan((yk - yt) / LT), rt = Math.atan((tr - tl) / 2);
  if (h > 0) {
    s.y = toward(s.y, yr, 4 * h); s.yT = toward(s.yT, yt, 4 * h);
    s.pitch = chase(s.pitch, p, 0.05, h); s.roll = chase(s.roll, r, 0.07, h); s.pitchT = chase(s.pitchT, pt, 0.05, h); s.rollT = chase(s.rollT, rt, 0.07, h);
  } else { s.y = yr; s.yT = yt; s.pitch = p; s.roll = r; s.pitchT = pt; s.rollT = rt; }
}

function surfaces(s, env) {
  const sn = Math.sin(s.psi), cs = Math.cos(s.psi), kx = s.rx - sn * HI, kz = s.rz - cs * HI;
  const fx = s.rx - sn * L, fz = s.rz - cs * L, tx = kx + Math.sin(s.psiT) * LT, tz = kz + Math.cos(s.psiT) * LT;
  const a = env.surfaceAt(fx, fz), b = env.surfaceAt(s.rx, s.rz), c = env.surfaceAt(tx, tz);
  const A = SURFACES[a] ?? SURFACES.asphalt, B = SURFACES[b] ?? SURFACES.asphalt, C = SURFACES[c] ?? SURFACES.asphalt, w = env.wetness;
  if (env.snow > 0.5) { const t = env.trackAt ? under(env, fx, fz, s.psi) * 0.25 + under(env, s.rx, s.rz, s.psi) * 0.35 + under(env, tx, tz, s.psiT) * 0.4 : 0; s.mu = snowGrip(t); s.snow = 1 - t; }
  else { s.mu = grip(a, w) * 0.25 + grip(b, w) * 0.35 + grip(c, w) * 0.4; s.snow = 0; }
  s.cr = A.cr * 0.2 + B.cr * 0.3 + C.cr * 0.5; s.bump = Math.max(A.bump, B.bump);
  s.surface = b; s.offroad = a === 'grass' || b === 'grass';
}

/** Подія удару. local – точка й напрям у системі частини (тягач: задня вісь, причіп: шворінь; x праворуч, z назад); напрям – від перешкоди в машину. */
function emit(s, kind, impulse, vn, target, part, x, z, nx, nz, half, lx, lz, dx, dz) {
  if (s.nEvents >= s.events.length) return;
  const e = s.events[s.nEvents++], l = e.local ??= { x: 0, z: 0, dx: 0, dz: 0 }; e.kind = kind; e.impulse = impulse; e.vn = vn; e.target = target;
  e.part = part; e.x = x; e.z = z; e.nx = nx; e.nz = nz; e.half = half; l.x = lx; l.z = lz; l.dx = dx; l.dz = dz;
}
/** Складання автопоїзда: напівпричіп тисне на задній ріг кабіни з того боку, куди повернув тягач. */
function emitFold(s, th, m, v) {
  const x = Math.sign(th) * 0.9, z = -2.93, sn = Math.sin(s.psi), cs = Math.cos(s.psi);
  emit(s, 'trailer', m * v * 0.3, v, null, 0, s.rx + cs * x + sn * z, s.rz - sn * x + cs * z, -sn, -cs, 0.25, x, z, 0, -1);
}

function pickGear(s, accel, resist, h) {
  s.sinceShift += h;
  if (s.dir < 0) { s.gear = -1; return; }
  if (s.gear < 1) { s.gear = startGear(s); return; }
  const v = Math.abs(s.v), k = v / DIM.wheelR * RPM, first = startGear(s);
  if (v < 0.6) { s.gear = first; return; }
  if (s.shiftT > 0 || s.toGear || s.sinceShift < 0.7) return;
  if (v > DRIVE.limiter - 1) accel = Math.min(accel, 0.3);                // біля обмежувача – найекономніша передача
  const rpm = k * ratioOf(s.gear), up = 1250 + 450 * accel, down = 900 + 250 * accel;
  let g = s.gear;
  if (rpm > up && g < 12) {
    g++;
    // легкий автопоїзд перестрибує через передачу
    if (g < 12 && k * ratioOf(g + 1) > down + 60 && totalMass(s) < 22000) g++;
    const F = engineTorque(k * ratioOf(g)) * ratioOf(g) * ENGINE.eff / DIM.wheelR;
    if (accel > 0.5 && F < resist * 1.08 && rpm < 1850) g = s.gear;     // на підйомі не вмикати передачу, яку двигун не потягне
  } else if (rpm < down && g > first) {
    while (g > first && k * ratioOf(g) < down + 120) g--;
  }
  if (g !== s.gear) s.toGear = g;
}

/** Перемикання без ривка: тяга спадає за SHIFT.off, передача, пауза, тяга повертається за SHIFT.on. Разом тяги втрачено майже стільки ж, як за миттєвого розриву */
const SHIFT = { off: 0.30, on: 0.42 };
function shifting(s, braking, h) {
  if (s.toGear && braking) { s.gear = s.toGear; s.toGear = 0; s.clutch = 1; s.sinceShift = 0; s.shiftT = 0.28 + 0.02 * s.gear; return; }   // під гальмами двигун сповільнює, як і раніше: шлях той самий
  if (s.toGear && s.gear > 0 && s.dir > 0) { if ((s.clutch -= h / SHIFT.off) > 0) return; s.gear = s.toGear; s.toGear = 0; s.clutch = 0; s.sinceShift = 0; s.shiftT = 0.01 + 0.01 * s.gear; return; }
  s.toGear = 0; if (s.shiftT <= 0 && s.clutch < 1) s.clutch = Math.min(1, Math.max(0, s.clutch) + h / SHIFT.on);
}

const KEY = { s: 1.7, cut: 0.70, kick: 0.75, calm: 0.15 };
function steering(s, input, env, h) {
  const v = s.v, v2 = v * v, sp = Math.abs(v), auto = s.assist && s.dir < 0, gain = auto ? 1 : s.steerK;   // чутливість стосується гравця, а не регулятора заднього ходу
  const max = Math.min(DRIVE.steerMax, Math.atan(L * DRIVE.steerLat * (1 + DRIVE.understeer * v2) / Math.max(v2, 1e-3)));
  // Клавіша дає лише «0 або 1», тому довгий натиск набирає викрут поступово, а короткий – одразу відчутний: перші частки секунди кермо йде швидше.
  // KEY: s – за скільки секунд натиск стає повним, cut – скільки викруту бракує на початку, kick – у скільки разів швидший початок. На повільному ході у дворі все це не заважає
  const cmd = clamp(input.steer || 0, -1, 1), full = Math.abs(cmd) > 0.98, fast = clamp((sp - 3) / 5, 0, 1); s.hold = full ? Math.min(1, s.hold + gain * h / KEY.s) : Math.max(0, s.hold - h * 4);
  const held = s.hold * KEY.s, kick = full ? 1 + fast * (KEY.kick * Math.max(0, 1 - held / 0.22) - KEY.calm * clamp((held - 0.15) / 0.2, 0, 1)) : 1;
  const soft = full ? (1 - (1 - s.hold) * Math.min(KEY.cut, sp * 0.085)) * (env.snow > 0.5 ? Math.min(1, 0.9 * s.mu * G / DRIVE.steerLat + 0.6 * (1 - fast)) : 1) : 1;
  let target = -cmd * max * soft, T = 0.75 + 0.03 * sp;
  if (auto) {
    // Помічник заднього ходу: гравець задає, куди піде корма, а кут складання утримує регулятор – як у легковика.
    const th = s.psi - s.psiT, ref = -clamp(input.steer || 0, -1, 1) * 0.62;
    const w = (-Math.sin(th) / LT - 0.45 * (th - ref)) / (1 - HI * Math.cos(th) / LT);   // бажана швидкість повороту на 1 м шляху назад
    target = clamp(Math.atan(-w * L), -DRIVE.steerMax, DRIVE.steerMax); T = 0.6;
  }
  const back = target === 0 || Math.sign(target) !== Math.sign(s.delta) || Math.abs(target) < Math.abs(s.delta);
  // відпущене кермо вертається саме: від малого кута – спокійно, від великого – швидко
  const home = cmd === 0 && !auto ? 1.7 - 0.9 * fast * Math.max(0, 1 - Math.abs(s.delta) / (0.3 * max)) : 1.7;
  s.delta = toward(s.delta, target, max / T * (back ? home : kick) * gain * h);
  s.delta = clamp(s.delta, -DRIVE.steerMax, DRIVE.steerMax);
  const th = s.psi - s.psiT;
  if (s.dir > 0 && Math.abs(th) > 0.95 && Math.sign(s.delta) === Math.sign(th)) {
    // уперед водій сам відпускає кермо, щоб не скластися: за 70° тягач повертає рівно настільки, наскільки встигає напівпричіп
    const e = Math.abs(th), k = (Math.sin(e) / LT + 0.6 * Math.max(0, DRIVE.articForward - e)) / (1 - HI * Math.cos(e) / LT), lim = Math.atan(k * L);
    s.delta = clamp(s.delta, -lim, lim);
  }
  let k = Math.tan(s.delta) / (L * (1 + DRIVE.understeer * v2));
  const lim = 0.82 * s.mu * G / Math.max(v2, 0.01);
  s.slip = Math.abs(k) > lim ? Math.min(1, Math.abs(k) / lim - 1 + 0.2) : 0;             // передок пливе назовні
  k = clamp(k, -lim, lim);
  s.kappa = chase(s.kappa, k, 0.05 + 0.007 * sp, h);
}

function spring(s, x, vx, target, w, z, h) { s[vx] += (w * w * (target - s[x]) - 2 * z * w * s[vx]) * h; s[x] += s[vx] * h; }

/** Наскільки удар об це м'якший за стіну. Легковик – 0.2: сильний удар на 60 км/год коштує близько 4 тис. ₴, помітно, але гра лишається спокійною */
const PAD = { car: 0.2, barrier: 0.7 };
/** Сильний удар: круїз вимкнути, далі водій гальмує сам. Стояв – гальмувати нічого */
function halt(s, vn) { if (vn > BLOW.stop && Math.abs(s.v) > 0.5) { s.halt = Math.sign(s.v); s.haltT = 0; s.cruise = s.cruiseI = 0; s.pressure = Math.max(s.pressure, BLOW.ready); } }
/** Ціна удару: пошкодження, напруга у вантажі. a – швидкість зближення, soft – наскільки м'яка перешкода */
function harm(s, a, soft) { s.damage = Math.min(1, s.damage + 0.0026 * a * a * soft); if (s.cargoKg > 0) s.stress = Math.min(1, s.stress + 0.02 * a * soft * UPGRADES.lashing.stress[s.up.lashing]); s.hitT = 0.3; }
/**
 * Відгук фури на удар, який знайшов потік (crash.js відкидає авто раніше, ніж його торкнеться фізика фури, тож contacts такого удару вже не бачить).
 * k – запис із sim.knocks: { vn – швидкість зближення, nx, nz – від фури до машини, x, z, half, part: 0 тягач | 1 напівпричіп, mass, car }. Подію кладе в s.events
 */
export function struck(s, k) {
  const a = k.vn; if (!(a > 0)) return; const m = totalMass(s), mc = k.mass ?? MASS.car, along = (-Math.sin(s.psi) * k.nx - Math.cos(s.psi) * k.nz) * Math.sign(s.v);
  const drop = Math.max(1.1 * mc / (m + mc), BLOW.take * clamp((a - BLOW.from) / (BLOW.full - BLOW.from), 0, 1)) * a * Math.max(0, along);
  halt(s, a); s.v = Math.sign(s.v) * Math.max(0, Math.abs(s.v) - Math.max(0, drop - s.took)); s.took = 0;   // took – те, що цей самий удар уже забрав у contacts
  if (a <= 0.7 || s.hitT > 0) return; harm(s, a, PAD.car);
  const T = k.part ? TRAILER_BOX : TRACTOR_BOX, box = k.part ? trailerBox(s, boxB) : tractorBox(s, boxA), sn = Math.sin(box.heading), cs = Math.cos(box.heading), dx = k.x - box.x, dz = k.z - box.z, nr = -(k.nx * cs - k.nz * sn), nf = k.nx * sn + k.nz * cs, nose = Math.abs(nf) >= Math.abs(nr);
  const r = nose ? clamp(dx * cs - dz * sn, -T.hw, T.hw) : nr < 0 ? T.hw : -T.hw, f = nose ? (nf < 0 ? T.hl : -T.hl) : clamp(-dx * sn - dz * cs, -T.hl, T.hl);
  emit(s, 'car', MASS.car * a, a, k.car ?? null, k.part ? 1 : 0, box.x + cs * r - sn * f, box.z - sn * r - cs * f, -k.nx, -k.nz, Math.max(0.06, k.half ?? 0.3), r, -(T.c + f), nr, -nf);
}

const hit = { nx: 0, nz: 0, depth: 0, px: 0, pz: 0 }, boxA = {}, boxB = {}, patch = {};
function contacts(s, env) {
  const list = env.colliders, n = env.nColliders | 0;
  if (!n) return;
  for (let it = 0; it < 2; it++) for (let i = 0; i < n; i++) for (let part = 0; part < 2; part++) {
    const c = list[i], box = part ? trailerBox(s, boxB) : tractorBox(s, boxA);
    if (!obbHit(box, c, hit)) continue;
    if (c.kind === 'car') graze(box, c, -1, hit); const { nx, nz } = hit, d = Math.min(hit.depth, 0.3) + 1e-4; contactPatch(box, c, hit, patch);
    // важіль: тягач обертається навколо центра, напівпричіп – навколо шворня
    const kx = s.rx - Math.sin(s.psi) * HI, kz = s.rz - Math.cos(s.psi) * HI;
    const ox = part ? kx : box.x, oz = part ? kz : box.z, lx = hit.px - ox, lz = hit.pz - oz;
    const arm = lz * nx - lx * nz;                                       // момент одиничної сили навколо +y
    const I = part ? (4 * TRAILER_BOX.hl * TRAILER_BOX.hl) / 3 : (box.hw * box.hw + box.hl * box.hl) / 3;
    const lam = d / (1 + arm * arm / I);
    // швидкість точки контакту на одиницю швидкості тягача
    const fx = -Math.sin(s.psi), fz = -Math.cos(s.psi);
    let ux = fx, uz = fz, w = s.kappa;
    if (part) {
      const th = s.psi - s.psiT; w = (Math.sin(th) + HI * s.kappa * Math.cos(th)) / LT;
      ux += s.kappa * HI * -Math.cos(s.psi); uz += s.kappa * HI * Math.sin(s.psi);
    }
    const qx = part ? lx : hit.px - s.rx, qz = part ? lz : hit.pz - s.rz;  // тягач рухається навколо задньої осі
    ux += w * qz; uz -= w * qx;
    const cs = c.speed || 0, cn = -(Math.sin(c.heading) * nx + Math.cos(c.heading) * nz) * cs;
    const un = ux * nx + uz * nz, vn = un * s.v - cn;
    const dpsi = lam * arm / I;
    s.rx += lam * nx; s.rz += lam * nz;
    if (part) s.psiT += dpsi;
    else {
      // поворот навколо центра коробки, а не задньої осі
      const bx = s.rx - Math.sin(s.psi) * TRACTOR_BOX.c, bz = s.rz - Math.cos(s.psi) * TRACTOR_BOX.c;
      s.psi += dpsi; s.rx = bx + Math.sin(s.psi) * TRACTOR_BOX.c; s.rz = bz + Math.cos(s.psi) * TRACTOR_BOX.c;
    }
    if (vn < 0) {
      // удар лише забирає швидкість, ніколи не додає
      if (c.kind === 'car') {
        // авто легке й рухоме: обмін імпульсом за відносною швидкістю, а далі автопоїзд упирається й вирівнює хід з авто
        const was = Math.abs(s.v); halt(s, -vn); const m = totalMass(s), u = clamp(un, -1, 1); s.v += u * -vn * 1.15 * MASS.car / (m + MASS.car);
        const to = Math.abs(u) > 0.35 ? clamp(cn / u, -DRIVE.limiter, DRIVE.limiter) : s.v * (1 - u * u); if (Math.abs(to) < Math.abs(s.v)) s.v = toward(s.v, to, 25 * STEP); s.took += Math.max(0, was - Math.abs(s.v));
      } else if (un * s.v < 0) s.v *= clamp(1 - Math.min(1, un * un) * 1.06, -0.06, 1);
      const a = -vn;
      if (a > 0.7 && s.hitT <= 0) {
        const soft = PAD[c.kind] ?? 1;
        harm(s, a, soft); emit(s, c.kind, (c.kind === 'car' ? MASS.car : totalMass(s)) * a, a, c, part, patch.x, patch.z, nx, nz, patch.half, patch.r, -((part ? TRAILER_BOX : TRACTOR_BOX).c + patch.f), patch.nr, -patch.nf);
      }
    }
  }
}

/**
 * Один крок фізики.
 * @param input { throttle, brake, steer, handbrake, auto? – веде гра } – як у src/core/input.js
 * @param env   { heightAt, surfaceAt, wetness, snow: 0|1, trackAt?(x, z) → 0…1, colliders, nColliders }
 */
export function stepSim(s, input, env) {
  const h = STEP, p = s.prev;
  for (let i = 0; i < POSE.length; i++) p[POSE[i]] = s[POSE[i]];
  if (s.tick++ % 4 === 0) surfaces(s, env);
  s.hitT -= h; if (s.hitT <= 0) s.took = 0;

  // Газ і гальмо залежать від напряму: «назад» після зупинки вмикає задній хід, «вперед» – знову перший.
  const fwd = clamp(input.throttle || 0, 0, 1), back = clamp(input.brake || 0, 0, 1);
  let accel = s.dir > 0 ? fwd : back, brk = s.dir > 0 ? back : fwd;
  if (Math.abs(s.v) < 0.25 && brk > 0.1 && accel < 0.1) { s.dirT += h; if (s.dirT > 0.45) { s.dir = -s.dir; s.dirT = 0; s.sinceShift = 0; s.shiftT = 0.25; } } else s.dirT = 0;
  // Після сильного удару: гальмує до зупинки, газ не діє. Далі їхати можна, коли газ відпустили (автопілот – постоявши); здати назад – одразу
  if (s.halt) {
    if (s.dir !== s.halt) s.halt = 0;
    else if (s.haltT === 0 && s.v * s.halt > 0.05) { accel = 0; brk = Math.max(brk, BLOW.brake); }
    else { s.haltT += h; if (input.auto ? s.haltT > BLOW.wait : accel < 0.05) s.halt = 0; accel = 0; }
  }
  if (input.handbrake) accel = 0;
  s.handbrake = input.handbrake ? 1 : 0; s.braking = brk > 0.02 || !!input.handbrake;
  // круїз: тримає швидкість газом, на спуску – сповільнювачем; гальмо, ручник і задній хід вимикають
  let retard = 0;
  if (s.cruise > 0) {
    if (brk > 0.05 || input.handbrake || s.dir < 0 || Math.abs(s.v) < 5) s.cruise = s.cruiseI = 0;
    else { const e = s.cruise - s.v; if (accel < 0.05) { s.cruiseI = clamp(s.cruiseI + e * 0.10 * h, 0, 0.9); accel = clamp(e * 0.55 + s.cruiseI, 0, 1); retard = clamp((-e - 0.5) * 0.05, 0, 0.12); } }
  }
  s.load = chase(s.load, accel, accel > s.load ? 0.24 : 0.12, h); s.boost = chase(s.boost, accel * clamp((s.rpm - 700) / 500, 0, 1), accel > s.boost ? 0.75 : 0.3, h);

  steering(s, input, env, h);

  // --- двигун і трансмісія
  const m = totalMass(s), v0 = s.v, sp = Math.abs(v0), weight = m * G;
  const roll = s.cr * weight + DRIVE.dragArea * v0 * v0;
  const slope = (MASS.tractor * Math.sin(s.pitch) + (m - MASS.tractor) * Math.sin(s.pitchT)) * G;
  pickGear(s, accel, roll + Math.max(0, slope), h); shifting(s, brk > 0.05, h);
  const ratio = ratioOf(s.gear), coupled = sp / DIM.wheelR * ratio * RPM, cap = s.fuel <= 0 ? 0.22 : 1 - 0.35 * s.damage;
  let torque = 0;
  if (s.shiftT > 0) { s.shiftT -= h; s.rpm = chase(s.rpm, Math.max(ENGINE.idle, coupled), 0.11, h); }
  else if (coupled < ENGINE.launch) {
    s.rpm = chase(s.rpm, Math.max(coupled, ENGINE.idle + (ENGINE.launch - ENGINE.idle) * Math.min(1, accel * 1.4)), 0.16, h);   // зчеплення буксує
    torque = engineTorque(s.rpm) * s.load;
  } else {
    s.rpm = chase(s.rpm, Math.min(coupled, ENGINE.max + 150), 0.03, h);
    torque = accel > 0.02 ? engineTorque(s.rpm) * s.load : -(120 + 0.16 * s.rpm);
  }
  if (torque > 0) {
    torque *= (0.6 + 0.4 * s.boost) * cap * UPGRADES.engine.torque[s.up.engine];
    torque *= s.dir > 0 ? clamp((DRIVE.limiter + 0.2 - sp) / 0.6, 0, 1) : clamp((DRIVE.reverseMax - sp) / 0.5, 0, 1);
  }
  let drive = torque * s.clutch * ratio * ENGINE.eff / DIM.wheelR;
  const hold = (MASS.driveAxleEmpty + MASS.driveAxleShare * s.cargoKg) * G * s.mu;
  // тягу обмежує зчеплення ведучої осі; на повільному ході запас, щоб автопоїзд не застряг на мокрому узвозі
  const trac = Math.max(hold, sp < 3 ? 1.2 * (roll + Math.abs(slope)) : 0);
  s.wheelSlip = drive > trac ? 1 : 0;
  drive = clamp(drive, -hold, Math.min(trac, m * 1.75 + roll + Math.max(0, slope)));

  // --- гальма: тиск росте швидко до середини й повільніше далі, тож короткий натиск гальмує м'яко
  const UB = UPGRADES.brakes; s.pressure = brk > s.pressure ? toward(s.pressure, brk, (s.pressure < 0.45 ? 1.9 : 0.62) * UB.rise[s.up.brakes] * h) : toward(s.pressure, brk, 4 * h);
  const latF = m * Math.abs(s.ay), fric = Math.sqrt(Math.max(env.snow > 0.5 ? (0.5 * s.mu) ** 2 : 0.04, (UB.abs[s.up.brakes] * s.mu) ** 2 - (latF / weight) ** 2)) * weight;
  let brake = s.pressure * DRIVE.brakeMaxN * UB.force[s.up.brakes] + retard * weight;
  if (s.handbrake) brake = Math.max(brake, 0.55 * s.mu * weight);
  // Зупинка без ривка: на останніх 3 км/год водій відпускає гальма. Екстрене гальмування (до упору зі швидкості понад 30 км/год) – як було
  s.panic = brk > 0.95 && sp > 8.33 ? true : brk < 0.05 || v0 === 0 ? false : !!s.panic;
  if (!s.panic && !s.handbrake && s.v * s.dir > 0 && sp < SOFT.from) { const low = SOFT.last * m + Math.max(0, -slope * s.dir); brake = Math.min(brake, low + Math.max(0, brake - low) * sp / SOFT.from); }
  if (sp < 0.35 && accel < 0.03) brake = Math.max(brake, sp < 0.05 || s.v * s.dir < 0 ? 0.25 * weight : SOFT.last * m + Math.abs(slope));   // автоутримання на місці
  if (sp > DRIVE.limiter + 0.8) brake += 0.05 * weight;                                   // сповільнювач на спуску
  s.abs = brake > fric && sp > 1.5 ? 1 : 0;
  brake = Math.min(brake, fric);
  s.brakeT = heatBrakes(s.brakeT, Math.min(brake, s.pressure * DRIVE.brakeMaxN * UB.force[s.up.brakes]), v0, h);   // лише показ, сили не змінює

  // --- поздовжній рух
  const eff = m * (1.04 + 0.0004 * ratio * ratio), free = drive * s.dir - slope, res = roll + brake, sg = Math.sign(v0 || free);
  let v = v0;
  if (v0 === 0 && Math.abs(free) <= res) v = 0;
  else { v = v0 + (free - sg * res) / eff * h; if (v0 !== 0 && v * v0 < 0) v = 0; }
  s.ax = chase(s.ax, (v - v0) / h, 0.06, h); s.v = v;

  // --- кінематика тягача й напівпричепа
  const mid = (v + v0) / 2, w = mid * s.kappa, psiM = s.psi + w * h / 2, th0 = s.psi - s.psiT;
  s.rx -= Math.sin(psiM) * mid * h; s.rz -= Math.cos(psiM) * mid * h;
  s.psi += w * h; s.psiT += (mid * Math.sin(th0) + HI * w * Math.cos(th0)) / LT * h;
  s.ay = mid * w; s.dist += Math.abs(mid) * h; s.artT -= h;
  s.spin += mid * h / DIM.wheelR; s.spinT += mid * Math.cos(th0) * h / DIM.wheelR;
  contacts(s, env);
  const th = s.psi - s.psiT;
  if (Math.abs(th) > DRIVE.articMax) {
    const over = s.v < 0 && Math.abs(th) - Math.abs(th0) > -1e-9;            // уперед напівпричіп просто волочиться слідом
    s.psiT = s.psi - Math.sign(th) * DRIVE.articMax;
    if (over) { if (Math.abs(s.v) > 0.8 && s.artT <= 0) { s.damage = Math.min(1, s.damage + 0.01); emitFold(s, th, m, Math.abs(s.v)); s.artT = 1; } s.v = 0; }
  }

  // --- підвіска: рама, кабіна й напівпричіп гойдаються після маневру
  ground(s, env, h);
  const heavy = s.cargoKg / MASS.maxCargo, a = s.sag = chase(s.sag, clamp(s.ax, -7, 4), Math.abs(s.ax) < Math.abs(s.sag) ? 0.20 : 0.06, h);
  spring(s, 'dive', 'vDive', a * 0.0035, 9, 0.45, h); spring(s, 'lean', 'vLean', -s.ay * 0.006, 8, 0.45, h);
  spring(s, 'leanT', 'vLeanT', -s.ay * (0.0065 + 0.007 * heavy), 6.5 - 1.8 * heavy, 0.38, h);
  spring(s, 'cabPitch', 'vCabPitch', a * 0.0075, 7.5, 0.32, h); spring(s, 'cabRoll', 'vCabRoll', -s.ay * 0.0065, 7, 0.32, h);
  const q = s.dist, n = Math.sin(q * 1.13) + Math.sin(q * 2.71 + 1.3) * 0.7 + Math.sin(q * 0.41 + 0.6) * 0.8;
  spring(s, 'heave', 'vHeave', n * s.bump * Math.min(1, sp / 6), 11, 0.4, h);

  // --- вантаж, пальне
  // Псують вантаж ривки: екстрене гальмування, тривалий крутий поворот, занос, їзда узбіччям. Підрулювання згладжує фільтр.
  s.gLat = chase(s.gLat, Math.abs(s.ay) / G, 0.4, h);
  if (s.cargoKg > 0) {
    const rough = s.surface === 'grass' ? 0.09 : s.surface === 'shoulder' ? 0.045 : 0;
    const ex = Math.max(0, s.gLat - CARGO.lat) + 0.9 * Math.max(0, Math.abs(s.ax) / G - CARGO.lon) + (sp > 6 ? 0.08 * s.slip + rough * Math.min(1, (sp - 6) / 12) : 0);
    s.stress = Math.min(1, s.stress + CARGO.rate * UPGRADES.lashing.stress[s.up.lashing] * ex * h);
  }
  const kW = Math.max(0, torque) * s.rpm / RPM / 1000;
  s.fuel = Math.max(0, s.fuel - (kW * ENGINE.bsfc / 3600 + ENGINE.idleKgS) * ENGINE.fuelGameFactor / ENGINE.tankKg * h);
}
