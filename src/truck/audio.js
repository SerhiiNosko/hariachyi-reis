// Звук вантажівки: усе синтезовано WebAudio, без файлів. audioCtx може бути null – тоді тиша.
// Коли гра на паузі (update не викликають), звук сам згасає за третину секунди.
import { rng } from './model/kit.js';

const CYL = [1, 0.93, 1.05, 0.96, 1.07, 0.94];
/** Цикл шестициліндрового дизеля за заданих обертів: 132 спалахи (понад дві секунди за 1200 об/хв, щоб візерунок не повторювався щосекунди), кінець стикується з початком. growl – бас вихлопу, clatter – дзенькіт форсунок. */
function engineLoop(ctx, rpm, growl, clatter, seed) {
  const N = 132, sr = ctx.sampleRate, fire = 60 / rpm / 3, n = Math.round(N * fire * sr), buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0), r = rng(seed), len = Math.round(sr * 0.09); let lp = 0;
  const fade = (tau, f = 0) => Float32Array.from({ length: len }, (_, k) => Math.exp(-k / sr / tau) * (f ? Math.sin(6.283 * f * k / sr) : 1)), A = fade(0.018), B = fade(0.014), C = fade(0.010), D = fade(0.012), X = fade(0.0022), Y = fade(0.0026, 1780), Z = fade(0.0016, 2950);   // згасання – наперед: довша петля готується не довше за коротку
  for (let i = 0; i < N; i++) {
    const at = Math.round((i * fire + (r() - 0.5) * fire * 0.035) * sr), a = CYL[i % 6] * (0.95 + r() * 0.10), w0 = 6.283 * (75 + 7 * r()) / sr;
    for (let k = 0; k < len; k++) {
      const w = r() * 2 - 1, p = w0 * k; lp += (w - lp) * 0.45;
      // основний тон тихіший за другий і третій: тепло лежить на 100–300 Гц, де його відтворюють і малі динаміки, а гулу нижче за 100 Гц мало
      d[(((at + k) % n) + n) % n] += a * (growl * (0.22 * Math.sin(p) * A[k] + 0.85 * Math.sin(p * 2.03 + 0.4) * B[k] + 0.50 * Math.sin(p * 3.9) * C[k] + 0.22 * lp * D[k]) + clatter * ((w - lp) * 0.5 * X[k] + 0.3 * Y[k] + 0.2 * Z[k]));
    }
  }
  let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] / m * 1.6) * 0.8; return buf;
}
/** Безшовний шум: pink – м'який; cut, Гц – зрізати гул, нижчий за цю частоту (двічі по 6 дБ на октаву). */
function noiseLoop(ctx, sec, pink, seed, cut = 0) { const sr = ctx.sampleRate, n = Math.round(sec * sr), x = Math.round(sr * 0.08), raw = new Float32Array(n + x), r = rng(seed); let a = 0, b = 0, c = 0; for (let i = 0; i < n + x; i++) { const w = r() * 2 - 1; if (pink) { a = 0.997 * a + w * 0.029; b = 0.963 * b + w * 0.05; c = 0.57 * c + w * 0.14; raw[i] = (a + b + c + w * 0.03) * 1.9; } else raw[i] = w; } if (cut) for (let q = 0; q < 2; q++) { const h = 6.283 * cut / sr; let lo = 0; for (let i = 0; i < n + x; i++) { lo += (raw[i] - lo) * h; raw[i] -= lo; } } const buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0); for (let i = 0; i < n; i++) { const k = i < x ? i / x : 1; d[i] = i < x ? raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k) : raw[i]; } return buf; }

