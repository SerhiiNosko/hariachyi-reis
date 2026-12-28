// Пояснення в цеху: короткий факт у мить, коли його видно. Тексти, схеми й правило показу – без DOM, тож таблицю NOTES бере й альбом («Конспект»).
// Рядки кожної операції стоять за чергою показу: спершу найпомітніше. Українські тексти перевірено: docs/review/plant_notes.md і plant_notes_profile.md.
const N = (id, title, text, scheme = null) => { const t = a => ({ uk: a[0], en: a[1], de: a[2] }); return { id, op: id.split('.')[0], title: t(title), text: t(text), scheme }; };

export const NOTES = [
  N('heat.colour', ['Колір замість термометра', 'Colour instead of a thermometer', 'Farbe statt Thermometer'],
    ['Що гарячіший метал, то яскравіше він світиться й то ближчий його колір до жовтого. Досвідчений коваль так помиляється лише на кілька десятків градусів.',
      'The hotter the metal, the brighter it glows and the closer its colour gets to yellow. An experienced smith is only a few tens of degrees off.',
      'Je heißer das Metall, desto heller glüht es und desto näher kommt die Farbe dem Gelb. Ein erfahrener Schmied irrt sich nur um einige zehn Grad.']),
  N('heat.scale', ['Темні латки – окалина', 'Dark patches are scale', 'Dunkle Flecken sind Zunder'],
    ['Кисень у печі сполучається із залізом. За один нагрів так втрачають 2–3 % металу, тому заготовку беруть трохи важчою.',
      'Oxygen in the furnace combines with iron. One heat costs 2–3 % of the metal, so the billet is cut slightly heavier.',
      'Sauerstoff im Ofen verbindet sich mit dem Eisen. Eine Wärme kostet 2–3 % des Metalls, darum wählt man das Rohteil etwas schwerer.']),
  N('heat.radiation', ['Піч гріє випромінюванням', 'The furnace heats by radiation', 'Der Ofen heizt durch Strahlung'],
    ['Вище 1000 °C тепло йде переважно від розжарених стін і склепіння. Тому між заготовками лишають проміжки: затулений бік прогрівається повільніше.',
      'Above 1000 °C most heat comes from the glowing walls and roof. That is why billets are spaced apart: a shaded side heats more slowly.',
      'Über 1000 °C kommt die Wärme vor allem von den glühenden Wänden und der Decke. Darum lässt man Abstand: Eine verdeckte Seite wird langsamer warm.']),

  N('hammer.scale', ['Чому окалина злетіла', 'Why the scale flew off', 'Warum der Zunder abspringt'],
    ['Окалина крихка, а гарячий метал пластичний. Від удару він розтікається, а кірка розтягнутися не може: тріскає й відлітає пластинами.',
      'Scale is brittle, hot metal is ductile. Under the blow the metal spreads, but the crust cannot stretch: it cracks and flies off in flakes.',
      'Zunder ist spröde, heißes Metall ist plastisch. Beim Schlag breitet es sich aus, die Kruste kann sich nicht dehnen: Sie reißt und springt in Plättchen ab.']),
  N('hammer.barrel', ['Чому виходить бочка', 'Why it turns into a barrel', 'Warum es ausbaucht'],
    ['Біля бойків метал стримують тертя й охолоджені торці, а посередині він тече вільніше. Тому боки випинаються.',
      'Near the dies the metal is held back by friction and by its chilled end faces; in the middle it flows more freely. So the sides bulge.',
      'An den Sätteln bremsen Reibung und abgekühlte Stirnflächen das Metall, in der Mitte fließt es freier. Darum wölben sich die Seiten.'], 'barrel'),
  N('hammer.volume', ['Об\'єм не змінився', 'The volume has not changed', 'Das Volumen bleibt gleich'],
    ['Висота стала вдвічі меншою, а діаметр у 1,4 раза більшим. Метал не стискається, а перетікає вбік: добуток площі на висоту сталий.',
      'The height has halved and the diameter has grown 1.4 times. Metal does not compress, it flows sideways: area times height stays constant.',
      'Die Höhe hat sich halbiert, der Durchmesser ist 1,4-mal so groß. Metall lässt sich nicht verdichten, es fließt zur Seite: Fläche mal Höhe bleibt konstant.'], 'volume'),
  N('hammer.dark', ['Біля бойка метал темніє', 'Metal darkens at the die', 'Am Sattel wird es dunkler'],
    ['Бойки набагато холодніші за поковку, тому відбирають тепло швидше, ніж повітря. Що нижча поковка, то більша частка металу лежить біля них і то швидше вона холоне.',
      'The dies are far colder than the forging, so they draw heat faster than air does. The lower the forging, the more of its metal lies next to them and the faster it cools.',
      'Die Sättel sind viel kälter als das Schmiedestück und entziehen ihm schneller Wärme als die Luft. Je flacher es ist, desto mehr Metall liegt an ihnen und desto schneller kühlt es ab.']),

  N('die.flash', ['Облой – не просто відхід', 'Flash is not just waste', 'Grat ist nicht nur Abfall'],
    ['Тонкий облой швидко холоне й гальмує витікання. Тиск у рівчаку росте, тому метал заповнює кути, а не тікає назовні.',
      'Thin flash cools quickly and restrains the outflow. Pressure in the die rises, so the metal fills the corners instead of escaping.',
      'Der dünne Grat kühlt schnell ab und bremst das Ausfließen. Der Druck in der Gravur steigt, und das Metall füllt die Ecken, statt zu entweichen.']),
  N('die.force', ['Зусилля різко зросло', 'The force shot up', 'Die Kraft steigt steil an'],
    ['Рівчак майже заповнено, і вихід лишився один: вузький місток облою. Щоб загнати метал у кути, тиск має бути набагато більшим.',
      'The die is almost full and only one way out is left: the narrow flash land. Forcing metal into the corners takes a far higher pressure.',
      'Die Gravur ist fast voll, und es bleibt nur ein Ausweg: der enge Gratspalt. Um das Metall in die Ecken zu drücken, braucht es weit mehr Druck.']),
  N('die.fibre', ['Волокна йдуть за формою', 'Grain follows the shape', 'Fasern folgen der Form'],
    ['Волокна прокату не перерізані, а вигнуті вздовж контуру поковки. Тому вона краще витримує удари й змінні навантаження, ніж деталь, виточена з прутка.',
      'The fibres of the rolled bar are not cut but bent along the forging contour. So it withstands impact and alternating loads better than a part turned from bar.',
      'Die Walzfasern sind nicht zerschnitten, sondern folgen der Kontur. Darum verträgt das Schmiedestück Stöße und Wechsellasten besser als ein Drehteil aus Stangenmaterial.'], 'fibre'),
  N('die.draft', ['Навіщо похилі стінки', 'Why the walls are sloped', 'Wozu schräge Wände'],
    ['Це штампувальні нахили: без них поковка застрягла б у рівчаку. Внутрішні зазвичай більші, бо метал, холонучи, обтискає виступи штампа.',
      'These are draft angles: without them the forging would stick in the die. Inner ones are usually larger, because cooling metal shrinks onto the die bosses.',
      'Das sind Gesenkschrägen: Ohne sie bliebe das Schmiedestück stecken. Innen sind sie meist größer, denn das Metall schrumpft beim Abkühlen auf die Zapfen im Gesenk.']),

  N('quench.flash', ['Горить пара, не олива', 'Vapour burns, not the oil', 'Dampf brennt, nicht Öl'],
    ['Біля розжареної поверхні олива випаровується, і пара спалахує на повітрі. У глибині бака кисню немає, тому деталь занурюють швидко й повністю.',
      'At the glowing surface the oil evaporates and its vapour ignites in air. Deep in the tank there is no oxygen, so the part is immersed quickly and completely.',
      'An der glühenden Oberfläche verdampft das Öl, der Dampf entzündet sich an der Luft. Tief im Bad fehlt Sauerstoff, darum taucht man das Teil schnell und ganz ein.']),
  N('quench.steam', ['Пара заважає охолодженню', 'Steam slows the cooling', 'Dampf bremst die Abkühlung'],
    ['Спершу деталь огортає парова плівка, а пара погано проводить тепло. Щоб зірвати плівку, деталь у баку рухають.',
      'At first a film of steam wraps the part, and steam conducts heat poorly. The part is moved about in the tank to break the film.',
      'Zuerst umhüllt ein Dampffilm das Teil, und Dampf leitet Wärme schlecht. Damit der Film abreißt, bewegt man das Teil im Bad.']),
  N('quench.air', ['Це вже нормалізація', 'This is normalising', 'Das ist schon Normalglühen'],
    ['На повітрі аустеніт встигає перетворитися на ферит і перліт. Структура виходить дрібна й рівномірна, але без мартенситу сталь м\'якша.',
      'In air the austenite has time to turn into ferrite and pearlite. The structure is fine and even, but without martensite the steel is softer.',
      'An der Luft kann sich Austenit in Ferrit und Perlit umwandeln. Das Gefüge wird fein und gleichmäßig, doch ohne Martensit bleibt der Stahl weicher.']),
  N('quench.martensite', ['Народжується мартенсит', 'Martensite is forming', 'Martensit entsteht'],
    ['Вуглець не встиг вийти з ґратки заліза й розпирає її. Тому мартенсит твердий і крихкий, а об\'єм деталі трохи зростає.',
      'Carbon had no time to leave the iron lattice and distorts it. So martensite is hard and brittle, and the part grows slightly in volume.',
      'Der Kohlenstoff konnte das Eisengitter nicht verlassen und verspannt es. Darum ist Martensit hart und spröde, und das Volumen nimmt etwas zu.'], 'lattice'),
  N('quench.gap', ['Поверхня холоне першою', 'The surface cools first', 'Die Oberfläche kühlt zuerst'],
    ['Осердя ще гаряче, а поверхня вже стискається, і в металі виникають напруження. Що різкіше охолодження, то вищий ризик тріщин.',
      'The core is still hot while the surface already contracts, and stresses build up. The harsher the cooling, the higher the risk of cracks.',
      'Der Kern ist noch heiß, die Oberfläche zieht sich schon zusammen, und es entstehen Spannungen. Je schroffer die Abkühlung, desto größer die Rissgefahr.']),

  N('temper.film', ['Звідки цей колір', 'Where this colour comes from', 'Woher diese Farbe kommt'],
    ['На шліфованій грані наросла прозора оксидна плівка. Світло відбивається від обох її поверхонь, а товщина визначає колір: від солом\'яного до синього.',
      'A transparent oxide film has grown on the ground face. Light reflects from both of its surfaces, and the thickness sets the colour: from straw to blue.',
      'Auf der geschliffenen Fläche ist ein durchsichtiger Oxidfilm gewachsen. Licht wird an beiden Grenzflächen reflektiert, die Dicke bestimmt die Farbe: von Strohgelb bis Blau.'], 'film'),
  N('temper.grey', ['Колір більше не підкаже', 'Colour no longer helps', 'Die Farbe hilft nicht mehr'],
    ['Вище 330 °C плівка вже товста й сіра. Температуру тут знають лише за термопарою, а результат перевіряють твердоміром.',
      'Above 330 °C the film is already thick and grey. Here only a thermocouple tells the temperature, and a hardness tester checks the result.',
      'Über 330 °C ist der Film schon dick und grau. Die Temperatur zeigt hier nur das Thermoelement, das Ergebnis prüft man mit dem Härteprüfer.']),
  N('temper.carbide', ['Вуглець виходить із мартенситу', 'Carbon leaves the martensite', 'Kohlenstoff verlässt den Martensit'],
    ['Під час витримки він збирається в дрібні карбіди, і ґратка заліза розслаблюється. Твердість падає, зате зростає в\'язкість.',
      'During the hold it gathers into fine carbides and the iron lattice relaxes. Hardness drops, but toughness grows.',
      'Beim Halten sammelt er sich in feinen Karbiden, und das Eisengitter entspannt sich. Die Härte sinkt, dafür steigt die Zähigkeit.'], 'carbides'),
  N('temper.now', ['Відпуск не відкладають', 'Tempering cannot wait', 'Anlassen duldet keinen Aufschub'],
    ['Після гартування в деталі лишаються великі напруження. Вона може тріснути, навіть просто лежачи на стелажі.',
      'High stresses remain in the part after quenching. It can crack even while just lying on the rack.',
      'Nach dem Härten bleiben hohe Spannungen im Teil. Es kann reißen, selbst wenn es nur im Regal liegt.']),

  N('inspect.depth', ['Міряємо глибину відбитка', 'We measure indentation depth', 'Gemessen wird die Eindringtiefe'],
    ['Алмазний конус вдавлюють завжди з однаковим зусиллям, 1,47 кН. Що твердіший метал, то мілкіший відбиток і то більше число HRC.',
      'The diamond cone is always pressed in with the same force, 1.47 kN. The harder the metal, the shallower the print and the higher the HRC number.',
      'Der Diamantkegel wird immer mit derselben Kraft eingedrückt, 1,47 kN. Je härter das Metall, desto flacher der Eindruck und desto höher der HRC-Wert.'], 'depth'),
  N('inspect.scatter', ['Три уколи, різні числа', 'Three prints, different numbers', 'Drei Eindrücke, drei Werte'],
    ['Сталь неоднорідна, і прилад має похибку. Тому рішення приймають за середнім, а не за найкращим показом.',
      'Steel is not uniform and the tester has an error. So the decision is based on the mean, not on the best reading.',
      'Stahl ist nicht ganz gleichmäßig, und das Gerät hat eine Messabweichung. Darum entscheidet der Mittelwert, nicht der beste Wert.']),

  // ---------- цех профілів ----------
  N('strip.cold', ['Гнуть без нагріву', 'Formed without heating', 'Biegen ohne Erwärmen'],
    ['Тонку штабу гнуть холодною: окалини немає, розміри точні. Гарячий профіль, остигаючи, зменшився б і міг би покоробитися.',
      'Thin strip is formed cold: no scale and accurate dimensions. A hot section would shrink as it cooled and could warp.',
      'Dünnes Band wird kalt gebogen: kein Zunder, genaue Maße. Ein warmes Profil würde beim Abkühlen schrumpfen und könnte sich verziehen.']),
  N('strip.neutral', ['Шар сталої довжини', 'A layer of constant length', 'Eine Faser bleibt gleich lang'],
    ['У згині метал зовні розтягується, а зсередини стискається. Між ними лежить нейтральний шар, довжина якого не змінюється: за ним і рахують ширину штаби.',
      'In a bend the outside stretches and the inside is compressed. Between them lies the neutral layer, whose length does not change: the strip width is calculated from it.',
      'In der Biegung wird die Außenseite gestreckt, die Innenseite gestaucht. Dazwischen liegt die neutrale Faser, deren Länge gleich bleibt: Nach ihr berechnet man die Bandbreite.'], 'neutral'),
  N('stands.flower', ['Чому це «квітка»', 'Why it is a “flower”', 'Warum das „Blume“ heißt'],
    ['Кожен контур – форма штаби після своєї кліті. Складені разом, вони схожі на пелюстки, тому технологи кажуть «квітка профілю».',
      'Each outline is the shape of the strip after one stand. Put together they look like petals, so engineers call it the flower pattern.',
      'Jeder Umriss zeigt das Band nach einem Gerüst. Übereinandergelegt sehen sie aus wie Blütenblätter, darum spricht man von der Profilblume.']),
  N('stands.path', ['Кромка йде довшим шляхом', 'The edge travels further', 'Die Kante hat den längeren Weg'],
    ['Стінка рухається рівно, а кромка ще й піднімається. Якщо підняти її надто круто, вона розтягнеться назавжди й піде хвилею.',
      'The web runs level while the edge also climbs. If it climbs too steeply, it stretches for good and turns wavy.',
      'Der Steg läuft gerade, die Kante steigt zusätzlich an. Steigt sie zu steil, wird sie bleibend gestreckt und wellig.'], 'path'),
  N('thread.friction', ['Штабу тягне тертя', 'Friction pulls the strip', 'Reibung zieht das Band'],
    ['Валки обертаються й самі затягують штабу, штовхати її не треба. Так само вони затягнуть і рукавицю, тому огородження закрите.',
      'The rolls turn and draw the strip in by themselves, nobody has to push it. They would pull in a glove just as easily, so the guard is closed.',
      'Die Walzen drehen sich und ziehen das Band selbst ein, niemand muss schieben. Einen Handschuh ziehen sie genauso ein, darum ist die Schutzhaube zu.']),
  N('thread.slip', ['Валок трохи проковзує', 'The roll slips a little', 'Die Walze gleitet etwas'],
    ['Діаметр валка по ширині різний, тож і швидкість його поверхні різна. Десь він проковзує, тому в справжньому цеху валки й згин поливають емульсією.',
      'The roll diameter varies across its width, and so does its surface speed. Somewhere it slips, so in a real shop the rolls and the bend are flooded with emulsion.',
      'Der Walzendurchmesser ist über die Breite verschieden, also auch die Umfangsgeschwindigkeit. Irgendwo gleitet die Walze, darum werden Walzen und Biegung in der Praxis mit Emulsion geschmiert.']),
  N('trial.springback', ['Деталь пружинить', 'The part springs back', 'Das Teil federt zurück'],
    ['У валках полиці були зведені тісніше, а на столі розійшлися приблизно на півтора градуса. Пружна деформація зникла, пластична лишилася.',
      'In the rolls the flanges were held closer together; on the table they opened by about one and a half degrees. The elastic strain is gone, the plastic strain remains.',
      'In den Walzen standen die Schenkel enger, auf dem Tisch sind sie um etwa anderthalb Grad aufgegangen. Die elastische Verformung ist weg, die plastische bleibt.'], 'spring'),
  N('trial.corner', ['Згин став твердішим', 'The bend got harder', 'Die Biegung ist härter geworden'],
    ['Під час гнуття метал у згині зміцнився. Він тепер твердіший за рівну стінку, але менш пластичний, тож розгинати й гнути його вдруге ризиковано.',
      'Forming strengthened the metal in the bend. It is now harder than the flat web but less ductile, so unbending it and bending it again is risky.',
      'Beim Biegen hat sich das Metall dort verfestigt. Es ist jetzt härter als der ebene Steg, aber weniger dehnbar: Aufbiegen und erneutes Biegen ist riskant.']),
  N('batch.length', ['П\'ять кілометрів профілю', 'Five kilometres of section', 'Fünf Kilometer Profil'],
    ['Дві тисячі стійок по 2,5 м – це 5 км профілю. Налагодити валки довго, зате далі лінія йде сама: спосіб вигідний для великих партій.',
      'Two thousand posts of 2.5 m make 5 km of section. Setting up the rolls takes long, but then the line runs by itself: the process pays off in large batches.',
      'Zweitausend Pfosten zu 2,5 m ergeben 5 km Profil. Das Einrichten der Walzen dauert, danach läuft die Linie von selbst: Das Verfahren lohnt sich bei großen Serien.']),
  N('batch.cut', ['Ріжуть уже готовий профіль', 'Cut after forming', 'Erst formen, dann schneiden'],
    ['Поки штаба ціла, кожна кліть веде її рівно. Короткі заготовки довелося б заводити у валки по одній.',
      'While the strip is in one piece, every stand guides it straight. Short blanks would have to be fed into the rolls one by one.',
      'Solange das Band ganz ist, führt es jedes Gerüst gerade. Kurze Zuschnitte müsste man einzeln in die Walzen einführen.'])
];
const BY = new Map(NOTES.map(n => [n.id, n]));
export const noteOf = id => BY.get(id) ?? null;

