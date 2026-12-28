// Звук цеху: WebAudio без файлів. Працює й без контексту (audioCtx може бути null). room – гучність гулу приміщення
export function createAudio(ac, { room = 0.16 } = {}) {
  let out = null, noise = null, hum = null;
  if (ac) {
    out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const safe = f => (...a) => { if (!ac || ac.state !== 'running') return; try { f(ac.currentTime, ...a); } catch { /* звук не критичний */ } };
  const env = (t, g, a, dur) => { const n = ac.createGain(); n.gain.setValueAtTime(0.0001, t); n.gain.exponentialRampToValueAtTime(Math.max(0.0002, g), t + a); n.gain.exponentialRampToValueAtTime(0.0001, t + dur); n.connect(out); return n; };
  const hiss = (t, f, q, g, a, dur, type = 'bandpass') => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(env(t, g, a, dur)); s.start(t, Math.random()); s.stop(t + dur + 0.05); };
  const tone = (t, f0, f1, g, dur, type = 'sine') => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(env(t, g, 0.003, dur)); o.start(t); o.stop(t + dur + 0.05); };
  return {
    enter: safe(t => { out.gain.linearRampToValueAtTime(0.7, t + 0.6); if (hum) return; const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 190; const g = ac.createGain(); g.gain.value = room; s.connect(b).connect(g).connect(out); s.start(); hum = s; }),
    leave() { if (out) out.gain.setTargetAtTime(0, ac.currentTime, 0.2); try { hum?.stop(); } catch { /* */ } hum = null; },
    /** Удар молота: гарячий метал глухий, холодний дзвенить */
    hit: safe((t, p, T) => { const c = Math.min(1, Math.max(0, (1050 - T) / 450)), m = (a, b) => a + (b - a) * c; tone(t, m(82, 104), m(34, 44), 0.85 * p + 0.1, m(0.36, 0.26)); hiss(t, m(900, 2100), 0.8, 0.35 * p + 0.05, 0.002, m(0.11, 0.07)); tone(t, m(540, 1900), m(380, 1760), m(0.06, 0.2) * p + 0.02, m(0.18, 0.9), 'triangle'); tone(t, m(980, 3140), m(760, 3050), m(0.03, 0.07) * p, m(0.12, 0.7)); }),
    press: safe(t => { hiss(t, 420, 0.6, 0.3, 0.25, 1.2); tone(t + 0.6, 70, 30, 0.9, 0.7); }),
    steam: safe((t, dur = 2, g = 0.35) => { hiss(t, 3200, 0.5, g, 0.05, dur); hiss(t, 700, 0.7, g * 0.6, 0.03, dur * 0.6); }),
    crack: safe(t => { tone(t, 4200, 3600, 0.35, 0.25, 'triangle'); hiss(t, 5000, 2, 0.4, 0.001, 0.05); }),
    /** Копер: ціла деталь дзвенить довго, розколота – коротко й різко, м'яка – глухо */
    drop: safe((t, kind) => { tone(t, 80, 34, 0.9, 0.3); hiss(t, 1600, 0.8, 0.3, 0.001, 0.07); if (kind === 'hold' || kind === 'chip') for (const [f, g, d] of [[1480, 0.2, 2.2], [2960, 0.1, 1.6], [4310, 0.05, 1.1]]) tone(t, f, f * 0.998, g * (kind === 'chip' ? 0.5 : 1), d * (kind === 'chip' ? 0.35 : 1), 'sine'); else if (kind === 'split') { tone(t, 5200, 4300, 0.3, 0.16, 'triangle'); hiss(t, 6200, 1.5, 0.45, 0.001, 0.06); for (let i = 0; i < 5; i++) tone(t + 0.16 + i * 0.07, 3000 + 700 * (i % 3), 2700 + 600 * (i % 3), 0.07, 0.12, 'triangle'); } else tone(t, 210, 120, 0.5, 0.22, 'triangle'); }),
    door: safe(t => { hiss(t, 240, 1, 0.3, 0.1, 0.8); tone(t + 0.62, 160, 70, 0.3, 0.25, 'triangle'); }),
    /** Прокатка: глухий гул валків і двигуна, dur – скільки йде метал */
    mill: safe((t, dur = 2) => { tone(t, 92, 46, 0.5, 0.22); hiss(t, 170, 0.7, 0.34, 0.12, dur + 0.3); hiss(t, 620, 1.4, 0.05, 0.1, dur + 0.2); tone(t, 57, 53, 0.16, dur + 0.3, 'triangle'); }),
    roar: safe(t => hiss(t, 260, 0.5, 0.3, 0.5, 2.6)),
    click: safe(t => { hiss(t, 2600, 2, 0.18, 0.001, 0.035); }),
    stamp: safe(t => { tone(t, 150, 60, 0.6, 0.16); hiss(t, 900, 0.8, 0.25, 0.002, 0.07); }),
    step: safe((t, run) => { hiss(t, 380, 0.9, run ? 0.14 : 0.09, 0.004, 0.09); }),
    dispose() { this.leave(); try { out?.disconnect(); } catch { /* */ } }
  };
}
