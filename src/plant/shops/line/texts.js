// Тексти дільниці мехатроніки: { uk, en, de }.
import { tri as T } from '../../i18n.js';

/** Чому датчик тут підходить або ні: місце → датчик → речення */
export const WHY = {
  die: {
    ok: T('Розжарена заготовка світиться в інфрачервоному світлі. Датчик бачить її здалеку й каже: є чи немає.', 'A red-hot billet glows in infrared. The sensor sees it from a distance and says whether it is there.', 'Der glühende Rohling strahlt infrarot. Der Sensor sieht ihn von Weitem und meldet: da oder nicht da.'),
    ind: T('Біля розжареного металу він перегріється: звичайний індуктивний датчик працює до 70 °C.', 'It overheats next to red-hot metal: an ordinary inductive sensor works up to 70 °C.', 'Neben glühendem Metall überhitzt er: Ein normaler induktiver Sensor arbeitet nur bis 70 °C.'),
    pyro: T('Він побачив би заготовку, але пірометр тут один і потрібніший там, де регулятору треба число.', 'It would see the billet, but there is only one pyrometer and the controller needs its number elsewhere.', 'Es würde den Rohling sehen, doch es gibt nur ein Pyrometer, und der Regler braucht dessen Zahl an anderer Stelle.'),
    enc: T('Енкодер міряє поворот вала, а в штампі нічого не обертається.', 'An encoder measures shaft rotation, and nothing rotates in the die.', 'Ein Drehgeber misst die Drehung einer Welle, im Gesenk dreht sich nichts.'),
    tc: T('Термопара має торкатися металу й гріється секундами. Прес чекав би на неї щоразу.', 'A thermocouple must touch the metal and takes seconds to warm up. The press would wait for it every time.', 'Ein Thermoelement muss das Metall berühren und braucht Sekunden. Die Presse würde jedes Mal warten.')
  },
  robot: {
    ok: T('На руці робота є сталевий прапорець. Датчик бачить його за кілька міліметрів: рука вже поза штампом.', 'The robot arm carries a steel flag. The sensor sees it from a few millimetres: the arm is clear of the die.', 'Am Roboterarm sitzt eine Stahlfahne. Der Sensor erkennt sie auf wenige Millimeter: Der Arm ist aus dem Gesenk.'),
    ir: T('Він бачить лише розжарений метал, а рука робота холодна.', 'It only sees red-hot metal, and the robot arm is cold.', 'Er sieht nur glühendes Metall, der Roboterarm ist kalt.'),
    pyro: T('Пірометр скаже, наскільки рука тепла, а не де вона.', 'A pyrometer tells how warm the arm is, not where it is.', 'Ein Pyrometer sagt, wie warm der Arm ist, nicht wo er ist.'),
    enc: T('Енкодер дав би кут, а пресу потрібна проста відповідь: робот вийшов чи ні.', 'An encoder would give an angle, but the press needs a simple answer: is the robot out or not?', 'Ein Drehgeber gäbe einen Winkel, die Presse braucht aber eine einfache Antwort: Ist der Roboter draußen?'),
    tc: T('Температура руки нічого не каже про те, де вона зараз.', 'The arm\'s temperature says nothing about where it is now.', 'Die Temperatur des Arms sagt nichts darüber, wo er gerade ist.')
  },
  temp: {
    ok: T('Пірометр міряє температуру за випромінюванням, без дотику й за мілісекунди. Заготовка навіть не зупиняється.', 'A pyrometer reads temperature from radiation, without contact and within milliseconds. The billet does not even stop.', 'Ein Pyrometer misst die Temperatur über die Strahlung, berührungslos und in Millisekunden. Der Rohling hält nicht einmal an.'),
    ir: T('Він скаже лише «гаряче», а регулятору потрібне число.', 'It only says “hot”, but the controller needs a number.', 'Er meldet nur „heiß“, der Regler braucht aber eine Zahl.'),
    ind: T('Індуктивний датчик бачить метал, але не його температуру. До того ж тут він перегріється.', 'An inductive sensor detects metal, not its temperature. It would also overheat here.', 'Ein induktiver Sensor erkennt Metall, nicht dessen Temperatur. Außerdem überhitzt er hier.'),
    enc: T('Енкодер міряє поворот, а не температуру.', 'An encoder measures rotation, not temperature.', 'Ein Drehgeber misst Drehung, keine Temperatur.'),
    tc: T('Термопарі потрібні дотик і секунди, а заготовка їде далі. Вона покаже замало.', 'A thermocouple needs contact and seconds, but the billet moves on. It will read too low.', 'Ein Thermoelement braucht Kontakt und Sekunden, der Rohling fährt aber weiter. Es zeigt zu wenig an.')
  },
  slide: {
    ok: T('Енкодер на валу сервопривода щомиті знає, де повзун. Без цього законом руху не керувати.', 'The encoder on the servo drive shaft knows the slide position at every moment. Without it the motion law cannot be controlled.', 'Der Drehgeber an der Welle des Servoantriebs kennt jederzeit die Lage des Stößels. Ohne ihn lässt sich das Bewegungsgesetz nicht steuern.'),
    ir: T('Повзун холодний: інфрачервоний датчик його не побачить.', 'The slide is cold: the infrared sensor will not see it.', 'Der Stößel ist kalt: Der Infrarotsensor sieht ihn nicht.'),
    ind: T('Він помітить повзун лише в одній точці ходу, а положення потрібне щомиті.', 'It notices the slide at one point of the stroke only, but the position is needed at every moment.', 'Er bemerkt den Stößel nur an einer Stelle des Hubs, die Lage wird aber ständig gebraucht.'),
    pyro: T('Пірометр міряє температуру, а не положення.', 'A pyrometer measures temperature, not position.', 'Ein Pyrometer misst Temperatur, nicht die Lage.'),
    tc: T('Термопара міряє температуру, а не положення.', 'A thermocouple measures temperature, not position.', 'Ein Thermoelement misst Temperatur, nicht die Lage.')
  }
};

