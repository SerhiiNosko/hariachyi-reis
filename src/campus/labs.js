// Досліди кафедри: один параметр, три можливі наслідки (low – замало, ok – саме те, high – забагато). Чистий модуль без DOM.
// УСІ числа рахують наявні моделі гри; тут лише умови досліду й читання їхнього висновку.
import { simulateDieForging, DIE_PARTS, DIE_PRESSES } from '../sim/dieforging.js';
import { simulateRolling, biteMax, frictionAt, STANDS } from '../ported/sim/rolling.js';
import { simulateDrawing } from '../ported/sim/drawing.js';
import { simulateExtrusion, EX, PRESS as EXPRESS } from '../ported/sim/extrusion.js';
import { simulateDeepDrawing, blankDiameter } from '../ported/sim/deepdrawing.js';
import { simulateRollForming, WAVE } from '../sim/rollforming.js';
import { MATERIALS } from '../ported/sim/materials.js';
import { simulateHeatTreat } from '../plant/sim.js';
import { newPiece, coolStep } from '../plant/logic.js';
import { COURSES } from '../core/knowledge.js';
import { ITEMS } from '../core/growth.js';
import { tri as T } from './i18n.js';

const area = p => String(Math.round(p.area / 10) * 10).replace(/(\d)(?=(\d{3})+$)/g, '$1\u202f');
const C1 = T('°C', '°C', '°C'), dec = v => String(v).replace('.', ','), MM = T('мм', 'mm', 'mm'), MN = T('МН', 'MN', 'MN'), r1 = v => Math.round(v * 10) / 10, has = (r, ...k) => r.defects.some(d => k.includes(d.key));

