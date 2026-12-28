// Додаткові тестові питання до статей енциклопедії (крім основного quiz у самій статті).
// Ключ — '<moduleId>:<articleId>', так само, як гра зберігає пройдені тести (game.s.quizDone):
//   базові статті — 'base:…', статті процесів — 'proc-deepdrawing:…', 'proc-rolling:…', 'proc-extrusion:…'.
// Не більше 4 питань на статтю; варіантів 3, правильний — answer (індекс від 0).
// Основа — питання, які викладач ставив на захистах (docs/presentations/questions-bank.md, розд. 3.1),
// числа звірено з довідниками і зі статтями гри.

const T = (uk, en, de) => ({ uk, en, de });
const Q = (q, options, answer, explain) => ({ q, options, answer, explain });

export const EXTRA_QUIZ = {
  'base:din8580': [
    Q(T('Чому кована деталь міцніша за таку саму, виточену з прутка?', 'Why is a forged part stronger than the same part machined from bar?', 'Warum ist ein geschmiedetes Teil fester als dasselbe, aus der Stange gedrehte?'),
      [T('Кування підвищує вміст вуглецю в поверхні', 'Forging raises the carbon content of the surface', 'Schmieden erhöht den Kohlenstoffgehalt der Oberfläche'),
        T('Волокна огинають контур і не перерізаються, пори заварені', 'The grain flow follows the contour and is not cut, pores are closed', 'Der Faserverlauf folgt der Kontur und wird nicht angeschnitten, Poren sind geschlossen'),
        T('Кована деталь завжди важча', 'A forged part is always heavier', 'Ein Schmiedeteil ist immer schwerer')], 1,
      T('При точінні волокна прокату перерізаються, а при куванні вони йдуть уздовж контуру; кування ще й подрібнює зерно і заварює пори.', 'Turning cuts through the grain flow, while forging makes it follow the contour; forging also refines grain and closes pores.', 'Beim Drehen wird der Faserverlauf angeschnitten, beim Schmieden folgt er der Kontur; zudem verfeinert Schmieden das Korn und schließt Poren.')),
    Q(T('На яких двох законах ґрунтується розрахунок переходів обробки тиском?', 'Which two laws underlie the calculation of forming stages?', 'Auf welchen zwei Gesetzen beruht die Berechnung von Umformstufen?'),
      [T('Сталості об\'єму і найменшого опору', 'Constancy of volume and least resistance', 'Volumenkonstanz und kleinster Widerstand'),
        T('Гука і Кулона', 'Hooke\'s and Coulomb\'s', 'Hooke und Coulomb'),
        T('Збереження маси й енергії удару', 'Conservation of mass and impact energy', 'Masse- und Schlagenergieerhaltung')], 0,
      T('Об\'єм металу при пластичній деформації не змінюється, а точки металу течуть у напрямку найменшого опору.', 'Metal volume does not change in plastic deformation, and material points flow in the direction of least resistance.', 'Das Volumen bleibt bei plastischer Formänderung konstant, und der Werkstoff fließt in Richtung des geringsten Widerstands.'))
  ],

  'base:temperature': [
    Q(T('Який приблизно температурний інтервал кування сталі 45?', 'What is the approximate forging range of steel C45?', 'Welches Schmiedeintervall hat Stahl C45 ungefähr?'),
      [T('1450 → 1100 °C', '1450 → 1100 °C', '1450 → 1100 °C'),
        T('900 → 600 °C', '900 → 600 °C', '900 → 600 °C'),
        T('1200 → 800 °C', '1200 → 800 °C', '1200 → 800 °C')], 2,
      T('Початок ≈ 1200 °C — із запасом нижче солідусу (≈ 1450 °C); кінець ≈ 800 °C — трохи вище Ac₃ (≈ 755 °C); довідники допускають кінцеву 750–800 °C.', 'Start ≈ 1200 °C, well below the solidus (≈ 1450 °C); finish ≈ 800 °C, slightly above Ac₃ (≈ 755 °C); handbooks allow a finish of 750–800 °C.', 'Beginn ≈ 1200 °C, deutlich unter Solidus (≈ 1450 °C); Ende ≈ 800 °C, knapp über Ac₃ (≈ 755 °C); Handbücher nennen 750–800 °C als Endtemperatur.')),
    Q(T('Що станеться, якщо продовжувати кувати сталь нижче кінцевої температури?', 'What happens if steel is forged on below the finish temperature?', 'Was passiert, wenn Stahl unter der Endtemperatur weitergeschmiedet wird?'),
      [T('Наклеп, різке падіння пластичності, тріщини', 'Work hardening, a sharp drop in ductility, cracks', 'Verfestigung, starker Abfall der Umformbarkeit, Risse'),
        T('Перепал', 'Burning', 'Verbrennen'),
        T('Посилене утворення окалини', 'Heavier scaling', 'Verstärkte Zunderbildung')], 0,
      T('Рекристалізація вже не встигає знімати наклеп, метал зміцнюється і тріскає; перепал і окалина — наслідки занадто високої, а не низької температури.', 'Recrystallisation no longer removes work hardening, so the metal hardens and cracks; burning and scale come from too high, not too low, temperatures.', 'Die Rekristallisation baut die Verfestigung nicht mehr ab, der Werkstoff verfestigt und reißt; Verbrennen und Zunder entstehen bei zu hoher, nicht zu niedriger Temperatur.')),
    Q(T('Чому великі заготовки з легованої сталі гріють повільно, з витримкою?', 'Why are large billets of alloy steel heated slowly, with holding?', 'Warum werden große Blöcke aus legiertem Stahl langsam und mit Haltezeit erwärmt?'),
      [T('Щоб зекономити паливо', 'To save fuel', 'Um Brennstoff zu sparen'),
        T('Щоб зменшити угар', 'To reduce scale loss', 'Um den Abbrand zu verringern'),
        T('Низька теплопровідність: великий перепад температур і термічні тріщини', 'Low thermal conductivity: a large temperature difference and thermal cracks', 'Geringe Wärmeleitfähigkeit: großer Temperaturunterschied und Wärmespannungsrisse')], 2,
      T('Поверхня гріється швидше за серцевину; різниця температур дає термічні й структурні напруження, які можуть розірвати заготовку зсередини.', 'The surface heats faster than the core; the temperature difference creates thermal and transformation stresses that can crack the billet from inside.', 'Der Rand wird schneller warm als der Kern; der Temperaturunterschied erzeugt Wärme- und Umwandlungsspannungen, die den Block von innen reißen können.')),
    Q(T('Скільки металу приблизно згоряє в окалину (угар) за перший нагрів у полум\'яній печі?', 'Roughly how much metal is lost to scale in the first heat in a fuel-fired furnace?', 'Wie viel Werkstoff geht beim ersten Erwärmen im brennstoffbeheizten Ofen etwa als Abbrand verloren?'),
      [T('≈ 0,1 %', '≈ 0.1 %', '≈ 0,1 %'),
        T('≈ 2–3 %', '≈ 2–3 %', '≈ 2–3 %'),
        T('≈ 10 %', '≈ 10 %', '≈ 10 %')], 1,
      T('Угар у полум\'яній печі ≈ 2–3 % за перший нагрів і 1,5–2 % за наступні; при електричному та індукційному нагріві ≈ 0,5–1 %.', 'Scale loss in a fuel-fired furnace is ≈ 2–3 % for the first heat and 1.5–2 % for reheats; with electric or induction heating ≈ 0.5–1 %.', 'Abbrand im brennstoffbeheizten Ofen ≈ 2–3 % bei der ersten, 1,5–2 % bei weiteren Erwärmungen; bei elektrischer bzw. induktiver Erwärmung ≈ 0,5–1 %.'))
  ],

  'base:flowstress': [
    Q(T('Висоту зменшили 100 → 50 мм, потім 50 → 25 мм. Яка сумарна логарифмічна деформація?', 'Height was reduced 100 → 50 mm, then 50 → 25 mm. What is the total true strain?', 'Die Höhe wurde 100 → 50 mm, dann 50 → 25 mm verringert. Wie groß ist der gesamte Umformgrad?'),
      [T('≈ 1,39 (= ln 4)', '≈ 1.39 (= ln 4)', '≈ 1,39 (= ln 4)'),
        T('1,0 (50 % + 50 %)', '1.0 (50 % + 50 %)', '1,0 (50 % + 50 %)'),
        T('0,75', '0.75', '0,75')], 0,
      T('Логарифмічні деформації складаються: ln 2 + ln 2 = ln 4 ≈ 1,39; відносні обтиснення (50 % + 50 %) так додавати не можна.', 'True strains add up: ln 2 + ln 2 = ln 4 ≈ 1.39; engineering reductions (50 % + 50 %) cannot be added like that.', 'Umformgrade addieren sich: ln 2 + ln 2 = ln 4 ≈ 1,39; bezogene Abnahmen (50 % + 50 %) darf man so nicht addieren.')),
    Q(T('Чи є наклеп перевагою при вирубуванні шайби з листа?', 'Is work hardening an advantage when blanking a washer from sheet?', 'Ist die Kaltverfestigung beim Ausschneiden einer Scheibe ein Vorteil?'),
      [T('Так, уся шайба стає міцнішою', 'Yes, the whole washer becomes stronger', 'Ja, die ganze Scheibe wird fester'),
        T('Ні: наклеп лише у вузькій зоні біля кромки зрізу', 'No: hardening only occurs in a narrow zone at the cut edge', 'Nein: verfestigt wird nur eine schmale Zone an der Schnittkante'),
        T('Так, вона зменшує зусилля вирубування', 'Yes, it reduces the blanking force', 'Ja, sie senkt die Schneidkraft')], 1,
      T('При вирубуванні метал деформується лише біля лінії різу; наклеп як перевага холодного штампування стосується гнуття й витягування, де деформується вся деталь.', 'In blanking the metal deforms only near the cutting line; work hardening as a benefit of cold forming applies to bending and drawing, where the whole part deforms.', 'Beim Ausschneiden wird nur nahe der Schnittlinie umgeformt; Verfestigung als Vorteil gilt für Biegen und Tiefziehen, wo das ganze Teil umgeformt wird.'))
  ],

  'base:upsetting': [
    Q(T('Пруток ⌀40 × 100 мм осадили до висоти 25 мм (без бочки). Який діаметр поковки?', 'A ⌀40 × 100 mm bar is upset to 25 mm height (no bulging). What is the diameter?', 'Ein Stab ⌀40 × 100 mm wird auf 25 mm Höhe gestaucht (ohne Ausbauchung). Welcher Durchmesser ergibt sich?'),
      [T('160 мм', '160 mm', '160 mm'),
        T('≈ 57 мм', '≈ 57 mm', '≈ 57 mm'),
        T('80 мм', '80 mm', '80 mm')], 2,
      T('Об\'єм сталий: d = d₀·√(h₀/h) = 40·√4 = 80 мм. 160 мм вийшло б, якби діаметр ріс пропорційно висоті, а не площа.', 'Volume is constant: d = d₀·√(h₀/h) = 40·√4 = 80 mm. 160 mm would mean the diameter, not the area, grows in proportion to height.', 'Volumenkonstanz: d = d₀·√(h₀/h) = 40·√4 = 80 mm. 160 mm hieße, der Durchmesser statt der Fläche wüchse proportional.')),
    Q(T('Чому тонку шайбу осаджувати питомо важче, ніж високий циліндр?', 'Why does upsetting a thin washer need a higher specific pressure than a tall cylinder?', 'Warum braucht eine dünne Scheibe beim Stauchen einen höheren bezogenen Druck als ein hoher Zylinder?'),
      [T('Велике d/h: тертя на торцях сильніше підвищує тиск', 'Large d/h: end-face friction raises the pressure more', 'Großes d/h: die Stirnflächenreibung erhöht den Druck stärker'),
        T('Тонка заготовка швидше охолоджується', 'A thin part cools faster', 'Ein dünnes Teil kühlt schneller ab'),
        T('У тонкої шайби більше напруження текучості', 'A thin washer has a higher flow stress', 'Eine dünne Scheibe hat eine höhere Fließspannung')], 0,
      T('p = σs·(1 + μ·d/(3h)): при великому d/h доданок тертя переважає. Охолодження теж шкодить, але головна причина — тертя; σs від форми не залежить.', 'p = σs·(1 + μ·d/(3h)): at large d/h the friction term dominates. Cooling also hurts, but friction is the main cause; σs does not depend on shape.', 'p = kf·(1 + μ·d/(3h)): bei großem d/h überwiegt der Reibungsterm. Abkühlung schadet auch, Hauptursache ist aber die Reibung; kf hängt nicht von der Form ab.')),
    Q(T('Де найчастіше з\'являються тріщини під час осадки?', 'Where do cracks usually appear in upsetting?', 'Wo entstehen beim Stauchen meist Risse?'),
      [T('У центрі торця', 'At the centre of the end face', 'In der Mitte der Stirnfläche'),
        T('На бічній поверхні бочки — від кільцевих розтягувальних напружень', 'On the barrelled side surface — from tensile hoop stresses', 'An der ausgebauchten Mantelfläche — durch tangentiale Zugspannungen'),
        T('Під бойком у зоні застою', 'Under the die in the dead zone', 'Unter dem Sattel in der Haftzone')], 1,
      T('Бочка розширюється по колу, і на її поверхні діють розтягувальні кільцеві напруження; під бойками метал всебічно стиснутий і не тріскає.', 'The barrel expands circumferentially, so tensile hoop stresses act on its surface; under the dies the metal is under triaxial compression and does not crack.', 'Die Ausbauchung dehnt sich tangential, an ihrer Oberfläche wirken Zugspannungen; unter den Sätteln herrscht allseitiger Druck, dort reißt nichts.'))
  ],

  'base:friction': [
    Q(T('Тертя по пуансону при глибокому витягуванні — шкодить чи допомагає?', 'Friction on the punch in deep drawing — harmful or helpful?', 'Reibung am Stempel beim Tiefziehen — schädlich oder nützlich?'),
      [T('Шкодить: підвищує зусилля', 'Harmful: it raises the force', 'Schädlich: sie erhöht die Kraft'),
        T('Не впливає', 'No effect', 'Ohne Einfluss'),
        T('Допомагає: утримує метал і зменшує потоншення біля радіуса пуансона', 'Helpful: it holds the metal and reduces thinning near the punch radius', 'Nützlich: sie hält den Werkstoff und verringert die Ausdünnung am Stempelradius')], 2,
      T('Тертя на пуансоні розвантажує небезпечний переріз; шкодить тертя на фланці й радіусі матриці. Тому мастять матрицю, а не пуансон.', 'Punch friction relieves the critical section; friction on the flange and die radius is what hurts. So the die is lubricated, not the punch.', 'Stempelreibung entlastet den kritischen Querschnitt; schädlich ist die Reibung an Flansch und Ziehkante. Daher schmiert man den Ziehring, nicht den Stempel.')),
    Q(T('Чому при великих контактних тисках замість закону Кулона беруть τ = m·k?', 'Why is τ = m·k used instead of Coulomb\'s law at high contact pressures?', 'Warum verwendet man bei hohen Kontaktdrücken τ = m·k statt Coulomb?'),
      [T('Бо при високих тисках мастило твердне', 'Because lubricant solidifies at high pressure', 'Weil Schmierstoff bei hohem Druck erstarrt'),
        T('Дотичне напруження не може перевищити опір металу зсуву k', 'The shear stress cannot exceed the shear flow stress k of the metal', 'Die Schubspannung kann die Schubfließspannung k nicht übersteigen'),
        T('Бо закон Кулона діє лише для холодної деформації', 'Because Coulomb\'s law holds only in cold forming', 'Weil Coulomb nur bei Kaltumformung gilt')], 1,
      T('За Кулоном τ = μ·p росло б необмежено з тиском, але метал біля поверхні просто почне зсуватися, коли τ досягне k ≈ 0,5–0,58·σs.', 'Coulomb\'s τ = μ·p would grow without limit with pressure, but the surface layer simply shears once τ reaches k ≈ 0.5–0.58·σs.', 'Nach Coulomb würde τ = μ·p unbegrenzt mit dem Druck wachsen, doch die Randschicht schert ab, sobald τ den Wert k ≈ 0,5–0,58·kf erreicht.'))
  ],

  'base:presses': [
    Q(T('Чим кувати велику поковку зі злитка?', 'What should be used to forge a large forging from an ingot?', 'Womit schmiedet man ein großes Teil aus einem Block?'),
      [T('Гідравлічним пресом: повільне обтиснення проробляє весь переріз', 'A hydraulic press: the slow squeeze works through the whole section', 'Hydraulische Presse: das langsame Drücken verformt den ganzen Querschnitt'),
        T('Пневматичним молотом: він найшвидший', 'A pneumatic hammer: it is the fastest', 'Lufthammer: er ist am schnellsten'),
        T('Кривошипним пресом: він найточніший', 'A crank press: it is the most accurate', 'Kurbelpresse: sie ist am genauesten')], 0,
      T('Удар молота проробляє переважно поверхневі шари, а пресом деформація доходить до осі злитка, де пори й ліквація. Кривошипні преси — для штампування, а не вільного кування великих злитків.', 'A hammer blow works mainly the surface layers, whereas a press carries the deformation to the ingot axis, where pores and segregation sit. Crank presses are for die forging, not open-die forging of large ingots.', 'Ein Hammerschlag wirkt vor allem auf die Randschichten, die Presse verformt bis zur Blockachse mit Poren und Seigerungen. Kurbelpressen dienen dem Gesenkschmieden, nicht dem Freiformschmieden großer Blöcke.')),
    Q(T('Чому для вирубування зазвичай беруть кривошипний прес, а не гідравлічний?', 'Why is blanking usually done on a crank press rather than a hydraulic press?', 'Warum schneidet man meist auf einer Kurbel- statt auf einer hydraulischen Presse?'),
      [T('Гідравлічний не розвиває потрібного зусилля', 'A hydraulic press cannot reach the required force', 'Eine hydraulische Presse erreicht die nötige Kraft nicht'),
        T('Кривошипний розвиває номінал на всьому ході', 'A crank press delivers its rating over the whole stroke', 'Die Kurbelpresse liefert die Nennkraft über den ganzen Hub'),
        T('Кривошипний швидкий, жорсткий і дешевий; гідравлічний повільний і погано терпить зворотний удар', 'A crank press is fast, stiff and cheap; a hydraulic one is slow and copes poorly with snap-through', 'Die Kurbelpresse ist schnell, steif und günstig; die hydraulische ist langsam und verträgt den Schnittschlag schlecht')], 2,
      T('Номінал на всьому ході дає саме гідравлічний прес, а кривошипний — лише біля НМТ; для вирубування це не заважає, бо різання відбувається на малому ході.', 'It is the hydraulic press that gives its rating over the whole stroke; the crank press only near BDC — which is fine for blanking, where cutting takes a short stroke.', 'Nennkraft über den ganzen Hub hat gerade die hydraulische Presse, die Kurbelpresse nur nahe UT — für das Schneiden genügt das, da der Schneidweg kurz ist.')),
    Q(T('Де кривошипний прес розвиває номінальне зусилля?', 'Where in the stroke does a crank press develop its rated force?', 'Wo im Hub erreicht eine Kurbelpresse ihre Nennkraft?'),
      [T('У верхній мертвій точці', 'At top dead centre', 'Im oberen Totpunkt'),
        T('Лише поблизу нижньої мертвої точки (≈ 20–30° кута кривошипа)', 'Only near bottom dead centre (≈ 20–30° of crank angle)', 'Nur nahe dem unteren Totpunkt (≈ 20–30° Kurbelwinkel)'),
        T('Посередині ходу', 'At mid-stroke', 'In Hubmitte')], 1,
      T('Що ближче кривошип до НМТ, то більший виграш у силі; тому для операцій з довгим робочим ходом (витягування) зусилля перевіряють за графіком допустимих зусиль.', 'The closer the crank is to BDC, the greater the force advantage; for long working strokes (deep drawing) the force is checked against the permissible-force curve.', 'Je näher die Kurbel am UT, desto größer die Kraftübersetzung; bei langen Arbeitswegen (Tiefziehen) prüft man die Kraft am zulässigen Kraft-Weg-Verlauf.'))
  ],

  'base:drawing': [
    Q(T('Який півкут волоки зазвичай оптимальний при волочінні дроту?', 'Which die semi-angle is usually optimal in wire drawing?', 'Welcher Ziehsteinhalbwinkel ist beim Drahtziehen meist optimal?'),
      [T('≈ 1–2°', '≈ 1–2°', '≈ 1–2°'),
        T('≈ 6–10°', '≈ 6–10°', '≈ 6–10°'),
        T('≈ 30–45°', '≈ 30–45°', '≈ 30–45°')], 1,
      T('Замалий кут дає довгу зону тертя, завеликий — надлишкову деформацію; оптимум α ≈ √(1,5·μ·ε) зазвичай 6–10°.', 'Too small an angle gives a long friction zone, too large an angle redundant work; the optimum α ≈ √(1.5·μ·ε) is usually 6–10°.', 'Zu kleiner Winkel — lange Reibzone, zu großer — Schiebungsarbeit; das Optimum α ≈ √(1,5·μ·φ) liegt meist bei 6–10°.')),
    Q(T('Яке найбільше обтиснення за прохід теоретично можливе при волочінні (без тертя і зміцнення)?', 'What is the theoretical maximum reduction per pass in drawing (no friction, no hardening)?', 'Welche Querschnittsabnahme je Zug ist theoretisch höchstens möglich (ohne Reibung und Verfestigung)?'),
      [T('≈ 63 %', '≈ 63 %', '≈ 63 %'),
        T('≈ 35 %', '≈ 35 %', '≈ 35 %'),
        T('100 %', '100 %', '100 %')], 0,
      T('σd = σs·ε досягає σs при ε = 1, тобто A₁/A₀ = e⁻¹ ≈ 0,37 — обтиснення ≈ 63 %. 15–35 % — це практичні обтиснення з тертям і запасом.', 'σd = σs·ε reaches σs at ε = 1, i.e. A₁/A₀ = e⁻¹ ≈ 0.37 — a reduction of ≈ 63 %. 15–35 % are practical reductions with friction and a safety margin.', 'σZ = kf·φ erreicht kf bei φ = 1, also A₁/A₀ = e⁻¹ ≈ 0,37 — Abnahme ≈ 63 %. 15–35 % sind praktische Werte mit Reibung und Sicherheit.')),
    Q(T('Що спричиняє центральні шевронні розриви в дроті?', 'What causes central chevron bursts in wire?', 'Was verursacht Chevron-Innenrisse im Draht?'),
      [T('Завелике обтиснення при малому куті', 'Too large a reduction with a small angle', 'Zu große Abnahme bei kleinem Winkel'),
        T('Занадто тонке мастило', 'Too thin a lubricant', 'Zu dünnflüssiger Schmierstoff'),
        T('Великий півкут волоки при малому обтисненні', 'A large die semi-angle with a small reduction', 'Großer Halbwinkel bei kleiner Abnahme')], 2,
      T('Коли кут великий, а обтиснення мале, деформація не проникає до осі, і в центрі виникають розтягувальні напруження — дріт розривається зсередини.', 'With a large angle and a small reduction the deformation does not reach the axis, so tensile stresses arise in the centre and the wire bursts from inside.', 'Bei großem Winkel und kleiner Abnahme erreicht die Umformung den Kern nicht, dort entstehen Zugspannungen und der Draht reißt innen.')),
    Q(T('Навіщо сталеву катанку перед волочінням фосфатують?', 'Why is steel wire rod phosphated before drawing?', 'Warum wird Stahlwalzdraht vor dem Ziehen phosphatiert?'),
      [T('Щоб захистити дріт від корозії на складі', 'To protect the wire from corrosion in storage', 'Zum Korrosionsschutz im Lager'),
        T('Фосфатний шар утримує мастило (мило) у волоці', 'The phosphate layer carries the lubricant (soap) into the die', 'Die Phosphatschicht trägt den Schmierstoff (Seife) in den Ziehstein'),
        T('Щоб зміцнити поверхню дроту', 'To harden the wire surface', 'Um die Drahtoberfläche zu härten')], 1,
      T('Пористий фосфатний шар — підмазковий: він тримає мило і не дає металу дроту контактувати з волокою, тож тертя і знос менші.', 'The porous phosphate coating is a lubricant carrier: it holds the soap and keeps wire metal from touching the die, so friction and wear are lower.', 'Die poröse Phosphatschicht ist Schmierstoffträger: sie hält die Seife und verhindert Metallkontakt mit dem Ziehstein — weniger Reibung und Verschleiß.'))
  ],

  'base:anneal': [
    Q(T('Обмотувальний мідний дріт має бути м\'яким. Де ставити відпал?', 'Copper winding wire must be soft. Where should it be annealed?', 'Kupferwickeldraht soll weich sein. Wo wird geglüht?'),
      [T('Лише перед першим проходом', 'Only before the first pass', 'Nur vor dem ersten Zug'),
        T('Ніде: мідь не зміцнюється', 'Nowhere: copper does not harden', 'Gar nicht: Kupfer verfestigt nicht'),
        T('Після останнього проходу (фінальний), а за потреби й проміжний', 'After the last pass (final), plus intermediate ones if needed', 'Nach dem letzten Zug (Schlussglühen), bei Bedarf auch zwischendurch')], 2,
      T('Мідь сильно зміцнюється наклепом; щоб дріт був м\'яким і мав високе видовження, останнім має бути відпал.', 'Copper work-hardens strongly; for soft wire with high elongation the last step must be an anneal.', 'Kupfer verfestigt stark; damit der Draht weich und dehnbar ist, muss zuletzt geglüht werden.')),
    Q(T('Що робить рекристалізаційний відпал з наклепаним металом?', 'What does recrystallisation annealing do to work-hardened metal?', 'Was bewirkt Rekristallisationsglühen bei kaltverfestigtem Metall?'),
      [T('Утворює нові зерна без наклепу — повертає пластичність', 'Forms new strain-free grains — restores ductility', 'Bildet neue, unverformte Körner — stellt die Umformbarkeit wieder her'),
        T('Гартує метал', 'Hardens (quenches) the metal', 'Härtet den Werkstoff'),
        T('Збільшує міцність дроту', 'Increases wire strength', 'Erhöht die Drahtfestigkeit')], 0,
      T('Вище температури рекристалізації деформовані зерна замінюються новими; міцність падає, пластичність відновлюється.', 'Above the recrystallisation temperature deformed grains are replaced by new ones; strength drops, ductility returns.', 'Oberhalb der Rekristallisationstemperatur ersetzen neue Körner die verformten; die Festigkeit sinkt, die Umformbarkeit kehrt zurück.'))
  ],

  'base:sheet': [
    Q(T('У якій операції метал НЕ руйнується?', 'In which operation does the metal NOT fracture?', 'Bei welchem Verfahren wird der Werkstoff NICHT getrennt?'),
      [T('Вирубування', 'Blanking', 'Ausschneiden'),
        T('Пробивання', 'Piercing', 'Lochen'),
        T('Витягування', 'Deep drawing', 'Tiefziehen')], 2,
      T('Вирубування й пробивання — розділові операції (метал руйнується по контуру), витягування — формозмінна.', 'Blanking and piercing are separating operations (fracture along the contour); deep drawing is a forming operation.', 'Ausschneiden und Lochen sind Trennverfahren, Tiefziehen ist ein Umformverfahren.')),
    Q(T('Який зазор між пуансоном і матрицею на сторону беруть при витягуванні без потоншення?', 'Which clearance per side is used between punch and die in deep drawing without ironing?', 'Welcher Ziehspalt je Seite wird beim Tiefziehen ohne Abstreckung gewählt?'),
      [T('≈ (1,1–1,3)·s', '≈ (1.1–1.3)·s', '≈ (1,1–1,3)·s'),
        T('≈ 0,05·s, як при вирубуванні', '≈ 0.05·s, as in blanking', '≈ 0,05·s wie beim Schneiden'),
        T('Рівно s', 'Exactly s', 'Genau s')], 0,
      T('Стінка потовщується до краю, тому зазор трохи більший за товщину; зазор, рівний s, дає потоншення й задири.', 'The wall thickens towards the rim, so the gap is slightly larger than the thickness; a gap equal to s causes ironing and galling.', 'Die Zarge wird zum Rand hin dicker, daher ist der Spalt etwas größer als die Blechdicke; ein Spalt gleich s führt zu Abstreckung und Fressen.')),
    Q(T('При вирубуванні шайби: яка деталь штампа задає її зовнішній діаметр?', 'In blanking a washer, which tool part sets its outer diameter?', 'Welches Werkzeugteil bestimmt beim Ausschneiden den Außendurchmesser der Scheibe?'),
      [T('Пуансон', 'The punch', 'Der Stempel'),
        T('Матриця', 'The die', 'Die Schneidplatte'),
        T('Знімач', 'The stripper', 'Der Abstreifer')], 1,
      T('Вирубаний контур дорівнює отвору матриці, зазор отримують, зменшуючи пуансон; при пробиванні навпаки — отвір задає пуансон.', 'The blanked contour equals the die opening; clearance comes from a smaller punch. In piercing it is the other way round — the punch sets the hole.', 'Die ausgeschnittene Kontur entspricht dem Schneidplattendurchbruch, der Spalt geht vom Stempel ab; beim Lochen umgekehrt.'))
  ],

  'base:rolling': [
    Q(T('Профілезгинання: коли на кромках полиць з\'являється хвилястість?', 'Roll forming: when do flange edges become wavy?', 'Walzprofilieren: wann werden die Schenkelkanten wellig?'),
      [T('Коли поздовжня деформація кромки перевищує пружну (≈ σт/E)', 'When the longitudinal edge strain exceeds the elastic limit (≈ yield strength/E)', 'Wenn die Längsdehnung der Kante die elastische übersteigt (≈ Re/E)'),
        T('Коли валки занадто великі', 'When the rolls are too large', 'Wenn die Walzen zu groß sind'),
        T('Коли штаба занадто товста', 'When the strip is too thick', 'Wenn das Band zu dick ist')], 0,
      T('Кромка між клітями проходить довший шлях і розтягується; залишкове видовження «складається» в хвилю. Ліки — менший кут підгинання за кліть.', 'The edge travels a longer path between stands and is stretched; the permanent elongation folds into waves. Remedy: a smaller bending angle per stand.', 'Die Kante legt zwischen den Gerüsten einen längeren Weg zurück und wird gedehnt; die bleibende Längung wirft Wellen. Abhilfe: kleinere Biegewinkel je Gerüst.')),
    Q(T('Як рахувати довжину дуги згину при розрахунку ширини штаби, якщо радіус згину малий (r ≈ s)?', 'How is the bend arc length counted for strip width when the bend radius is small (r ≈ s)?', 'Wie rechnet man die Bogenlänge für die Bandbreite bei kleinem Biegeradius (r ≈ s)?'),
      [T('По середній лінії: ρ = r + 0,5·s', 'Along the mid-line: ρ = r + 0.5·s', 'Auf der Mittellinie: ρ = r + 0,5·s'),
        T('По внутрішньому радіусу r', 'Along the inner radius r', 'Auf dem Innenradius r'),
        T('По нейтральному шару, зміщеному всередину: ρ = r + k·s, k ≈ 0,3–0,45', 'Along the neutral layer shifted inward: ρ = r + k·s, k ≈ 0.3–0.45', 'Auf der nach innen verschobenen neutralen Faser: ρ = r + k·s, k ≈ 0,3–0,45')], 2,
      T('При малих r/s нейтральний шар зміщується до внутрішньої сторони згину; розрахунок по середній лінії дає завелику ширину.', 'At small r/s the neutral layer shifts towards the inside of the bend; using the mid-line gives too large a width.', 'Bei kleinem r/s wandert die neutrale Faser zur Biegeinnenseite; die Mittellinie ergibt eine zu große Breite.')),
    Q(T('Навіщо лист правлять на правильній машині перед штампуванням?', 'Why is sheet levelled on a roller leveller before stamping?', 'Warum wird Blech vor dem Stanzen auf einer Richtmaschine gerichtet?'),
      [T('Щоб зміцнити його наклепом', 'To strengthen it by work hardening', 'Um es kaltzuverfestigen'),
        T('Щоб прибрати хвилястість і серповидність', 'To remove waviness and camber', 'Um Welligkeit und Säbelförmigkeit zu beseitigen'),
        T('Щоб зменшити товщину', 'To reduce the thickness', 'Um die Dicke zu verringern')], 1,
      T('Хвилястий чи серповидний лист погано подається в штамп і дає неточні деталі; правка знакозмінним згином вирівнює залишкові напруження.', 'Wavy or cambered sheet feeds badly into the die and gives inaccurate parts; levelling evens out residual stresses by alternating bending.', 'Welliges oder säbelförmiges Blech lässt sich schlecht zuführen und ergibt ungenaue Teile; Richten gleicht Eigenspannungen durch Wechselbiegung aus.'))
  ],

  'proc-deepdrawing:dd-ldr': [
    Q(T('Де стінка витягнутого стакана найтонша?', 'Where is the wall of a drawn cup thinnest?', 'Wo ist die Wand eines tiefgezogenen Napfes am dünnsten?'),
      [T('Біля радіуса пуансона, на переході дно–стінка', 'Near the punch radius, at the bottom–wall transition', 'Am Stempelradius, am Übergang Boden–Zarge'),
        T('Біля верхнього краю стінки', 'At the top rim of the wall', 'Am oberen Zargenrand'),
        T('У центрі дна', 'In the centre of the bottom', 'In der Bodenmitte')], 0,
      T('Біля радіуса пуансона метал розтягується найбільше, тому там і відривається дно; верх стінки, навпаки, товщий за лист — він утворився зі стиснутого фланця.', 'Near the punch radius the metal is stretched most, which is where the bottom tears; the top of the wall is thicker than the sheet, since it came from the compressed flange.', 'Am Stempelradius wird am stärksten gedehnt, dort reißt der Boden; der obere Zargenrand ist dicker als das Blech, da er aus dem gestauchten Flansch stammt.')),
    Q(T('Який радіус заокруглення матриці зазвичай рекомендують для витягування?', 'Which die edge radius is usually recommended for deep drawing?', 'Welcher Ziehkantenradius wird beim Tiefziehen meist empfohlen?'),
      [T('≈ 0,5·s — чим гостріше, тим краще', '≈ 0.5·s — the sharper the better', '≈ 0,5·s — je schärfer, desto besser'),
        T('≈ (5–10)·s', '≈ (5–10)·s', '≈ (5–10)·s'),
        T('≈ 30·s — чим більше, тим краще', '≈ 30·s — the larger the better', '≈ 30·s — je größer, desto besser')], 1,
      T('Малий радіус підвищує зусилля згину й тертя — дно відривається; завеликий (> 10–12·s) лишає лист без притиску — гофри на стінці.', 'A small radius raises bending force and friction — the bottom tears; too large a radius (> 10–12·s) leaves the sheet unsupported — wall wrinkles.', 'Ein kleiner Radius erhöht Biege- und Reibkraft — Bodenreißer; ein zu großer (> 10–12·s) lässt das Blech frei — Falten in der Zarge.')),
    Q(T('Стакан без фланця d = 40 мм, h = 30 мм. Який діаметр заготовки (без припуску на обрізку)?', 'A flangeless cup d = 40 mm, h = 30 mm. What blank diameter is needed (without trim allowance)?', 'Napf ohne Flansch d = 40 mm, h = 30 mm. Welcher Rondendurchmesser ist nötig (ohne Beschnittzugabe)?'),
      [T('70 мм', '70 mm', '70 mm'),
        T('100 мм', '100 mm', '100 mm'),
        T('80 мм', '80 mm', '80 mm')], 2,
      T('D = √(d² + 4·d·h) = √(1600 + 4800) = 80 мм; β = 80/40 = 2,0 — на межі однієї витяжки. 70 мм — просто d + h.', 'D = √(d² + 4·d·h) = √(1600 + 4800) = 80 mm; β = 80/40 = 2.0 — at the limit of a single draw. 70 mm is just d + h.', 'D = √(d² + 4·d·h) = √(1600 + 4800) = 80 mm; β = 80/40 = 2,0 — an der Grenze des Erstzugs. 70 mm wäre nur d + h.'))
  ],

  'proc-deepdrawing:dd-blankholder': [
    Q(T('Що буде, якщо тиск притискача завеликий?', 'What happens if the blank-holder pressure is too high?', 'Was passiert bei zu hohem Niederhalterdruck?'),
      [T('Гофри на фланці', 'Flange wrinkling', 'Falten im Flansch'),
        T('Відрив дна: тертя під притискачем додається до зусилля витягування', 'Bottom tearing: friction under the holder adds to the drawing force', 'Bodenreißer: die Reibung unter dem Niederhalter addiert sich zur Ziehkraft'),
        T('Стакан вийде вищим', 'The cup comes out taller', 'Der Napf wird höher')], 1,
      T('Сила тертя 2·μ·F_пр гальмує фланець; якщо сумарне зусилля перевищить міцність стінки біля дна, дно відірветься. Гофри — наслідок замалого, а не завеликого тиску.', 'The friction force 2·μ·F_BH restrains the flange; if the total force exceeds the wall strength near the bottom, the bottom tears. Wrinkles result from too low, not too high, pressure.', 'Die Reibkraft 2·μ·F_N bremst den Flansch; übersteigt die Gesamtkraft die Bodenreißkraft, reißt der Boden. Falten entstehen bei zu niedrigem, nicht zu hohem Druck.')),
    Q(T('Радіус матриці взяли завеликим (≈ 15·s). Що найімовірніше?', 'The die radius was made too large (≈ 15·s). What is most likely?', 'Der Ziehkantenradius ist zu groß (≈ 15·s). Was ist am wahrscheinlichsten?'),
      [T('Відрив дна', 'Bottom tearing', 'Bodenreißer'),
        T('Підвищене зусилля витягування', 'Higher drawing force', 'Höhere Ziehkraft'),
        T('Гофри другого роду на стінці: лист під радіусом нічим не притиснутий', 'Wrinkles of the second kind on the wall: the sheet under the radius is unsupported', 'Falten 2. Art in der Zarge: das Blech unter dem Radius liegt frei')], 2,
      T('Великий радіус зменшує зусилля, але ділянка під ним виходить з-під притискача і хвилюється.', 'A large radius lowers the force, but the zone under it leaves the blank holder and buckles.', 'Ein großer Radius senkt die Kraft, aber die Zone darunter verlässt den Niederhalter und wirft Falten.')),
    Q(T('Коли першу витяжку можна вести без притискача?', 'When can the first draw be done without a blank holder?', 'Wann kann der Erstzug ohne Niederhalter erfolgen?'),
      [T('Коли лист відносно товстий: s/D понад ≈ 2 %', 'When the sheet is relatively thick: s/D above ≈ 2 %', 'Bei relativ dickem Blech: s/D über ≈ 2 %'),
        T('Коли лист дуже тонкий', 'When the sheet is very thin', 'Bei sehr dünnem Blech'),
        T('Коли β більше за 2,5', 'When β exceeds 2.5', 'Wenn β größer als 2,5 ist')], 0,
      T('Товстий фланець сам опирається втраті стійкості; тонкий лист і велике β, навпаки, потребують більшого тиску притискача.', 'A thick flange resists buckling by itself; thin sheet and large β, on the contrary, need more holding pressure.', 'Ein dicker Flansch widersteht dem Ausknicken selbst; dünnes Blech und großes β brauchen dagegen mehr Niederhalterdruck.'))
  ],

  'proc-deepdrawing:dd-redraw': [
    Q(T('Перша витяжка β₁ = 2,0, друга β₂ = 1,25. Яке загальне β?', 'First draw β₁ = 2.0, second β₂ = 1.25. What is the total β?', 'Erstzug β₁ = 2,0, Weiterzug β₂ = 1,25. Wie groß ist β_ges?'),
      [T('3,25', '3.25', '3,25'),
        T('2,5', '2.5', '2,5'),
        T('1,6', '1.6', '1,6')], 1,
      T('Коефіцієнти перемножуються: β_заг = β₁·β₂ = 2,0·1,25 = 2,5 (D/d₂ = D/d₁ · d₁/d₂).', 'Ratios multiply: β_tot = β₁·β₂ = 2.0·1.25 = 2.5 (D/d₂ = D/d₁ · d₁/d₂).', 'Ziehverhältnisse multiplizieren sich: β_ges = β₁·β₂ = 2,0·1,25 = 2,5 (D/d₂ = D/d₁ · d₁/d₂).')),
    Q(T('Чому між витяжками мідних ковпачків ставлять відпал?', 'Why are copper caps annealed between draws?', 'Warum werden Kupferkappen zwischen den Zügen geglüht?'),
      [T('Щоб очистити поверхню від мастила', 'To clean lubricant off the surface', 'Um Schmierstoff zu entfernen'),
        T('Щоб зменшити товщину стінки', 'To reduce the wall thickness', 'Um die Wanddicke zu verringern'),
        T('Щоб зняти наклеп і дозволити більше β у наступній витяжці', 'To remove work hardening and allow a larger β in the next draw', 'Um die Verfestigung abzubauen und im nächsten Zug ein größeres β zu ermöglichen')], 2,
      T('Мідь сильно зміцнюється; без відпалу стінка стає крихкою, а наступна витяжка можлива лише з дуже малим β.', 'Copper hardens strongly; without annealing the wall becomes brittle and the next draw is possible only with a very small β.', 'Kupfer verfestigt stark; ohne Glühen versprödet die Zarge, und der nächste Zug geht nur mit sehr kleinem β.'))
  ],

  'proc-rolling:rl-bite': [
    Q(T('Чому холодну смугу обтискають за багато проходів малими обтисненнями?', 'Why is cold strip reduced in many passes with small drafts?', 'Warum wird Kaltband in vielen Stichen mit kleinen Abnahmen gewalzt?'),
      [T('З емульсією μ ≈ 0,05–0,1, кут захоплення малий — Δh_max ≈ μ²·R мале', 'With emulsion μ ≈ 0.05–0.1, the bite angle is small — Δh_max ≈ μ²·R is small', 'Mit Emulsion ist μ ≈ 0,05–0,1, der Greifwinkel klein — Δh_max ≈ μ²·R ist klein'),
        T('Щоб смуга не охолола', 'So that the strip does not cool down', 'Damit das Band nicht abkühlt'),
        T('Бо холодний метал легше деформувати', 'Because cold metal is easier to deform', 'Weil kaltes Metall leichter umformbar ist')], 0,
      T('Мастило зменшує тертя, а отже і граничне обтиснення за умовою захоплення; до того ж холодний метал зміцнюється і потребує більших зусиль.', 'Lubrication lowers friction and thus the maximum draft by the bite condition; besides, cold metal hardens and needs higher forces.', 'Schmierung senkt die Reibung und damit die größte Abnahme nach der Greifbedingung; zudem verfestigt kaltes Metall und braucht höhere Kräfte.')),
    Q(T('Як збільшити граничне обтиснення за прохід за умовою захоплення?', 'How can the maximum draft per pass be increased according to the bite condition?', 'Wie lässt sich die größte Stichabnahme nach der Greifbedingung erhöhen?'),
      [T('Змастити валки', 'Lubricate the rolls', 'Die Walzen schmieren'),
        T('Взяти валки більшого діаметра', 'Use larger-diameter rolls', 'Walzen mit größerem Durchmesser nehmen'),
        T('Збільшити швидкість прокатки', 'Increase the rolling speed', 'Die Walzgeschwindigkeit erhöhen')], 1,
      T('Δh_max ≈ μ²·R: обтиснення росте з радіусом валків; мастило, навпаки, зменшує μ і погіршує захоплення.', 'Δh_max ≈ μ²·R: the draft grows with roll radius; lubrication, on the contrary, lowers μ and worsens the bite.', 'Δh_max ≈ μ²·R: die Abnahme wächst mit dem Walzenradius; Schmierung senkt dagegen μ und verschlechtert das Greifen.'))
  ],

  'proc-rolling:rl-force': [
    Q(T('Як впливає збільшення діаметра валків на зусилля прокатки при тому самому обтисненні?', 'How does a larger roll diameter affect roll force at the same draft?', 'Wie wirkt sich ein größerer Walzendurchmesser bei gleicher Abnahme auf die Walzkraft aus?'),
      [T('Зусилля зменшується', 'The force decreases', 'Die Kraft sinkt'),
        T('Не впливає', 'No effect', 'Kein Einfluss'),
        T('Зусилля зростає: довша дуга контакту l_d = √(R·Δh) і вищий пагорб тиску', 'The force increases: a longer contact arc l_d = √(R·Δh) and a higher friction hill', 'Die Kraft steigt: längerer Walzspalt l_d = √(R·Δh) und höherer Druckberg')], 2,
      T('Великі валки краще захоплюють, але площа контакту і середній тиск ростуть; тому для тонкої смуги беруть малі робочі валки (кварто).', 'Large rolls bite better, but the contact area and mean pressure rise; that is why thin strip is rolled with small work rolls (four-high).', 'Große Walzen greifen besser, aber Kontaktfläche und mittlerer Druck steigen; deshalb walzt man dünnes Band mit kleinen Arbeitswalzen (Quarto).')),
    Q(T('Чому смуга з кліті дуо часто виходить товщою посередині ширини?', 'Why does strip from a two-high stand often come out thicker in the middle of its width?', 'Warum ist Band aus einem Duo-Gerüst oft in der Mitte dicker?'),
      [T('Валки прогинаються під зусиллям прокатки', 'The rolls bend under the roll force', 'Die Walzen biegen sich unter der Walzkraft durch'),
        T('Посередині метал холодніший', 'The metal is colder in the middle', 'In der Mitte ist das Metall kälter'),
        T('Посередині більше тертя', 'There is more friction in the middle', 'In der Mitte ist die Reibung größer')], 0,
      T('Валок спирається на підшипники по краях і прогинається посередині; кліть кварто з опорними валками майже усуває цей прогин.', 'A roll is supported by bearings at its ends and bends in the middle; a four-high stand with backup rolls almost eliminates this deflection.', 'Die Walze ist an den Enden gelagert und biegt sich in der Mitte durch; das Quarto-Gerüst mit Stützwalzen beseitigt das weitgehend.'))
  ],

  'proc-rolling:rl-hotcold': [
    Q(T('Треба отримати напівтверду мідну стрічку. Де поставити останній відпал?', 'A half-hard copper strip is required. Where should the last anneal be placed?', 'Gefordert ist halbhartes Kupferband. Wo liegt das letzte Glühen?'),
      [T('Після останнього проходу', 'After the last pass', 'Nach dem letzten Stich'),
        T('За кілька проходів до кінця, щоб після нього лишилося потрібне обтиснення', 'A few passes before the end, so that the required reduction remains after it', 'Einige Stiche vor dem Ende, damit danach die nötige Abnahme bleibt'),
        T('Відпал не потрібен', 'No anneal is needed', 'Kein Glühen nötig')], 1,
      T('Міцність готової стрічки визначає деформація після останнього відпалу: відпал у кінці дасть м\'яку стрічку, без відпалу — тверду або крайові тріщини.', 'The finished strength depends on the strain after the last anneal: annealing at the end gives soft strip, no anneal gives hard strip or edge cracks.', 'Die Endfestigkeit bestimmt der Umformgrad nach dem letzten Glühen: Glühen am Ende ergibt weiches Band, ohne Glühen hartes Band oder Kantenrisse.')),
    Q(T('Яка перевага холодної прокатки перед гарячою?', 'What is an advantage of cold rolling over hot rolling?', 'Was ist ein Vorteil des Kaltwalzens gegenüber dem Warmwalzen?'),
      [T('Менші зусилля', 'Lower forces', 'Geringere Walzkräfte'),
        T('Більші обтиснення за прохід', 'Larger drafts per pass', 'Größere Stichabnahmen'),
        T('Точні розміри, світла поверхня і зміцнення', 'Close tolerances, bright surface and strengthening', 'Enge Toleranzen, blanke Oberfläche und Verfestigung')], 2,
      T('Без окалини й теплових деформацій розміри точні; наклеп підвищує міцність. Плата — більші зусилля, малі обтиснення і відпали.', 'Without scale and thermal distortion dimensions are accurate; work hardening raises strength. The price is higher forces, small drafts and anneals.', 'Ohne Zunder und Wärmeverzug sind die Maße genau; die Verfestigung erhöht die Festigkeit. Preis: höhere Kräfte, kleine Abnahmen, Glühen.'))
  ],

  'proc-extrusion:ex-ratio': [
    Q(T('Контейнер ⌀100 мм, пруток ⌀20 мм. Яка витяжка R?', 'Container ⌀100 mm, rod ⌀20 mm. What is the extrusion ratio R?', 'Blockaufnehmer ⌀100 mm, Stange ⌀20 mm. Wie groß ist das Pressverhältnis R?'),
      [T('5', '5', '5'),
        T('25', '25', '25'),
        T('80', '80', '80')], 1,
      T('R — відношення площ, а не діаметрів: (100/20)² = 25; ε = ln 25 ≈ 3,2.', 'R is a ratio of areas, not diameters: (100/20)² = 25; ε = ln 25 ≈ 3.2.', 'R ist ein Flächen-, kein Durchmesserverhältnis: (100/20)² = 25; φ = ln 25 ≈ 3,2.')),
    Q(T('Чому пресування дає витяжку 10–100 за один хід, а волочіння — ні?', 'Why does extrusion give ratios of 10–100 in one stroke, while drawing cannot?', 'Warum erreicht Strangpressen 10–100 in einem Hub, Ziehen aber nicht?'),
      [T('Метал виштовхують під всебічним стисненням, а не тягнуть за вихідний кінець', 'The metal is pushed under triaxial compression, not pulled by the exit end', 'Der Werkstoff wird unter allseitigem Druck gedrückt, nicht am Austrittsende gezogen'),
        T('Пресують лише м\'які метали', 'Only soft metals are extruded', 'Es werden nur weiche Metalle gepresst'),
        T('При пресуванні немає тертя', 'There is no friction in extrusion', 'Beim Strangpressen gibt es keine Reibung')], 0,
      T('При волочінні напруження волочіння обмежене міцністю дроту на виході (ε < 1), а при пресуванні межа — лише зусилля преса і нагрів. Тертя при прямому пресуванні якраз велике.', 'In drawing the stress is limited by the exit wire strength (ε < 1); in extrusion the only limits are press force and heating. Friction in direct extrusion is in fact high.', 'Beim Ziehen begrenzt die Festigkeit des Austrittsdrahts die Spannung (φ < 1), beim Pressen nur Presskraft und Erwärmung. Die Reibung beim direkten Pressen ist sogar hoch.'))
  ],

  'proc-extrusion:ex-direct-indirect': [
    Q(T('Навіщо при пресуванні залишають прес-залишок?', 'Why is a butt left in extrusion?', 'Wozu bleibt beim Strangpressen ein Pressrest?'),
      [T('Щоб зменшити зусилля наприкінці ходу', 'To reduce force at the end of the stroke', 'Um die Kraft am Hubende zu senken'),
        T('Щоб окиснена шкірка заготовки не потрапила у виріб', 'So that the oxidised billet skin does not enter the product', 'Damit die oxidierte Blockhaut nicht in den Strang gelangt'),
        T('Щоб матриця не охолола', 'So that the die does not cool down', 'Damit die Matrize nicht abkühlt')], 1,
      T('Наприкінці ходу шкірка затягується в серцевину виробу (пресутяжина); тому в контейнері лишають прес-залишок ≈ 0,2–0,3·D (у зворотному ≈ 0,1·D).', 'At the end of the stroke the skin is drawn into the product core (extrusion pipe); so a butt of ≈ 0.2–0.3·D (≈ 0.1·D in indirect extrusion) is left in the container.', 'Am Hubende würde die Haut in den Strangkern fließen (Trichter); daher bleibt ein Pressrest von ≈ 0,2–0,3·D (rückwärts ≈ 0,1·D) im Aufnehmer.')),
    Q(T('Звідки на прямопресованих прутках крупнозернистий обідок?', 'Where does the coarse-grain ring on directly extruded rods come from?', 'Woher stammt der Grobkornsaum an direkt gepressten Stangen?'),
      [T('З окалини на заготовці', 'From scale on the billet', 'Vom Zunder am Block'),
        T('З надто повільного охолодження', 'From too slow cooling', 'Von zu langsamer Abkühlung'),
        T('Із зони інтенсивного зсуву біля стінки контейнера, де метал прилипає', 'From the intense shear zone at the container wall, where the metal sticks', 'Aus der intensiven Scherzone an der Aufnehmerwand, an der der Werkstoff haftet')], 2,
      T('Тертя з прилипанням дає велику деформацію і нагрів поверхневого шару, який потім рекристалізується крупним зерном (характерно для сплавів із Mn, Cr, Zr — 6082, 2xxx); у зворотному пресуванні цього майже немає.', 'Sticking friction causes large strain and heating of the surface layer, which then recrystallises with coarse grain (typical of Mn/Cr/Zr-bearing alloys such as 6082 and 2xxx); indirect extrusion largely avoids this.', 'Haftreibung erzeugt große Umformung und Erwärmung der Randschicht, die grobkörnig rekristallisiert; beim indirekten Pressen tritt das kaum auf.'))
  ],

  'proc-extrusion:ex-limit': [
    Q(T('Чому метал на виході з матриці гарячіший, ніж заготовка в контейнері?', 'Why is the metal leaving the die hotter than the billet in the container?', 'Warum ist der austretende Strang heißer als der Block im Aufnehmer?'),
      [T('Матрицю підігрівають вище за заготовку', 'The die is preheated above the billet', 'Die Matrize ist heißer vorgewärmt als der Block'),
        T('Робота деформації і тертя переходять у тепло', 'Deformation work and friction turn into heat', 'Umformarbeit und Reibung werden zu Wärme'),
        T('Метал окиснюється на повітрі', 'The metal oxidises in air', 'Der Werkstoff oxidiert an der Luft')], 1,
      T('ΔT ≈ η·p/(ρ·c): при тисках у сотні МПа алюміній нагрівається на десятки градусів; що швидше, то менше тепла встигає піти в інструмент.', 'ΔT ≈ η·p/(ρ·c): at pressures of hundreds of MPa aluminium heats up by tens of degrees; the faster, the less heat escapes into the tooling.', 'ΔT ≈ η·p/(ρ·c): bei Drücken von Hunderten MPa erwärmt sich Aluminium um Dutzende Grad; je schneller, desto weniger Wärme fließt ins Werkzeug.')),
    Q(T('Навіщо при пресуванні сталі потрібне скломастило?', 'Why is glass lubrication needed when extruding steel?', 'Wozu dient die Glasschmierung beim Strangpressen von Stahl?'),
      [T('Без нього сталь при 1150–1250 °C налипає на матрицю; скло змащує й теплоізолює', 'Without it steel at 1150–1250 °C welds to the die; glass lubricates and insulates', 'Ohne sie verschweißt Stahl bei 1150–1250 °C mit der Matrize; Glas schmiert und isoliert'),
        T('Щоб пофарбувати поверхню прутка', 'To colour the rod surface', 'Um die Stangenoberfläche zu färben'),
        T('Щоб охолодити заготовку перед пресуванням', 'To cool the billet before extrusion', 'Um den Block vor dem Pressen abzukühlen')], 0,
      T('Скло розм\'якає на гарячій заготовці і утворює плівку (спосіб Сежурне); вона зменшує тертя і захищає матрицю від перегріву.', 'Glass softens on the hot billet and forms a film (Séjournet process) that reduces friction and protects the die from overheating.', 'Glas erweicht am heißen Block und bildet einen Film (Ugine-Séjournet), der die Reibung senkt und die Matrize vor Überhitzung schützt.'))
  ]
};
