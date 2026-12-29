// Звук чужих машин: шелест шин і потік повітря, гул фур, сигнал. Усе синтезовано, без файлів. ctx може бути null – тоді тиша.
import { rng } from './sim.js';
const VOICES = 4, REACH = 85, BIG = { truck: 1, bus: 0.8, tractor: 0.7, combine: 0.8 };
/** Гучність 0…1 за відстанню й швидкістю машини: поруч – різкий сплеск, за 80 м – майже нічого */
export const loud = (d, v) => (d >= REACH ? 0 : Math.min(1, v / 25) ** 1.5 / (1 + (d / 7) ** 2) * (1 - d / REACH));
/** Зсув тону: closing – швидкість зближення, м/с */
export const doppler = closing => 340 / (340 - Math.max(-90, Math.min(90, closing)));
/** Порив від великої машини, що промчала поруч: 0…1. ds – де вона вздовж дороги, side – проміжок між бортами */
export const gustOf = (kind, ds, gap, rel) => (!BIG[kind] || Math.abs(ds) > 7 || gap > 4 || rel < 15 ? 0 : BIG[kind] * Math.min(1, rel / 45) * (1 - gap / 6));

export function createTrafficSound(ctx) {
  if (!ctx) return { update() {}, horn() {}, dispose() {} };
  const node = (n, to) => { n.connect(to); return n; }, gain = (v, to) => { const g = node(ctx.createGain(), to); g.gain.value = v; return g; }, filter = (type, f, q, to) => { const b = node(ctx.createBiquadFilter(), to); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.connect(ctx.destination); const master = gain(0, comp), wall = filter('lowpass', 9000, 0.4, master);
  const sr = ctx.sampleRate, n = Math.round(sr * 2.7), x = Math.round(sr * 0.1), buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0), r = rng(77), raw = new Float32Array(n + x); let a = 0; for (let i = 0; i < n + x; i++) { a = a * 0.86 + (r() * 2 - 1) * 0.3; raw[i] = a; } for (let i = 0; i < n; i++) d[i] = i < x ? raw[i] * (i / x) + raw[n + i] * (1 - i / x) : raw[i];   // стик без клацання
  const V = Array.from({ length: VOICES }, (_, i) => { const pan = node(ctx.createStereoPanner(), wall), g = gain(0, pan), f = filter('bandpass', 700, 0.5, g), hum = gain(0, pan), o = ctx.createOscillator(), s = ctx.createBufferSource(); o.type = 'sawtooth'; o.frequency.value = 48; o.connect(filter('lowpass', 160, 0.7, hum)); o.start(); s.buffer = buf; s.loop = true; s.connect(f); s.start(0, i * 0.6); return { pan, g, f, hum, o, s, id: -1 }; });
  const set = (p, v, tau = 0.05) => { if (Number.isFinite(v)) p.setTargetAtTime(v, ctx.currentTime, tau); }; let hornT = 0;   // тягач миттєво переставили – відстань на кадр не число: звук лишається, як був
  return {
    /** list – до чотирьох найближчих: { id, kind, d, v, closing, side (−1 ліворуч … 1 праворуч) } */
    update(dt, list, { inside = true, wetness = 0 } = {}) {
      hornT -= dt; if (ctx.state !== 'running') return; const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(0.9, t, 0.05); master.gain.setTargetAtTime(0, t + 0.3, 0.08); set(wall.frequency, inside ? 2800 : 9000, 0.1);   // пауза – звук згасає сам
      for (const v of V) if (!list.some(c => c.id === v.id)) v.id = -1;
      for (const c of list) { let v = V.find(q => q.id === c.id); const fresh = !v; if (!v) { v = V.find(q => q.id < 0); if (!v) continue; v.id = c.id; }
        const k = loud(c.d, c.v), big = BIG[c.kind] ?? 0, p = doppler(c.closing), tau = fresh ? 0.12 : 0.035; set(v.g.gain, k * (0.5 + 0.35 * big + 0.35 * wetness) * (inside ? 0.75 : 1), tau); set(v.hum.gain, big * 0.35 * loud(c.d, 14 + c.v * 0.4), tau); set(v.f.frequency, (520 + 16 * c.v + 700 * wetness) * p * (big ? 0.8 : 1), tau); set(v.s.playbackRate, p * (big ? 0.85 : 1), tau); set(v.o.frequency, (34 + 0.9 * c.v) * p, tau); set(v.pan.pan, c.side * 0.85, tau); }
      for (const v of V) if (v.id < 0) { set(v.g.gain, 0, 0.12); set(v.hum.gain, 0, 0.12); }
    },
    /** Сигнал легковика чи фури: водій попереджає */
    horn(big, d) { if (ctx.state !== 'running' || hornT > 0) return; hornT = 1.6; const t = ctx.currentTime, g = gain(0, wall), vol = 0.22 / (1 + d / 40); for (const [s, e] of [[0, 0.22], [0.32, 0.95]]) { g.gain.setValueAtTime(0.0001, t + s); g.gain.linearRampToValueAtTime(vol, t + s + 0.02); g.gain.setValueAtTime(vol, t + e - 0.04); g.gain.linearRampToValueAtTime(0.0001, t + e); } for (const f of big ? [185, 233] : [415, 523]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + 1); o.onended = () => { o.disconnect(); g.disconnect(); }; } },
    dispose() { for (const v of V) { v.o.stop(); v.s.stop(); } comp.disconnect(); }
  };
}
