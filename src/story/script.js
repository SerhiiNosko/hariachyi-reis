// Сюжет «Одна річ»: самі тексти. Сценарій і правила – docs/review/story/script.md, вибір реплік – logic.js.
// order – репліка про метал, іде за замовленням; ep – про пагорб, іде за номером епізоду (скільки різних замовлень здано + 1).
// {side} і {Side} – ліворуч чи праворуч пагорб. Без роду гравця, без назв клавіш, без похвали якості.
const X = (uk, en, de) => ({ uk, en, de });
export const WHO = {
  olia: X('Оля, диспетчерка', 'Olia, dispatcher', 'Olja, Disponentin'), hnat: X('Гнат, коваль', 'Hnat, blacksmith', 'Hnat, Schmied'),
  taras: X('Тарас, приймальник', 'Taras, goods inspector', 'Taras, Warenannahme'), nina: X('Ніна, кав\'ярня', 'Nina, roadside café', 'Nina, Café an der Straße'),
  note: X('Записка від викладача профілювання', 'Note from the roll-forming lecturer', 'Zettel vom Dozenten für Walzprofilieren')
};
export const SIDE = { left: X('ліворуч', 'on the left', 'links'), right: X('праворуч', 'on the right', 'rechts') };
export const UI = {
  next: X('Далі', 'Next', 'Weiter'), hush: X('Сховати', 'Hide', 'Ausblenden'), radio: X('Рація', 'Radio', 'Funk'), byRadio: X('рація', 'on the radio', 'über Funk'), on: X('так', 'on', 'an'), off: X('ні', 'off', 'aus'),
  radioHint: X('Балачки в дорозі й на зупинках. На гроші та замовлення не впливають.', 'Chatter on the road and at stops. It never affects pay or jobs.', 'Gespräche unterwegs und bei Stopps. Auf Geld und Aufträge haben sie keinen Einfluss.')
};
/** Порядок, у якому гачок пропонує наступне замовлення */
export const STORY = ['washer45', 'winch40x', 'gear40x', 'share65g', 'tentpost'];

