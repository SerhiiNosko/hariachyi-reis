// Досліди кафедри: один параметр, три можливі наслідки (low – замало, ok – саме те, high – забагато). Чистий модуль без DOM.
// УСІ числа рахують наявні моделі гри; тут лише умови досліду й читання їхнього висновку.
import { simulateDieForging, DIE_PARTS, DIE_PRESSES } from '../sim/dieforging.js';
import { simulateRolling, biteMax, STANDS } from '../ported/sim/rolling.js';
import { simulateDrawing } from '../ported/sim/drawing.js';
import { simulateExtrusion, EX, PRESS as EXPRESS } from '../ported/sim/extrusion.js';
import { simulateDeepDrawing, blankDiameter } from '../ported/sim/deepdrawing.js';
import { simulateRollForming, WAVE } from '../sim/rollforming.js';
import { MATERIALS } from '../ported/sim/materials.js';
import { tri as T } from './i18n.js';

const area = p => String(Math.round(p.area / 10) * 10).replace(/(\d)(?=(\d{3})+$)/g, '$1\u202f');
const MM = T('мм', 'mm', 'mm'), MN = T('МН', 'MN', 'MN'), r1 = v => Math.round(v * 10) / 10, has = (r, ...k) => r.defects.some(d => k.includes(d.key));

/**
 * run(v) → { outcome, vars, row:[a, b], res, limit }; vars – числа для пояснення, row – два стовпці протоколу.
 * chart(res) → { x:[..], y:[..], data:[{x,y}], ref:{y,label} , xLabel, yLabel }
 */