/**
 * run(v) → { outcome, vars, row:[a, b], res, limit }; vars – числа для пояснення, row – два стовпці протоколу.
 * chart(res) → { x:[..], y:[..], data:[{x,y}], ref:{y,label} або refs:[…], xLabel, yLabel }; комірка row – число або { uk, en, de }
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
    label: T('Обтиснення за прохід', 'Reduction per pass', 'Stichabnahme'), sym: 'Δh', unit: MM, min: 0.5, max: 4, step: 0.5, start: 0.5, digits: 1,
    setup: { material: 'al', h0: 10, b: 60, T0: 20, stand: 'duo', D: 200, lube: 'dry', v: 0.3 },
    given: s => [T(`Штаба ${s.h0} × ${s.b} мм, алюмінієвий сплав АД31, холодна`, `Strip ${s.h0} × ${s.b} mm, aluminium 6063, cold`, `Band ${s.h0} × ${s.b} mm, Aluminium EN AW-6063, kalt`), T(`Лабораторний стан дуо, валки ⌀${s.D} мм, без мастила`, `Two-high laboratory mill, ⌀${s.D} mm rolls, no lubricant`, `Duo-Laborgerüst, Walzen ⌀${s.D} mm, ohne Schmierstoff`)],
    table: T('Завдання: зняти якнайбільше за один прохід.', 'Task: take off as much as possible in one pass.', 'Aufgabe: so viel wie möglich in einem Stich abnehmen.'),
    guess: { low: T('Захоплять легко, але запас ще великий', 'They bite easily, with plenty in reserve', 'Sie greifen leicht, viel Reserve bleibt'), ok: T('Захоплять, і це вже близько до межі', 'They bite, close to the limit', 'Sie greifen, knapp an der Grenze'), high: T('Ковзнуть і не захоплять штабу', 'They slip and do not bite', 'Sie rutschen und greifen nicht') },
    why: { low: T('Валки захопили штабу, але до межі ({lim} мм) ще далеко: проходів знадобиться більше.', 'The rolls bit the strip, but the limit ({lim} mm) is far off: you will need more passes.', 'Die Walzen haben gegriffen, doch die Grenze ({lim} mm) ist weit: Es braucht mehr Stiche.'), ok: T('Захопили: кут захоплення {a}° менший за кут тертя {b}°. Запас невеликий, понад {lim} мм за прохід уже не взяти.', 'They bit: the bite angle of {a}° is below the friction angle of {b}°. The margin is small, more than {lim} mm per pass will not go.', 'Gegriffen: Der Greifwinkel {a}° liegt unter dem Reibungswinkel {b}°. Die Reserve ist klein, mehr als {lim} mm je Stich gehen nicht.'), high: T('Кут захоплення {a}° більший за кут тертя {b}°. Тертя не втягує штабу, валки ковзають.', 'The bite angle of {a}° exceeds the friction angle of {b}°. Friction cannot pull the strip in, so the rolls slip.', 'Der Greifwinkel {a}° ist größer als der Reibungswinkel {b}°. Die Reibung zieht das Band nicht ein, die Walzen rutschen.') },
    hint: s => { const mu = Math.round(frictionAt(s.lube, MATERIALS[s.material], s.T0, s.v) * 100) / 100; return T(`Межа захоплення: Δh ≈ μ²·R, тут μ ≈ ${dec(mu)}, R = ${s.D / 2} мм`, `Bite limit: Δh ≈ μ²·R, here μ ≈ ${mu}, R = ${s.D / 2} mm`, `Greifgrenze: Δh ≈ μ²·R, hier μ ≈ ${dec(mu)}, R = ${s.D / 2} mm`); },
    cols: [T('Кут, °', 'Angle, °', 'Winkel, °'), T('Сила, кН', 'Force, kN', 'Kraft, kN')],
    run(v, s) {
      const res = simulateRolling({ ...s, h1: s.h0 - v, passes: 1, sched: 'eps', annealEvery: 0 }), p = res.passes[0], lim = biteMax(s.D, p.mu), F = Math.round(res.Fpeak / 1e4) * 10, a = r1(p.alphaDeg), b = r1(Math.atan(p.mu) * 180 / Math.PI);
      return { outcome: has(res, 'rlNoBite') ? 'high' : v < 0.65 * lim ? 'low' : 'ok', vars: { v, F, a, b, lim: Math.floor(lim * 10) / 10 }, row: [a, has(res, 'rlNoBite') ? '–' : F], res };
    },
    chart: (q, s) => { const d = [], { max } = LABS.rolling; for (let i = 0; i <= 40; i++) { const x = max * i / 40; d.push({ x, y: Math.acos(1 - x / s.D) * 180 / Math.PI }); } return { x: [0, max], y: [0, 12], data: d, upto: q.vars.v, ref: { y: q.vars.b, label: T('кут тертя', 'friction angle', 'Reibungswinkel') }, xLabel: T('обтиснення, мм', 'reduction, mm', 'Abnahme, mm'), yLabel: T('Кут захоплення, °', 'Bite angle, °', 'Greifwinkel, °') }; }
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
  },

  // ---------- досліди на приладах кафедри (STUDIES нижче), без курсу ----------
  cooling: {
    label: T('Висота поковки', 'Forging height', 'Höhe des Teils'), sym: 'h', unit: MM, min: 12, max: 80, step: 4, start: 60, digits: 0,
    /** reserve – запас до межі кування, °C: умова досліду, а не фізика */
    setup: { material: 'st40x', d: 50, h: 80, T0: 1150, time: 30, reserve: 80 },
    given: s => [T(`Заготовка ⌀${s.d} × ${s.h}\u00a0мм, сталь 40Х, нагрів ${s.T0}\u00a0°C`, `Billet ⌀${s.d} × ${s.h}\u00a0mm, steel 40Kh (41Cr4), heated to ${s.T0}\u00a0°C`, `Rohteil ⌀${s.d} × ${s.h}\u00a0mm, Stahl 41Cr4, erwärmt auf ${s.T0}\u00a0°C`), T(`Поковка лежить на бойку ${s.time}\u00a0с, об'єм металу завжди той самий`, `The forging rests on the anvil for ${s.time}\u00a0s; the metal volume never changes`, `Das Teil liegt ${s.time}\u00a0s auf dem Amboss, das Volumen bleibt gleich`)],
    table: s => { const { Tmin } = MATERIALS[s.material].forge; return T(`Завдання: знайди найнижчу поковку, яку після ${s.time}\u00a0с іще можна кувати (від ${Tmin}\u00a0°C).`, `Task: find the lowest forging that can still be forged after ${s.time}\u00a0s (${Tmin}\u00a0°C or hotter).`, `Aufgabe: Finde das niedrigste Teil, das sich nach ${s.time}\u00a0s noch schmieden lässt (ab ${Tmin}\u00a0°C).`); },
    guess: { low: T('Охолоне так, що кувати вже не можна', 'It gets too cold to forge', 'Es wird zu kalt zum Schmieden'), ok: T('Кувати ще можна, але запас малий', 'It can still be forged, little to spare', 'Schmieden geht noch, Reserve klein'), high: T('Лишиться гарячою, запас великий', 'It stays hot, with plenty to spare', 'Es bleibt heiß, die Reserve ist groß') },
    why: {
      low: T('За {time}\u00a0с поковка охолола до {T}\u00a0°C, а кувати можна від {lim}\u00a0°C. Металу стільки ж, та на бойку лежить {A}\u00a0см² замість {A0}\u00a0см² у заготовки: тепло виходить швидше.', 'In {time}\u00a0s the forging cooled to {T}\u00a0°C, but forging needs at least {lim}\u00a0°C. The metal is the same, yet {A}\u00a0cm² rests on the anvil instead of the billet\'s {A0}\u00a0cm²: heat leaves faster.', 'In {time}\u00a0s kühlte das Teil auf {T}\u00a0°C ab, geschmiedet wird ab {lim}\u00a0°C. Das Metall ist dasselbe, doch auf dem Amboss liegen {A}\u00a0cm² statt {A0}\u00a0cm² beim Rohteil: Die Wärme fließt schneller ab.'),
      ok: T('Після {time}\u00a0с {T}\u00a0°C: до межі {lim}\u00a0°C лишилося {dT}\u00a0°C. Торець на бойку вже {A}\u00a0см² замість {A0}\u00a0см², тож нижчу поковку треба кувати швидше або підігріти.', 'After {time}\u00a0s it is {T}\u00a0°C, only {dT}\u00a0°C above the {lim}\u00a0°C limit. The face on the anvil is already {A}\u00a0cm² instead of {A0}\u00a0cm², so a lower forging must be worked faster or reheated.', 'Nach {time}\u00a0s sind es {T}\u00a0°C, nur {dT}\u00a0°C über der Grenze von {lim}\u00a0°C. Auf dem Amboss liegen schon {A}\u00a0cm² statt {A0}\u00a0cm²: Ein niedrigeres Teil muss man schneller schmieden oder nachwärmen.'),
      high: T('Після {time}\u00a0с {T}\u00a0°C, запас {dT}\u00a0°C. На бойку лежить лише {A}\u00a0см², тож тепло виходить повільно. Можна взяти нижчу поковку.', 'After {time}\u00a0s it is {T}\u00a0°C, {dT}\u00a0°C to spare. Only {A}\u00a0cm² rests on the anvil, so heat leaves slowly. You can go lower.', 'Nach {time}\u00a0s sind es {T}\u00a0°C, Reserve {dT}\u00a0°C. Auf dem Amboss liegen nur {A}\u00a0cm², die Wärme fließt langsam ab. Es geht noch niedriger.')
    },
    hint: () => T('Що нижча поковка, то більша її площа на бойку й то швидше вона холоне', 'The lower the forging, the larger its face on the anvil and the faster it cools', 'Je niedriger das Teil, desto größer seine Auflage und desto schneller kühlt es ab'),
    cols: [T('Температура, °C', 'Temperature, °C', 'Temperatur, °C'), T('Запас, °C', 'Margin, °C', 'Reserve, °C')],
    run(v, s) {
      const lim = MATERIALS[s.material].forge.Tmin, p = newPiece(s.material, s), curve = [{ x: 0, y: s.T0 }], face = d => r1(Math.PI * d * d / 400); p.h = v; p.d = s.d * Math.sqrt(s.h / v); p.T = s.T0;
      for (let i = 1; i <= s.time * 10; i++) { coolStep(p, 0.1, true); if (i % 5 === 0) curve.push({ x: i / 10, y: p.T }); }
      const Te = Math.round(p.T), dT = Te - lim; return { outcome: dT < 0 ? 'low' : dT <= s.reserve ? 'ok' : 'high', vars: { v, T: Te, dT, lim, A: face(p.d), A0: face(s.d), time: s.time }, row: [Te, dT], res: { curve, d: p.d, T: p.T } };
    },
    chart: (q, s) => ({ x: [0, s.time], y: [600, 1200], data: q.res.curve, ref: { y: q.vars.lim, label: T('нижче кувати не можна', 'too cold to forge below', 'darunter zu kalt zum Schmieden') }, xLabel: T('час на бойку, с', 'time on the anvil, s', 'Zeit auf dem Amboss, s'), yLabel: T('Середня температура поковки, °C', 'Mean forging temperature, °C', 'Mittlere Temperatur des Teils, °C') })
  },

  tempering: {
    label: T('Температура відпуску', 'Tempering temperature', 'Anlasstemperatur'), sym: 'T', unit: C1, min: 160, max: 700, step: 20, start: 300, digits: 0,
    setup: { material: 'st40x', d: 20, Taust: 850, soakMin: 25, medium: 'oil', temperH: 1.5, hrc: [28, 32] },
    given: s => [T(`Вал ⌀${s.d}\u00a0мм, сталь 40Х, загартований з ${s.Taust}\u00a0°C в оливі`, `Shaft ⌀${s.d}\u00a0mm, steel 40Kh (41Cr4), quenched in oil from ${s.Taust}\u00a0°C`, `Welle ⌀${s.d}\u00a0mm, Stahl 41Cr4, aus ${s.Taust}\u00a0°C in Öl gehärtet`), T(`Відпуск ${dec(s.temperH)}\u00a0год`, `Tempering ${s.temperH}\u00a0h`, `Anlassen ${dec(s.temperH)}\u00a0h`)],
    table: s => T(`Завдання: досягни твердості за кресленням, ${s.hrc.join('…\u2060')}\u00a0HRC.`, `Task: reach the hardness on the drawing, ${s.hrc.join('–\u2060')}\u00a0HRC.`, `Aufgabe: Erreiche die Härte laut Zeichnung, ${s.hrc.join('–\u2060')}\u00a0HRC.`),
    guess: { low: T('Вал лишиться затвердим', 'The shaft stays too hard', 'Die Welle bleibt zu hart'), ok: T('Твердість відповідатиме кресленню', 'The hardness matches the drawing', 'Die Härte entspricht der Zeichnung'), high: T('Вал стане зам\'яким', 'The shaft becomes too soft', 'Die Welle wird zu weich') },
    why: {
      low: T('Після відпуску за {v}\u00a0°C твердість {H}\u00a0HRC, а треба не більше {hi}. За такої температури мартенсит розпався не до кінця або карбіди ще дуже дрібні: вал твердий, але в\'язкості йому бракує.', 'After tempering at {v}\u00a0°C the hardness is {H}\u00a0HRC; the limit is {hi}. At this temperature the martensite has not fully decomposed or the carbides are still very fine: the shaft is hard but lacks toughness.', 'Nach dem Anlassen bei {v}\u00a0°C beträgt die Härte {H}\u00a0HRC, erlaubt sind {hi}. Der Martensit ist noch nicht ganz zerfallen, oder die Karbide sind noch sehr fein: Die Welle ist hart, aber nicht zäh genug.'),
      ok: T('Після відпуску за {v}\u00a0°C твердість {H}\u00a0HRC. Мартенсит розпався на ферит із дрібними карбідами: вал міцний і водночас в\'язкий. Гартування з таким високим відпуском називають поліпшенням.', 'After tempering at {v}\u00a0°C the hardness is {H}\u00a0HRC. The martensite has turned into ferrite with fine carbides: the shaft is strong and tough at once. Hardening plus such high tempering is called quenching and tempering.', 'Nach dem Anlassen bei {v}\u00a0°C beträgt die Härte {H}\u00a0HRC. Der Martensit ist zu Ferrit mit feinen Karbiden zerfallen: Die Welle ist fest und zugleich zäh. Härten mit so hohem Anlassen heißt Vergüten.'),
      high: T('Після відпуску за {v}\u00a0°C твердість лише {H}\u00a0HRC, а треба щонайменше {lo}. Карбіди укрупнилися й гірше зміцнюють ферит: вал швидко зношуватиметься.', 'After tempering at {v}\u00a0°C the hardness is only {H}\u00a0HRC; at least {lo} is needed. The carbides have coarsened and strengthen the ferrite less: the shaft will wear quickly.', 'Nach dem Anlassen bei {v}\u00a0°C beträgt die Härte nur {H}\u00a0HRC, nötig sind mindestens {lo}. Die Karbide sind gröber geworden und festigen den Ferrit weniger: Die Welle verschleißt schnell.')
    },
    hint: () => T('Вали поліпшують: гартують і відпускають за 500…650\u00a0°C', 'Shafts are quenched and then tempered at 500–650\u00a0°C', 'Wellen werden vergütet: gehärtet und bei 500–650\u00a0°C angelassen'),
    cols: [T('Твердість, HRC', 'Hardness, HRC', 'Härte, HRC'), T('Структура', 'Structure', 'Gefüge')],
    run(v, s) { const [lo, hi] = s.hrc, res = simulateHeatTreat({ ...s, Ttemper: v, target: { hrc: s.hrc } }), H = r1(res.hrcSurface); return { outcome: H > hi ? 'low' : H < lo ? 'high' : 'ok', vars: { v, H, lo, hi }, row: [H, res.structure], res }; },
    chart(q, s) { const { max, step } = LABS.tempering, d = []; for (let v = 100; v <= max; v += step) d.push({ x: v, y: LABS.tempering.run(v, s).vars.H }); return { x: [100, max], xTicks: [100, 200, 300, 400, 500, 600, 700], y: [15, 55], data: d, upto: q.vars.v, refs: [{ y: s.hrc[1], left: true, label: T(`за кресленням ${s.hrc.join('…')}`, `drawing: ${s.hrc.join('–')}`, `laut Zeichnung ${s.hrc.join('–')}`) }, { y: s.hrc[0], left: true, label: '' }], xLabel: T('температура відпуску, °C', 'tempering temperature, °C', 'Anlasstemperatur, °C'), yLabel: T('Твердість вала, HRC', 'Shaft hardness, HRC', 'Härte der Welle, HRC') }; }
  }
};
/** Досліди на куплених приладах кафедри: id приладу (core/growth.js) → вид досліду. Модель бере готовий дослід курсу «Штампування» */
export const STUDIES = {
  model: { kind: 'dieforging', ask: COURSES.find(c => c.lab.kind === 'dieforging').lab.ask },
  camera: { kind: 'cooling', ask: T('Обери висоту поковки', 'Choose the forging height', 'Wähle die Höhe des Teils') },
  scope: { kind: 'tempering', ask: T('Обери температуру відпуску', 'Choose the tempering temperature', 'Wähle die Anlasstemperatur') }
};
/** Заняття з самого досліду: той самий вигляд, що й курс, але без слайдів, викладача й запитань */
export function studyOf(id) { const lab = STUDIES[id], item = ITEMS.find(i => i.id === id); return lab && item ? { id: 'study:' + id, study: id, title: item.study, lab, slides: [], quiz: [] } : null; }
/** Дослід курсу з умовами: lab = { kind, vary, ask, … } із knowledge.js; поля lab.setup перекривають типові */
export function labOf(lab) { const d = LABS[lab?.kind]; if (!d) return null; const setup = { ...d.setup, ...(lab.setup ?? {}) }; return { ...d, setup, kind: lab.kind, ask: lab.ask ?? d.label, given: d.given(setup), table: typeof d.table === 'function' ? d.table(setup) : d.table, hint: d.hint(setup), run: v => d.run(v, setup), chart: q => d.chart(q, setup), start: lab.start ?? d.start }; }
export const materialName = id => MATERIALS[id].name;
export { STANDS };