/** Дорога. leg – перегін, slot – ділянка: early, late – частка шляху; hill – перед пагорбом; past – після нього */
export const ROAD = [
  { id: '1.1', who: 'olia', leg: 'toForge', slot: 'early', ep: 1, text: X('Це Оля, диспетчерка. Відповідати не треба, я й сама добре балакаю.', 'Olia here, dispatcher. No need to answer, I can chat for two.', 'Hier Olja, Disponentin. Antworten ist nicht nötig, ich rede gern für zwei.') },
  { id: '1.2', who: 'olia', leg: 'toForge', slot: 'late', ep: 1, text: X('У кузні буде Гнат. Бурчить він на всіх однаково, тож не бери до серця.', 'Hnat runs the forge. He grumbles at everyone equally, so don\'t take it to heart.', 'In der Schmiede ist Hnat. Er brummt alle gleich an, nimm es nicht persönlich.') },
  { id: '1.9', who: 'hnat', leg: 'toCustomer', slot: 'hill', ep: 1, text: X('Зараз {side} буде пагорб із камінням. Глянь, чи ніхто його не розтягнув.', 'A hill with stones is coming up {side}. See if anyone has carried them off.', 'Gleich kommt {side} ein Hügel mit Steinen. Schau, ob sie noch alle da sind.') },
  { id: '1.10', who: 'olia', leg: 'toCustomer', slot: 'past', ep: 1, after: '1.9', text: X('Гнат питає, чи каміння на місці. Я сказала, що каміння рідко тікає.', 'Hnat asks if the stones are still there. I told him stones rarely run away.', 'Hnat fragt, ob die Steine noch da sind. Ich sagte, Steine laufen selten weg.') },

  { id: '2.1', who: 'olia', leg: 'toMetal', slot: 'early', ep: 2, text: X('Їдеш порожняком, то хоч роздивися, як тут гарно. Сталь нікуди не дінеться.', 'You\'re running empty, so enjoy the view. The steel isn\'t going anywhere.', 'Du fährst leer, also genieß die Aussicht. Der Stahl läuft nicht weg.') },
  { id: '2.2', who: 'olia', leg: 'toForge', slot: 'early', order: 'winch40x', text: X('Партія для ЗСУ, шайби до лебідок. Тих, що витягують машини з болота.', 'A batch for the Armed Forces: washers for the winches that pull trucks out of mud.', 'Ein Los für die Streitkräfte: Scheiben für Winden, die Autos aus dem Schlamm ziehen.') },
  { id: '2.3', who: 'olia', leg: 'toForge', slot: 'late', ep: 2, text: X('Гнат замовив дубові бруси. По шість метрів. Для стола, каже.', 'Hnat has ordered oak beams. Six metres each. For a table, he says.', 'Hnat hat Eichenbalken bestellt. Sechs Meter lang. Für einen Tisch, sagt er.') },
  { id: '2.8', who: 'olia', leg: 'toCustomer', slot: 'hill', ep: 2, text: X('Кажуть, {side} на пагорбі хтось розчистив місце й бруси склав. Цікаво хто.', 'They say someone cleared the hill {side} and stacked beams there. I wonder who.', 'Auf dem Hügel {side} hat jemand Platz geschaffen und Balken gestapelt. Wer das wohl war?') },
  { id: '2.9', who: 'taras', leg: 'toCustomer', slot: 'past', order: 'winch40x', text: X('Волонтери вже тут, п\'ють чай. Не поспішай, чаю багато.', 'The volunteers are here having tea. Take your time, there\'s plenty of tea.', 'Die Freiwilligen sind da und trinken Tee. Lass dir Zeit, Tee gibt es genug.') },

  { id: '3.1', who: 'olia', leg: 'toMetal', slot: 'late', order: 'gear40x', text: X('Кажуть, хтось приїхав на лекцію фурою. Я відповіла, що не знаю, хто це.', 'I hear someone came to a lecture in a truck. I said I had no idea who.', 'Jemand soll mit dem Lkw zur Vorlesung gekommen sein. Ich habe nichts verraten.') },
  { id: '3.2', who: 'nina', leg: 'toForge', slot: 'early', ep: 3, text: X('Це Ніна, кав\'ярня у Валках. То це ти возиш повз мене Гнатів стіл?', 'Nina here, the café in Valky. So you\'re the one hauling Hnat\'s table past me?', 'Hier Nina, Café in Walky. Du fährst also Hnats Tisch an mir vorbei?') },
  { id: '3.3', who: 'olia', leg: 'toForge', slot: 'late', order: 'gear40x', text: X('Гнат гріє штамп. Каже, холодний штамп гарячому металу не товариш.', 'Hnat is warming up the die. A cold die is no friend of hot metal, he says.', 'Hnat wärmt das Gesenk vor. Kaltes Gesenk und heißes Metall vertragen sich nicht.') },
  { id: '3.8', who: 'nina', leg: 'toCustomer', slot: 'hill', ep: 3, text: X('Глянь {side}: у стола вже вісім ніжок. Я рахувала.', 'Look at the hill {side}: the table has eight legs now. I counted.', 'Schau mal {side}: Der Tisch hat schon acht Beine. Ich habe gezählt.') },
  { id: '3.9', who: 'taras', leg: 'toCustomer', slot: 'past', ep: 3, text: X('Ніні Гнат казав, що то гойдалка. Мені – що стіл. Комусь не пощастить.', 'Hnat told Nina it\'s a swing. He told me it\'s a table. One of us will be let down.', 'Nina hat er gesagt, es wird eine Schaukel. Mir: ein Tisch. Einer wird enttäuscht.') },

  { id: '4.1', who: 'olia', leg: 'toMetal', slot: 'early', ep: 4, text: X('Гнат купив відро синьої фарби. Для стола, звісно.', 'Hnat bought a bucket of blue paint. For the table, of course.', 'Hnat hat einen Eimer blaue Farbe gekauft. Für den Tisch natürlich.') },
  { id: '4.2', who: 'olia', leg: 'toForge', slot: 'early', order: 'share65g', text: X('Пружинна сталь боїться іржі: з ямки починається тріщина. Добре, що є тент.', 'Spring steel hates rust: a crack starts from a pit. Good thing there\'s a tarp.', 'Federstahl mag keinen Rost: Am Narbengrund beginnt ein Riss. Gut, dass es die Plane gibt.') },
  { id: '4.3', who: 'hnat', leg: 'toForge', slot: 'late', ep: 4, text: X('Оля знову питала про стіл? Скажи їй, що росте.', 'Was Olia asking about the table again? Tell her it\'s growing.', 'Hat Olja wieder nach dem Tisch gefragt? Sag ihr, er wächst.') },
  { id: '4.8', who: 'nina', leg: 'toCustomer', slot: 'hill', ep: 4, text: X('{Side} Гнатів стіл, уже на три поверхи. Гості питають, коли обід.', 'Hnat\'s table is {side}, three storeys high. My guests ask when lunch is.', '{Side} steht Hnats Tisch, schon drei Stockwerke hoch. Die Gäste fragen nach dem Essen.') },
  { id: '4.9', who: 'taras', leg: 'toCustomer', slot: 'past', ep: 4, to: 'poltava', text: X('Тут Гнат тобі щось передав, згорнуте трубкою. Я не розгортав. Майже.', 'Hnat left something for you here, rolled up. I didn\'t unroll it. Well, almost.', 'Hnat hat hier etwas für dich gelassen, zusammengerollt. Ich habe nicht geschaut. Fast.') },
  { id: '4.9k', who: 'olia', leg: 'toCustomer', slot: 'past', ep: 4, to: 'kharkiv', text: X('Гнат щось згорнув трубкою й чекає на тебе. Питаю, що там. Каже, папір.', 'Hnat has rolled something up and is waiting for you. I asked. Paper, he says.', 'Hnat hat etwas zusammengerollt und wartet auf dich. Papier, sagt er.') },

  { id: '5.1', who: 'olia', leg: 'toMetal', slot: 'early', ep: 5, text: X('То я весь цей час возила вітряк? Треба було брати дорожче.', 'So I\'ve been shipping a windmill all this time? I should have charged more.', 'Ich habe also die ganze Zeit eine Windmühle verschickt? Das war zu billig.') },
  { id: '5.2', who: 'olia', leg: 'toForge', slot: 'early', order: 'tentpost', text: X('У кузові рулони. Важкі й круглі, тож гальмуй заздалегідь.', 'You\'re carrying coils. Heavy and round, so brake early.', 'Du hast Coils geladen. Schwer und rund, also brems früh genug.') },
  { id: '5.3', who: 'taras', leg: 'toForge', slot: 'late', order: 'tentpost', text: X('Цех профілів у мене за парканом. Зайду глянути, як гнеться.', 'The roll-forming shop is just over my fence. I\'ll drop by to watch it bend.', 'Das Profilierwerk liegt gleich hinter meinem Zaun. Ich schaue beim Biegen zu.') },
  { id: '5.8', who: 'nina', leg: 'toCustomer', slot: 'hill', ep: 5, text: X('{Side} вітряк. Нарешті це можна сказати вголос.', 'The windmill is {side}. At last I can say it out loud.', '{Side} steht die Windmühle. Endlich darf man es laut sagen.') },
  { id: '5.9', who: 'olia', leg: 'toCustomer', slot: 'past', ep: 5, text: X('Гнат виніс у двір стіл. Справжній. Каже, щоб більше не питали.', 'Hnat has put a table in the yard. A real one. So people stop asking, he says.', 'Hnat hat einen Tisch in den Hof gestellt. Einen echten. Damit keiner mehr fragt.') }
];

