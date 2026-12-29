// Просте керування (рішення користувача 28.12.2026): гравець знає лише стрілки, решту гра показує кнопкою саме тоді, коли вона потрібна,
// або робить сама (світло, поворотники, дворники). Чиста логіка й розмітка, без THREE.
const X = (uk, en, de) => ({ uk, en, de });
const I = d => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
/** Завжди на екрані: спокійні кнопки вгорі праворуч */
export const TOOLS = {
  auto: { name: X('Автопілот', 'Autopilot', 'Autopilot'), key: 'P', icon: I('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M3.5 10.5l6 1M20.5 10.5l-6 1M12 14.5V21"/>') },
  camera: { name: X('Камера', 'Camera', 'Kamera'), key: 'C', icon: I('<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/>') },
  map: { name: X('Карта', 'Map', 'Karte'), key: 'M', icon: I('<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>') },
  sound: { name: X('Звук', 'Sound', 'Ton'), key: '', icon: I('<path d="M4 9h4l5-4v14l-5-4H4z"/><path class="on" d="M16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/><path class="off" d="M17 9l5 6M22 9l-5 6"/>') },
  menu: { name: X('Меню', 'Menu', 'Menü'), key: 'Esc', icon: I('<path d="M4 6h16M4 12h16M4 18h16"/>') }
};
/** З'являються лише за потреби */
export const OFFERS = {
  recover: { name: X('Повернути на дорогу', 'Back to the road', 'Zurück auf die Straße'), key: 'R', press: 'recover' },
  cruise: { name: X('Увімкнути круїз', 'Switch on cruise', 'Tempomat einschalten'), key: 'F', press: 'cruise' },
  cruiseOff: { name: X('Вимкнути круїз', 'Switch off cruise', 'Tempomat ausschalten'), key: 'F', press: 'cruise' },
  fix: { name: X('Викликати майстра', 'Call a mechanic', 'Mechaniker rufen'), key: 'T', press: 'fix' },
  horn: { name: X('Посигналити', 'Sound the horn', 'Hupen'), key: 'H', press: 'horn' },
  turn: { name: X('Розвернутися', 'Turn round', 'Wenden'), press: 'turn' }
};
/** Стежить за станом і каже, які кнопки показати. st: { kmh, limit, cruise, cut, offroad, lost, gas, damage, auto, turn } – раз на dt секунд */
export function createOffers() {
  let off = 0, stuck = 0, even = 0, was = 0, moved = false, shown = false, passed = 0; const out = [];   // passed – скільки разів гравець не скористався круїзом: двічі – і до кінця рейсу не нагадуємо
  return {
    reset() { off = stuck = even = passed = 0; moved = shown = false; },
    step(dt, st) {
      out.length = 0; if (st.kmh > 8) moved = true;
      off = st.offroad || st.lost ? off + dt : 0; stuck = st.gas && st.kmh < 1 ? stuck + dt : 0;
      even = Math.abs(st.kmh - was) < 3 ? even + dt : 0; if (even === 0) was = st.kmh;
      if ((moved && off > 3) || stuck > 4) out.push('recover');
      if (st.damage > 0.05 && st.kmh < 1) out.push('fix');
      if (st.turn) out.push('turn');   // є де розвернутися, і це до речі: вільна їзда або ціль позаду
      if (st.auto) return out;   // веде гра: круїз і сигнал зараз не потрібні
      const offer = !(st.cruise > 0) && passed < 2 && even > 5 && st.kmh >= 50 && st.limit >= 70; if (st.cruise > 0) { passed = 0; out.push('cruiseOff'); } else if (offer) out.push('cruise'); else if (shown) passed++; shown = offer;
      if (st.cut) out.push('horn');
      return out;
    }
  };
}
/** Чи є попереду на маршруті крутий поворот (двір, виїзд): −1 ліворуч, 1 праворуч, 0 немає. Вигини траси сюди не потрапляють */
export function turnAhead(points, index, reach = 55, span = 16, angle = 0.5) {
  const n = points.length, at = (i, d) => { let x = points[i], z = points[i + 1]; for (let k = i + 2; k < n; k += 2) { const dx = points[k] - x, dz = points[k + 1] - z, l = Math.hypot(dx, dz); if (l >= d) return [x + dx * d / l, z + dz * d / l]; d -= l; x = points[k]; z = points[k + 1]; } return null; };
  for (let i = index, run = 0; i + 3 < n && run <= reach; i += 2) {
    const a = at(i, 2), b = at(i, span - 2), c = at(i, span); if (!a || !c) return 0;
    const x1 = a[0] - points[i], z1 = a[1] - points[i + 1], x2 = c[0] - b[0], z2 = c[1] - b[1], w = Math.atan2(x1 * z2 - z1 * x2, x1 * x2 + z1 * z2);
    if (Math.abs(w) > angle) return Math.sign(w); run += Math.hypot(points[i + 2] - points[i], points[i + 3] - points[i + 1]);
  }
  return 0;
}
/** Години за номером рейсу (розрахунок – docs/review/story/hours.md): початок рейсу і виїзд із партією до замовника. Поки цех робить партію, минає ніч, тож їдемо вдень:
 * темряви щонайбільше дві хвилини, захід сонця й світанок – у п'ятому рейсі */
