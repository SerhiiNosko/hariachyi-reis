// Усі об'єкти карти: куди їздити й що це. Новий об'єкт = рядок тут; двір для нього дає світ (world.sites з тим самим id).
import { READY, OWN_SITE } from './growth.js';
const X = (uk, en, de) => ({ uk, en, de });
export const KINDS = {
  metalbase: X('Метал', 'Metal stock', 'Stahllager'), forge: X('Кузня', 'Forge', 'Schmiede'), plant: X('Цех', 'Shop', 'Werk'),
  university: X('Знання', 'Knowledge', 'Wissen'), customer: X('Замовник', 'Customer', 'Kunde'), cinema: X('Фільми', 'Films', 'Filme')
};
export const REGIONS = {
  east: X('Слобожанщина й Подніпров\'я', 'Sloboda Ukraine and the Dnipro', 'Sloboda-Ukraine und Dniproland'),
  kremenchuk: X('Кременчук і Світловодськ', 'Kremenchuk and Svitlovodsk', 'Krementschuk und Switlowodsk'),
  kyiv: X('Київ', 'Kyiv', 'Kyjiw'),
  west: X('Галичина й Карпати', 'Galicia and the Carpathians', 'Galizien und Karpaten'),
  south: X('Одеса й море', 'Odesa and the sea', 'Odessa und das Meer')
};
/** Дороги регіону: кільце міст; links – переїзди між регіонами */
export const RINGS = { east: ['dnipro', 'kharkiv', 'poltava'], kremenchuk: ['kremenchuk', 'svitlovodsk'], kyiv: ['kyiv'], west: ['lviv', 'frankivsk', 'yaremche'], south: ['odesa'] };
export const LINKS = [['poltava', 'kremenchuk'], ['poltava', 'kyiv'], ['kyiv', 'lviv'], ['kyiv', 'odesa']];
/** course – без цього курсу виробництво закрите; about – одне-два речення для картки на карті */
export const OBJECTS = [
  { id: 'dnipro_metal', city: 'dnipro', region: 'east', kind: 'metalbase', name: X('Металобаза', 'Metal depot', 'Stahllager'),
    about: X('Склад круглого прокату зі сталей 45, 40Х і 65Г. Звідси починається кожне замовлення: беремо прутки й веземо до кузні.', 'Round bar in C45, 41Cr4 and 65Mn steels. Every job starts here: load the bars and take them to the forge.', 'Rundstahl aus C45, 41Cr4 und 65Mn. Hier beginnt jeder Auftrag: Stäbe laden und zur Schmiede bringen.') },
  { id: 'dnipro_rolling', city: 'dnipro', region: 'east', kind: 'plant', op: 'roll', course: 'roll', name: X('Прокатний цех', 'Rolling mill', 'Walzwerk'),
    about: X('Валки обтискають метал, і товста заготовка стає листом або штабою.', 'Rolls squeeze the metal, and a thick slab becomes sheet or strip.', 'Walzen drücken das Metall zusammen, aus der dicken Bramme wird Blech oder Band.') },
  { id: 'kharkiv_forge', city: 'kharkiv', region: 'east', kind: 'forge', name: X('Кузня', 'Forge', 'Schmiede'),
    about: X('Піч, молот, штампувальний прес, гартівні баки й твердомір. Тут пруток стає готовою поковкою, а режим підбираєш ти.', 'A furnace, a hammer, a forging press, quench tanks and a hardness tester. Bar becomes a finished forging here, and you set the regime.', 'Ofen, Hammer, Schmiedepresse, Härtebäder und Härteprüfer. Hier wird aus dem Stab ein fertiges Schmiedestück, und du legst die Parameter fest.') },
  { id: 'khpi_kmit', city: 'kharkiv', region: 'east', kind: 'university', name: X('ХПІ, кафедра обробки тиском', 'KhPI, metal forming department', 'ChPI, Lehrstuhl für Umformtechnik'),
    about: X('Коротка лекція, дослід у лабораторії й три запитання. Складений курс відкриває нове виробництво на карті.', 'A short lecture, a lab test and three questions. Passing a course opens a new shop on the map.', 'Kurze Vorlesung, ein Laborversuch und drei Fragen. Ein bestandener Kurs öffnet einen neuen Betrieb auf der Karte.') },
  { id: 'kharkiv_cinema', city: 'kharkiv', region: 'east', kind: 'cinema', name: X('Кінотеатр', 'Cinema', 'Kino'),
    about: X('Короткі фільми про обробку металів тиском. Афіша щодня інша, улюблене можна зберегти.', 'Short films about metal forming. A new programme every day, and you can keep your favourites.', 'Kurze Filme über Umformtechnik. Jeden Tag ein neues Programm, Lieblingsfilme kannst du dir merken.') },
  { id: 'kharkiv_wire', city: 'kharkiv', region: 'east', kind: 'plant', op: 'draw', course: 'draw', name: X('Волочильна дільниця', 'Wire-drawing shop', 'Drahtzieherei'),
    about: X('Дріт протягують крізь волоки. Після кожної він тонший, довший і міцніший.', 'Wire is pulled through dies. After each one it is thinner, longer and stronger.', 'Draht wird durch Ziehsteine gezogen. Nach jedem ist er dünner, länger und fester.') },
  { id: 'poltava_agro', city: 'poltava', region: 'east', kind: 'customer', name: X('Завод сільгосптехніки', 'Farm machinery works', 'Landmaschinenwerk'),
    about: X('Замовник поковок для сільгосптехніки. Тут здаєш партію, проходиш приймання й отримуєш оплату.', 'The customer for farm machinery forgings. Hand over the batch here, pass inspection and get paid.', 'Der Kunde für Landmaschinen-Schmiedeteile. Hier übergibst du das Los, es wird geprüft und bezahlt.') },
  { id: 'poltava_profile', city: 'poltava', region: 'east', kind: 'plant', op: 'profile', course: 'profile', name: X('Цех гнутих профілів', 'Roll-forming shop', 'Profilierwerk'),
    about: X('Валки кліть за кліттю згинають холодну штабу. Виходять стояки, напрямні й дорожні відбійники.', 'Stand after stand, rolls bend cold strip into posts, channels and road guardrails.', 'Gerüst für Gerüst biegen Rollen kaltes Band zu Pfosten, Schienen und Leitplanken.') },
  { id: 'kremenchuk_mecha', city: 'kremenchuk', region: 'kremenchuk', kind: 'plant', op: 'line', name: X('Цех мехатроніки', 'Mechatronics shop', 'Mechatronik-Werkstatt'),
    about: X('Гаряча лінія, що працює сама: індуктор гріє заготовку, робот переносить її під прес, конвеєр забирає готову.', 'A hot line that runs itself: an inductor heats the blank, a robot moves it under the press, a conveyor takes the forging away.', 'Eine Warmlinie, die von selbst läuft: Der Induktor erwärmt den Rohling, ein Roboter legt ihn unter die Presse, das Förderband holt ihn ab.') },
  { id: 'svitlovodsk_boats', city: 'svitlovodsk', region: 'kremenchuk', kind: 'customer', name: X('Човнова майстерня', 'Boat workshop', 'Bootswerkstatt'),
    about: X('Дерев\'яні човни й шлюпки для прогулянок «морем». Сюди возитимеш швелери для пірса й деталі лебідок.', 'Wooden boats for trips on the "sea". You will bring channels for the pier and winch parts.', 'Holzboote für Fahrten auf dem „Meer“. Hierher bringst du U-Profile für den Steg und Windenteile.') },
  { id: 'kyiv_alu', city: 'kyiv', region: 'kyiv', kind: 'plant', op: 'extrude', course: 'extrude', name: X('Цех алюмінієвих профілів', 'Aluminium extrusion shop', 'Aluminium-Strangpresswerk'),
    about: X('Нагріту алюмінієву заготовку продавлюють крізь матрицю. Виходить довгий профіль складного перерізу.', 'A hot aluminium billet is pushed through a die and comes out as a long profile of complex section.', 'Ein heißer Aluminiumbolzen wird durch eine Matrize gepresst. Heraus kommt ein langes Profil mit komplexem Querschnitt.') },
  { id: 'kyiv_bridge', city: 'kyiv', region: 'kyiv', kind: 'customer', name: X('Мостова майстерня', 'Bridge workshop', 'Brückenbauwerkstatt'),
    about: X('Тут із товстого листа зварюють балки для мостів. Сюди возитимеш прокат і поковки.', 'Bridge girders are welded from thick plate here. You will bring rolled steel and forgings.', 'Hier werden Brückenträger aus Grobblech geschweißt. Hierher bringst du Walzstahl und Schmiedeteile.') },
  { id: 'odesa_tram', city: 'odesa', region: 'south', kind: 'customer', name: X('Трамвайне депо', 'Tram depot', 'Straßenbahndepot'),
    about: X('Трамваї тут ходять до самого моря. Сюди возитимеш поковки для ремонту вагонів.', 'The trams here run all the way to the sea. You will bring forgings for car repairs.', 'Die Straßenbahnen fahren hier bis ans Meer. Hierher bringst du Schmiedeteile für die Wagenreparatur.') },
  { id: 'lviv_stamping', city: 'lviv', region: 'west', kind: 'plant', op: 'deep', course: 'deep', name: X('Штампувальний цех', 'Stamping shop', 'Presswerk'),
    about: X('Із листа вирубують заготовки й витягують їх у штампах. Виходять стакани, кришки й корпуси.', 'Blanks are cut from sheet and drawn in dies into cups, covers and housings.', 'Aus Blech werden Platinen geschnitten und zu Bechern, Deckeln und Gehäusen gezogen.') },
  { id: 'frankivsk_tools', city: 'frankivsk', region: 'west', kind: 'customer', name: X('Завод інструментів', 'Tool works', 'Werkzeugfabrik'),
    about: X('Замовник поковок для ручного інструменту.', 'The customer for hand-tool forgings.', 'Der Kunde für Schmiedeteile für Handwerkzeuge.') },
  { id: 'yaremche_rescue', city: 'yaremche', region: 'west', kind: 'customer', name: X('Гірські рятувальники', 'Mountain rescue', 'Bergrettung'),
    about: X('Рятувальникам потрібні міцні поковки для лебідок і гаків.', 'Rescuers need strong forgings for winches and hooks.', 'Die Bergretter brauchen feste Schmiedeteile für Winden und Haken.') },
  // buy – місце треба купити; доки приміщення не ввімкнено в READY, на карті його немає
  ...(READY.includes('hall') ? [{ id: OWN_SITE, city: 'kharkiv', region: 'east', kind: 'forge', buy: 'hall', name: X('Власний цех', 'Your own shop', 'Eigene Werkhalle'),
    about: X('Твоє приміщення з піччю, молотом, гартуванням, відпуском і контролем. Повторні замовлення виконуєш тут.', 'Your own premises with a furnace, hammer, quenching, tempering and inspection. Repeat jobs are done here.', 'Deine eigene Halle mit Ofen, Hammer, Härten, Anlassen und Prüfung. Wiederholte Aufträge erledigst du hier.') }] : [])
];
/** Афішу кінотеатру видно з карти й без будівлі, тож він завжди open. open – можна їхати; study – спершу курс; soon – місця ще немає у світі. built – id сайтів, які вже збудовано */
export const stateOf = (o, built, courses = []) => (o.kind === 'cinema' ? 'open' : !built.includes(o.id) ? 'soon' : o.buy && !courses.includes(o.buy) ? 'sale' : o.course && !courses.includes(o.course) ? 'study' : 'open');