export const DEFECT = {
  hit: T('Удар: повзун торкнувся металу на {v} м/с.\nЕнергія удару зростає як квадрат швидкості, тут вона більша приблизно в {x} разів.\nУповільни повзун перед дотиком до {lim} м/с.', 'Impact: the slide met the metal at {v} m/s.\nImpact energy grows with the square of the speed; here it is about {x} times higher.\nSlow the slide to {lim} m/s before contact.', 'Schlag: Der Stößel traf mit {v} m/s auf das Metall.\nDie Schlagenergie wächst mit dem Quadrat der Geschwindigkeit, hier ist sie etwa {x}-mal so groß.\nBremse den Stößel vor dem Kontakt auf {lim} m/s.'),
  chill: T('Поковка охолола до {T} °C, треба не менше {endT}.\nНа витримці холодний штамп забирає тепло, а форма вже заповнена.\nГарячій поковці витримка не потрібна.', 'The forging cooled to {T} °C; at least {endT} is required.\nDuring the dwell the cold die takes heat away although the cavity is already full.\nA hot forging needs no dwell.', 'Das Teil kühlte auf {T} °C ab, nötig sind mindestens {endT}.\nWährend der Haltezeit entzieht das kalte Gesenk Wärme, obwohl die Gravur schon voll ist.\nEin heißes Schmiedeteil braucht keine Haltezeit.'),
  slow: T('Поковка охолола до {T} °C, треба не менше {endT}.\nПовзун ішов так повільно, що штамп устиг забрати тепло.\nЗбільш швидкість дотику.', 'The forging cooled to {T} °C; at least {endT} is required.\nThe slide moved so slowly that the die had time to take heat away.\nIncrease the contact speed.', 'Das Teil kühlte auf {T} °C ab, nötig sind mindestens {endT}.\nDer Stößel lief so langsam, dass das Gesenk viel Wärme aufnahm.\nErhöhe die Auftreffgeschwindigkeit.')
};