// ---------- схеми: 300 × 84, колір ліній – від тексту, акцент – --note-hot ----------
const HOT = 'var(--note-hot,#c4501a)', ln = (d, o = '') => `<path d="${d}" ${o}/>`, hot = `stroke="${HOT}"`, tx = (x, y, s, o = '') => `<text x="${x}" y="${y}" ${o}>${s}</text>`, dot = (x, y, r, o = 'fill="currentColor" stroke="none"') => `<circle cx="${x}" cy="${y}" r="${r}" ${o}/>`;
const arrow = (x0, y, x1, o = hot) => { const s = Math.sign(x1 - x0) * 5; return ln(`M${x0} ${y}H${x1}M${x1 - s} ${y - 3.5}L${x1} ${y}L${x1 - s} ${y + 3.5}`, o); };
const hatch = (x, y, w, h) => { let d = ''; for (let i = 0; i <= w; i += 9) d += `M${x + i} ${y + h}l${h} ${-h}`; return ln(d, 'stroke-width="1" opacity=".5"'); };
const cylinder = (x, y, d, h) => { const r = d / 2, e = d * 0.13; return ln(`M${x - r} ${y - h}V${y}A${r} ${e} 0 0 0 ${x + r} ${y}V${y - h}`) + `<ellipse cx="${x}" cy="${y - h}" rx="${r}" ry="${e}"/>`; };
const NEEDLES = 'M8 50L44 14M20 58L70 20M6 22L52 52M40 60L92 30M58 8L94 46M30 8L62 60M74 60L96 12';
const cone = (x, d) => { const w = d * 1.732, Y = 40; return ln(`M${x - 62} ${Y}H${x - w}L${x} ${Y + d}L${x + w} ${Y}H${x + 62}`) + hatch(x - 62, 74, 116, 6) + ln(`M${x - w} ${Y - 1}L${x} ${Y + d - 1}L${x + w} ${Y - 1}`, hot); };
const SCHEMES = {
  barrel: () => ln('M66 12H234M66 72H234', 'stroke-width="4"') + ln('M112 14Q88 42 112 70H188Q212 42 188 14Z') + arrow(176, 21, 190) + arrow(176, 63, 190) + arrow(160, 42, 222) + arrow(124, 21, 110) + arrow(124, 63, 110) + arrow(140, 42, 78),
  volume: c => cylinder(92, 70, 38, 56) + arrow(132, 44, 164) + cylinder(212, 70, 53.7, 28) + tx(62, 46, 'h', 'text-anchor="end"') + tx(178, 60, 'h/2', 'text-anchor="end"') + tx(92, 48, '⌀d', 'text-anchor="middle"') + tx(212, 62, `⌀1${c}4d`, 'text-anchor="middle"'),
  fibre: () => ln('M48 70Q40 70 40 62V48Q40 40 48 40L112 38Q123 36 127 22Q129 13 138 13H162Q171 13 173 22Q177 36 188 38L252 40Q260 40 260 48V62Q260 70 252 70Z') + ln('M46 64H254M46 58C112 58 128 55 140 49Q150 45 160 49C172 55 188 58 254 58M46 52C112 52 126 46 137 35Q150 26 163 35C174 46 188 52 254 52M46 46C110 46 124 40 133 27Q150 13 167 27C176 40 190 46 254 46', hot + ' stroke-width="1.4"'),
  lattice: () => { const cell = (x, y, w, h) => ln(`M${x} ${y}h${w}v${h}h${-w}Z`) + [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]].map(([a, b]) => dot(x + a * w, y + b * h, 5)).join(''); return cell(62, 21, 42, 42) + arrow(130, 42, 166) + cell(196, 12, 42, 60) + dot(196, 42, 4, `fill="${HOT}" stroke="none"`) + dot(238, 42, 4, `fill="${HOT}" stroke="none"`) + tx(252, 46, 'C', `fill="${HOT}"`) + tx(48, 46, 'Fe', 'text-anchor="end"'); },
  carbides: () => { const dots = [[22, 34], [36, 24], [46, 44], [58, 30], [70, 48], [80, 26], [30, 52], [66, 14], [88, 40], [14, 16]].map(([x, y]) => dot(x, y, 2.6, `fill="${HOT}" stroke="none"`)).join(''), box = '<rect width="102" height="66" rx="3"/>'; return `<g transform="translate(24 9)">${box}${ln(NEEDLES)}</g>${arrow(136, 42, 166)}<g transform="translate(176 9)">${box}${ln(NEEDLES, 'opacity=".35"')}${dots}</g>`; },
  film: () => `<rect x="50" y="48" width="200" height="10" fill="${HOT}" fill-opacity=".28" stroke="none"/>` + ln('M50 58H250') + ln('M50 48H250', 'stroke-width="1.2"') + hatch(50, 58, 188, 12) + ln('M92 10L130 48M130 48L168 10M130 48L136 58L142 48L180 10', hot) + ln('M161 10H168V17M173 10H180V17', hot),
  neutral: () => ln('M58 72H150A56 56 0 0 0 206 16V8M58 46H150A30 30 0 0 0 180 16V8M58 72V46') + ln('M58 59H150A43 43 0 0 0 193 16V8', hot + ' stroke-dasharray="7 5"') + tx(200, 68, '+', 'text-anchor="middle"') + tx(150, 34, '−', 'text-anchor="middle"'),
  path: () => ln('M62 6V78M120 6V78M178 6V78M236 6V78', 'stroke-width="1" opacity=".45" stroke-dasharray="4 4"') + ln('M40 72H258') + ln('M40 68H62L120 50L178 32L236 14H258', hot),
  spring: () => ln('M114 12L108 60Q108 70 118 70H182Q192 70 192 60L186 12', hot + ' stroke-dasharray="6 5"') + ln('M94 12L104 62Q106 73 117 73H183Q194 73 196 62L206 12') + arrow(112, 20, 98) + arrow(188, 20, 202),
  depth: () => cone(82, 14) + cone(218, 24.5) + tx(82, 22, '60 HRC', 'text-anchor="middle"') + tx(218, 22, '30 HRC', 'text-anchor="middle"')
};
/** Схема факту як рядок SVG ('' – схеми немає). lang – лише для десяткової коми */
export function noteScheme(note, lang = 'uk') {
  const f = SCHEMES[note?.scheme]; return f ? `<svg viewBox="0 0 300 84" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${f(lang === 'en' ? '.' : ',')}</svg>` : '';
}