/** Зупинки. at: before – перед входом у цех, after – після роботи, handover – здача. key – єдина репліка про метал, коли сцену займає розгадка */
export const STOPS = [
  { id: '1.3', who: 'hnat', at: 'before', order: 'washer45', text: X('А, прутки. Добре. Сталь сорок п\'ята, заготовки під шайби для комбайнів.', 'Ah, bars. Good. C45 steel, washer blanks for combines.', 'Ah, Stäbe. Gut. Stahl C45, Rohlinge für Scheiben, für Mähdrescher.') },
  { id: '1.4', who: 'hnat', at: 'before', order: 'washer45', text: X('Спершу зроби пробну. Вийде – за твоїм режимом підемо всією партією.', 'Make a trial piece first. If it works, we\'ll run the whole batch your way.', 'Mach zuerst ein Probestück. Klappt es, fertigen wir das ganze Los mit deinen Werten.') },
  { id: '1.5', who: 'hnat', at: 'before', order: 'washer45', text: X('Після води не забудь про відпуск. Без нього шайба тверда, але крихка.', 'After the water, don\'t forget to temper it. Without that a washer is hard but brittle.', 'Nach dem Wasser das Anlassen nicht vergessen. Sonst ist die Scheibe hart, aber spröde.') },
  { id: '1.6', who: 'hnat', at: 'after', order: 'washer45', text: X('Пробні в партію не йдуть. Твою відкладу, і ще три своїх до неї.', 'Trial pieces don\'t go into the batch. I\'ll put yours aside, with three of mine.', 'Probestücke kommen nicht ins Los. Deins lege ich beiseite, dazu drei von mir.') },
  { id: '1.7', who: 'hnat', at: 'after', order: 'washer45', text: X('Навіщо? Стіл хитається. Чотири ніжки – чотири шайби.', 'What for? My table wobbles. Four legs, four washers.', 'Wozu? Mein Tisch wackelt. Vier Beine, vier Scheiben.') },
  { id: '1.8', who: 'hnat', at: 'after', order: 'washer45', text: X('І паперовий стаканчик із панелі викинь. Ось тобі чашка. Чиста. Майже.', 'And bin that paper cup on your dashboard. Here\'s a mug. It\'s clean. Almost.', 'Und wirf den Pappbecher vom Armaturenbrett weg. Hier, eine Tasse. Sauber. Fast.') },
  { id: '1.11', who: 'taras', at: 'handover', order: 'washer45', key: true, text: X('Я Тарас, приймаю залізо. Шайби? Комбайнери зрадіють.', 'I\'m Taras, I take in the iron. Washers? The combine crews will be glad.', 'Ich bin Taras, ich nehme das Eisen an. Scheiben? Da freuen sich die Mähdrescherfahrer.') },
  { id: '1.12', who: 'taras', at: 'handover', order: 'washer45', text: X('Пробні й обрізки Гнат хай лишає собі, нам вони ні до чого.', 'Hnat can keep the trial pieces and offcuts, they\'re no use to us.', 'Probestücke und Reste kann Hnat behalten, wir brauchen sie nicht.') },
  { id: '1.13', who: 'taras', at: 'handover', ep: 1, text: X('Він і тобі сказав, що то для стола? Ну-ну.', 'Did he tell you it\'s for a table too? Well, well.', 'Hat er dir auch gesagt, das sei für einen Tisch? Na ja.') },

  { id: '2.4', who: 'hnat', at: 'before', order: 'winch40x', text: X('Це сорок ха. У воді може тріснути, тож гартуй в оливі.', 'This is 41Cr4. It may crack in water, so quench it in oil.', 'Das ist 41Cr4. In Wasser kann er reißen, also härte in Öl.') },
  { id: '2.5', who: 'hnat', at: 'before', order: 'winch40x', text: X('Відпуск бери за графіком. Лебідка смикає, крихке там довго не живе.', 'Set the tempering from the chart. A winch jerks, and brittle parts don\'t last there.', 'Das Anlassen nach dem Diagramm. Eine Winde ruckt, Sprödes hält da nicht lange.') },
  { id: '2.6', who: 'hnat', at: 'after', order: 'winch40x', text: X('Сьогодні собі нічого не лишаю. Ця партія вся поїде військовим.', 'I\'m keeping nothing for myself today. All of this goes to the military.', 'Heute behalte ich nichts. Alles aus diesem Los geht an die Truppe.') },
  { id: '2.7', who: 'hnat', at: 'after', order: 'winch40x', max: 4, text: X('Стіл? Стіл почекає. Він уже років п\'ятдесят чекає.', 'The table? The table can wait. It has waited fifty years or so.', 'Der Tisch? Der kann warten. Er wartet schon an die fünfzig Jahre.') },
  { id: '2.7v', who: 'hnat', at: 'after', order: 'winch40x', min: 5, text: X('А вітряк почекає. Він звик.', 'The windmill can wait. It\'s used to it.', 'Die Windmühle kann warten. Sie ist es gewohnt.') },
  { id: '2.10', who: 'taras', at: 'handover', order: 'winch40x', text: X('Забирають одразу, навіть на склад не заносимо.', 'They\'re taking it right away, it won\'t even see the warehouse.', 'Sie nehmen es gleich mit, es kommt gar nicht erst ins Lager.') },
  { id: '2.11', who: 'taras', at: 'handover', order: 'winch40x', key: true, text: X('Волонтери сплели тобі шнурок, висить на поручні ліворуч. А Гнатові пообіцяли кран на день.', 'The volunteers braided you a cord, it\'s on the grab handle to your left. And they promised Hnat a crane for a day.', 'Die Freiwilligen haben dir ein Band geflochten, es hängt links am Haltegriff. Und Hnat bekommt für einen Tag einen Kran.') },
  { id: '2.12', who: 'taras', at: 'handover', ep: 2, to: 'poltava', text: X('Шайби, бруси… Ґрунтовний буде стіл.', 'Washers, beams… That will be a solid table.', 'Scheiben, Balken … Das wird ein solider Tisch.') },
  { id: '2.12k', who: 'hnat', at: 'handover', ep: 2, to: 'kharkiv', text: X('Чого так дивишся на бруси? Стіл як стіл.', 'Why are you looking at the beams like that? It\'s an ordinary table.', 'Was schaust du die Balken so an? Ein ganz normaler Tisch.') },

  { id: '3.4', who: 'hnat', at: 'before', order: 'gear40x', text: X('Сьогодні прес, а не молот. Один хід – і шестерня, тільки ще без зубів.', 'Today it\'s the press, not the hammer. One stroke and there\'s a gear, just no teeth yet.', 'Heute die Presse, nicht der Hammer. Ein Hub, und das Zahnrad ist da, nur noch ohne Zähne.') },
  { id: '3.5', who: 'hnat', at: 'before', order: 'gear40x', text: X('Місток облою бери середній. Тонкий перевантажить прес, а за товстого метал не дійде в кути.', 'Pick a medium flash land. Too thin overloads the press, too thick and the metal won\'t reach the corners.', 'Nimm einen mittleren Gratsteg. Zu dünn überlastet die Presse, bei zu dickem kommt das Metall nicht in die Ecken.') },
  { id: '3.6', who: 'hnat', at: 'after', order: 'gear40x', text: X('Одна твоя пробна, одна моя. Якраз пара.', 'One trial piece of yours, one of mine. That makes a pair.', 'Ein Probestück von dir, eins von mir. Das gibt ein Paar.') },
  { id: '3.7', who: 'hnat', at: 'after', order: 'gear40x', max: 4, text: X('Ну то й що, що стіл. Буде стіл із механізмом.', 'So what if it\'s a table. It\'ll be a table with a mechanism.', 'Na und, dann ist es eben ein Tisch. Ein Tisch mit Getriebe.') },
  { id: '3.7v', who: 'hnat', at: 'after', order: 'gear40x', min: 5, text: X('Цією парою шатро повертатимуть на вітер. Руками, без жодного мотора.', 'This pair will turn the mill cap into the wind. By hand, no motor.', 'Mit diesem Paar dreht man die Mühlenhaube in den Wind. Von Hand, ohne Motor.') },
  { id: '3.10', who: 'taras', at: 'handover', order: 'gear40x', key: true, text: X('Заготовки беру, зуби наріжемо тут. І Гнатовій парі теж.', 'I\'ll take the blanks, we cut the teeth here. For Hnat\'s pair too.', 'Die Rohlinge nehme ich, die Zähne fräsen wir hier. Bei Hnats Paar auch.') },
  { id: '3.11', who: 'taras', at: 'handover', ep: 3, to: 'poltava', text: X('Вісім ніжок… Та ні, я мовчу. Скоро все буде видно.', 'Eight legs… No, I\'m saying nothing. You\'ll see soon enough.', 'Acht Beine … Nein, ich sage nichts. Bald sieht man alles.') },
  { id: '3.11k', who: 'hnat', at: 'handover', ep: 3, to: 'kharkiv', text: X('Вісім ніжок, бо так рівніше стоїть.', 'Eight legs, because it stands steadier that way.', 'Acht Beine, weil er so gerader steht.') },

  { id: '4.4', who: 'hnat', at: 'before', order: 'share65g', text: X('Шістдесят п\'ять ге, пружинна. Вуглецю й марганцю в ній багато, тож тільки олива.', '65Mn, spring steel. Plenty of carbon and manganese in it, so oil only.', '65Mn, Federstahl. Viel Kohlenstoff und Mangan, also nur Öl.') },
  { id: '4.5', who: 'hnat', at: 'before', order: 'share65g', text: X('Відпусти так, щоб і твердість була, і не кришилося. Графік підкаже.', 'Temper it so that it stays hard but doesn\'t chip. The chart will tell you.', 'Lass es so an, dass es hart bleibt und nicht bröckelt. Das Diagramm hilft.') },
  { id: '4.6', who: 'hnat', at: 'after', order: 'share65g', text: X('Кінець прута лишився. Відкую з нього пластину, буде пружина для гальма.', 'There\'s a bar end left. I\'ll forge it into a leaf, a spring for the brake.', 'Ein Stabende ist übrig. Ich schmiede eine Blattfeder daraus, für die Bremse.') },
  { id: '4.7', who: 'hnat', at: 'after', order: 'share65g', max: 4, text: X('Для гальма в столі, так. Щоб не втік.', 'The brake in the table, yes. So it doesn\'t run away.', 'Für die Bremse im Tisch, ja. Damit er nicht wegläuft.') },
  { id: '4.7v', who: 'hnat', at: 'after', order: 'share65g', min: 5, text: X('Без гальма вітряк не пускають. Тепер буде з гальмом.', 'You don\'t start a windmill without a brake. Now it will have one.', 'Ohne Bremse lässt man keine Windmühle laufen. Jetzt bekommt sie eine.') },
  { id: '4.10', who: 'taras', at: 'handover', order: 'share65g', key: true, text: X('Наконечники беру. Культиватори за ними скучили.', 'I\'ll take the points. The cultivators have missed them.', 'Die Spitzen nehme ich. Die Grubber haben sie schon vermisst.') },
  { id: '4.11', who: 'taras', at: 'handover', ep: 4, to: 'poltava', show: 'drawing', text: X('А це від Гната. Розгорни.', 'And this is from Hnat. Unroll it.', 'Und das ist von Hnat. Roll es auf.') },
  { id: '4.12', who: 'taras', at: 'handover', ep: 4, to: 'poltava', text: X('Ну що, схоже на стіл?', 'Well, does it look like a table?', 'Na, sieht das wie ein Tisch aus?') },
  { id: '4.11k', who: 'hnat', at: 'handover', ep: 4, to: 'kharkiv', show: 'drawing', text: X('Досить мені вигадувати. Тримай, розгорни.', 'Enough of my stories. Here, unroll it.', 'Genug geflunkert. Hier, roll es auf.') },
  { id: '4.12k', who: 'olia', at: 'handover', ep: 4, to: 'kharkiv', radio: true, text: X('Ну що, схоже на стіл?', 'Well, does it look like a table?', 'Na, sieht das wie ein Tisch aus?') },
  { id: '4.13', who: 'hnat', at: 'handover', ep: 4, radio: 'poltava', text: X('Дідів вітряк, «Степовик». Від нього лишився підмурок і моя впертість.', 'My grandfather\'s windmill, the Stepovyk. All that\'s left is the footing and my stubbornness.', 'Die Windmühle meines Großvaters, „Stepowyk“. Geblieben sind das Fundament und mein Dickkopf.') },

  { id: '5.4', who: 'note', at: 'before', order: 'tentpost', text: X('Гни потроху, кліть за кліттю. Поспішиш – кромка розтягнеться й піде хвилею.', 'Bend a little at each stand. Rush it and the edge stretches into waves.', 'Biege in kleinen Schritten, Gerüst für Gerüst. Sonst streckt sich der Rand und wird wellig.') },
  { id: '5.5', who: 'taras', at: 'before', order: 'tentpost', text: X('І спершу пробний метр. Метра не шкода, а рулону шкода.', 'And a trial metre first. A metre is no loss, a coil is.', 'Und zuerst ein Probemeter. Um einen Meter ist es nicht schade, um ein Coil schon.') },
  { id: '5.6d', who: 'taras', at: 'after', order: 'tentpost', max: 4, text: X('Гнат просив профілів, і волонтери віддали йому пробні метри. Дванадцять штук.', 'Hnat asked for some channels, so the volunteers gave him the trial metres. Twelve of them.', 'Hnat wollte Profile, und die Freiwilligen haben ihm die Probemeter überlassen. Zwölf Stück.') },
  { id: '5.7d', who: 'taras', at: 'after', order: 'tentpost', max: 4, text: X('Навіщо – не каже. Мабуть, для стола.', 'He won\'t say what for. For the table, I suppose.', 'Wozu, sagt er nicht. Wohl für den Tisch.') },
  { id: '5.6', who: 'taras', at: 'after', order: 'tentpost', min: 5, text: X('Гнат просив профілів на шатро. Волонтери віддали йому пробні метри, дванадцять штук.', 'Hnat asked for channels for the mill cap. The volunteers gave him the trial metres, twelve of them.', 'Hnat wollte Profile für die Mühlenhaube. Die Freiwilligen haben ihm zwölf Probemeter überlassen.') },
  { id: '5.7', who: 'taras', at: 'after', order: 'tentpost', min: 5, text: X('Підуть на лати під ґонт. Вітряк дідів, а дах, вважай, твій.', 'They\'ll be battens under the shingles. His grandfather\'s mill, but the roof is practically yours.', 'Daraus werden Latten unter den Schindeln. Großvaters Mühle, aber das Dach ist fast deins.') },
  { id: '5.10', who: 'hnat', at: 'handover', order: 'tentpost', key: true, text: X('Стійки заберуть волонтери, на намети.', 'The volunteers will pick up the posts for their tents.', 'Die Pfosten holen die Freiwilligen, für die Zelte.') },
  { id: '5.10d', who: 'hnat', at: 'handover', order: 'tentpost', max: 3, text: X('А пробні метри мені. Для стола, так.', 'And the trial metres are mine. For the table, yes.', 'Und die Probemeter sind für mich. Für den Tisch, ja.') },
  { id: '5.11', who: 'hnat', at: 'handover', ep: 5, to: 'kharkiv', text: X('Сідай до стола. Не хитається, я перевіряв.', 'Have a seat at the table. It doesn\'t wobble, I checked.', 'Setz dich an den Tisch. Er wackelt nicht, ich habe es geprüft.') },
  { id: '5.11p', who: 'hnat', at: 'handover', ep: 5, to: 'poltava', radio: true, text: X('Заїжджай, коли буде час. Стіл у дворі. Не хитається, я перевіряв.', 'Drop by when you have time. The table is in the yard. It doesn\'t wobble, I checked.', 'Komm vorbei, wenn du Zeit hast. Der Tisch steht im Hof. Er wackelt nicht, ich habe es geprüft.') },
  { id: '5.12', who: 'hnat', at: 'handover', ep: 5, radio: 'poltava', text: X('Приїде кран – піднімемо шатро. А крилам ще потрібні троси.', 'When the crane comes, we\'ll lift the cap. The sails still need steel ropes.', 'Wenn der Kran kommt, heben wir die Haube. Die Flügel brauchen noch Stahlseile.') },
  { id: '5.13', who: 'olia', at: 'handover', ep: 5, radio: true, text: X('А трос починається з дроту.', 'And a rope starts with wire.', 'Und ein Seil beginnt mit Draht.') }
];