export function createAudio(ctx) {
  if (!ctx) return { update() {}, impact() {}, bump() {}, horn() {}, setVolume() {}, dispose() {} };
  const live = [], gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, filter = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const loop = (buf, to, rate = 1, from = 0) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, from); live.push(s); return s; }, osc = (type, f, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); live.push(o); return o; };
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; // м'який обмежувач: до 0,75 не змінює нічого, а сильний удар не хрипить
  const half = gain(0.5), curve = new Float32Array(1025), shaper = ctx.createWaveShaper(); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 2, m = Math.abs(x); curve[i] = Math.sign(x) * (m < 0.75 ? m : 0.75 + 0.23 * Math.tanh((m - 0.75) / 0.23)); } shaper.curve = curve; comp.connect(half); half.connect(shaper); shaper.connect(ctx.destination);
  const volume = gain(1, comp), master = gain(0, volume), wall = filter('lowpass', 9000, 0.4, master), out = gain(1, wall), inside = gain(1, master);
  // двигун: три петлі, записані на різних обертах, перетікають одна в одну
  const tone = filter('lowpass', 1500, 0.5, out), L = [{ rpm: 620, g: 0.75, c: 0.95 }, { rpm: 1150, g: 1, c: 0.55 }, { rpm: 1750, g: 0.9, c: 0.75 }].map((e, i) => { const g = gain(0, tone); return { ...e, gain: g, src: loop(engineLoop(ctx, e.rpm, e.g, e.c, 40 + i), g) }; });
  const subG = gain(0, out), sub = osc('sine', 30, subG), white = noiseLoop(ctx, 2.3, false, 8), pink = noiseLoop(ctx, 3.1, true, 9), air = noiseLoop(ctx, 11, true, 10, 70);   // air – дорога й вітер: одна довга петля з різних місць і з різною швидкістю, тож разом вони не повторюються
  const turboG = gain(0, out), turboF = filter('bandpass', 2400, 9, turboG), whistleG = gain(0, out), whistle = osc('sine', 2400, whistleG); loop(white, turboF);
  const roadG = gain(0, out), roadF = filter('bandpass', 320, 0.6, roadG), windG = gain(0, out), windF = filter('lowpass', 500, 0.3, windG), wetG = gain(0, out), wetF = filter('highpass', 2600, 0.4, wetG), skidG = gain(0, out), skidF = filter('bandpass', 980, 7, skidG), rainG = gain(0, inside), rainF = filter('bandpass', 1500, 0.5, rainG);
  loop(air, roadF); loop(air, windF, 0.83, 4.7); loop(white, wetF); loop(white, skidF); loop(pink, rainF);
  const beepG = gain(0, out); osc('square', 1080, filter('lowpass', 2400, 0.5, beepG));

  const set = (p, v, tau = 0.04) => p.setTargetAtTime(v, ctx.currentTime, tau);
  /** Короткий шумовий постріл: пневматика, клацання, удар. */
  function burst(type, f, q, vol, len, to = out, f2 = f) { const t = ctx.currentTime, s = ctx.createBufferSource(), g = ctx.createGain(), b = ctx.createBiquadFilter(); s.buffer = white; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, t + len); s.connect(b).connect(g).connect(to); s.start(t, (t * 7.3) % 1.5, len + 0.05); s.onended = () => { s.disconnect(); b.disconnect(); g.disconnect(); }; }
  function thump(f, vol, len, to = out) { const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0004, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len + 0.02); o.onended = () => { o.disconnect(); g.disconnect(); }; }
  /** Брязкіт вантажу: негармонійні обертони сталі або глухий стук ящиків. */
  function clank(vol, kind) {
    const t = ctx.currentTime, wood = kind === 'crates', base = wood ? 190 + Math.random() * 60 : 520 + Math.random() * 260, g = ctx.createGain(), f = filter('lowpass', wood ? 900 : 4200, 0.5, g); g.connect(inside); g.gain.value = 1;
    const P = wood ? [[1, 1, 0.07], [2.3, 0.4, 0.05]] : [[1, 0.6, 0.32], [2.32, 0.5, 0.24], [3.86, 0.35, 0.17], [5.9, 0.22, 0.11]]; P.forEach(([k, a, len], i) => { const o = ctx.createOscillator(), e = ctx.createGain(); o.frequency.value = base * k; e.gain.setValueAtTime(vol * a, t); e.gain.exponentialRampToValueAtTime(0.0003, t + len); o.connect(e).connect(f); o.start(t); o.stop(t + len + 0.02); o.onended = () => { o.disconnect(); e.disconnect(); if (!i) { f.disconnect(); g.disconnect(); } }; });
    burst('bandpass', wood ? 420 : 2400, 1.5, vol * 0.7, 0.05, inside);
  }
  /** Стук пряжки послабленого ременя об борт: з кузова, тому в кабіні приглушений. */
  function tap(vol, at = 0) {
    const t = ctx.currentTime + at, base = 430 * (0.97 + Math.random() * 0.06);
    [[1, 1, 0.10], [2.76, 0.55, 0.07], [5.4, 0.3, 0.04]].forEach(([k, a, len]) => { const o = ctx.createOscillator(), e = ctx.createGain(); o.frequency.value = base * k; e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(vol * a, t + 0.002); e.gain.exponentialRampToValueAtTime(0.0003, t + len); o.connect(e).connect(out); o.start(t); o.stop(t + len + 0.02); o.onended = () => { o.disconnect(); e.disconnect(); }; });
    if (!at) thump(170, vol * 0.9, 0.06);
  }
  /** Те саме, що burst, але з затримкою at: з таких клаптиків складається хрускіт бляхи. */
  function snap(type, f, q, vol, len, at, to, f2 = f) {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), g = ctx.createGain(), b = ctx.createBiquadFilter(); s.buffer = white; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0004, t + len); s.connect(b).connect(g).connect(to); s.start(t, Math.random() * 1.5, len + 0.05); s.onended = () => { s.disconnect(); b.disconnect(); g.disconnect(); };
  }
  function modes(list, vol, at, to) { const t = ctx.currentTime + at; for (const [f, a, len] of list) { const o = ctx.createOscillator(), e = ctx.createGain(); o.frequency.value = f; e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(vol * a, t + 0.002); e.gain.exponentialRampToValueAtTime(0.0003, t + len); o.connect(e).connect(to); o.start(t); o.stop(t + len + 0.02); o.onended = () => { o.disconnect(); e.disconnect(); }; } }
  /** Голос перешкоди: дерево, метал огорожі, бляха авто, бетон */
  function knock(kind, vol) {
    const j = 0.94 + Math.random() * 0.12;
    if (kind === 'tree') { modes([[205 * j, 1, 0.13], [470 * j, 0.7, 0.08], [810 * j, 0.35, 0.05]], 0.75 * vol, 0, inside); snap('bandpass', 1100, 2, 0.5 * vol, 0.05, 0.02, inside); }
    else if (kind === 'building') modes([[160 * j, 1, 0.10], [350 * j, 0.5, 0.06]], 0.7 * vol, 0, inside);
    else modes((kind === 'car' ? [[265, 1, 0.12], [610, 0.6, 0.10], [1240, 0.25, 0.07]] : [[330, 0.8, 0.42], [742, 0.7, 0.36], [1290, 0.45, 0.26], [2130, 0.22, 0.16]]).map(([f, a, l]) => [f * j, a, l]), 0.5 * vol, 0, inside);
  }
  /** Скалки: дзенькіт, що сиплеться пів секунди */
  function glass(vol, n) { snap('highpass', 3200, 0.7, 1.6 * vol, 0.11, 0.015, inside, 5200); for (let i = 0; i < n; i++) modes([[2100 + Math.random() * 3600, 1, 0.05 + 0.10 * Math.random()]], vol * (1 - 0.7 * i / n), 0.05 + 0.55 * Math.random() * i / n + 0.02 * i, inside); }
  let tapN = 0, tapNext = 0.5, stress = 0, clankT = 0, was = { load: 0, press: 0, hand: 0, gear: 0, blink: 0, wipe: 0 }, peak = 0, acc = 1, puffT = 0, vol = 1, note = 0, pull = 0, drift = 0;
  return {
    setVolume(v) { vol = v; volume.gain.setTargetAtTime(v, ctx.currentTime, 0.05); },
    horn() { if (ctx.state !== 'running') return; const t = ctx.currentTime, g = gain(0, out), f = filter('lowpass', 2100, 0.8, g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.05); g.gain.setValueAtTime(0.2, t + 0.75); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.95); for (const h of [233, 294, 349]) for (const k of [0.997, 1.004]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(h * k * 0.93, t); o.frequency.linearRampToValueAtTime(h * k, t + 0.07); o.connect(f); o.start(t); o.stop(t + 1); o.onended = () => { o.disconnect(); if (h === 349 && k > 1) { f.disconnect(); g.disconnect(); } }; } },
    /** Удар: vn – швидкість зближення, м/с; kind – перешкода; r – { level, broke } з dents.js. Бетон глухий, метал дзвенить, дерево стукає, авто хрумтить бляхою. */
    impact(vn, kind, r = null) {
      if (ctx.state !== 'running') return; const a = Math.min(1, vn / 11), k = 0.30 + 0.70 * a, level = r?.level ?? 2, broke = r?.broke ?? [];
      if (level === 1) { knock(kind, 0.5 * k); snap('bandpass', 1500 + Math.random() * 500, 1.4, 0.55 * k, 0.26, 0.01, inside, 900); return; }        // дотик: стук і скрегіт
      thump(kind === 'car' ? 112 : 78, 0.55 * k, 0.34, inside); thump(kind === 'tree' ? 240 : 310, 0.8 * k, 0.16, inside); knock(kind, k);
      const n = 5 + Math.round(9 * a), sheet = kind === 'car' || kind === 'barrier' || kind === 'trailer'; for (let i = 0; i < n; i++) snap('bandpass', (sheet ? 900 : 520) * (0.6 + Math.random() * 1.5), 1.1, (sheet ? 1.5 : 1.15) * k * (1 - 0.7 * i / n) * (0.5 + 0.5 * Math.random()), 0.05 + 0.06 * Math.random(), i * (0.018 + 0.016 * Math.random()), inside);
      if (kind === 'building') snap('lowpass', 1300, 0.6, 0.9 * k, 0.55, 0.03, inside, 240);
      if (broke.length) glass(0.16 + 0.14 * a, broke.length > 1 ? 14 : 8);
      if (broke.includes('bumper')) for (let i = 0; i < 3; i++) snap('bandpass', 640 - i * 90, 3, 0.7 * k * (1 - i * 0.25), 0.09, 0.34 + i * 0.13, inside);
      if (broke.includes('radiator')) snap('highpass', 2400, 0.5, 0.16, 1.6, 0.25, out, 3400);
    },
    /** Колесо в ямі: глухий удар підвіски; на причепі ще й брязкіт бортів, у порожнього – гучніший. */
    bump(k, part, loaded, kind) {
      if (ctx.state !== 'running') return; const a = (0.35 + 0.65 * k) * (part === 'front' ? 1 : part === 'rear' ? 0.8 : 0.6); thump(part === 'front' ? 92 : 104, 0.8 * a, 0.18 + 0.08 * k, inside); thump(300, 0.9 * a, 0.13, inside); burst('lowpass', 1500, 0.7, 2.6 * a, 0.16, inside, 300);   // 200–1000 Гц – те, що чути й на динаміках ноутбука
      if (part === 'trailer') { const g = (loaded ? 0.22 : 0.55) * a; tap(g, 0.02); tap(g * 0.6, 0.075 + Math.random() * 0.03); if (!loaded) { tap(g * 0.45, 0.15 + Math.random() * 0.04); burst('bandpass', 1700, 3, 0.35 * a, 0.14); } else if (k > 0.35) clank(0.16 * k, kind); }
    },
    /** st – стан вантажівки, sim – фізика, ctx2 – { camera, blink, wetness, snow } */
    update(dt, sim, st, c) {
      if (ctx.state !== 'running') return; const t = ctx.currentTime, inCab = c.camera === 'cabin';
      master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(0.85, t, 0.05); master.gain.setTargetAtTime(0, t + 0.3, 0.08);
      // події не чекають прорідженого оновлення
      peak = Math.max(sim.load * sim.boost, peak - dt * 0.8); puffT -= dt; if (was.load > 0.4 && sim.load < 0.3 && peak > 0.35 && puffT < 0) { burst('bandpass', 3800, 1.2, 0.13 * peak, 0.34, out, 1500); puffT = 0.8; } was.load = sim.load > 0.45 ? sim.load : sim.load < 0.3 ? 0 : was.load;
      if (sim.pressure > was.press) was.press = sim.pressure; else if (sim.pressure < 0.06 && was.press > 0.2) { burst('highpass', 1900, 0.7, 0.16 * was.press + 0.03, 0.3 + 0.35 * was.press, out, 3600); was.press = 0; }
      if (sim.handbrake !== was.hand) { was.hand = sim.handbrake; burst('highpass', 1500, 0.6, 0.2, 0.75, out, 4200); } if (sim.gear !== was.gear) { was.gear = sim.gear; thump(95, 0.10, 0.07); burst('bandpass', 1500, 2, 0.035, 0.07); }
      if (c.blink !== was.blink) { was.blink = c.blink; burst('bandpass', c.blink ? 2600 : 1900, 5, 0.09, 0.03, inside); }
      const grow = (sim.stress - stress) / Math.max(dt, 1e-3); stress = sim.stress; clankT -= dt; if (sim.cargoKg > 0 && grow > 0.006 && clankT < 0) { clank(Math.min(0.30, 0.05 + grow * 2.2), c.cargo); clankT = 0.12 + Math.random() * 0.3; }
      if (!c.loose) { tapN = 0; tapNext = 0.5; } else if (c.loosePh >= tapNext) { const a = 0.20 + 0.10 * Math.random(); tap(a); if (Math.random() < 0.3) tap(a * 0.45, 0.075); tapNext = ++tapN + 0.5 + (Math.random() - 0.5) * 0.14; }
      if ((acc += dt) < 0.03) return; const h = Math.min(acc, 0.1); acc = 0;
      // pull – тяга, як її чути: під педаллю двигун оживає швидко, на накаті стихає й темнішає плавно; поки перемикається передача (clutch, shiftT), тяга м'яко просідає, а тон note сповзає слідом за обертами
      const sp = Math.abs(sim.v), k = sp / 25, grab = sim.shiftT > 0 ? 0 : sim.clutch ?? 1, load = sim.load * (0.55 + 0.45 * grab); pull += (load - pull) * (1 - Math.exp(-h / (load > pull ? 0.16 : grab < 1 ? 0.14 : 0.32))); note = note ? note + (sim.rpm - note) * (1 - Math.exp(-h / 0.06)) : sim.rpm;
      const rpm = note, e = 0.36 + 0.40 * pull + 0.06 * (rpm / 2000);
      for (let i = 0; i < 3; i++) { const l = L[i], lo = i ? L[i - 1].rpm : 0, hi = i < 2 ? L[i + 1].rpm : 9e9; const w = rpm < l.rpm ? (i ? Math.max(0, (rpm - lo) / (l.rpm - lo)) : 1) : i < 2 ? Math.max(0, (hi - rpm) / (hi - l.rpm)) : 1; set(l.gain.gain, Math.sqrt(w) * e * 0.55); set(l.src.playbackRate, rpm / l.rpm, 0.025); }
      set(tone.frequency, 380 + 1500 * pull + rpm * 0.25); set(sub.frequency, rpm / 40, 0.025); set(subG.gain, 0.03 + 0.05 * pull);
      const tf = 1500 + 5200 * sim.boost; set(turboF.frequency, tf, 0.08); set(turboG.gain, 0.11 * sim.boost * sim.boost, 0.08); set(whistle.frequency, tf * 1.02, 0.08); set(whistleG.gain, 0.007 * sim.boost * sim.boost, 0.08);
      // дорога й вітер: зі швидкістю гучніші й трохи світліші, але за 85 км/год м'які; вітер повільно «дихає» (±1 дБ), щоб рівний хід не був сталим шипінням
      drift += h; const breath = 1 + 0.08 * Math.sin(drift * 0.86) + 0.05 * Math.sin(drift * 1.53 + 1.3);
      const lay = sim.snow ?? 0, winter = lay > 0 || c.snow > 0.5, soft = winter ? 1 : sim.surface === 'grass' ? 2.6 : sim.surface === 'shoulder' ? 1.9 : 1; set(roadF.frequency, soft > 1 ? 150 + 160 * k : (220 + 330 * k) * (1 - 0.4 * lay), 0.12); set(roadG.gain, Math.min(0.9, 0.42 * k ** 0.9 / (1 + 0.25 * k) * soft * (1 - 0.35 * lay)), 0.12);
      set(windG.gain, 0.42 * k ** 1.5 * breath * (inCab ? 0.7 : 1)); set(windF.frequency, 240 + 420 * k); set(wetG.gain, 0.20 * (winter ? 0.5 * (1 - lay) : c.wetness) * k * (soft > 1 ? 0.3 : 1));
      set(skidG.gain, sp > 1.5 ? 0.30 * Math.max(sim.slip * 0.8, sim.abs * 0.6, sim.wheelSlip * 0.35) * (soft > 1 ? 0.2 : 1) * (1 - 0.6 * c.wetness) * (winter ? 0.3 : 1) : 0, 0.05); set(rainG.gain, inCab ? 0.16 * c.wetness : 0.05 * c.wetness, 0.3);
      set(beepG.gain, sim.dir < 0 && (t * 1.7) % 1 < 0.5 ? (inCab ? 0.012 : 0.03) : 0, 0.008); set(wall.frequency, inCab ? 3300 : 11000, 0.12); set(out.gain, inCab ? 0.95 : 1, 0.12);
    },
    dispose() { for (const s of live) { try { s.stop(); } catch { /* уже зупинено */ } s.disconnect(); } for (const n of [comp, volume, master, wall, out, inside]) n.disconnect(); }
  };
}
