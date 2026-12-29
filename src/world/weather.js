// Погода: стан без THREE і DOM. Дощ наростає поступово; сніговий покрив лягає й зникає одразу, бо сніг вмикають на межі рейсів.
export const WEATHER = ['clear', 'rain', 'snow', 'fog'];
/** Туман за пройденими метрами: густішає, стоїть, розходиться – хвилина-півтори їзди. Хто чекає на місці, той його не пересидить */
export const FOG = { in: 250, hold: 650, out: 1300 };
const GLOOM = 0.84;   // наскільки сніг затягує небо: трохи менше, ніж дощ, щоб на полі лишалися м'які тіні

export function createWeather() {
  const s = { kind: 'clear', rain: 0, wet: 0, snow: 0, fall: 0, gloom: 0, fog: 0, jump: false };
  let want = 0, gone = Infinity;                                      // gone – скільки метрів проїхано, відколи ввімкнули туман
  return Object.assign(s, {
    /** 'clear' | 'rain' | 'snow' | 'fog'; невідоме слово – ясно. jump = true: небо й покрив треба оновити негайно. now – туман одразу густий, де б ми не були */
    set(kind, now = false) {
      if (kind === 'fog') { if (s.kind !== 'fog') gone = FOG.in * s.fog; } else if (s.fog > 0) gone = Math.max(gone, FOG.out - (FOG.out - FOG.hold) * s.fog); else gone = Infinity;      // інша погода не обриває туман, а розганяє його
      if (kind === 'fog' && now) { gone = FOG.in; s.fog = 1; }
      s.kind = WEATHER.includes(kind) ? kind : 'clear'; want = s.kind === 'rain' ? 1 : 0; const snow = s.kind === 'snow' ? 1 : 0;
      if (snow !== s.snow) { s.snow = snow; s.fall = 0; s.jump = true; if (snow) { s.fog = 0; gone = Infinity; } if (snow) s.rain = s.wet = 0; s.gloom = Math.max(s.rain, snow * GLOOM); }
    },
    step(dt) {
      s.rain += Math.sign(want - s.rain) * Math.min(Math.abs(want - s.rain), dt * 0.2); s.wet += (want - s.wet) * Math.min(1, dt * (want ? 0.12 : 0.03));
      s.fall += Math.sign(s.snow - s.fall) * Math.min(Math.abs(s.snow - s.fall), dt * 0.35); s.gloom = Math.max(s.rain, s.snow * GLOOM);
    },
    /** Туман замовлено, але він ще не почався: чекає місця */
    waiting: () => s.kind === 'fog' && gone === 0,
    /** Проїхали m метрів: туман міняється лише так. open – чи годиться це місце, щоб почати. Розійшовся – погода знову ясна */
    travel(m, open = true) {
      if (gone === Infinity || gone === 0 && !open) return; gone += m; s.fog = gone < FOG.in ? gone / FOG.in : gone < FOG.hold ? 1 : Math.max(0, (FOG.out - gone) / (FOG.out - FOG.hold));
      if (gone >= FOG.out) { gone = Infinity; if (s.kind === 'fog') s.kind = 'clear'; }
    },
    /** Небо досягло кінцевого стану цієї погоди */
    settled: () => s.rain === want
  });
}