/** Гачок: наступне ще не здане замовлення. ready – курс складено або не потрібен */
export const HOOKS = {
  winch40x: { ready: X('Далі шайби для лебідок. Волонтери просили, коли тобі буде зручно.', 'Next, washers for winches. The volunteers asked for them, whenever it suits you.', 'Als Nächstes Scheiben für Winden. Die Freiwilligen bitten darum, wann es dir passt.') },
  gear40x: { ready: X('Далі шестерні. Курс у тебе є, прес напоготові.', 'Gears next. You\'ve passed the course, and the press is ready.', 'Als Nächstes Zahnräder. Den Kurs hast du, die Presse steht bereit.'),
    study: X('Далі шестерні. Їх штампують, тож спершу зазирни на кафедру.', 'Gears next. They are die-forged, so drop by the department first.', 'Als Nächstes Zahnräder. Die schmiedet man im Gesenk, schau erst am Lehrstuhl vorbei.') },
  share65g: { ready: X('Далі наконечники для культиваторів. Сталь пружинна, з характером.', 'Cultivator points next. Spring steel, with a temper of its own.', 'Als Nächstes Grubberspitzen. Federstahl, mit eigenem Charakter.') },
  tentpost: { ready: X('Далі стійки для наметів. Курс у тебе є, рулони чекають у Дніпрі.', 'Tent posts next. You\'ve passed the course, and the coils are waiting in Dnipro.', 'Als Nächstes Zeltpfosten. Den Kurs hast du, die Coils liegen in Dnipro bereit.'),
    study: X('Далі стійки для наметів. Їх гнуть із холодної штаби, спершу зазирни на кафедру.', 'Tent posts next. They are bent from cold strip, so drop by the department first.', 'Als Nächstes Zeltpfosten. Man biegt sie aus kaltem Band, schau erst am Lehrstuhl vorbei.') }
};