/**
 * Правило показу: за операцію – щонайбільше один факт, той самий факт удруге не показуємо.
 * plan(op, ids) – що можливе за вибраного режиму, за чергою; at(id, delay) – мить настала; skip(id) – цього разу вже не настане.
 */
export function createNotes({ show, bus = null }) {
  let on = true, seen = new Set(), used = new Set(), wait = [], op = null, soon = null;
  return {
    /** fresh – нове замовлення: кожна операція знову може дати один факт. seen – уже показані (зі збереження); без нього пам'ятаємо, лише поки відкрита сторінка */
    start({ notes = true, seen: list, fresh = false } = {}) { on = notes !== false; if (Array.isArray(list)) seen = new Set(list); if (fresh) used = new Set(); wait = []; soon = null; },
    set on(v) { on = !!v; if (!on) { wait = []; soon = null; } }, get on() { return on; }, get seen() { return [...seen]; },
    plan(o, ids = NOTES.filter(n => n.op === o).map(n => n.id)) { op = o; wait = !on || used.has(o) ? [] : ids.filter(id => BY.has(id) && !seen.has(id)); },
    skip(id) { wait = wait.filter(q => q !== id); },
    at(id, delay = 0.35) { if (wait[0] !== id) return false; wait = []; used.add(op); soon = { id, left: delay }; return true; },
    tick(dt) { if (!soon || (soon.left -= dt) > 0) return; const n = BY.get(soon.id); soon = null; seen.add(n.id); show(n); bus?.emit('note:seen', { id: n.id }); }
  };
}