export const LABS = {
  dieforging: {
    label: T('Товщина містка облою', 'Flash land thickness', 'Gratstegdicke'), sym: T('hз', 'h', 'h'), unit: MM, min: 0.6, max: 4, step: 0.2, start: 3.2, digits: 1,
    setup: { material: 'st40x', part: 'gear', press: 'crank40', T0: 1200, massK: 1.15 },
    given: s => [T(`Поковка шестерні ⌀${DIE_PARTS[s.part].D} мм, сталь 40Х`, `Gear forging ⌀${DIE_PARTS[s.part].D} mm, steel 40Kh (41Cr4)`, `Zahnradrohling ⌀${DIE_PARTS[s.part].D} mm, Stahl 41Cr4`), T(`Нагрів ${s.T0} °C, прес ${DIE_PRESSES[s.press].F / 1e6} МН`, `Heated to ${s.T0} °C, ${DIE_PRESSES[s.press].F / 1e6} MN press`, `Erwärmt auf ${s.T0} °C, Presse ${DIE_PRESSES[s.press].F / 1e6} MN`),
      T(`Площа поковки в плані Fп = ${area(DIE_PARTS[s.part])} мм²`, `Plan area of the forging A = ${area(DIE_PARTS[s.part])} mm²`, `Projizierte Fläche A = ${area(DIE_PARTS[s.part])} mm²`)],
    table: T('На столі – пластилін у розрізному штампі зі склом. Числа – розрахунок для сталевої поковки.', 'On the table: plasticine in a split die behind glass. The numbers are calculated for the steel forging.', 'Auf dem Tisch: Plastilin im geteilten Gesenk hinter Glas. Die Zahlen sind für das Stahlteil berechnet.'),
    guess: { low: T('Прес не дотисне, штамп не зімкнеться', 'The press stalls and the die stays open', 'Die Presse bleibt stehen, das Gesenk schließt nicht'), ok: T('Рівчак заповниться, пресу вистачить сили', 'The die fills and the press copes', 'Die Gravur füllt sich, die Presskraft reicht'), high: T('Метал утече в облой, кути будуть порожні', 'Metal escapes into the flash, corners stay empty', 'Metall fließt in den Grat, Ecken bleiben leer') },
    why: { low: T('Місток {v} мм затонкий: опір у вузькій щілині різко зріс, і прес зупинився на своїй межі – {F} МН.', 'A {v} mm land is too thin: resistance in the narrow gap shot up and the press stopped at its limit of {F} MN.', 'Ein Steg von {v} mm ist zu dünn: Der Widerstand im engen Spalt stieg stark, die Presse blieb an ihrer Grenze von {F} MN stehen.'),
      ok: T('Місток {v} мм чинить достатній опір: метал заповнив кути, а сили {F} МН пресу вистачило.', 'A {v} mm land resists just enough: metal filled the corners and the press managed with {F} MN.', 'Ein Steg von {v} mm bremst genau genug: Die Ecken sind gefüllt, und {F} MN schafft die Presse.'),
      high: T('Місток {v} мм затовстий: металу легше текти в облой, ніж у кути. Рівчак заповнено лише на {fill} %.', 'A {v} mm land is too thick: flowing into the flash is easier than into the corners. The die is only {fill} % full.', 'Ein Steg von {v} mm ist zu dick: In den Grat fließt es leichter als in die Ecken. Die Gravur ist nur zu {fill} % voll.') },
    hint: s => T(`Орієнтир: hз ≈ 0,015·√Fп = ${r1(DIE_PARTS[s.part].hRec)} мм`.replace('.', ','), `Rule of thumb: h ≈ 0.015·√A = ${r1(DIE_PARTS[s.part].hRec)} mm`, `Richtwert: h ≈ 0,015·√A = ${String(r1(DIE_PARTS[s.part].hRec)).replace('.', ',')} mm`),
    cols: [T('Сила, МН', 'Force, MN', 'Kraft, MN'), T('Рівчак, %', 'Die fill, %', 'Füllung, %')],
    run(v, s) {
      const p = DIE_PARTS[s.part], res = simulateDieForging({ material: s.material, part: s.part, press: s.press, T0: s.T0, stockMassKg: p.massKg * s.massK, flashT: v }), F = r1(res.Fpeak / 1e6), fill = Math.floor(res.fill * 1000) / 10;
      return { outcome: res.stalled ? 'low' : res.fill < 0.995 ? 'high' : 'ok', vars: { v, F, fill }, row: [F, fill], res };
    },
    chart: (q, s) => ({ x: [0, Math.max(...q.res.curve.map(c => c.s))], y: [0, 48], data: q.res.curve.map(c => ({ x: c.s, y: c.F / 1e6 })), ref: { y: DIE_PRESSES[s.press].F / 1e6, label: T('межа преса', 'press limit', 'Pressengrenze') }, xLabel: T('хід, мм', 'stroke, mm', 'Hub, mm'), yLabel: T('Сила преса, МН', 'Press force, MN', 'Presskraft, MN') })
  },

  rolling: {
    label: T('Обтиснення за прохід', 'Reduction per pass', 'Stichabnahme'), sym: 'Δh', unit: MM, min: 1, max: 24, step: 1, start: 3, digits: 0,
    setup: { material: 'st3', h0: 40, b: 120, T0: 1100, stand: 'duo', D: 250, lube: 'dry', v: 0.5 },
    given: s => [T(`Штаба ${s.h0} × ${s.b} мм, сталь Ст3, ${s.T0} °C`, `Strip ${s.h0} × ${s.b} mm, steel St3 (S235), ${s.T0} °C`, `Band ${s.h0} × ${s.b} mm, Stahl S235, ${s.T0} °C`), T(`Лабораторна кліть дуо, валки ⌀${s.D} мм, без мастила`, `Two-high laboratory mill, ⌀${s.D} mm rolls, no lubricant`, `Duo-Laborgerüst, Walzen ⌀${s.D} mm, ohne Schmierstoff`)],
    table: T('Завдання: зняти якнайбільше за один прохід.', 'Task: take off as much as possible in one pass.', 'Aufgabe: so viel wie möglich in einem Stich abnehmen.'),
    guess: { low: T('Захоплять легко, але запас ще великий', 'They bite easily, with plenty in reserve', 'Sie greifen leicht, viel Reserve bleibt'), ok: T('Захоплять, і це вже близько до межі', 'They bite, close to the limit', 'Sie greifen, knapp an der Grenze'), high: T('Ковзнуть і не захоплять штабу', 'They slip and do not bite', 'Sie rutschen und greifen nicht') },
    why: { low: T('Валки захопили штабу, але до межі ({lim} мм) ще далеко: проходів знадобиться більше.', 'The rolls bit the strip, but the limit ({lim} mm) is far off: you will need more passes.', 'Die Walzen haben gegriffen, doch die Grenze ({lim} mm) ist weit: Es braucht mehr Stiche.'), ok: T('Захопили: кут захоплення {a}° менший за кут тертя {b}°. Запас невеликий, понад {lim} мм за прохід уже не взяти.', 'They bit: the bite angle of {a}° is below the friction angle of {b}°. The margin is small, more than {lim} mm per pass will not go.', 'Gegriffen: Der Greifwinkel {a}° liegt unter dem Reibungswinkel {b}°. Die Reserve ist klein, mehr als {lim} mm je Stich gehen nicht.'), high: T('Кут захоплення {a}° більший за кут тертя {b}°. Тертя не втягує штабу, валки ковзають.', 'The bite angle of {a}° exceeds the friction angle of {b}°. Friction cannot pull the strip in, so the rolls slip.', 'Der Greifwinkel {a}° ist größer als der Reibungswinkel {b}°. Die Reibung zieht das Band nicht ein, die Walzen rutschen.') },
    hint: () => T('Межа захоплення: Δh ≈ μ²·R, для гарячої сталі μ ≈ 0,38', 'Bite limit: Δh ≈ μ²·R, hot steel has μ ≈ 0.38', 'Greifgrenze: Δh ≈ μ²·R, für warmen Stahl μ ≈ 0,38'),
    cols: [T('Кут, °', 'Angle, °', 'Winkel, °'), T('Сила, МН', 'Force, MN', 'Kraft, MN')],
    run(v, s) {
      const res = simulateRolling({ ...s, h1: s.h0 - v, passes: 1, sched: 'eps', annealEvery: 0 }), p = res.passes[0], lim = biteMax(s.D, p.mu), F = Math.round(res.Fpeak / 1e4) / 100, a = r1(p.alphaDeg), b = r1(Math.atan(p.mu) * 180 / Math.PI);
      return { outcome: has(res, 'rlNoBite') ? 'high' : v < 0.65 * lim ? 'low' : 'ok', vars: { v, F, a, b, lim: Math.floor(lim) }, row: [a, has(res, 'rlNoBite') ? '–' : F], res };
    },
    chart: (q, s) => { const d = []; for (let i = 0; i <= 24; i++) { d.push({ x: i, y: Math.acos(1 - i / s.D) * 180 / Math.PI }); } return { x: [0, 24], y: [0, 30], data: d, upto: q.vars.v, ref: { y: q.vars.b, label: T('кут тертя', 'friction angle', 'Reibungswinkel') }, xLabel: T('обтиснення, мм', 'reduction, mm', 'Abnahme, mm'), yLabel: T('Кут захоплення, °', 'Bite angle, °', 'Greifwinkel, °') }; }
  },

  drawing: {
    label: T('Обтиснення за прохід', 'Reduction per pass', 'Abnahme je Zug'), sym: 'r', unit: T('%', '%', '%'), min: 5, max: 60, step: 5, start: 10, digits: 0,
    setup: { material: 'st3', dIn: 6, alphaDeg: 8, lube: 'soap', speed: 0.5 },
    given: s => [T(`Дріт ⌀${s.dIn} мм, сталь Ст3, холодний`, `Wire ⌀${s.dIn} mm, steel St3 (S235), cold`, `Draht ⌀${s.dIn} mm, Stahl S235, kalt`), T(`Волока з півкутом ${s.alphaDeg}°, мильне мастило`, `Die half-angle ${s.alphaDeg}°, soap lubricant`, `Ziehstein, halber Winkel ${s.alphaDeg}°, Ziehseife`)],
    table: T('Завдання: протягнути якнайтонше, але не обірвати дріт.', 'Task: draw as thin as possible without breaking the wire.', 'Aufgabe: so dünn wie möglich ziehen, ohne dass der Draht reißt.'),
    guess: { low: T('Протягнеться легко, запас міцності великий', 'It draws easily, with strength to spare', 'Er lässt sich leicht ziehen, viel Reserve'), ok: T('Протягнеться, запас іще достатній', 'It draws, still with a safe margin', 'Er lässt sich ziehen, Reserve reicht'), high: T('Дріт ненадійний або обірветься', 'The wire is unsafe or breaks', 'Der Draht ist unsicher oder reißt') },
    why: { low: T('Напруження – лише {k} % від міцності дроту. Можна брати більше, інакше проходів буде багато.', 'The stress is only {k} % of the wire strength. You can take more, otherwise many passes are needed.', 'Die Spannung beträgt nur {k} % der Drahtfestigkeit. Es geht mehr, sonst braucht es viele Züge.'), ok: T('Напруження – {k} % від міцності дроту. Запас лишився, а дріт став помітно тоншим: {d} мм.', 'The stress is {k} % of the wire strength. There is a margin left and the wire is clearly thinner: {d} mm.', 'Die Spannung beträgt {k} % der Drahtfestigkeit. Reserve bleibt, und der Draht ist deutlich dünner: {d} mm.'), high: T('Напруження – {k} % від міцності дроту. Понад 70 % будь-яка подряпина чи поштовх обриває дріт, а понад 100 % він рветься одразу.', 'The stress is {k} % of the wire strength. Above 70 % any scratch or jerk breaks the wire, above 100 % it breaks at once.', 'Die Spannung beträgt {k} % der Drahtfestigkeit. Über 70 % reißt der Draht bei jedem Kratzer oder Ruck, über 100 % sofort.') },
    hint: () => T('На практиці за прохід беруть 15–35 %', 'In practice 15–35 % is taken per pass', 'In der Praxis nimmt man 15–35 % je Zug'),
    cols: [T('Діаметр, мм', 'Diameter, mm', 'Durchm., mm'), T('Напруж., %', 'Stress, %', 'Spannung, %')],
    run(v, s) {
      const dOut = s.dIn * Math.sqrt(1 - v / 100), res = simulateDrawing({ ...s, dOut, passes: 1, annealEvery: 0, finalAnneal: false }), k = Math.round(res.maxRatio * 100), d = Math.round(dOut * 100) / 100;
      return { outcome: has(res, 'wireBreak', 'unstable') ? 'high' : res.maxRatio < 0.3 ? 'low' : 'ok', broke: has(res, 'wireBreak'), vars: { v, k, d }, row: [d, k], res };
    },
    chart(q, s) { const d = []; for (let r = 5; r <= 60; r += 5) d.push({ x: r, y: LABS.drawing.run(r, s).vars.k }); return { x: [0, 60], y: [0, 130], data: d, upto: q.vars.v, ref: { y: 100, label: T('обрив', 'break', 'Riss') }, xLabel: T('обтиснення, %', 'reduction, %', 'Abnahme, %'), yLabel: T('Напруження, % міцності дроту', 'Stress, % of wire strength', 'Spannung, % der Festigkeit') }; }
  },

  extrusion: {
    label: T('Швидкість пресування', 'Ram speed', 'Pressgeschwindigkeit'), sym: 'v', unit: T('мм/с', 'mm/s', 'mm/s'), min: 1, max: 61, step: 2, start: 45, digits: 0,
    setup: { material: 'al', shape: 'rod', d: 16, method: 'direct', Dc: 100, L0: 300, butt: 15, T0: 480, lube: 'dry' },
    given: s => [T(`Алюмінієвий злиток ⌀${s.Dc} мм, ${s.T0} °C`, `Aluminium billet ⌀${s.Dc} mm, ${s.T0} °C`, `Aluminiumblock ⌀${s.Dc} mm, ${s.T0} °C`), T(`Пруток ⌀${s.d} мм, прес ${EXPRESS.Fmax / 1e6} МН`, `Bar ⌀${s.d} mm, ${EXPRESS.Fmax / 1e6} MN press`, `Stange ⌀${s.d} mm, Presse ${EXPRESS.Fmax / 1e6} MN`)],
    table: T('На столі – пластилін у розрізному контейнері. Числа – розрахунок для алюмінію.', 'On the table: plasticine in a split container. The numbers are calculated for aluminium.', 'Auf dem Tisch: Plastilin im geteilten Aufnehmer. Die Zahlen sind für Aluminium berechnet.'),
    guess: { low: T('Метал вийде захолодним', 'The metal comes out too cold', 'Das Metall tritt zu kalt aus'), ok: T('Пруток вийде гладкий', 'The bar comes out smooth', 'Die Stange wird glatt'), high: T('Поверхня перегріється й потріскає', 'The surface overheats and cracks', 'Die Oberfläche überhitzt und reißt') },
    why: { low: T('За {v} мм/с злиток устиг охолонути в контейнері: на виході лише {Tn} °C, а для гартування одразу після преса потрібно щонайменше {need} °C.', 'At {v} mm/s the billet cooled in the container: it leaves at only {Tn} °C, while quenching at the press needs at least {need} °C.', 'Bei {v} mm/s kühlte der Block im Aufnehmer ab: Austritt nur {Tn} °C, für das Abschrecken an der Presse sind mindestens {need} °C nötig.'), ok: T('На виході {T} °C – нижче межі {C} °C. Поверхня гладка, сили {F} МН пресу вистачає.', 'It leaves at {T} °C, below the {C} °C limit. The surface is smooth and {F} MN is within the press limit.', 'Austritt mit {T} °C, unter der Grenze von {C} °C. Die Oberfläche ist glatt, {F} MN schafft die Presse.'), high: T('Робота деформації не встигає відійти в інструмент: на виході {T} °C, а межа – {C} °C. Поверхня рветься поперечними тріщинами.', 'The heat of deformation cannot escape into the tool: {T} °C at the exit against a {C} °C limit. The surface tears into transverse cracks.', 'Die Umformwärme kann nicht ins Werkzeug abfließen: {T} °C am Austritt bei einer Grenze von {C} °C. Die Oberfläche reißt quer auf.') },
    hint: () => T('Шукай найбільшу швидкість, за якої поверхня ще ціла', 'Look for the highest speed that keeps the surface sound', 'Suche die höchste Geschwindigkeit, bei der die Oberfläche heil bleibt'),
    cols: [T('Вихід, °C', 'Exit, °C', 'Austritt, °C'), T('Сила, МН', 'Force, MN', 'Kraft, MN')],
    run(v, s) {
      const res = simulateExtrusion({ ...s, v }), F = Math.round(res.Fpeak / 1e4) / 100, Tx = Math.round(res.TexMax), C = Math.round(res.Tcrack), cracked = res.crackAt != null || has(res, 'exCrack');
      return { outcome: cracked ? 'high' : has(res, 'exColdExit') ? 'low' : 'ok', vars: { v, F, T: Tx, C, Tn: Math.round(res.TexMin), need: EX[s.material].TexMin }, row: [Tx, F], res };
    },
    chart(q, s) { const d = []; for (let v = 1; v <= 61; v += 4) d.push({ x: v, y: LABS.extrusion.run(v, s).vars.T }); return { x: [0, 61], y: [440, 620], data: d, upto: q.vars.v, ref: { y: q.vars.C, label: T('тріщини', 'cracks', 'Risse') }, xLabel: T('швидкість, мм/с', 'speed, mm/s', 'Geschwindigkeit, mm/s'), yLabel: T('Температура на виході, °C', 'Exit temperature, °C', 'Austrittstemperatur, °C') }; }
  },

  deepdrawing: {
    label: T('Тиск притискача', 'Blank-holder pressure', 'Niederhalterdruck'), sym: 'p', unit: T('МПа', 'MPa', 'MPa'), min: 0.5, max: 15, step: 0.5, start: 13, digits: 1,
    setup: { material: 'dc04', d: 50, h: 40, t: 0.8, draws: 1, m1: 0.55, rdT: 6, lube: 'oil', v: 50, anneal: false },
    given: s => [T(`Стакан ⌀${s.d} × ${s.h} мм, лист DC04, ${String(s.t).replace('.', ',')} мм`, `Cup ⌀${s.d} × ${s.h} mm, DC04 sheet, ${s.t} mm`, `Napf ⌀${s.d} × ${s.h} mm, Blech DC04, ${String(s.t).replace('.', ',')} mm`), T(`Заготовка ⌀${Math.round(blankDiameter(s.d, s.h, s.t))} мм, олива`, `Blank ⌀${Math.round(blankDiameter(s.d, s.h, s.t))} mm, oil`, `Ronde ⌀${Math.round(blankDiameter(s.d, s.h, s.t))} mm, Öl`)],
    table: T('Завдання: стакан без гофрів і без відриву дна.', 'Task: a cup with no wrinkles and no torn bottom.', 'Aufgabe: ein Napf ohne Falten und ohne Bodenreißer.'),
    guess: { low: T('На фланці підуть гофри', 'Wrinkles form on the flange', 'Am Flansch entstehen Falten'), ok: T('Стакан вийде цілий і гладкий', 'The cup comes out sound and smooth', 'Der Napf wird heil und glatt'), high: T('Дно відірветься', 'The bottom tears off', 'Der Boden reißt ab') },
    why: { low: T('Тиску {v} МПа замало (потрібно щонайменше ≈ {req} МПа): стиснутий фланець втратив стійкість і пішов гофрами.', '{v} MPa is not enough (at least ≈ {req} MPa is needed): the compressed flange buckled into wrinkles.', '{v} MPa reichen nicht (nötig sind mindestens ≈ {req} MPa): Der gestauchte Flansch ist zu Falten ausgeknickt.'), ok: T('Притискач утримав фланець рівним, а сила {F} кН лишилася меншою за межу відриву {lim} кН.', 'The blank holder kept the flange flat, and the force of {F} kN stayed below the tearing limit of {lim} kN.', 'Der Niederhalter hielt den Flansch glatt, und die Kraft {F} kN blieb unter der Reißgrenze von {lim} kN.'), high: T('Тертя під притискачем додалося до сили витягування, і вона дійшла до {lim} кН. Більше стінка біля дна не тримає: дно відірвалося.', 'Friction under the blank holder added to the drawing force until it reached {lim} kN. The wall near the bottom holds no more, so the bottom tore off.', 'Die Reibung unter dem Niederhalter kam zur Ziehkraft hinzu, bis {lim} kN erreicht waren. Mehr hält die Zarge am Boden nicht: Der Boden riss ab.') },
    hint: () => T('Шукай вікно між гофрами й відривом', 'Look for the window between wrinkles and tearing', 'Suche das Fenster zwischen Falten und Bodenreißer'),
    cols: [T('Сила, кН', 'Force, kN', 'Kraft, kN'), T('Межа, кН', 'Limit, kN', 'Grenze, kN')],
    run(v, s) {
      const D = Math.round(blankDiameter(s.d, s.h, s.t)), res = simulateDeepDrawing({ ...s, D, pBH: v }), torn = !!res.tear || has(res, 'tear'), F = r1((torn ? Math.max(res.Fpeak, res.stages[0].Ftear) : res.Fpeak) / 1e3), lim = r1(res.stages[0].Ftear / 1e3), req = Math.ceil(res.pReq * 10) / 10;
      return { outcome: torn ? 'high' : has(res, 'wrinkle', 'wrinkleScrap') ? 'low' : 'ok', vars: { v, F, lim, req }, row: [F, lim], res };
    },
    chart: q => ({ x: [0, Math.max(...q.res.curve.map(c => c.s))], y: [0, 60], data: q.res.curve.map(c => ({ x: c.s, y: c.F / 1e3 })), ref: { y: q.vars.lim, label: T('відрив дна', 'bottom tears', 'Bodenreißer') }, xLabel: T('хід, мм', 'stroke, mm', 'Hub, mm'), yLabel: T('Сила витягування, кН', 'Drawing force, kN', 'Ziehkraft, kN') })
  },

  rollforming: {
    label: T('Кількість клітей', 'Number of stands', 'Anzahl der Gerüste'), sym: 'n', unit: T('', '', ''), min: 2, max: 14, step: 1, start: 3, digits: 0,
    setup: { material: 'st3', s: 2, web: 60, flange: 30, r: 3, dist: 300 },
    given: s => [T(`П-профіль ${s.web} × ${s.flange} мм, сталь Ст3, ${s.s} мм`, `U-section ${s.web} × ${s.flange} mm, steel St3 (S235), ${s.s} mm`, `U-Profil ${s.web} × ${s.flange} mm, Stahl S235, ${s.s} mm`), T(`Радіус згину ${s.r} мм, відстань між клітями ${s.dist} мм`, `Bend radius ${s.r} mm, ${s.dist} mm between stands`, `Biegeradius ${s.r} mm, Gerüstabstand ${s.dist} mm`)],
    table: T('Завдання: рівна кромка за найменшої кількості клітей.', 'Task: a straight edge with as few stands as possible.', 'Aufgabe: ein gerader Rand mit möglichst wenigen Gerüsten.'),
    guess: { low: T('Кромка розтягнеться й піде хвилею', 'The edge stretches into waves', 'Der Rand streckt sich und wird wellig'), ok: T('Кромка рівна, зайвих клітей немає', 'The edge is straight, no spare stands', 'Der Rand ist gerade, kein Gerüst zu viel'), high: T('Кромка рівна, але клітей забагато', 'The edge is straight, but there are too many stands', 'Der Rand ist gerade, aber es sind zu viele Gerüste') },
    why: { low: T('Полиця піднімається на {st}° за кліть, і кромка йде під кутом {a}° – крутіше за {good}°. Вона розтягується і йде хвилею.', 'The flange rises {st}° per stand and the edge climbs at {a}°, steeper than {good}°. It stretches into waves.', 'Der Schenkel steigt je Gerüst um {st}°, der Rand läuft unter {a}° – steiler als {good}°. Er streckt sich und wird wellig.'), ok: T('За кліть полиця піднімається на {st}°, а кромка йде під кутом {a}° – не крутіше за {good}°. Хвилі немає.', 'The flange rises {st}° per stand and the edge climbs at {a}°, no steeper than {good}°. No waves.', 'Je Gerüst steigt der Schenkel um {st}°, der Rand läuft unter {a}°, nicht steiler als {good}°. Keine Wellen.'), high: T('Кромка рівна, та досить було {best} клітей. Зайві кліті – це дорожчі валки й довше налагодження.', 'The edge is straight, but {best} stands would do. Extra stands mean dearer rolls and longer setup.', 'Der Rand ist gerade, doch {best} Gerüste genügen. Mehr Gerüste heißt teurere Rollen und längeres Einrichten.') },
    hint: () => T('Кромка має підніматися не крутіше за 1,5°'.replace('1,5', String(WAVE.good).replace('.', ',')), 'The edge should climb no steeper than ' + WAVE.good + '°', 'Der Rand soll nicht steiler als ' + String(WAVE.good).replace('.', ',') + '° ansteigen'),
    cols: [T('Кут, °', 'Angle, °', 'Winkel, °'), T('За кліть, °', 'Per stand, °', 'Je Gerüst, °')],
    run(v, s) { const res = simulateRollForming({ ...s, stands: v }), a = Math.round(res.alpha * 100) / 100, st = r1(90 / v); return { outcome: has(res, 'wave') ? 'low' : has(res, 'slow') ? 'high' : 'ok', vars: { v, a, st, good: WAVE.good, best: res.best }, row: [a, st], res }; },
    chart(q, s) { const d = []; for (let n = 2; n <= 14; n++) d.push({ x: n, y: simulateRollForming({ ...s, stands: n }).alpha }); return { x: [2, 14], xTicks: [2, 4, 6, 8, 10, 12, 14], y: [0, 5], data: d, upto: q.vars.v, ref: { y: WAVE.good, right: true, label: T('вище – хвиля', 'waves above', 'darüber Wellen') }, xLabel: T('кількість клітей', 'number of stands', 'Anzahl der Gerüste'), yLabel: T('Кут підйому кромки, °', 'Edge climb angle, °', 'Steigung des Randes, °') }; }
  }
};
/** Дослід курсу з умовами: lab = { kind, vary, ask, … } із knowledge.js; поля lab.setup перекривають типові */
export function labOf(lab) { const d = LABS[lab?.kind]; if (!d) return null; const setup = { ...d.setup, ...(lab.setup ?? {}) }; return { ...d, setup, kind: lab.kind, ask: lab.ask ?? d.label, given: d.given(setup), hint: d.hint(setup), run: v => d.run(v, setup), chart: q => d.chart(q, setup), start: lab.start ?? d.start }; }
export const materialName = id => MATERIALS[id].name;
export { STANDS };