/** Вільна їзда: лише про те, що видно просто зараз. when – мить, умови в logic.js; решта дорожніх реплік – docs/review/story/road_radio.md */
export const TOUR = [
  { id: 'd11', who: 'hnat', when: 'snow', text: X('Сніг? До мого горна він не доходить, тане на порозі. Дивися за двох.', 'Snow? It never reaches my hearth, it melts at the door. Enjoy it for both of us.', 'Schnee? Bis zu meiner Esse kommt er nicht, er schmilzt an der Tür. Schau für uns beide.') },
  { id: 'd12', who: 'olia', when: 'snow', text: X('Сніг іде помалу, і ми помалу. Усі при ділі.', 'The snow takes its time, and so do we. Everyone has a job to do.', 'Der Schnee lässt sich Zeit, wir auch. Alle haben zu tun.') },
  { id: 'd13', who: 'nina', when: 'sunset', text: X('Сонце сідає. У моєму меню цього немає, а питають щодня.', 'The sun is setting. It\'s not on my menu, yet people ask for it every day.', 'Die Sonne geht unter. Auf meiner Karte steht das nicht, gefragt wird täglich danach.') },
  { id: 'd14', who: 'olia', when: 'start', text: X('Без замовлення? Так і запишу: перевіряє, чи дорога на місці.', 'No job today? I\'ll write it down: checking that the road is still there.', 'Kein Auftrag? Dann notiere ich: prüft, ob die Straße noch da ist.') },
  { id: 'd15', who: 'hnat', when: 'roll', text: X('Просто катаєшся? Правильно. Метал теж любить, коли його не смикають.', 'Just out for a drive? Good. Metal doesn\'t like being rushed either.', 'Einfach so unterwegs? Richtig. Metall mag es auch nicht, wenn man daran zerrt.') }
];