export const NAMES = {
  op: { sense: T('Датчики', 'Sensors', 'Sensoren'), rule: T('Умова', 'Condition', 'Bedingung'), loop: T('Нагрів', 'Heating', 'Erwärmung'), stroke: T('Хід', 'Stroke', 'Hub'), start: T('Пуск', 'Start', 'Start') },
  station: { sense: T('Датчики лінії', 'Line sensors', 'Sensoren der Linie'), rule: T('Дозвіл на хід преса', 'Press stroke release', 'Hubfreigabe der Presse'), loop: T('Регулятор нагріву', 'Heating controller', 'Temperaturregler'), stroke: T('Рух повзуна', 'Slide motion', 'Stößelbewegung'), start: T('Пуск лінії', 'Line start', 'Start der Linie') },
  cards: {
    sense: T('Лінія не бачить і не відчуває: усе, що вона знає, їй кажуть датчики. Одні відповідають «так» або «ні», інші дають число. Датчик вибирають за двома питаннями: що треба знати і що є поруч – жар, окалина, рух.',
      'The line cannot see or feel: everything it knows comes from sensors. Some answer yes or no, others give a number. A sensor is chosen by two questions: what must be known, and what is nearby – heat, scale, motion.',
      'Die Linie sieht und fühlt nichts: Alles, was sie weiß, melden ihr Sensoren. Manche antworten mit Ja oder Nein, andere liefern eine Zahl. Man wählt einen Sensor nach zwei Fragen: Was muss man wissen, und was ist in der Nähe – Hitze, Zunder, Bewegung?'),
    rule: T('Контролер багато разів за секунду читає датчики й перевіряє умову. Виконано – прес отримує дозвіл на хід, ні – стоїть і чекає. «І» вимагає всіх сигналів одразу, для «АБО» досить одного. Людей захищає ще й окреме коло безпеки: воно зупиняє прес саме, без цієї програми.',
      'Many times a second the controller reads the sensors and checks the condition. If it holds, the press is released; if not, it stands and waits. AND needs all signals at once, OR needs only one. People are also protected by a separate safety circuit that stops the press by itself, without this program.',
      'Die Steuerung liest die Sensoren viele Male pro Sekunde und prüft die Bedingung. Ist sie erfüllt, bekommt die Presse die Freigabe, sonst steht sie und wartet. UND verlangt alle Signale zugleich, ODER nur eines. Menschen schützt zusätzlich ein eigener Sicherheitskreis: Er hält die Presse selbst an, ohne dieses Programm.')
  }
};
export const P = {
  next: T('Далі', 'Next', 'Weiter'), nextPlace: T('Наступне місце', 'Next place', 'Nächste Stelle'), show: T('Датчик показує', 'Sensor reads', 'Sensor zeigt'), placed: T('Усі датчики на місцях.', 'All sensors are in place.', 'Alle Sensoren sitzen.'), choose: T('Який датчик поставити?', 'Which sensor fits?', 'Welcher Sensor passt?'),
  ruleAsk: T('Коли прес може рушити? Склади умову з трьох сигналів.', 'When may the press move? Build the condition from three signals.', 'Wann darf die Presse fahren? Baue die Bedingung aus drei Signalen.'),
  check: T('Перевірити', 'Check', 'Prüfen'), checking: T('Прес вимкнено. Перевіряємо всі стани по черзі.', 'The press is off. Checking every state in turn.', 'Die Presse ist aus. Alle Zustände werden der Reihe nach geprüft.'),
  ok: T('Дозвіл є лише в одному стані з восьми. Так і треба.', 'The release appears in one state out of eight. Just as it should.', 'Die Freigabe kommt nur in einem von acht Zuständen. So soll es sein.'), stuck: T('Лінія чекатиме вічно: усе готово, а дозволу немає.', 'The line would wait for ever: all is ready, but there is no release.', 'Die Linie würde ewig warten: Alles ist bereit, aber die Freigabe fehlt.'),
  unsafe: { part: T('Дозвіл зайвий: у штампі немає деталі.', 'Wrong release: there is no part in the die.', 'Falsche Freigabe: Im Gesenk liegt kein Teil.'), out: T('Дозвіл зайвий: робот ще в штампі.', 'Wrong release: the robot is still in the die.', 'Falsche Freigabe: Der Roboter ist noch im Gesenk.'), free: T('Дозвіл зайвий: у проході щось стоїть.', 'Wrong release: something is in the gateway.', 'Falsche Freigabe: Im Durchgang steht etwas.') },
  and: T('І', 'AND', 'UND'), or: T('АБО', 'OR', 'ODER'), yes: T('так', 'yes', 'ja'), no: T('ні', 'no', 'nein'), slot: T('сигнал', 'signal', 'Signal'), go: T('Хід', 'Stroke', 'Hub'), allowed: T('ХІД ДОЗВОЛЕНО', 'STROKE RELEASED', 'HUB FREI'), wait: T('ЧЕКАЄ', 'WAITING', 'WARTET')
};
/** Чого хочемо від датчика в цьому місці */
export const ASK = { die: T('Чи лежить заготовка в штампі?', 'Is there a billet in the die?', 'Liegt ein Rohling im Gesenk?'), robot: T('Чи вийшов робот зі штампа?', 'Has the robot left the die?', 'Hat der Roboter das Gesenk verlassen?'), temp: T('Яка температура заготовки?', 'What is the billet temperature?', 'Wie heiß ist der Rohling?'), slide: T('Де зараз повзун?', 'Where is the slide now?', 'Wo ist der Stößel gerade?') };
export const SPOT = { die: T('Штамп', 'Die', 'Gesenk'), robot: T('Робот', 'Robot', 'Roboter'), temp: T('Вихід індуктора', 'Inductor exit', 'Ausgang des Induktors'), slide: T('Привод повзуна', 'Slide drive', 'Stößelantrieb') };
export const SENSOR = { ir: T('Інфрачервоний', 'Infrared', 'Infrarotsensor'), ind: T('Індуктивний', 'Inductive', 'Induktiver Sensor'), pyro: T('Пірометр', 'Pyrometer', 'Pyrometer'), enc: T('Енкодер', 'Encoder', 'Drehgeber'), tc: T('Термопара', 'Thermocouple', 'Thermoelement') };
/** Що датчик показав би в цьому місці насправді */
const YES = T('є', 'yes', 'ja'), NONE = T('немає', 'nothing', 'nichts'), HEAT = T('є, потім збій', 'yes, then a fault', 'ja, dann Störung');
export const READ = {
  die: { ir: YES, ind: HEAT, pyro: T('1130 °C', '1130 °C', '1130 °C'), enc: T('0°', '0°', '0°'), tc: T('240 °C і росте', '240 °C and rising', '240 °C, steigend') },
  robot: { ind: YES, ir: NONE, pyro: T('35 °C', '35 °C', '35 °C'), enc: T('137°', '137°', '137°'), tc: T('35 °C', '35 °C', '35 °C') },
  temp: { pyro: T('1150 °C', '1150 °C', '1150 °C'), ir: YES, ind: HEAT, enc: T('0°', '0°', '0°'), tc: T('240 °C і росте', '240 °C and rising', '240 °C, steigend') },
  slide: { enc: T('300 мм', '300 mm', '300 mm'), ir: NONE, ind: T('є або немає', 'yes or no', 'ja oder nein'), pyro: T('31 °C', '31 °C', '31 °C'), tc: T('31 °C', '31 °C', '31 °C') }
};
/** Картки умови й короткі назви стовпців таблиці */
export const CARD = { part: T('деталь у штампі', 'part in the die', 'Teil im Gesenk'), out: T('робот вийшов', 'robot is out', 'Roboter draußen'), free: T('завіса вільна', 'curtain is clear', 'Lichtvorhang frei'), belt: T('деталь на конвеєрі', 'part on the conveyor', 'Teil auf dem Band'), inside: T('робот у штампі', 'robot in the die', 'Roboter im Gesenk') };
export const COL = { part: T('Деталь', 'Part', 'Teil'), out: T('Робот', 'Robot', 'Roboter'), free: T('Завіса', 'Curtain', 'Vorhang'), belt: T('Стрічка', 'Belt', 'Band') };
