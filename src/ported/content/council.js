// «Технічна рада»: відкриті питання майстрів до гравця, як на захисті курсової чи дипломної.
// Джерело: docs/presentations/questions-bank.md (питання, які викладач ставив чи відбирав на захистах),
// узагальнені й без прив'язки до конкретних робіт; питання з волочіння і пресування написано заново.
// Формат: { id, process, level, source, q: {uk,en,de}, keys: [{uk,en,de}…], article }
//   process: upsetting | drawing | deepdrawing | rolling | extrusion | materials | presses | general
//   level:   understand | apply | analyse
//   source:  defence (питання з захистів) | coursework (банк до захисту курсових) | new (складено для гри)
//   keys:    3–5 коротких пунктів доброї відповіді, кожен — одна думка, яку гравець може перевірити сам
//   article: id статті енциклопедії, де про це прочитати (або null)
// Числа звірено з довідниками; там, де джерела розходяться, подано діапазон.

const T = (uk, en, de) => ({ uk, en, de });

export const COUNCIL = [
  // ---------- вільне кування, осадка, нагрів, дефекти ----------
  { id: 'c-upset-1', process: 'upsetting', level: 'understand', source: 'defence', article: 'din8580',
    q: T('Гладкий вал можна просто виточити з прутка. Навіщо його кувати?',
      'A plain shaft could simply be turned from bar. Why forge it?',
      'Eine glatte Welle könnte man einfach aus Stangenmaterial drehen. Warum schmiedet man sie?'),
    keys: [
      T('Кування подрібнює зерно і заварює пори литого металу.', 'Forging refines the grain and closes the pores of cast metal.', 'Schmieden verfeinert das Korn und schließt die Poren des Gussgefüges.'),
      T('Волокна йдуть уздовж контуру деталі, а при точінні вони перерізаються.', 'The grain flow follows the part contour, whereas turning cuts through it.', 'Der Faserverlauf folgt der Kontur; beim Drehen wird er angeschnitten.'),
      T('Тому вищі міцність, ударна в\'язкість і опір утомі.', 'Hence higher strength, impact toughness and fatigue resistance.', 'Daher höhere Festigkeit, Kerbschlagzähigkeit und Dauerfestigkeit.'),
      T('Прокату великих діаметрів немає: великі вали кують зі злитка.', 'Bar of very large diameter is not available: large shafts are forged from ingots.', 'Stabstahl sehr großer Durchmesser gibt es nicht: große Wellen schmiedet man aus Blöcken.'),
      T('Менше металу йде в стружку.', 'Less metal ends up as chips.', 'Weniger Werkstoff geht in die Späne.')
    ] },
  { id: 'c-upset-2', process: 'upsetting', level: 'analyse', source: 'coursework', article: 'upsetting',
    q: T('Чому тонку шайбу осаджувати питомо важче, ніж високий циліндр того самого об\'єму?',
      'Why does upsetting a thin washer need a higher specific pressure than a tall cylinder of the same volume?',
      'Warum braucht das Stauchen einer dünnen Scheibe einen höheren bezogenen Druck als ein hoher Zylinder gleichen Volumens?'),
    keys: [
      T('Тиск за Зібелем p = σs·(1 + μ·d/(3h)) росте з відношенням d/h.', 'Siebel\'s pressure p = σs·(1 + μ·d/(3h)) grows with d/h.', 'Der Druck nach Siebel p = kf·(1 + μ·d/(3h)) wächst mit d/h.'),
      T('У тонкої поковки тертя на торцях гальмує майже весь об\'єм.', 'In a thin part end-face friction restrains almost the whole volume.', 'Bei einem flachen Teil behindert die Stirnflächenreibung fast das ganze Volumen.'),
      T('Зусилля рахують наприкінці ходу: площа і d/h тоді найбільші.', 'The force is calculated at the end of the stroke, where area and d/h are largest.', 'Die Kraft wird am Hubende berechnet, wo Fläche und d/h am größten sind.'),
      T('Зменшити тиск можна мастилом (менше μ) і вищою температурою (менше σs).', 'Lubrication (lower μ) and a higher temperature (lower σs) reduce the pressure.', 'Schmierung (kleineres μ) und höhere Temperatur (kleineres kf) senken den Druck.')
    ] },
  { id: 'c-upset-3', process: 'upsetting', level: 'analyse', source: 'defence', article: 'upsetting',
    q: T('Що станеться, якщо протягувати круглу заготовку в плоских бойках? Який дефект можна отримати в центрі?',
      'What happens if a round bar is drawn out (cogged) between flat dies? Which defect can appear in the centre?',
      'Was passiert, wenn ein Rundstab zwischen flachen Sätteln gereckt wird? Welcher Fehler kann im Kern entstehen?'),
    keys: [
      T('Круг між плоскими бойками стискається лише з двох боків, а в центрі виникають поперечні розтягувальні напруження.', 'A round bar between flat dies is squeezed from two sides only; transverse tensile stresses arise in the centre.', 'Ein Rundstab zwischen flachen Sätteln wird nur von zwei Seiten gedrückt; im Kern entstehen Querzugspannungen.'),
      T('Наслідок — осьові тріщини (ефект Маннесманна).', 'The result is axial (centre) cracking — the Mannesmann effect.', 'Folge sind Kernrisse (Mannesmann-Effekt).'),
      T('Ще один дефект — овальність перерізу.', 'Another defect is ovality of the section.', 'Ein weiterer Fehler ist die Ovalität des Querschnitts.'),
      T('Запобігання: вирізні бойки з кутом 90–120° або маршрут квадрат → восьмигранник → круг.', 'Remedy: V-dies with a 90–120° angle, or the route square → octagon → round.', 'Abhilfe: V-Sättel mit 90–120° oder die Folge Vierkant → Achtkant → Rund.')
    ] },
  { id: 'c-upset-4', process: 'upsetting', level: 'apply', source: 'defence', article: null,
    q: T('Яку подачу взяти під час протяжки і що буде, якщо вона замала чи завелика?',
      'Which bite (feed) should be used in drawing-out, and what happens if it is too small or too large?',
      'Welche Bisslänge wählt man beim Recken, und was passiert, wenn sie zu klein oder zu groß ist?'),
    keys: [
      T('Відносна подача l/h ≈ 0,5–0,8, де l — подача, h — висота перерізу перед обтисненням.', 'Relative bite l/h ≈ 0.5–0.8, where l is the bite and h the section height before the stroke.', 'Bezogene Bisslänge l/h ≈ 0,5–0,8; l ist die Bisslänge, h die Querschnittshöhe vor dem Hub.'),
      T('Замала подача проробляє лише поверхню і дає затиски.', 'Too small a bite works only the surface and causes laps.', 'Zu kleine Bisslänge verformt nur die Randzone und erzeugt Schmiedefalten.'),
      T('Завелика подача йде в розширення, а не в подовження.', 'Too large a bite goes into spread rather than elongation.', 'Zu große Bisslänge geht in die Breitung statt in die Streckung.'),
      T('Після обтиснення b/h ≤ 2–2,5, інакше після кантування заготовка згинається і з\'являються затиски.', 'After the stroke b/h ≤ 2–2.5, otherwise the bar buckles when turned over and laps form.', 'Nach dem Hub b/h ≤ 2–2,5, sonst knickt der Stab beim Kanten aus und es entstehen Falten.')
    ] },
  { id: 'c-upset-5', process: 'upsetting', level: 'understand', source: 'coursework', article: null,
    q: T('Що таке уков і чому для злитка його потрібно більше, ніж для прокату?',
      'What is the forging reduction ratio, and why must it be larger for an ingot than for rolled bar?',
      'Was ist der Verschmiedungsgrad, und warum muss er beim Block größer sein als bei Walzstahl?'),
    keys: [
      T('Уков y = F₀/F₁ при протяжці або H₀/H₁ при осадці.', 'Reduction ratio y = A₀/A₁ in drawing-out or H₀/H₁ in upsetting.', 'Verschmiedungsgrad y = A₀/A₁ beim Recken bzw. H₀/H₁ beim Stauchen.'),
      T('Злиток має литу структуру: дендрити, пори, ліквацію; їх треба проробити.', 'An ingot has a cast structure — dendrites, porosity, segregation — that must be worked through.', 'Ein Block hat Gussgefüge — Dendriten, Poren, Seigerungen —, das durchgeschmiedet werden muss.'),
      T('Для злитка вуглецевої сталі y ≥ 2,5–3, легованої ≥ 3–4.', 'For a carbon-steel ingot y ≥ 2.5–3, for alloy steel ≥ 3–4.', 'Für Blöcke aus unlegiertem Stahl y ≥ 2,5–3, aus legiertem ≥ 3–4.'),
      T('Прокат уже пророблений, йому досить 1,3–1,5.', 'Rolled bar is already worked; 1.3–1.5 is enough.', 'Walzstahl ist bereits durchgeknetet; 1,3–1,5 genügen.'),
      T('Якщо протяжкою не набрати уков, додають осадку.', 'If drawing-out alone cannot give the ratio, an upsetting step is added.', 'Reicht das Recken nicht, wird zusätzlich gestaucht.')
    ] },
  { id: 'c-upset-6', process: 'upsetting', level: 'apply', source: 'coursework', article: 'temperature',
    q: T('Як вибирають температурний інтервал кування сталі? Який він для сталі 45?',
      'How is the forging temperature range of a steel chosen? What is it for steel C45?',
      'Wie wählt man das Schmiedetemperaturintervall eines Stahls? Wie groß ist es für C45?'),
    keys: [
      T('Початкова — із запасом нижче солідусу, щоб не було перегріву й перепалу.', 'The start temperature stays well below the solidus to avoid overheating and burning.', 'Die Anfangstemperatur liegt deutlich unter Solidus, um Überhitzen und Verbrennen zu vermeiden.'),
      T('Кінцева — така, щоб метал не наклепувався і не тріскав: для доевтектоїдної сталі трохи вище Ac₃.', 'The finish temperature must prevent work hardening and cracking: slightly above Ac₃ for hypoeutectoid steel.', 'Die Endtemperatur muss Verfestigung und Risse verhindern: knapp über Ac₃ bei untereutektoidem Stahl.'),
      T('Для заевтектоїдної — трохи вище Ac₁, щоб розбити цементитну сітку.', 'For hypereutectoid steel slightly above Ac₁, to break up the cementite network.', 'Bei übereutektoidem Stahl knapp über Ac₁, um das Zementitnetz zu zerschlagen.'),
      T('Сталь 45: приблизно 1200 → 800 °C (довідники дають кінцеву 750–800 °C).', 'C45: about 1200 → 800 °C (handbooks give 750–800 °C for the finish).', 'C45: etwa 1200 → 800 °C (Handbücher nennen 750–800 °C als Endtemperatur).'),
      T('Леговані сталі мають вужчий інтервал.', 'Alloy steels have a narrower range.', 'Legierte Stähle haben ein engeres Intervall.')
    ] },
  { id: 'c-upset-7', process: 'upsetting', level: 'understand', source: 'coursework', article: 'temperature',
    q: T('Чим перегрів відрізняється від перепалу і що робити з такою поковкою?',
      'How does overheating differ from burning, and what can be done with such a forging?',
      'Wie unterscheidet sich Überhitzen von Verbrennen, und was macht man mit einem solchen Schmiedeteil?'),
    keys: [
      T('Перегрів — ріст зерна, падає ударна в\'язкість.', 'Overheating is grain growth; impact toughness drops.', 'Überhitzen ist Kornwachstum; die Kerbschlagzähigkeit sinkt.'),
      T('Перегрів виправляють відпалом або нормалізацією.', 'Overheating is corrected by annealing or normalising.', 'Überhitzen lässt sich durch Glühen oder Normalglühen beheben.'),
      T('Перепал — окиснення й оплавлення меж зерен.', 'Burning is oxidation and partial melting of grain boundaries.', 'Verbrennen ist Oxidation und Anschmelzen der Korngrenzen.'),
      T('Перепал невиправний: поковка йде на переплав.', 'Burning is irreparable: the forging goes for remelting.', 'Verbrennen ist nicht behebbar: das Teil wird eingeschmolzen.'),
      T('Запобігання — не перевищувати верхню межу і не тримати метал у печі зайвий час.', 'Prevention: do not exceed the upper limit or soak the metal longer than needed.', 'Vorbeugung: obere Grenze einhalten und nicht unnötig lange im Ofen halten.')
    ] },
  { id: 'c-upset-8', process: 'upsetting', level: 'analyse', source: 'coursework', article: null,
    q: T('Назвіть типові дефекти вільного кування та їхні причини.',
      'Name typical defects of open-die forging and their causes.',
      'Nennen Sie typische Fehler beim Freiformschmieden und ihre Ursachen.'),
    keys: [
      T('Затиски — мала подача або кантування заготовки із завеликим b/h.', 'Laps — too small a bite, or turning the bar over with too large b/h.', 'Schmiedefalten — zu kleine Bisslänge oder Kanten bei zu großem b/h.'),
      T('Тріщини — кування нижче кінцевої температури або надто швидкий нагрів.', 'Cracks — forging below the finish temperature or heating too fast.', 'Risse — Schmieden unter der Endtemperatur oder zu schnelles Erwärmen.'),
      T('Недоковування — замалий уков, лита структура лишилася.', 'Insufficient working — too small a reduction ratio, cast structure remains.', 'Unzureichende Durchschmiedung — zu kleiner Verschmiedungsgrad, Gussgefüge bleibt.'),
      T('Перегрів і перепал — порушено режим нагріву.', 'Overheating and burning — wrong heating schedule.', 'Überhitzen und Verbrennen — falsche Erwärmung.'),
      T('Вкована окалина — окалину не збили перед обтисненням.', 'Forged-in scale — scale not removed before the blow.', 'Eingeschmiedeter Zunder — Zunder vor dem Umformen nicht entfernt.')
    ] },
  { id: 'c-upset-9', process: 'upsetting', level: 'apply', source: 'defence', article: null,
    q: T('З чого складається маса вихідної заготовки для великої поковки зі злитка?',
      'What makes up the mass of the starting stock for a large forging made from an ingot?',
      'Woraus setzt sich die Einsatzmasse für ein großes Schmiedeteil aus einem Block zusammen?'),
    keys: [
      T('Маса поковки за кресленням (номінал плюс половина верхнього допуску).', 'The forging mass from the drawing (nominal plus half the upper tolerance).', 'Die Schmiedeteilmasse laut Zeichnung (Nennmaß plus halbes oberes Abmaß).'),
      T('Угар: у полум\'яній печі 2–3 % за перший нагрів і 1,5–2 % за кожен наступний.', 'Scale loss: 2–3 % for the first heat in a fuel-fired furnace and 1.5–2 % for each reheat.', 'Abbrand: im brennstoffbeheizten Ofen 2–3 % bei der ersten und 1,5–2 % bei jeder weiteren Erwärmung.'),
      T('Обсічки кінців і видра після прошивки.', 'End crops and the slug from piercing.', 'Endenabschnitte und der Lochbutzen.'),
      T('Прибуткова частина злитка (≈ 15–30 % маси) і донна (≈ 5–10 %): там усадкова раковина, пористість і ліквація.', 'The ingot hot top (≈ 15–30 % of the mass) and bottom (≈ 5–10 %): they contain the shrinkage cavity, porosity and segregation.', 'Blockkopf (≈ 15–30 % der Masse) und Blockfuß (≈ 5–10 %): dort sitzen Lunker, Porosität und Seigerungen.'),
      T('Для легованої сталі відрізають більше, ніж для вуглецевої.', 'More is cropped for alloy steel than for carbon steel.', 'Bei legiertem Stahl wird mehr abgeschnitten als bei unlegiertem.')
    ] },

  // ---------- волочіння дроту (складено для гри) ----------
  { id: 'c-draw-1', process: 'drawing', level: 'understand', source: 'new', article: 'drawing',
    q: T('Чому дріт не можна обтиснути за один прохід скільки завгодно? Яка теоретична межа?',
      'Why can wire not be reduced as much as we like in one pass? What is the theoretical limit?',
      'Warum lässt sich Draht nicht beliebig stark in einem Zug abnehmen? Wo liegt die theoretische Grenze?'),
    keys: [
      T('Дріт тягнуть за вже протягнутий кінець, тому напруження волочіння σd має бути меншим за напруження текучості дроту на виході.', 'The wire is pulled by its drawn end, so the drawing stress σd must stay below the flow stress of the exit wire.', 'Der Draht wird am gezogenen Ende gezogen, die Ziehspannung σZ muss unter der Fließspannung des austretenden Drahtes bleiben.'),
      T('Навіть без тертя σd = σs·ln(A₀/A₁), тож межа — ε = 1, тобто ≈ 63 % за прохід.', 'Even without friction σd = σs·ln(A₀/A₁), so the limit is ε = 1, i.e. ≈ 63 % per pass.', 'Selbst ohne Reibung gilt σZ = kf·ln(A₀/A₁); die Grenze ist φ = 1, also ≈ 63 % je Zug.'),
      T('Тертя і надлишкова деформація з\'їдають запас, тому на практиці 15–35 % за прохід.', 'Friction and redundant work eat the margin, so 15–35 % per pass is used in practice.', 'Reibung und Schiebungsarbeit verbrauchen die Reserve, praktisch 15–35 % je Zug.'),
      T('Запас міцності γ = σs/σd ≥ 1,35–1,4, інакше обриви.', 'Safety factor σs/σd ≥ 1.35–1.4, otherwise the wire breaks.', 'Sicherheit kf/σZ ≥ 1,35–1,4, sonst Drahtabrisse.')
    ] },
  { id: 'c-draw-2', process: 'drawing', level: 'analyse', source: 'new', article: 'drawing',
    q: T('Як вибрати півкут волоки? Чому погані і замалий, і завеликий кут?',
      'How is the die semi-angle chosen? Why are both too small and too large an angle bad?',
      'Wie wählt man den Ziehsteinhalbwinkel? Warum sind zu kleine und zu große Winkel schlecht?'),
    keys: [
      T('Малий півкут — довга зона контакту, багато тертя.', 'A small semi-angle gives a long contact zone and much friction.', 'Kleiner Halbwinkel — lange Kontaktzone, viel Reibung.'),
      T('Великий півкут — надлишкова (зсувна) деформація на вході й виході.', 'A large semi-angle adds redundant (shear) work at entry and exit.', 'Großer Halbwinkel — zusätzliche Schiebungsarbeit am Ein- und Austritt.'),
      T('Оптимум α ≈ √(1,5·μ·ε): росте з обтисненням і тертям, зазвичай 6–10°.', 'The optimum α ≈ √(1.5·μ·ε) grows with reduction and friction, usually 6–10°.', 'Das Optimum α ≈ √(1,5·μ·φ) wächst mit Abnahme und Reibung, meist 6–10°.'),
      T('Великий кут при малому обтисненні дає центральні шевронні розриви.', 'A large angle with a small reduction causes central chevron bursts.', 'Großer Winkel bei kleiner Abnahme erzeugt Chevron-Innenrisse.')
    ] },
  { id: 'c-draw-3', process: 'drawing', level: 'apply', source: 'new', article: 'anneal',
    q: T('Мідний обмотувальний дріт має бути м\'яким, а пружинний — міцним. Де в маршруті ставити відпал у кожному випадку?',
      'Copper winding wire must be soft, spring wire must be strong. Where do you place annealing in each route?',
      'Kupferwickeldraht soll weich, Federdraht fest sein. Wo wird jeweils in der Zugfolge geglüht?'),
    keys: [
      T('Кожен прохід зміцнює дріт і забирає запас пластичності.', 'Every pass strengthens the wire and uses up ductility.', 'Jeder Zug verfestigt den Draht und verbraucht Formänderungsvermögen.'),
      T('Проміжний відпал ставлять, коли пластичність майже вичерпано.', 'An intermediate anneal is placed when ductility is nearly exhausted.', 'Zwischengeglüht wird, wenn das Formänderungsvermögen fast erschöpft ist.'),
      T('М\'який дріт отримує фінальний відпал після останнього проходу.', 'Soft wire gets a final anneal after the last pass.', 'Weicher Draht erhält ein Schlussglühen nach dem letzten Zug.'),
      T('Пружинний дріт — останні проходи без відпалу: міцність дає наклеп.', 'Spring wire takes its last passes without annealing: work hardening gives the strength.', 'Federdraht — letzte Züge ohne Glühen: die Verfestigung liefert die Festigkeit.'),
      T('У промисловості вуглецевий пружинний дріт патентують замість відпалу.', 'In industry carbon spring wire is patented instead of annealed.', 'In der Industrie wird C-Stahl-Federdraht patentiert statt geglüht.')
    ] },
  { id: 'c-draw-4', process: 'drawing', level: 'understand', source: 'new', article: 'drawing',
    q: T('Навіщо при волочінні мастило і як готують поверхню сталевої катанки перед волочінням?',
      'Why is lubrication needed in wire drawing, and how is the surface of steel wire rod prepared?',
      'Wozu dient die Schmierung beim Drahtziehen, und wie wird die Oberfläche von Stahlwalzdraht vorbereitet?'),
    keys: [
      T('Тертя підвищує напруження волочіння, нагріває дріт і зношує волоку.', 'Friction raises the drawing stress, heats the wire and wears the die.', 'Reibung erhöht die Ziehspannung, erwärmt den Draht und verschleißt den Ziehstein.'),
      T('Окалину видаляють травленням або механічно, інакше вона дряпає волоку.', 'Scale is removed by pickling or mechanically, otherwise it scores the die.', 'Zunder wird gebeizt oder mechanisch entfernt, sonst zerkratzt er den Ziehstein.'),
      T('Підмазковий шар (фосфат, вапно, бура) утримує мастило на поверхні.', 'A carrier coating (phosphate, lime, borax) holds the lubricant on the surface.', 'Eine Trägerschicht (Phosphat, Kalk, Borax) hält den Schmierstoff auf der Oberfläche.'),
      T('Сталь тягнуть із сухим мильним порошком, мідь і тонкий дріт — в емульсії.', 'Steel is drawn with dry soap powder, copper and fine wire in an emulsion.', 'Stahl wird mit trockener Ziehseife gezogen, Kupfer und Feindraht in Emulsion.')
    ] },
  { id: 'c-draw-5', process: 'drawing', level: 'analyse', source: 'new', article: 'drawing',
    q: T('Дріт часто рветься на стані. Які можуть бути причини і що ви перевірите?',
      'The wire keeps breaking on the drawing machine. What could be the causes, and what would you check?',
      'Der Draht reißt häufig auf der Ziehmaschine. Welche Ursachen kommen in Frage, und was prüfen Sie?'),
    keys: [
      T('Завелике обтиснення за прохід: σd/σs > 0,7–0,75.', 'Too large a reduction per pass: σd/σs > 0.7–0.75.', 'Zu große Abnahme je Zug: σZ/kf > 0,7–0,75.'),
      T('Вичерпана пластичність: потрібен проміжний відпал.', 'Exhausted ductility: an intermediate anneal is needed.', 'Erschöpftes Formänderungsvermögen: Zwischenglühen nötig.'),
      T('Погане мастило або зношена волока, що змінила кут.', 'Poor lubrication or a worn die whose angle has changed.', 'Schlechte Schmierung oder verschlissener Ziehstein mit verändertem Winkel.'),
      T('Дефекти катанки: включення, вкатана окалина, внутрішні розриви.', 'Defects in the rod: inclusions, rolled-in scale, internal bursts.', 'Fehler im Walzdraht: Einschlüsse, eingewalzter Zunder, Innenrisse.'),
      T('Неправильний півкут волоки для цього обтиснення — шевронні розриви.', 'A die semi-angle wrong for this reduction — chevron bursts.', 'Für diese Abnahme falscher Halbwinkel — Chevron-Risse.')
    ] },

  // ---------- листове штампування: вирубування, пробивання, відбортовка, витягування ----------
  { id: 'c-dd-1', process: 'deepdrawing', level: 'understand', source: 'defence', article: 'sheet',
    q: T('Чим вирубування відрізняється від витягування? А вирубування від пробивання?',
      'How does blanking differ from deep drawing? And blanking from piercing?',
      'Wie unterscheidet sich Ausschneiden vom Tiefziehen? Und Ausschneiden vom Lochen?'),
    keys: [
      T('Вирубування — розділова операція: метал руйнується по контуру.', 'Blanking is a separating operation: the metal fractures along the contour.', 'Ausschneiden ist ein Trennverfahren: der Werkstoff wird entlang der Kontur getrennt.'),
      T('Витягування — формозмінна операція: з плоскої заготовки без руйнування виходить порожниста деталь.', 'Deep drawing is a forming operation: a flat blank becomes a hollow part without fracture.', 'Tiefziehen ist ein Umformverfahren: aus einer ebenen Ronde entsteht ohne Trennung ein Hohlteil.'),
      T('При вирубуванні вирізана частина — деталь, при пробиванні вона йде у відхід.', 'In blanking the cut-out piece is the part; in piercing it is scrap.', 'Beim Ausschneiden ist das ausgeschnittene Teil das Werkstück, beim Lochen ist es Abfall.'),
      T('Для вирубування головне — зазор і стан кромок, для витягування — коефіцієнт витягування, радіуси і притискач.', 'Blanking depends on clearance and edge condition; deep drawing on drawing ratio, radii and blank holder.', 'Beim Ausschneiden zählen Schneidspalt und Kanten, beim Tiefziehen Ziehverhältnis, Radien und Niederhalter.')
    ] },
  { id: 'c-dd-2', process: 'deepdrawing', level: 'understand', source: 'defence', article: 'sheet',
    q: T('Навіщо при вирубуванні зазор між пуансоном і матрицею? Що буде, якщо він завеликий чи замалий?',
      'Why is there a clearance between punch and die in blanking? What happens if it is too large or too small?',
      'Wozu dient der Schneidspalt zwischen Stempel und Schneidplatte? Was passiert, wenn er zu groß oder zu klein ist?'),
    keys: [
      T('За правильного зазору тріщини від кромок пуансона і матриці зустрічаються — зріз чистий.', 'With the right clearance the cracks from punch and die edges meet — a clean cut.', 'Bei richtigem Spalt treffen sich die Risse von Stempel- und Schneidplattenkante — saubere Schnittfläche.'),
      T('Завеликий зазор — великий задирок і заокруглення кромки.', 'Too large a clearance — a large burr and edge rollover.', 'Zu großer Spalt — großer Grat und starker Kanteneinzug.'),
      T('Замалий зазор — подвійний блискучий поясок, більше зусилля і знос.', 'Too small a clearance — a double burnished band, higher force and wear.', 'Zu kleiner Spalt — doppelter Glattschnittanteil, höhere Kraft und Verschleiß.'),
      T('Зазор задають у частках товщини листа: він більший для товстого і твердого металу.', 'Clearance is set as a fraction of sheet thickness and is larger for thick and hard metal.', 'Der Spalt wird als Anteil der Blechdicke festgelegt, größer bei dickem und hartem Werkstoff.'),
      T('На зусилля зазор впливає слабко, на якість зрізу і знос — сильно.', 'Clearance affects force only slightly but cut quality and wear strongly.', 'Der Spalt beeinflusst die Kraft wenig, Schnittqualität und Verschleiß stark.')
    ] },
  { id: 'c-dd-3', process: 'deepdrawing', level: 'apply', source: 'defence', article: 'sheet',
    q: T('Шайбу вирубують і пробивають. Яка деталь штампа задає зовнішній діаметр, яка — отвір, і за рахунок чого отримують зазор?',
      'A washer is blanked and pierced. Which tool part sets the outer diameter, which the hole, and which one carries the clearance?',
      'Eine Scheibe wird ausgeschnitten und gelocht. Welches Werkzeugteil bestimmt den Außendurchmesser, welches das Loch, und wo wird der Spalt berücksichtigt?'),
    keys: [
      T('Зовнішній діаметр (вирубування) задає матриця; зазор — зменшенням пуансона.', 'The outer diameter (blanking) is set by the die; the clearance comes from a smaller punch.', 'Den Außendurchmesser (Ausschneiden) bestimmt die Schneidplatte; der Spalt geht vom Stempel ab.'),
      T('Отвір (пробивання) задає пуансон; зазор — збільшенням матриці.', 'The hole (piercing) is set by the punch; the clearance comes from a larger die.', 'Das Loch (Lochen) bestimmt der Stempel; der Spalt wird der Schneidplatte zugeschlagen.'),
      T('Матрицю вирубування роблять ближче до нижньої межі допуску: зношуючись, вона збільшується.', 'The blanking die is made near the lower tolerance limit: it grows as it wears.', 'Die Schneidplatte zum Ausschneiden wird an der unteren Toleranzgrenze gefertigt: sie wird durch Verschleiß größer.'),
      T('Пробивний пуансон — ближче до верхньої межі: зношуючись, він зменшується.', 'The piercing punch is made near the upper limit: it gets smaller as it wears.', 'Der Lochstempel liegt an der oberen Grenze: er wird durch Verschleiß kleiner.')
    ] },
  { id: 'c-dd-4', process: 'deepdrawing', level: 'analyse', source: 'defence', article: 'dd-ldr',
    q: T('Стінка стакана тоншає і може розірватися. Чому б просто не взяти товстіший лист? Що тут треба оптимізувати?',
      'The cup wall thins and may tear. Why not simply take a thicker sheet? What should be optimised instead?',
      'Die Napfwand dünnt aus und kann reißen. Warum nicht einfach dickeres Blech nehmen? Was ist stattdessen zu optimieren?'),
    keys: [
      T('Товщину задає креслення деталі, її не можна міняти довільно.', 'The thickness is fixed by the part drawing.', 'Die Blechdicke ist durch die Zeichnung vorgegeben.'),
      T('Товстіший лист потоншає відносно так само, а коштуватиме більше.', 'A thicker sheet thins by about the same fraction and costs more.', 'Dickeres Blech dünnt relativ ähnlich aus und kostet mehr.'),
      T('Оптимізують «вікно» між розривом і гофрами: радіус матриці і тиск притискача.', 'One optimises the window between tearing and wrinkling: die radius and blank-holder pressure.', 'Optimiert wird das Fenster zwischen Reißer und Falten: Ziehkantenradius und Niederhalterdruck.'),
      T('Замалий радіус матриці — розрив, завеликий — гофри.', 'Too small a die radius tears the cup, too large a radius causes wrinkles.', 'Zu kleiner Ziehkantenradius — Reißer, zu großer — Falten.'),
      T('Критерій — допустиме потоншення (зазвичай не більше 20–30 % від s) з указаним джерелом.', 'The criterion is permissible thinning (usually no more than 20–30 % of s), with its source stated.', 'Kriterium ist die zulässige Ausdünnung (meist höchstens 20–30 % von s) mit Quellenangabe.')
    ] },
  { id: 'c-dd-5', process: 'deepdrawing', level: 'understand', source: 'defence', article: 'dd-ldr',
    q: T('Де стінка витягнутого стакана тоншає найбільше, а де потовщується? Чому?',
      'Where does the wall of a drawn cup thin most, and where does it thicken? Why?',
      'Wo dünnt die Wand eines tiefgezogenen Napfes am stärksten aus, und wo wird sie dicker? Warum?'),
    keys: [
      T('Найтонше місце — біля радіуса пуансона, на переході дно–стінка.', 'The thinnest point is near the punch radius, at the bottom–wall transition.', 'Die dünnste Stelle liegt am Stempelradius, am Übergang Boden–Zarge.'),
      T('Там метал розтягується, а тертя по пуансону його вже не утримує.', 'There the metal is stretched and is no longer held by punch friction.', 'Dort wird der Werkstoff gestreckt, und die Stempelreibung hält ihn nicht mehr.'),
      T('Верх стінки товщий за лист: він утворився з краю фланця, який стискався по колу.', 'The top of the wall is thicker than the sheet: it comes from the flange rim, which was compressed circumferentially.', 'Der obere Zargenrand ist dicker als das Blech: er stammt vom Flanschrand, der tangential gestaucht wurde.'),
      T('Тому дно відривається саме на радіусі пуансона.', 'That is why the bottom tears off exactly at the punch radius.', 'Deshalb reißt der Boden gerade am Stempelradius ab.')
    ] },
  { id: 'c-dd-6', process: 'deepdrawing', level: 'analyse', source: 'defence', article: 'dd-ldr',
    q: T('Тертя при витягуванні — чим менше, тим краще?',
      'Friction in deep drawing — the less the better?',
      'Reibung beim Tiefziehen — je weniger, desto besser?'),
    keys: [
      T('Ні, все залежить від того, де саме тертя.', 'No, it depends on where the friction acts.', 'Nein, es kommt darauf an, wo die Reibung wirkt.'),
      T('Тертя на фланці, притискачі й радіусі матриці підвищує зусилля і веде до відриву дна.', 'Friction on the flange, blank holder and die radius raises the force and leads to bottom tearing.', 'Reibung am Flansch, Niederhalter und an der Ziehkante erhöht die Kraft und führt zum Bodenreißer.'),
      T('Тертя на пуансоні утримує метал і зменшує потоншення в небезпечному перерізі.', 'Friction on the punch holds the metal and reduces thinning in the critical section.', 'Reibung am Stempel hält den Werkstoff fest und verringert die Ausdünnung im kritischen Querschnitt.'),
      T('Тому мастять матрицю й фланець, а пуансон не мастять.', 'So the die and flange are lubricated, the punch is not.', 'Daher schmiert man Ziehring und Flansch, nicht aber den Stempel.')
    ] },
  { id: 'c-dd-7', process: 'deepdrawing', level: 'understand', source: 'defence', article: 'dd-blankholder',
    q: T('Звідки беруться гофри на фланці і як їм запобігти? Чим шкодить завеликий тиск притискача?',
      'Where do flange wrinkles come from and how are they prevented? Why is too high a blank-holder pressure harmful?',
      'Woher kommen Falten im Flansch, und wie verhindert man sie? Warum schadet ein zu hoher Niederhalterdruck?'),
    keys: [
      T('Край заготовки має зменшити діаметр з D до d, тому по колу метал стискається.', 'The blank rim must shrink from D to d, so the metal is compressed circumferentially.', 'Der Rondenrand muss von D auf d schrumpfen, der Werkstoff wird tangential gestaucht.'),
      T('Тонкий лист під таким стисненням втрачає стійкість і хвилюється.', 'Thin sheet under this compression buckles into waves.', 'Dünnes Blech knickt unter diesem Druck wellenförmig aus.'),
      T('Притискач не дає фланцю вигинатися; гофри — при слабкому притиску або завеликому радіусі матриці.', 'The blank holder stops the flange from buckling; wrinkles come from low holding force or too large a die radius.', 'Der Niederhalter verhindert das Ausknicken; Falten entstehen bei zu geringem Druck oder zu großem Ziehkantenradius.'),
      T('Завеликий тиск — тертя додається до зусилля витягування, і дно відривається.', 'Too high a pressure adds friction to the drawing force and the bottom tears.', 'Zu hoher Druck addiert Reibung zur Ziehkraft — der Boden reißt.'),
      T('Відносно товстий лист (s/D понад ≈ 2 %) можна тягнути без притискача.', 'Relatively thick sheet (s/D above ≈ 2 %) can be drawn without a blank holder.', 'Relativ dickes Blech (s/D über ≈ 2 %) lässt sich ohne Niederhalter ziehen.')
    ] },
  { id: 'c-dd-8', process: 'deepdrawing', level: 'apply', source: 'defence', article: 'sheet',
    q: T('Що обмежує відбортовку отвору і як заздалегідь оцінити, чи вийде борт без тріщин?',
      'What limits hole flanging, and how can you estimate in advance whether the collar will form without cracks?',
      'Was begrenzt das Kragenziehen, und wie schätzt man vorab ab, ob der Kragen rissfrei gelingt?'),
    keys: [
      T('Кромка отвору розтягується по колу; найбільше потоншення — на кромці борта: s₁ ≈ s·√(d₀/D).', 'The hole edge is stretched circumferentially; the largest thinning is at the collar rim: s₁ ≈ s·√(d₀/D).', 'Der Lochrand wird tangential gedehnt; die größte Ausdünnung liegt am Kragenrand: s₁ ≈ s·√(d₀/D).'),
      T('Коефіцієнт відбортовки K = d₀/D (отвір до діаметра борта) не має бути меншим за граничний.', 'The flanging ratio K = d₀/D (hole to collar diameter) must not fall below the limit.', 'Das Aufweitverhältnis K = d₀/D (Loch zu Kragendurchmesser) darf den Grenzwert nicht unterschreiten.'),
      T('Для маловуглецевої сталі граничний K ≈ 0,6–0,75 — залежно від d₀/s і способу отримання отвору.', 'For low-carbon steel the limiting K ≈ 0.6–0.75, depending on d₀/s and how the hole was made.', 'Für weichen Stahl liegt der Grenzwert K ≈ 0,6–0,75, abhängig von d₀/s und der Lochherstellung.'),
      T('Пробитий отвір (наклеп, задирок) гірший за свердлений.', 'A pierced hole (work-hardened edge, burr) is worse than a drilled one.', 'Ein gelochtes Loch (verfestigte Kante, Grat) ist schlechter als ein gebohrtes.'),
      T('Сферичний чи конічний пуансон розтягує кромку плавніше, ніж плоский.', 'A spherical or conical punch stretches the edge more gently than a flat one.', 'Ein kugeliger oder kegeliger Stempel dehnt den Rand schonender als ein flacher.')
    ] },

  // ---------- прокатка і профілезгинання ----------
  { id: 'c-roll-1', process: 'rolling', level: 'understand', source: 'coursework', article: 'rl-bite',
    q: T('Від чого залежить, чи захоплять валки смугу? Як можна збільшити обтиснення за прохід?',
      'What decides whether the rolls bite the strip? How can the draft per pass be increased?',
      'Wovon hängt ab, ob die Walzen das Band greifen? Wie lässt sich die Stichabnahme erhöhen?'),
    keys: [
      T('Умова захоплення tg α ≤ μ, де α — кут захоплення.', 'Bite condition tan α ≤ μ, where α is the bite angle.', 'Greifbedingung tan α ≤ μ, α ist der Greifwinkel.'),
      T('Граничне обтиснення Δh_max ≈ μ²·R: більші валки — більше обтиснення.', 'Maximum draft Δh_max ≈ μ²·R: larger rolls allow larger drafts.', 'Größte Abnahme Δh_max ≈ μ²·R: größere Walzen erlauben mehr.'),
      T('Вище тертя (гаряча прокатка без мастила, насічка на валках) теж допомагає.', 'Higher friction (dry hot rolling, roughened rolls) also helps.', 'Höhere Reibung (trockenes Warmwalzen, aufgeraute Walzen) hilft ebenfalls.'),
      T('Допомагає примусове задавання і скошений передній кінець.', 'Forced feeding and a tapered leading end help too.', 'Auch Zwangseinführung und ein angeschrägter Bandanfang helfen.'),
      T('Після захоплення сталий процес іде і при куті майже вдвічі більшому.', 'Once bitten, steady rolling continues at almost twice the angle.', 'Nach dem Greifen läuft das Walzen auch bei fast doppeltem Winkel weiter.')
    ] },
  { id: 'c-roll-2', process: 'rolling', level: 'analyse', source: 'coursework', article: 'rl-force',
    q: T('Як діаметр валків, обтиснення і ширина смуги впливають на розширення при прокатці?',
      'How do roll diameter, draft and strip width affect spread in rolling?',
      'Wie beeinflussen Walzendurchmesser, Abnahme und Bandbreite die Breitung beim Walzen?'),
    keys: [
      T('Розширення росте з довжиною осередку деформації l_d = √(R·Δh).', 'Spread grows with the contact length l_d = √(R·Δh).', 'Die Breitung wächst mit der gedrückten Länge l_d = √(R·Δh).'),
      T('Тому більші валки і більше обтиснення дають більше розширення.', 'So larger rolls and larger drafts give more spread.', 'Größere Walzen und größere Abnahmen ergeben daher mehr Breitung.'),
      T('Широка смуга (b ≫ l_d) майже не розширюється — плоска деформація.', 'A wide strip (b ≫ l_d) hardly spreads — plane strain.', 'Ein breites Band (b ≫ l_d) breitet kaum — ebener Formänderungszustand.'),
      T('Вище тертя гальмує поздовжню течію і збільшує розширення.', 'Higher friction restrains longitudinal flow and increases spread.', 'Höhere Reibung behindert das Längsfließen und vergrößert die Breitung.')
    ] },
  { id: 'c-roll-3', process: 'rolling', level: 'analyse', source: 'coursework', article: 'rl-force',
    q: T('Чому тонку смугу не вдається прокатати тонше за певну товщину, хоч скільки проходів роби? Як цю межу зсунути?',
      'Why can thin strip not be rolled below a certain gauge however many passes are made? How can this limit be shifted?',
      'Warum lässt sich dünnes Band trotz beliebig vieler Stiche nicht unter eine bestimmte Dicke walzen? Wie verschiebt man diese Grenze?'),
    keys: [
      T('Середній тиск росте з l_d/h — «пагорб тиску» тим вищий, чим тонша смуга.', 'Mean pressure grows with l_d/h — the friction hill rises as the strip gets thinner.', 'Der mittlere Druck wächst mit l_d/h — der Druckberg steigt bei dünnerem Band.'),
      T('Валки пружно сплющуються, дуга контакту подовжується — зусилля росте ще більше.', 'The rolls flatten elastically, the arc of contact lengthens and the force grows further.', 'Die Walzen plätten ab, der Walzspalt wird länger, die Kraft steigt weiter.'),
      T('Мінімальна товщина h_min ∝ D·μ·σs/E (Стоун).', 'Minimum gauge h_min ∝ D·μ·σs/E (Stone).', 'Mindestdicke h_min ∝ D·μ·kf/E (Stone).'),
      T('Зсувають її менші робочі валки (кварто, багатовалкові кліті), краще мастило, натяг і відпал.', 'Smaller work rolls (four-high, cluster mills), better lubrication, strip tension and annealing shift it.', 'Kleinere Arbeitswalzen (Quarto, Vielwalzengerüste), bessere Schmierung, Bandzug und Glühen verschieben sie.')
    ] },
  { id: 'c-roll-4', process: 'rolling', level: 'analyse', source: 'defence', article: null,
    q: T('Профілезгинання: чому на кромках полиць з\'являється хвилястість і як її уникнути?',
      'Roll forming: why do flange edges become wavy, and how is this avoided?',
      'Walzprofilieren: Warum werden die Schenkelkanten wellig, und wie vermeidet man das?'),
    keys: [
      T('Між клітями кромка полиці проходить довший шлях, ніж стінка, — вона розтягується поздовжньо.', 'Between stands the flange edge travels a longer path than the web, so it is stretched longitudinally.', 'Zwischen den Gerüsten legt die Schenkelkante einen längeren Weg zurück als der Steg und wird längs gedehnt.'),
      T('Якщо ця деформація перевищує пружну (≈ σт/E), лишається видовження — кромка хвилюється.', 'If this strain exceeds the elastic limit (≈ yield strength/E), permanent elongation remains — the edge waves.', 'Übersteigt diese Dehnung die elastische (≈ Re/E), bleibt eine Längung — die Kante wird wellig.'),
      T('Ліки — менші кути підгинання за перехід, тобто більше клітей.', 'Remedy: smaller bending angles per pass, i.e. more stands.', 'Abhilfe: kleinere Biegewinkel je Stich, also mehr Gerüste.'),
      T('Допомагає й більша відстань між клітями.', 'A larger distance between stands also helps.', 'Auch ein größerer Gerüstabstand hilft.')
    ] },
  { id: 'c-roll-5', process: 'rolling', level: 'apply', source: 'defence', article: null,
    q: T('Як розрахувати ширину штаби для гнутого профілю?',
      'How is the strip width for a roll-formed section calculated?',
      'Wie berechnet man die Bandbreite für ein Walzprofil?'),
    keys: [
      T('Ширина = прямі ділянки + довжини дуг згину.', 'Width = straight segments + lengths of the bend arcs.', 'Breite = gerade Abschnitte + Bogenlängen der Biegungen.'),
      T('Дуги рахують по нейтральному шару: ρ = r + k·s.', 'Arcs are measured along the neutral layer: ρ = r + k·s.', 'Die Bögen misst man auf der neutralen Faser: ρ = r + k·s.'),
      T('При малих r/s нейтральний шар зміщений усередину: k ≈ 0,3–0,45, а не 0,5.', 'At small r/s the neutral layer shifts inward: k ≈ 0.3–0.45, not 0.5.', 'Bei kleinem r/s liegt die neutrale Faser innen: k ≈ 0,3–0,45, nicht 0,5.'),
      T('Розрахунок по середній лінії дає завелику штабу.', 'Calculating along the mid-line gives too wide a strip.', 'Die Rechnung auf der Mittellinie ergibt ein zu breites Band.')
    ] },
  { id: 'c-roll-6', process: 'rolling', level: 'analyse', source: 'defence', article: null,
    q: T('Чим несиметричний гнутий профіль складніший у формуванні, ніж симетричний?',
      'Why is an asymmetric roll-formed section harder to form than a symmetric one?',
      'Warum ist ein unsymmetrisches Walzprofil schwieriger zu formen als ein symmetrisches?'),
    keys: [
      T('Моменти й поздовжні деформації полиць різні — вони не врівноважуються.', 'Moments and longitudinal strains of the flanges differ and do not balance.', 'Momente und Längsdehnungen der Schenkel sind ungleich und heben sich nicht auf.'),
      T('Типові дефекти: скручування, серповидність, зміщення профілю у валках.', 'Typical defects: twist, camber (sweep), shifting of the section in the rolls.', 'Typische Fehler: Verdrehung, Säbelförmigkeit, seitliches Verlaufen in den Walzen.'),
      T('Компенсують нахилом профілю у валках і різними кутами підгинання полиць.', 'Compensation: tilting the section in the rolls and different bending angles per flange.', 'Ausgleich durch Schrägstellen des Profils und unterschiedliche Biegewinkel je Schenkel.'),
      T('Ще — бокові ролики і правильна головка на виході.', 'Also side rolls and a straightening head at the exit.', 'Außerdem Seitenrollen und ein Richtkopf am Auslauf.'),
      T('Кількість переходів визначає довша полиця.', 'The longer flange decides the number of passes.', 'Der längere Schenkel bestimmt die Anzahl der Stiche.')
    ] },

  // ---------- пресування (складено для гри) ----------
  { id: 'c-ext-1', process: 'extrusion', level: 'understand', source: 'new', article: 'ex-direct-indirect',
    q: T('Чим пряме пресування відрізняється від зворотного і коли обирають зворотне?',
      'How does direct extrusion differ from indirect, and when is indirect chosen?',
      'Wie unterscheidet sich direktes von indirektem Strangpressen, und wann wählt man das indirekte?'),
    keys: [
      T('У прямому вся заготовка ковзає по контейнеру: тертя, найбільше зусилля на початку.', 'In direct extrusion the whole billet slides along the container: friction, peak force at the start.', 'Beim direkten Pressen gleitet der ganze Block im Aufnehmer: Reibung, Kraftspitze am Anfang.'),
      T('У зворотному заготовка відносно контейнера не рухається: зусилля на 25–50 % менше і стале.', 'In indirect extrusion the billet does not move relative to the container: 25–50 % less force, and constant.', 'Beim indirekten Pressen ruht der Block im Aufnehmer: 25–50 % weniger und konstante Kraft.'),
      T('Зворотне дає рівномірну температуру й структуру, без крупнозернистого обідка.', 'Indirect extrusion gives uniform temperature and structure, without a coarse-grain ring.', 'Indirektes Pressen liefert gleichmäßige Temperatur und Gefüge ohne Grobkornsaum.'),
      T('Обмеження зворотного: виріб має пройти крізь порожнистий штемпель.', 'Limitation of indirect extrusion: the product must pass through the hollow stem.', 'Einschränkung: der Strang muss durch den Hohlstempel passen.')
    ] },
  { id: 'c-ext-2', process: 'extrusion', level: 'apply', source: 'new', article: 'ex-ratio',
    q: T('Як оцінити, чи вистачить преса для пресування прутка заданого діаметра?',
      'How do you estimate whether a press is strong enough to extrude a rod of a given diameter?',
      'Wie schätzt man ab, ob eine Presse für das Strangpressen einer Stange gegebenen Durchmessers ausreicht?'),
    keys: [
      T('Витяжка R = A_контейнера / A_виробу, деформація ε = ln R.', 'Extrusion ratio R = A_container / A_product, strain ε = ln R.', 'Pressverhältnis R = A_Aufnehmer / A_Strang, Umformgrad φ = ln R.'),
      T('Тиск p ≈ σs·(a + b·ln R) плюс тертя по контейнеру 4·τ·L/D у прямому пресуванні.', 'Pressure p ≈ σs·(a + b·ln R) plus container friction 4·τ·L/D in direct extrusion.', 'Druck p ≈ kf·(a + b·ln R) plus Aufnehmerreibung 4·τ·L/D beim direkten Pressen.'),
      T('σs беруть за температури пресування — вона сильно залежить від нагріву.', 'σs is taken at the extrusion temperature — it depends strongly on heating.', 'kf gilt bei Presstemperatur und hängt stark von der Erwärmung ab.'),
      T('Зусилля F = p·A_контейнера; найбільше воно на початку, у момент прориву.', 'Force F = p·A_container; it peaks at the start, at breakthrough.', 'Kraft F = p·A_Aufnehmer; am größten beim Durchbruch.'),
      T('Якщо не вистачає — менша витяжка, гарячіша заготовка або коротша заготовка.', 'If it is not enough — a smaller ratio, a hotter billet or a shorter billet.', 'Reicht sie nicht — kleineres Pressverhältnis, heißerer oder kürzerer Block.')
    ] },
  { id: 'c-ext-3', process: 'extrusion', level: 'analyse', source: 'new', article: 'ex-limit',
    q: T('Чому швидкість пресування алюмінію обмежена згори, а температура заготовки — і знизу, і згори?',
      'Why is the extrusion speed of aluminium limited from above, and the billet temperature from both sides?',
      'Warum ist die Pressgeschwindigkeit von Aluminium nach oben und die Blocktemperatur nach beiden Seiten begrenzt?'),
    keys: [
      T('Робота деформації переходить у тепло: метал на виході гарячіший за заготовку.', 'Deformation work turns into heat: the exit metal is hotter than the billet.', 'Die Umformarbeit wird zu Wärme: der Strang ist heißer als der Block.'),
      T('Що швидше пресуємо, то менше тепла встигає піти в інструмент.', 'The faster we extrude, the less heat escapes into the tooling.', 'Je schneller gepresst wird, desto weniger Wärme fließt ins Werkzeug.'),
      T('Наближення до солідусу — підплавлення меж зерен і тріщини «ялинка».', 'Approaching the solidus melts grain boundaries and causes fir-tree cracks.', 'Nahe Solidus schmelzen Korngrenzen an — Tannenbaumrisse.'),
      T('Холодна заготовка має вище σs — не вистачає зусилля преса.', 'A cold billet has a higher σs — the press runs out of force.', 'Ein kalter Block hat höheres kf — die Presskraft reicht nicht.'),
      T('Між цими межами — вікно граничної діаграми; вигідно працювати на найбільшій швидкості у вікні.', 'Between these limits lies the window of the limit diagram; it pays to work at the highest speed in it.', 'Dazwischen liegt das Fenster des Grenzdiagramms; am wirtschaftlichsten ist die höchste Geschwindigkeit darin.')
    ] },
  { id: 'c-ext-4', process: 'extrusion', level: 'understand', source: 'new', article: 'ex-direct-indirect',
    q: T('Навіщо заготовку не випресовують до кінця, а залишають прес-залишок? Що буде, якщо він закороткий?',
      'Why is the billet not extruded completely, leaving a butt? What happens if the butt is too short?',
      'Warum wird der Block nicht vollständig ausgepresst, sondern ein Pressrest belassen? Was passiert, wenn er zu kurz ist?'),
    keys: [
      T('Окиснена шкірка і забруднення поверхні заготовки збираються в її задній частині.', 'The oxidised skin and surface dirt of the billet collect in its rear part.', 'Die oxidierte Blockhaut und Verunreinigungen sammeln sich im hinteren Blockteil.'),
      T('Наприкінці ходу метал з периферії тече до осі й затягує шкірку в серцевину виробу.', 'At the end of the stroke metal flows from the periphery to the axis and draws the skin into the product core.', 'Am Hubende fließt Werkstoff vom Rand zur Achse und zieht die Haut in den Strangkern.'),
      T('Цей дефект кінця пресування — пресутяжина.', 'This end-of-extrusion defect is the extrusion pipe.', 'Dieser Fehler am Pressende heißt Trichter (Pressfehler).'),
      T('Прес-залишок ≈ 0,2–0,3·D (у зворотному ≈ 0,1·D) не залежить від довжини заготовки, йде у відхід і знижує вихід придатного.', 'The butt, ≈ 0.2–0.3·D (≈ 0.1·D in indirect), does not depend on billet length; it is scrap and lowers the yield.', 'Der Pressrest, ≈ 0,2–0,3·D (rückwärts ≈ 0,1·D), hängt nicht von der Blocklänge ab; er ist Abfall und senkt das Ausbringen.')
    ] },
  { id: 'c-ext-5', process: 'extrusion', level: 'analyse', source: 'new', article: 'ex-ratio',
    q: T('Чому пресуванням за один хід отримують витяжку 10–100, а волочінням — лише близько 1,3–1,5 за прохід?',
      'Why does extrusion achieve ratios of 10–100 in one stroke, while wire drawing gives only about 1.3–1.5 per pass?',
      'Warum erreicht das Strangpressen Pressverhältnisse von 10–100 in einem Hub, das Drahtziehen aber nur etwa 1,3–1,5 je Zug?'),
    keys: [
      T('При пресуванні метал виштовхують: він під всебічним стисненням, пластичність висока.', 'In extrusion the metal is pushed: it is under triaxial compression, so ductility is high.', 'Beim Strangpressen wird gedrückt: allseitiger Druck, hohes Formänderungsvermögen.'),
      T('При волочінні тягнуть за вихідний кінець: σd має лишатися меншим за σs дроту.', 'In drawing the wire is pulled by the exit end: σd must stay below the wire\'s σs.', 'Beim Ziehen zieht man am Austrittsende: σZ muss unter kf des Drahtes bleiben.'),
      T('Плата за пресування — великі тиски, міцний контейнер і потужний прес.', 'The price of extrusion is high pressure, a strong container and a powerful press.', 'Der Preis sind hohe Drücke, ein fester Aufnehmer und eine starke Presse.'),
      T('Тому пресують складні профілі й малопластичні сплави, а волочінням доводять тонкий точний дріт.', 'So complex sections and low-ductility alloys are extruded, while fine accurate wire is drawn.', 'Daher presst man komplexe Profile und schwer umformbare Legierungen, feinen maßgenauen Draht zieht man.')
    ] },

  // ---------- матеріали ----------
  { id: 'c-mat-1', process: 'materials', level: 'analyse', source: 'defence', article: 'temperature',
    q: T('З якої сталі робити бойки й штампи для гарячого кування? Чому не підходять сталь 40 чи У10А?',
      'Which steel should dies for hot forging be made of? Why are C40 or C105U (U10A) unsuitable?',
      'Aus welchem Stahl fertigt man Sättel und Gesenke für das Warmschmieden? Warum taugen C40 oder C105U nicht?'),
    keys: [
      T('Гарячий метал нагріває інструмент; вуглецева сталь відпускається, м\'якне і зминається.', 'Hot metal heats the tool; carbon steel tempers, softens and deforms.', 'Das heiße Werkstück erwärmt das Werkzeug; unlegierter Stahl wird angelassen, weich und staucht sich.'),
      T('У10А втрачає твердість уже вище ≈ 200 °C — вона для холодного інструменту.', 'U10A loses hardness above ≈ 200 °C — it is a cold-work tool steel.', 'C105U verliert schon über ≈ 200 °C an Härte — ein Kaltarbeitsstahl.'),
      T('Потрібні теплостійкі штампові сталі для гарячої роботи: 5ХНМ, 4Х5МФС.', 'Heat-resistant hot-work tool steels are needed: 5KhNM (≈ 55NiCrMoV7), 4Kh5MFS (≈ H11).', 'Nötig sind warmfeste Warmarbeitsstähle: 55NiCrMoV7, X38CrMoV5-1.'),
      T('Інструмент має бути в\'язким: удари і термовтома (сітка розпалу).', 'The tool must be tough: impacts and thermal fatigue (heat checking).', 'Das Werkzeug muss zäh sein: Schläge und thermische Ermüdung (Brandrisse).'),
      T('Перед роботою штампи підігрівають (≈ 200–300 °C), щоб вони не тріснули.', 'Dies are preheated (≈ 200–300 °C) before work so they do not crack.', 'Gesenke werden vor der Arbeit vorgewärmt (≈ 200–300 °C), damit sie nicht reißen.')
    ] },
  { id: 'c-mat-2', process: 'materials', level: 'understand', source: 'coursework', article: 'dd-ldr',
    q: T('Які властивості листового металу найбільше впливають на витягування і відбортовку?',
      'Which sheet-metal properties matter most for deep drawing and hole flanging?',
      'Welche Blecheigenschaften sind für Tiefziehen und Kragenziehen am wichtigsten?'),
    keys: [
      T('Коефіцієнт нормальної анізотропії r: що більший, то менше лист тоншає і то більше граничне β.', 'The normal anisotropy r: the higher it is, the less the sheet thins and the higher the limiting β.', 'Die senkrechte Anisotropie r: je größer, desto weniger dünnt das Blech aus und desto größer das Grenzziehverhältnis.'),
      T('Показник зміцнення n: рівномірніше розтягування, пізніше утворюється шийка.', 'The strain-hardening exponent n: more uniform stretching, later necking.', 'Der Verfestigungsexponent n: gleichmäßigere Dehnung, spätere Einschnürung.'),
      T('Відносне видовження — запас пластичності кромки при відбортовці.', 'Elongation — the ductility reserve of the edge in flanging.', 'Die Bruchdehnung — Reserve des Randes beim Kragenziehen.'),
      T('Межа текучості визначає зусилля і пружинення.', 'The yield strength sets the force and springback.', 'Die Streckgrenze bestimmt Kraft und Rückfederung.')
    ] },
  { id: 'c-mat-3', process: 'materials', level: 'apply', source: 'coursework', article: 'temperature',
    q: T('Чому одну й ту саму операцію зі сталлю, міддю та алюмінієм ведуть за зовсім різних температур?',
      'Why is the same operation carried out at very different temperatures for steel, copper and aluminium?',
      'Warum wird dieselbe Operation bei Stahl, Kupfer und Aluminium bei ganz verschiedenen Temperaturen ausgeführt?'),
    keys: [
      T('Межа гарячої деформації — температура рекристалізації, ≈ 0,4 T_пл (К) для чистих металів, вища для сплавів.', 'The boundary of hot forming is the recrystallisation temperature, ≈ 0.4 T_m (K) for pure metals, higher for alloys.', 'Grenze der Warmumformung ist die Rekristallisationstemperatur, ≈ 0,4 T_S (K) bei reinen Metallen, höher bei Legierungen.'),
      T('Температури плавлення різні, тож і інтервали різні.', 'The melting points differ, so the ranges differ.', 'Die Schmelztemperaturen sind verschieden, also auch die Intervalle.'),
      T('Орієнтовно: сталь ≈ 1200…800 °C, мідь ≈ 950…650 °C, алюміній ≈ 500…380 °C.', 'Roughly: steel ≈ 1200…800 °C, copper ≈ 950…650 °C, aluminium ≈ 500…380 °C.', 'Etwa: Stahl ≈ 1200…800 °C, Kupfer ≈ 950…650 °C, Aluminium ≈ 500…380 °C.'),
      T('Мідь і алюміній пластичні й холодними, тому їх часто деформують без нагріву з проміжним відпалом.', 'Copper and aluminium are ductile when cold, so they are often formed without heating, with intermediate anneals.', 'Kupfer und Aluminium sind kalt gut umformbar und werden oft ohne Erwärmung mit Zwischenglühen umgeformt.')
    ] },

  // ---------- преси й молоти ----------
  { id: 'c-press-1', process: 'presses', level: 'understand', source: 'coursework', article: 'presses',
    q: T('Коли для вільного кування беруть молот, а коли гідравлічний прес?',
      'When is a hammer used for open-die forging, and when a hydraulic press?',
      'Wann nimmt man zum Freiformschmieden einen Hammer, wann eine hydraulische Presse?'),
    keys: [
      T('Молот — для дрібних і середніх поковок: швидкий удар, енергія падаючих частин.', 'A hammer for small and medium forgings: fast blows, energy of the falling mass.', 'Hammer für kleine und mittlere Teile: schnelle Schläge, Energie der Bärmasse.'),
      T('Прес — для великих поковок зі злитків: повільне обтиснення проробляє переріз до осі.', 'A press for large forgings from ingots: the slow squeeze works the section through to the axis.', 'Presse für große Teile aus Blöcken: das langsame Drücken verformt den Querschnitt bis zum Kern.'),
      T('Молот діє переважно на поверхневі шари.', 'A hammer works mainly the surface layers.', 'Der Hammer wirkt vor allem auf die Randschichten.'),
      T('Прес без ударів — менше шуму, вібрацій і вимог до фундаменту.', 'A press works without impact — less noise, vibration and foundation demands.', 'Die Presse arbeitet schlagfrei — weniger Lärm, Erschütterung und Fundamentaufwand.'),
      T('Мінус преса: довгий контакт охолоджує заготовку від бойків.', 'Drawback of a press: long contact chills the workpiece at the dies.', 'Nachteil der Presse: langer Kontakt kühlt das Werkstück an den Sätteln ab.')
    ] },
  { id: 'c-press-2', process: 'presses', level: 'understand', source: 'coursework', article: 'presses',
    q: T('Чому для вирубування найчастіше беруть кривошипний прес, а не гідравлічний? Що дає сервопрес?',
      'Why is blanking usually done on a crank press rather than a hydraulic one? What does a servo press add?',
      'Warum schneidet man meist auf Kurbel- statt auf hydraulischen Pressen? Was bringt eine Servopresse?'),
    keys: [
      T('Кривошипний прес швидкий — висока продуктивність.', 'A crank press is fast — high output.', 'Die Kurbelpresse ist schnell — hohe Ausbringung.'),
      T('Він жорсткий, хід кінематично заданий, нижня мертва точка точна.', 'It is stiff, its stroke is kinematically fixed, bottom dead centre is accurate.', 'Sie ist steif, der Hub ist weggebunden, der untere Totpunkt genau.'),
      T('Гідравлічний прес повільний і погано витримує зворотний удар при прорізанні.', 'A hydraulic press is slow and copes poorly with snap-through shock.', 'Die hydraulische Presse ist langsam und verträgt den Schnittschlag schlecht.'),
      T('Сервопрес дозволяє сповільнити пуансон саме в момент різання: менше удару й шуму.', 'A servo press can slow the punch exactly at cutting: less shock and noise.', 'Die Servopresse kann den Stempel genau beim Schneiden verlangsamen: weniger Schlag und Lärm.')
    ] },
  { id: 'c-press-3', process: 'presses', level: 'analyse', source: 'defence', article: 'presses',
    q: T('Сумарне розрахункове зусилля трохи менше за номінал преса. Що ще треба перевірити, перш ніж сказати «прес підходить»?',
      'The calculated total force is slightly below the press rating. What else must be checked before saying the press is suitable?',
      'Die berechnete Gesamtkraft liegt knapp unter der Nennkraft. Was ist noch zu prüfen, bevor man sagt, die Presse passt?'),
    keys: [
      T('Запас за зусиллям 1,1–1,3.', 'A force margin of 1.1–1.3.', 'Eine Kraftreserve von 1,1–1,3.'),
      T('Чи все враховано: знімання (пружинний знімач навантажує прес), проштовхування, притискач.', 'Whether everything is included: stripping (a spring stripper loads the press), pushing-through, blank holder.', 'Ob alles erfasst ist: Abstreifen (federnder Abstreifer belastet die Presse), Durchdrücken, Niederhalter.'),
      T('Кривошипний прес дає номінал лише біля НМТ — для довгого ходу (витягування) зусилля менше.', 'A crank press gives its rating only near BDC — over a long stroke (deep drawing) less force is available.', 'Die Kurbelpresse liefert die Nennkraft nur nahe UT — bei langem Arbeitsweg (Tiefziehen) weniger.'),
      T('Робота за хід не має перевищувати енергії маховика.', 'Work per stroke must not exceed the flywheel energy.', 'Die Arbeit je Hub darf die Schwungradenergie nicht übersteigen.'),
      T('Закрита висота, хід і розміри столу мають підходити до штампа.', 'Shut height, stroke and bed size must fit the die.', 'Einbauhöhe, Hub und Tischgröße müssen zum Werkzeug passen.')
    ] },

  // ---------- загальні: дослідження і докази ----------
  { id: 'c-gen-1', process: 'general', level: 'analyse', source: 'defence', article: null,
    q: T('Ви кажете, що дослідили процес. Що саме ви змінювали і за яким показником порівнювали варіанти?',
      'You say you investigated the process. What exactly did you vary, and by which measure did you compare the variants?',
      'Sie sagen, Sie hätten den Prozess untersucht. Was genau haben Sie variiert, und nach welcher Kenngröße haben Sie verglichen?'),
    keys: [
      T('Один варійований параметр (радіус, подача, кут, температура) за незмінних інших.', 'One varied parameter (radius, bite, angle, temperature) with the others kept fixed.', 'Ein variierter Parameter (Radius, Bisslänge, Winkel, Temperatur), die übrigen konstant.'),
      T('Кількісний показник: потоншення, зусилля, деформація в осі, пошкоджуваність.', 'A quantitative measure: thinning, force, strain at the axis, damage.', 'Eine quantitative Kenngröße: Ausdünnung, Kraft, Umformgrad im Kern, Schädigung.'),
      T('Граничне значення показника і звідки воно взяте.', 'The limit value of the measure and where it comes from.', 'Der Grenzwert der Kenngröße und seine Quelle.'),
      T('Висновок одним реченням з числом: «щоб …, параметр має бути не меншим за …».', 'A one-sentence conclusion with a number: "to achieve …, the parameter must be at least …".', 'Ein Satz mit Zahl als Ergebnis: „damit …, muss der Parameter mindestens … betragen".')
    ] },
  { id: 'c-gen-2', process: 'general', level: 'analyse', source: 'defence', article: null,
    q: T('У висновку сказано, що дефекту не буде. За яким показником це встановлено і як ви перевірили, що розрахунку можна довіряти?',
      'The conclusion says the defect will not occur. By which measure was this established, and how did you check the calculation can be trusted?',
      'Im Fazit steht, der Fehler trete nicht auf. Nach welcher Kenngröße wurde das festgestellt, und wie haben Sie geprüft, dass die Rechnung vertrauenswürdig ist?'),
    keys: [
      T('Назвати конкретний дефект: розрив, тріщину на кромці, гофри, затиск.', 'Name the specific defect: tear, edge crack, wrinkle, lap.', 'Den konkreten Fehler benennen: Reißer, Randriss, Falte, Schmiedefalte.'),
      T('Критерій: допустиме потоншення, діаграма граничних деформацій (FLD) або критерій пошкоджуваності (Кокрофт–Латем).', 'The criterion: permissible thinning, the forming limit diagram (FLD) or a damage criterion (Cockcroft–Latham).', 'Das Kriterium: zulässige Ausdünnung, Grenzformänderungsdiagramm (FLD) oder Schädigungskriterium (Cockcroft–Latham).'),
      T('Граничне значення і джерело, звідки воно взяте.', 'The limit value and the source it comes from.', 'Den Grenzwert und seine Quelle.'),
      T('Незалежна перевірка: аналітична формула або експеримент; розбіжність до 10–15 % прийнятна.', 'An independent check: an analytical formula or an experiment; up to 10–15 % deviation is acceptable.', 'Eine unabhängige Prüfung: analytische Formel oder Versuch; bis 10–15 % Abweichung sind akzeptabel.'),
      T('Підібраний під модель коефіцієнт — не перевірка.', 'A coefficient fitted to the model is not a check.', 'Ein an das Modell angepasster Koeffizient ist keine Prüfung.')
    ] },
  { id: 'c-gen-3', process: 'general', level: 'apply', source: 'coursework', article: 'sheet',
    q: T('Як рахують коефіцієнт використання металу при вирубуванні зі смуги і як його підвищити?',
      'How is material utilisation calculated when blanking from strip, and how can it be improved?',
      'Wie berechnet man die Werkstoffausnutzung beim Ausschneiden aus dem Streifen, und wie lässt sie sich verbessern?'),
    keys: [
      T('η = n·F_деталі / (B·t): площа деталей до площі смуги на один крок.', 'η = n·A_part / (B·t): area of the parts over the strip area per pitch.', 'η = n·A_Teil / (B·t): Teilefläche durch Streifenfläche je Vorschub.'),
      T('Отвори і перемички — теж відхід; отвір треба відняти від площі деталі.', 'Holes and webs are scrap too; the hole must be subtracted from the part area.', 'Löcher und Stege sind ebenfalls Abfall; das Loch ist von der Teilfläche abzuziehen.'),
      T('Перемички порядку товщини листа: їх не можна робити довільно вузькими.', 'Webs are of the order of the sheet thickness and cannot be made arbitrarily narrow.', 'Stege liegen in der Größenordnung der Blechdicke und können nicht beliebig schmal sein.'),
      T('Підвищують багаторядним (шаховим) розкроєм і сумісним розкроєм різних деталей.', 'Utilisation rises with multi-row (staggered) nesting and combined nesting of different parts.', 'Die Ausnutzung steigt durch mehrreihige (versetzte) Schachtelung und gemeinsames Schachteln verschiedener Teile.'),
      T('Видру з отворів можна пустити на дрібніші деталі.', 'Slugs from the holes can be used for smaller parts.', 'Lochbutzen lassen sich für kleinere Teile nutzen.')
    ] }
];