/** Містечка: репліка перед в'їздом чи вказівником. town – назва українською з карти (src/world/regions/east.js), місце береться звідти */
export const TOWNS = [
  { id: 'm1', who: 'olia', town: 'Люботин', text: X('Люботин – місто залізничників. У них розклад, а в нас гарний настрій.', 'Liubotyn is a railway town. They\'ve got a timetable, we\'ve got a good mood.', 'Ljubotyn ist eine Eisenbahnerstadt. Die haben einen Fahrplan, wir haben gute Laune.') },
  { id: 'm2', who: 'nina', town: 'Валки', text: X('Це Валки, тут ліплять глиняні свищики. Мій лежить на касі: дмухай на здоров\'я.', 'This is Valky, home of clay whistles. Mine is by the till, feel free to blow it.', 'Das ist Walky, hier macht man Tonpfeifchen. Meins liegt an der Kasse, pfeif ruhig.') },
  { id: 'm3', who: 'olia', town: 'Чутове', text: X('Скоро Чутове. Мене добре чути? Вибач, щоразу не можу втриматися.', 'Chutove soon. It sounds like "hearing". Can you hear me? Sorry, I can\'t resist.', 'Bald kommt Tschutowe. Klingt wie „hören“. Hörst du mich? Entschuldige, muss sein.') },
  { id: 'm4', who: 'taras', town: 'Самар', text: X('Самар на річці Самарі. Удвічі легше запам\'ятати, за це й люблю.', 'Samar, on the river Samara. Twice as easy to remember, that\'s why I like it.', 'Samar am Fluss Samara. Doppelt so leicht zu merken, darum mag ich es.') },
  { id: 'm5', who: 'hnat', town: 'Перещепине', text: X('Перещепине, над самою Ореллю. Мав би я відпустку, сидів би там із вудкою.', 'Pereshchepyne, right on the Oril. If I had a holiday, I\'d sit there with a rod.', 'Pereschtschepyne, direkt am Oril. Hätte ich Urlaub, säße ich dort mit der Angel.') },
  { id: 'm6', who: 'olia', town: 'Берестин', text: X('Берестин дістав ім\'я від річки Берестової. Добре, коли є в кого взяти.', 'Berestyn got its name from the river Berestova. Nice to have someone to take after.', 'Berestyn hat den Namen vom Fluss Berestowa. Schön, wenn man jemanden dafür hat.') },
  { id: 'm7', who: 'taras', town: 'Кобеляки', text: X('Про назву Кобеляк є аж чотири легенди. П\'яту можеш вигадати дорогою.', 'There are four legends about the name Kobeliaky. You can make up a fifth on the way.', 'Zum Namen Kobeljaky gibt es vier Legenden. Die fünfte kannst du unterwegs erfinden.') },
  { id: 'm8', who: 'hnat', town: 'Царичанка', text: X('Під Царичанкою гора Калитва. Була гола, а люди засадили її акаціями. Поважаю.', 'Near Tsarychanka is Kalytva hill. It was bare, so people planted acacias. Respect.', 'Bei Zarytschanka liegt der Berg Kalytwa. Er war kahl, Leute pflanzten Akazien. Respekt.') },
  { id: 'm9', who: 'nina', town: 'Петриківка', text: X('У Петриківці розписують усе, що стоїть. Станеш надовго – поїдеш у квітах.', 'In Petrykivka they paint anything that stands still. Stop for long and leave in flowers.', 'In Petrykiwka bemalt man alles, was steht. Wer lange hält, fährt voller Blumen weiter.') }
];