export const DUSK = 18.8;   // узимку темніє рано й небо хмарне: тут годинник чекає, доки гравець доїде
export const START_HOURS = [7.2, 7, 6.4, 7.5, 7.6], SHIP_HOURS = [8.5, 10, 7, 6.5, 5];
export const startHour = trips => START_HOURS[trips % START_HOURS.length], shipHour = trips => SHIP_HOURS[trips % SHIP_HOURS.length];
/** Скільки секунд триває година гри: ранок і вечір із низьким сонцем – найгарніший час, тож вони довші */
export const hourLength = h => ((h > 6 && h < 8.2) || (h > 17.9 && h < 19.4) ? 170 : 100);
export const clockOf = h => `${Math.floor(h)}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`;
/** Короткі поради на завантаженні */
export const TIPS = [
  X('З 90 км/год гальмівний шлях утричі довший, ніж із 50.', 'From 90 km/h the braking distance is three times longer than from 50.', 'Aus 90 km/h ist der Bremsweg dreimal so lang wie aus 50.'),
  X('Після гартування сталь тверда, але крихка. В\'язкість повертає відпуск.', 'After quenching steel is hard but brittle. Tempering brings the toughness back.', 'Nach dem Härten ist Stahl hart, aber spröde. Das Anlassen gibt ihm Zähigkeit zurück.'),
  X('Що холодніша поковка, то більше потрібне зусилля і то ближча тріщина.', 'The colder the forging, the higher the force and the closer the crack.', 'Je kälter das Schmiedestück, desto höher die Kraft und desto näher der Riss.'),
  X('Облой – не брак, а надлишок металу, який допомагає заповнити штамп.', 'Flash is not a defect: this extra metal helps to fill the die.', 'Grat ist kein Fehler: Der überschüssige Werkstoff hilft, das Gesenk zu füllen.'),
  X('На довгому спуску швидкість має тримати моторне гальмо: робочі гальма перегріваються.', 'On a long descent let the engine brake hold the speed: service brakes overheat.', 'Im langen Gefälle soll die Motorbremse das Tempo halten: Die Betriebsbremse überhitzt.'),
  X('Розжарений метал сам показує температуру: що світліший колір, то він гарячіший.', 'Hot metal shows its own temperature: the lighter the colour, the hotter it is.', 'Glühendes Metall zeigt seine Temperatur selbst: je heller, desto heißer.'),
  X('Дві секунди до машини попереду – найдешевша страховка. У дощ краще чотири.', 'Two seconds to the vehicle ahead is the cheapest insurance. In rain make it four.', 'Zwei Sekunden Abstand sind die billigste Versicherung. Bei Regen lieber vier.'),
  X('Прогрівати заготовку треба наскрізь: гаряча лише зверху вона тріскає всередині.', 'Heat a billet right through: if only the skin is hot, it cracks inside.', 'Ein Block muss durchgewärmt sein: Ist nur die Haut heiß, reißt er innen.')
];
