// Знання: курси кафедри в ХПІ. Складений курс відкриває операцію й підприємство. Лекція – 2–3 хв: три слайди, дослід, три запитання.
// Запитання – зі звіреного банку «Слободи». Числа досліду рахує наявна фізика (lab.kind → функція в src/campus).
import { EXTRA_QUIZ } from '../ported/content/quizbank.js';
import { POOL } from './quizpool.js';
const X = (uk, en, de) => ({ uk, en, de });
const S = (scheme, title, text) => ({ scheme, title, text });
const bank = (key, i) => { const q = EXTRA_QUIZ[key]?.[i]; if (!q) throw new Error(`немає запитання ${key}[${i}]`); return { q: q.q, a: q.options, right: q.answer, why: q.explain }; };
const ROLE = {
  forge: X('Викладач кування і штампування', 'Lecturer in forging', 'Dozent für Schmieden'), roll: X('Викладач прокатки', 'Lecturer in rolling', 'Dozent für Walzen'),
  profile: X('Викладач профілювання', 'Lecturer in roll forming', 'Dozent für Walzprofilieren'),
  draw: X('Завідувач лабораторії', 'Head of the laboratory', 'Laborleiter'), sheet: X('Викладач листового штампування', 'Lecturer in sheet forming', 'Dozent für Blechumformung')
};
export const COURSES = [
  { id: 'die', op: 'die', teacher: { role: ROLE.forge }, title: X('Об\'ємне штампування', 'Closed-die forging', 'Gesenkschmieden'),
    slides: [
      S('die-fill', X('Штамп задає форму', 'The die sets the shape', 'Das Gesenk gibt die Form'), X('Гаряча заготовка заповнює рівчак штампа. За один хід преса виходить форма, яку молотом довелося б кувати довго.', 'The hot billet fills the die impression. One press stroke gives a shape that would take a long time under a hammer.', 'Der heiße Rohling füllt die Gravur. Ein Pressenhub ergibt eine Form, für die man am Hammer lange bräuchte.')),
      S('die-flash', X('Навіщо облой', 'Why flash is needed', 'Wozu der Grat dient'), X('Зайвий метал витікає в тонкий місток. Він швидко холоне, опирається течії й змушує метал заповнити кути.', 'Surplus metal escapes through a thin land. It cools quickly, resists flow and forces metal into the corners.', 'Überschüssiges Metall fließt durch den dünnen Gratsteg. Er kühlt schnell ab, bremst den Fluss und drückt das Metall in die Ecken.')),
      S('die-force', X('Ціна тонкого містка', 'The price of a thin land', 'Der Preis eines dünnen Stegs'), X('Тонший місток краще заповнює форму, але сила зростає різко. Завдання технолога – заповнити рівчак і не перевантажити прес.', 'A thinner land fills the die better, but the force climbs steeply. The engineer must fill the die without overloading the press.', 'Ein dünnerer Steg füllt besser, doch die Kraft steigt steil an. Die Gravur muss voll werden, ohne die Presse zu überlasten.'))],
    lab: { kind: 'dieforging', vary: 'flashT', ask: X('Обери товщину містка облою', 'Choose the flash land thickness', 'Wähle die Gratstegdicke') },
    quiz: [
      { q: X('Облой потім обрізають у відходи. Навіщо ж його залишають?', 'Flash is trimmed off as scrap. So why is it allowed to form?', 'Der Grat wird später abgeschnitten. Wozu lässt man ihn entstehen?'),
        a: [X('Щоб поковку було за що взяти кліщами', 'To give the tongs something to hold', 'Damit die Zange das Teil greifen kann'), X('Щоб метал заповнив кути порожнини', 'To make metal fill the corners', 'Damit das Metall die Ecken füllt'), X('Щоб штамп менше нагрівався', 'To keep the die cooler', 'Damit das Gesenk kühler bleibt')], right: 1,
        why: X('Тонкий облой швидко холоне й гальмує витікання металу. Тиск у порожнині росте, і метал доходить до кутів.', 'Thin flash cools fast and slows the escaping metal. Pressure in the cavity rises and the corners fill.', 'Der dünne Grat kühlt schnell ab und bremst den Abfluss. Der Druck steigt, und die Ecken füllen sich.') },
      { q: X('Місток облою зробили вдвічі товщим, ніж треба. Що станеться?', 'The flash land was made twice as thick as needed. What happens?', 'Der Gratsteg wurde doppelt so dick wie nötig ausgeführt. Was passiert?'),
        a: [X('Метал утече в облой, кути не заповняться', 'Metal escapes into the flash, corners stay empty', 'Metall fließt in den Grat, die Ecken bleiben leer'), X('Прес перевантажиться і зупиниться', 'The press overloads and stops', 'Die Presse wird überlastet und bleibt stehen'), X('Поковка вийде зовсім без облою', 'The forging has no flash at all', 'Das Schmiedestück bekommt gar keinen Grat')], right: 0,
        why: X('Через товсту щілину метал виходить легко. Тиску в порожнині бракує, і далекі кути лишаються порожніми.', 'Metal leaves easily through a thick gap. Cavity pressure is too low, so the far corners stay empty.', 'Durch den dicken Spalt entweicht das Metall leicht. Der Druck reicht nicht, und entfernte Ecken bleiben leer.') },
      { q: X('Чому місток облою не роблять якомога тоншим?', 'Why is the flash land not made as thin as possible?', 'Warum macht man den Gratsteg nicht so dünn wie möglich?'),
        a: [X('Метал не дійде до кутів порожнини', 'Metal would not reach the corners', 'Das Metall erreicht die Ecken nicht'), X('Поковка вийде заважкою', 'The forging would be too heavy', 'Das Schmiedestück wird zu schwer'), X('Надто зросте сила преса', 'The press force climbs too high', 'Die Presskraft steigt zu stark')], right: 2,
        why: X('Тонкий метал холоне й чинить великий опір, тому сила наприкінці ходу різко росте. Преса може не вистачити.', 'Thin metal cools and resists strongly, so the force climbs steeply at the end of the stroke. The press may not cope.', 'Dünnes Metall kühlt ab und widersteht stark, die Kraft steigt am Hubende steil an. Die Presse reicht dann eventuell nicht.') }] },
  { id: 'roll', op: 'roll', opens: 'dnipro_rolling', teacher: { role: ROLE.roll }, title: X('Прокатка', 'Rolling', 'Walzen'),
    slides: [
      S('roll-bite', X('Валки тягнуть метал', 'The rolls pull the metal in', 'Die Walzen ziehen das Metall ein'), X('Штабу втягує тертя. Якщо обтиснення завелике для цього тертя, валки ковзають і не захоплюють метал.', 'Friction draws the strip in. If the reduction is too large for that friction, the rolls slip and do not bite.', 'Die Reibung zieht das Band ein. Ist die Stichabnahme dafür zu groß, rutschen die Walzen und greifen nicht.')),
      S('roll-passes', X('Чому кілька проходів', 'Why several passes', 'Warum mehrere Stiche'), X('Товщину зменшують поступово. Кожен прохід обмежують захоплення, сила на валки й температура.', 'Thickness is reduced step by step. Each pass is limited by bite, roll force and temperature.', 'Die Dicke sinkt schrittweise. Jeden Stich begrenzen Greifbedingung, Walzkraft und Temperatur.')),
      S('roll-grain', X('Гаряча чи холодна', 'Hot or cold', 'Warm oder kalt'), X('У гарячому металі зерно відновлюється, і сила мала. Холодна прокатка дає точний розмір і зміцнює метал.', 'In hot metal the grain recovers and the force is low. Cold rolling gives accurate size and hardens the metal.', 'Im warmen Metall erneuert sich das Korn, die Kraft bleibt klein. Kaltwalzen liefert genaue Maße und verfestigt.'))],
    lab: { kind: 'rolling', vary: 'dh', ask: X('Обери обтиснення за прохід', 'Choose the reduction per pass', 'Wähle die Stichabnahme') },
    quiz: [bank('proc-rolling:rl-bite', 1), bank('proc-rolling:rl-force', 1), bank('proc-rolling:rl-hotcold', 1)] },
  { id: 'profile', op: 'profile', opens: 'poltava_profile', teacher: { role: ROLE.profile }, title: X('Профілювання', 'Roll forming', 'Walzprofilieren'),
    slides: [
      S('rf-flower', X('Штаба стає профілем', 'A strip becomes a section', 'Aus Band wird Profil'), X('Штаба йде крізь ряд клітей, і кожна трохи підгинає полиці. Так зроблено хвилястий відбійник, повз який ти їхав.', 'The strip runs through a row of stands, and each bends the flanges a little. The road barrier you drove past was made this way.', 'Das Band läuft durch viele Gerüste, und jedes biegt die Schenkel ein wenig. So entsteht die Leitplanke, an der du vorbeigefahren bist.')),
      S('rf-edge', X('Чому не за один раз', 'Why not in one go', 'Warum nicht auf einmal'), X('Кромка піднімається й проходить довший шлях, ніж стінка. Загнеш різко – вона розтягнеться і піде хвилею.', 'The edge rises and travels farther than the web. Bend it sharply and it stretches into waves.', 'Der Rand steigt an und legt mehr Weg zurück als der Steg. Biegst du zu schnell, streckt er sich und wird wellig.')),
      S('rf-spring', X('Метал пружинить', 'Metal springs back', 'Das Blech federt zurück'), X('Після валків кут трохи розкривається: що більший радіус згину, то сильніше. Тому остання кліть згинає профіль із запасом.', 'After the rolls the angle opens slightly, more so with a larger bend radius. So the last stand overbends the section.', 'Nach den Rollen öffnet sich der Winkel etwas, bei größerem Biegeradius stärker. Deshalb überbiegt das letzte Gerüst das Profil.'))],
    lab: { kind: 'rollforming', vary: 'stands', ask: X('Обери кількість клітей', 'Choose the number of stands', 'Wähle die Anzahl der Gerüste') },
    quiz: [
      { q: X('На кромках полиць з\'явилася хвиля. Що змінити?', 'Waves appeared on the flange edges. What should change?', 'An den Schenkelkanten entstanden Wellen. Was ändern?'),
        a: [X('Менший кут за кліть, більше клітей', 'A smaller angle per stand, more stands', 'Kleinerer Winkel je Gerüst, mehr Gerüste'), X('Збільшити швидкість лінії', 'Run the line faster', 'Die Linie schneller fahren'), X('Прибрати кілька клітей', 'Remove a few stands', 'Einige Gerüste entfernen')], right: 0,
        why: X('Кромка йде довшим шляхом і розтягується. Менший кут за перехід зменшує це видовження.', 'The edge travels farther and stretches. A smaller angle per pass reduces that strain.', 'Der Rand legt mehr Weg zurück und wird gestreckt. Ein kleinerer Winkel je Stich senkt diese Dehnung.') },
      { q: X('За якою лінією рахують ширину штаби на згині?', 'Which line gives the strip width at a bend?', 'Nach welcher Linie rechnet man die Bandbreite in der Biegung?'),
        a: [X('За зовнішньою поверхнею', 'The outer surface', 'Nach der Außenfläche'), X('За внутрішньою поверхнею', 'The inner surface', 'Nach der Innenfläche'), X('За нейтральним шаром', 'The neutral layer', 'Nach der neutralen Faser')], right: 2,
        why: X('Зовні метал розтягується, усередині стискається. Лише нейтральний шар зберігає довжину.', 'Metal stretches outside and shrinks inside. Only the neutral layer keeps its length.', 'Außen wird gestreckt, innen gestaucht. Nur die neutrale Faser behält ihre Länge.') },
      { q: X('Коли пружинення найбільше?', 'When is springback greatest?', 'Wann ist die Rückfederung am größten?'),
        a: [X('Міцна сталь, малий радіус', 'Strong steel, small radius', 'Fester Stahl, kleiner Radius'), X('Міцна сталь, великий радіус', 'Strong steel, large radius', 'Fester Stahl, großer Radius'), X('М\'яка сталь, малий радіус', 'Soft steel, small radius', 'Weicher Stahl, kleiner Radius')], right: 1,
        why: X('Пружна частина деформації росте з межею текучості й відношенням радіуса до товщини.', 'The elastic share of strain grows with yield strength and the radius-to-thickness ratio.', 'Der elastische Anteil wächst mit der Streckgrenze und dem Verhältnis von Radius zu Dicke.') }] },
  { id: 'draw', op: 'draw', opens: 'kharkiv_wire', teacher: { role: ROLE.draw }, title: X('Волочіння', 'Wire drawing', 'Drahtziehen'),
    slides: [
      S('draw-die', X('Тягнемо крізь волоку', 'Pulling through a die', 'Ziehen durch den Ziehstein'), X('Дріт протягують крізь отвір, вужчий за нього. Він стає тоншим, довшим і міцнішим.', 'Wire is pulled through a hole narrower than itself. It becomes thinner, longer and stronger.', 'Der Draht wird durch eine engere Öffnung gezogen. Er wird dünner, länger und fester.')),
      S('draw-limit', X('Межа за прохід', 'The limit per pass', 'Die Grenze je Zug'), X('Тягне лише готовий дріт. Якщо обтиснення завелике, він обірветься раніше, ніж новий метал пройде крізь волоку.', 'Only the finished wire does the pulling. If the reduction is too large, it breaks before new metal gets through.', 'Es zieht nur der fertige Draht. Ist die Abnahme zu groß, reißt er, bevor neues Metall durch den Ziehstein kommt.')),
      S('draw-anneal', X('Мастило й відпал', 'Lubricant and annealing', 'Schmierstoff und Glühen'), X('Мастило зменшує тертя й береже волоку. Коли дріт надто зміцнився, відпал повертає йому пластичність.', 'Lubricant cuts friction and protects the die. When the wire has hardened too much, annealing restores its ductility.', 'Schmierstoff senkt die Reibung und schont den Ziehstein. Ist der Draht zu hart, macht ihn Glühen wieder umformbar.'))],
    lab: { kind: 'drawing', vary: 'reduction', ask: X('Обери обтиснення за прохід', 'Choose the reduction per pass', 'Wähle die Abnahme je Zug') },
    quiz: [bank('base:drawing', 0), bank('base:drawing', 1), bank('base:drawing', 3)] },
  { id: 'extrude', op: 'extrude', opens: 'zaporizhzhia_alu', teacher: { role: ROLE.forge }, title: X('Пресування профілів', 'Extrusion', 'Strangpressen'),
    slides: [
      S('ex-flow', X('Профіль за один хід', 'A profile in one stroke', 'Ein Profil in einem Hub'), X('Прес виштовхує гарячий злиток крізь матрицю. Отвір матриці задає переріз: труба, кутник чи складний профіль.', 'The press pushes a hot billet through a die. The opening sets the section: a tube, an angle or a complex profile.', 'Die Presse drückt den heißen Block durch die Matrize. Die Öffnung bestimmt den Querschnitt: Rohr, Winkel oder komplexes Profil.')),
      S('ex-ratio', X('Витяжка й сила', 'Ratio and force', 'Pressverhältnis und Kraft'), X('Витяжка показує, у скільки разів зменшився переріз. Що вона більша, то більша сила й нагрів від деформації.', 'The extrusion ratio shows how many times the section shrank. The higher it is, the greater the force and deformation heating.', 'Das Pressverhältnis zeigt, wievielmal kleiner der Querschnitt wurde. Je höher, desto größer sind Kraft und Umformwärme.')),
      S('ex-speed', X('Швидкість – головна пастка', 'Speed is the main trap', 'Die Geschwindigkeit ist die Falle'), X('Поспіх перегріває метал, і поверхня тріскається. Повільно – злиток холоне й сили преса бракує.', 'Rushing overheats the metal and the surface cracks. Too slow, and the billet cools until the press runs out of force.', 'Zu schnell überhitzt das Metall, und die Oberfläche reißt. Zu langsam kühlt der Block ab, und die Presskraft reicht nicht.'))],
    lab: { kind: 'extrusion', vary: 'v', ask: X('Обери швидкість пресування', 'Choose the ram speed', 'Wähle die Pressgeschwindigkeit') },
    quiz: [bank('proc-extrusion:ex-ratio', 0), bank('proc-extrusion:ex-direct-indirect', 0), bank('proc-extrusion:ex-limit', 0)] },
  { id: 'deep', op: 'deep', opens: 'lviv_stamping', teacher: { role: ROLE.sheet }, title: X('Витягування з листа', 'Deep drawing', 'Tiefziehen'),
    slides: [
      S('dd-cup', X('З листа – посудина', 'From sheet to cup', 'Vom Blech zum Napf'), X('Пуансон утягує плоский кружок у матрицю. Так роблять казанки, корпуси фільтрів і гільзи для техніки.', 'A punch draws a flat disc into the die. This is how pots, filter housings and machine sleeves are made.', 'Der Stempel zieht eine Ronde in die Matrize. So entstehen Töpfe, Filtergehäuse und Hülsen für Maschinen.')),
      S('dd-holder', X('Між гофрами й відривом', 'Between wrinkles and tearing', 'Zwischen Falten und Bodenreißer'), X('Слабкий притискач дає гофри, а надто сильний тримає метал, і дно відривається. Потрібне вікно між ними.', 'A weak blank holder lets wrinkles form; one that is too strong holds the metal back and the bottom tears off. You need the window between.', 'Ein schwacher Niederhalter lässt Falten zu, ein zu starker hält das Blech fest, und der Boden reißt. Gesucht ist das Fenster dazwischen.')),
      S('dd-ratio', X('Коефіцієнт витягування', 'The drawing ratio', 'Das Ziehverhältnis'), X('Це діаметр заготовки, поділений на діаметр виробу. Для глибшої посудини потрібно кілька витяжок.', 'It is the blank diameter divided by the cup diameter. A deeper cup needs several draws.', 'Das ist der Rondendurchmesser geteilt durch den Napfdurchmesser. Für tiefere Näpfe braucht man mehrere Züge.'))],
    lab: { kind: 'deepdrawing', vary: 'pBH', ask: X('Обери тиск притискача', 'Choose the blank-holder pressure', 'Wähle den Niederhalterdruck') },
    quiz: [bank('proc-deepdrawing:dd-ldr', 0), bank('proc-deepdrawing:dd-blankholder', 0), bank('proc-deepdrawing:dd-blankholder', 2)] }
];
const own = c => c.quiz.map((q, i) => ({ id: `${c.id}:${i}`, q })), pool = k => (POOL[k] ?? []).map((q, i) => ({ id: `${k}+${i}`, q }));
/** Заняття: курс із трьома запитаннями – за лекцією, з теми курсу й на повторення кузні. Спершу ті, яких гравець ще не бачив, далі найдавніші. again() – інший набір для перескладання */
export function lesson(id, save, rnd = Math.random) {
  const c = COURSES.find(q => q.id === id); if (!c) return null; const asked = save.asked ??= [];
  const pick = list => { const fresh = list.filter(q => !asked.includes(q.id)), from = fresh.length ? fresh : [list.reduce((a, b) => (asked.lastIndexOf(b.id) < asked.lastIndexOf(a.id) ? b : a))], q = from[Math.min(from.length - 1, Math.floor(rnd() * from.length))]; asked.push(q.id); return q.q; };
  const quiz = [own(c), pool(id), [...pool('free'), ...pool('heat')]].map(pick); save.asked = asked.slice(-120); return { ...c, quiz, again: () => lesson(id, save, rnd) };
}
/** Курси, для яких заняття вже готове: є стенд у src/campus/rigs і схеми до слайдів */
export const READY = ['die', 'profile'];
/** Прохідний бал (рішення викладача 28.12.2026): менше – курс не зараховано, перескладання з іншими запитаннями */
export const PASS = 60;
export const isPassed = (save, id) => (save.courses?.[id] ?? -1) >= PASS;
/** Операції першого рейсу: їх уміють від початку */
export const BASIC = ['heat', 'hammer', 'quench', 'temper', 'inspect'];
export const courseOf = op => COURSES.find(c => c.op === op) ?? null;
/** Якого курсу бракує для замовлення; null – усе знаємо */
export const missing = (ops, save) => { for (const op of ops) { if (BASIC.includes(op)) continue; const c = courseOf(op); if (c && !isPassed(save, c.id)) return c.id; } return null; };
export const passed = save => Object.keys(save.courses ?? {}).filter(id => isPassed(save, id));
/** Бал курсу: 40 % – дослід, 60 % – запитання. Зараховано від PASS; у збереженні лишається найкращий бал */
export const scoreOf = ({ lab, right, total = 3 }) => Math.round(40 * Math.min(1, Math.max(0, lab)) + 60 * right / total);
/** Записати бал; true – курс щойно зараховано вперше */
export function finish(save, id, score) {
  if (!COURSES.some(c => c.id === id)) return false; save.courses ??= {}; const had = isPassed(save, id);
  save.courses[id] = Math.max(save.courses[id] ?? 0, Math.max(0, Math.min(100, Math.round(score) || 0))); return !had && isPassed(save, id);
}