/** Повторні замовлення: одна репліка на рейс. from – після якої кількості зданих замовлень */
export const DAILY = [
  { id: '6.1', who: 'olia', text: X('Знову ти! Тобто вітаю на каналі. Усе як завжди, і це добре.', 'You again! I mean, welcome to the channel. All as usual, and that\'s good.', 'Du schon wieder! Ich meine: willkommen im Kanal. Alles wie immer, und das ist gut.') },
  { id: '6.2', who: 'olia', text: X('Кіт на базі заснув на накладних. Твою я врятувала.', 'The depot cat fell asleep on the waybills. I rescued yours.', 'Die Katze im Lager schläft auf den Frachtbriefen. Deinen habe ich gerettet.') },
  { id: '6.3', who: 'hnat', text: X('Чашка ще ціла? Помий її хоч раз.', 'Is the mug still in one piece? Wash it for once.', 'Ist die Tasse noch heil? Wasch sie wenigstens einmal ab.') },
  { id: '6.4', who: 'taras', text: X('Навантажувач сьогодні в гуморі: завівся з другого разу.', 'The forklift is in a good mood today: it started on the second try.', 'Der Stapler hat heute gute Laune: Er sprang beim zweiten Versuch an.') },
  { id: '6.5', who: 'nina', from: 3, text: X('Пиріжки з вишнею скінчилися. З капустою лишилися, як завжди.', 'The cherry pies are gone. The cabbage ones are still here, as always.', 'Die Kirschtaschen sind alle. Die mit Kohl sind noch da, wie immer.') },
  { id: '6.6', who: 'olia', text: X('Тут один питав, як зробити рацію тихішою. По рації. На весь канал.', 'Someone asked how to turn the radio down. On the radio. On the open channel.', 'Einer fragte, wie man das Funkgerät leiser stellt. Per Funk. Für alle hörbar.') },
  { id: '6.7', who: 'hnat', text: X('Новенький шукає відро для іскор. Відправив його до Олі.', 'The new lad is looking for a spark bucket. I sent him to Olia.', 'Der Neue sucht einen Eimer für Funken. Ich habe ihn zu Olja geschickt.') },
  { id: '6.8', who: 'nina', from: 3, text: X('Просили каву без кави. Налила окропу, подякували.', 'They asked for coffee without coffee. I poured hot water, they thanked me.', 'Jemand wollte Kaffee ohne Kaffee. Es gab heißes Wasser und ein Dankeschön.') },
  { id: '6.9', who: 'olia', text: X('Якщо чуєш шурхіт, то я їм печиво. Кінець зв\'язку.', 'If you hear rustling, I\'m eating biscuits. Over and out.', 'Wenn es raschelt, esse ich Kekse. Ende.') },
  { id: '6.10', who: 'taras', text: X('Рахував ящики, збився на сорок третьому. Почну ще раз, день довгий.', 'I was counting crates and lost track at forty-three. I\'ll start over, it\'s a long day.', 'Beim Kistenzählen habe ich mich bei 43 verzählt. Noch mal von vorn, der Tag ist lang.') }
];
/** Партію не прийнято: по колу, без докору */
export const REJECTED = {
  poltava: [
    { id: '7.1', who: 'taras', text: X('Цю не візьму. Буває. Повторимо, коли матимеш настрій.', 'I can\'t take this one. It happens. We\'ll try again when you feel like it.', 'Das kann ich nicht annehmen. Kommt vor. Wir versuchen es wieder, wenn du Lust hast.') },
    { id: '7.2', who: 'taras', text: X('Ця не пройшла, глянь на аркуші чому. Чай будеш?', 'This one didn\'t pass, the sheet says why. Fancy some tea?', 'Die hier hat nicht bestanden, warum, steht auf dem Blatt. Magst du Tee?') }],
  kharkiv: [
    { id: '7.3', who: 'hnat', text: X('Не вийшло. Я свою першу поковку теж у брухт відніс. І другу.', 'No luck. My first forging went to scrap too. And the second.', 'Hat nicht geklappt. Mein erstes Schmiedestück kam auch in den Schrott. Und das zweite.') }]
};
/** Написи олівцем на кресленні. order – після якого замовлення «є»; study – курс, якщо ще ні */
export const DRAWING = {
  title: X('Вітряк «Степовик»', 'Windmill “Stepovyk”', 'Windmühle „Stepowyk“'), done: X('є', 'done', 'da'), todo: X('ще треба', 'still needed', 'fehlt noch'), study: X('спитати на кафедрі', 'ask at the department', 'am Lehrstuhl fragen'),
  sails: X('крила: потім', 'sails: later', 'Flügel: später'), keep: X('Креслення лежатиме в кабіні, праворуч на панелі.', 'The drawing will be in the cab, on the dashboard to the right.', 'Die Zeichnung liegt im Fahrerhaus, rechts auf dem Armaturenbrett.'),
  parts: [
    { order: 'washer45', text: X('вал: чотири шайби', 'shaft: four washers', 'Welle: vier Scheiben') }, { order: 'gear40x', text: X('поворот шатра: пара шестерень', 'turning the cap: a pair of gears', 'Haube drehen: ein Zahnradpaar') },
    { order: 'share65g', text: X('гальмо: пружина', 'brake: a spring', 'Bremse: eine Feder') }, { order: 'winch40x', text: X('підняти шатро: кран', 'lifting the cap: a crane', 'Haube heben: ein Kran') },
    { order: 'tentpost', text: X('дах: лати з профілю', 'roof: battens from channels', 'Dach: Latten aus Profilen') }]
};
