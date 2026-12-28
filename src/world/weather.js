// Погода: стан без THREE і DOM. Дощ наростає поступово; сніговий покрив лягає й зникає одразу, бо сніг вмикають на межі рейсів.
export const WEATHER = ['clear', 'rain', 'snow'];
const GLOOM = 0.84;   // наскільки сніг затягує небо: трохи менше, ніж дощ, щоб на полі лишалися м'які тіні

export function createWeather() {
  const s = { kind: 'clear', rain: 0, wet: 0, snow: 0, fall: 0, gloom: 0, jump: false };
  let want = 0;
  return Object.assign(s, {
    /** 'clear' | 'rain' | 'snow'; невідоме слово – ясно. jump = true: небо й покрив треба оновити негайно */
    set(kind) {
      s.kind = WEATHER.includes(kind) ? kind : 'clear'; want = s.kind === 'rain' ? 1 : 0; const snow = s.kind === 'snow' ? 1 : 0;
      if (snow !== s.snow) { s.snow = snow; s.fall = 0; s.jump = true; if (snow) s.rain = s.wet = 0; s.gloom = Math.max(s.rain, snow * GLOOM); }
    },
    step(dt) {
      s.rain += Math.sign(want - s.rain) * Math.min(Math.abs(want - s.rain), dt * 0.2); s.wet += (want - s.wet) * Math.min(1, dt * (want ? 0.12 : 0.03));
      s.fall += Math.sign(s.snow - s.fall) * Math.min(Math.abs(s.snow - s.fall), dt * 0.35); s.gloom = Math.max(s.rain, s.snow * GLOOM);
    },
    /** Небо досягло кінцевого стану цієї погоди */
    settled: () => s.rain === want
  });
}
