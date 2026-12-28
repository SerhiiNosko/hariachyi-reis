// Навчальні наближені дані матеріалів. ВСІ коефіцієнти — тут, щоб викладач міг їх вивірити.
// Teaching approximations. All coefficients live here so a lecturer can verify/tune them.
//
// Холодна крива текучості (Голломон):  σs = K · (ε0 + ε)^n
// Гаряча (стала) текучість:            σs = σref · exp(−β (T − Tref)) · ε̇^m
// Між ними — плавне змішування в інтервалі рекристалізації [Trec0, Trec1].

export const MATERIALS = {
  st3: {
    // ГОСТ 380-2005, Ст3сп: мас. %, [min, max]
    chem: { C: [0.14, 0.22], Mn: [0.40, 0.65], Si: [0.15, 0.30], S: [0, 0.050], P: [0, 0.040], Cr: [0, 0.30], Ni: [0, 0.30], Cu: [0, 0.30] },
    name: { uk: 'Ст3 (вуглецева сталь)', en: 'S235 low-carbon steel', de: 'S235 Baustahl' },
    rho: 7850, cp: 0.65, pricePerKg: 20,
    K: 690, n: 0.22, eps0: 0.01,             // K·(n/e)ⁿ ≈ 397 МПа = σв Ст3 (ГОСТ 380: 370…480); Altan табл. 4.4: 1020 — 745 / 0,20
    hot: { sref: 70, Tref: 1100, beta: 0.0035, m: 0.15 },
    Trec0: 450, Trec1: 800,
    forge: { Tmin: 800, Tmax: 1250, Toverheat: 1300, Tburn: 1460, Tmelt: 1490 }, // Tmelt = солідус
    epsCritCold: 1.1, blueBrittle: true,
    wire: { uts0: 380, a: 0.6, delta0: 30, deltaMin: 2, epsLimit: 2.6, annealT: 680 }
  },
  st45: {
    // ГОСТ 1050-2013, сталь 45
    chem: { C: [0.42, 0.50], Mn: [0.50, 0.80], Si: [0.17, 0.37], S: [0, 0.035], P: [0, 0.030], Cr: [0, 0.25], Ni: [0, 0.30], Cu: [0, 0.30] },
    name: { uk: 'Сталь 45', en: 'C45 medium-carbon steel', de: 'C45 Vergütungsstahl' },
    rho: 7850, cp: 0.65, pricePerKg: 28,
    K: 950, n: 0.14, eps0: 0.01,             // Altan 2005, табл. 4.4 (1045 відпал.: 951 МПа / 0,14); Kalpakjian (965 / 0,14)
    hot: { sref: 90, Tref: 1100, beta: 0.0035, m: 0.15 },
    Trec0: 450, Trec1: 800,
    forge: { Tmin: 800, Tmax: 1200, Toverheat: 1250, Tburn: 1330, Tmelt: 1450 },
    epsCritCold: 0.7, blueBrittle: true,
    wire: { uts0: 600, a: 0.5, delta0: 16, deltaMin: 1.5, epsLimit: 1.9, annealT: 700 }
  },
  s65g: {
    // ГОСТ 14959-2016, 65Г
    chem: { C: [0.62, 0.70], Mn: [0.90, 1.20], Si: [0.17, 0.37], S: [0, 0.035], P: [0, 0.035], Cr: [0, 0.25], Ni: [0, 0.25], Cu: [0, 0.20] },
    name: { uk: '65Г (пружинна сталь)', en: '65Mn spring steel', de: '65Mn Federstahl' },
    rho: 7850, cp: 0.65, pricePerKg: 35,
    K: 1100, n: 0.15, eps0: 0.01,
    hot: { sref: 100, Tref: 1100, beta: 0.0035, m: 0.15 },
    Trec0: 450, Trec1: 800,
    forge: { Tmin: 820, Tmax: 1180, Toverheat: 1220, Tburn: 1300, Tmelt: 1420 },
    epsCritCold: 0.5, blueBrittle: true,
    // перліт зміцнюється майже лінійно (Embury–Fisher); проміжна термообробка — патентування ≈920 °C
    wire: { law: 'linear', uts0: 1050, k: 420, delta0: 10, deltaMin: 1.5, epsLimit: 2.2, annealT: 920 },
    // смугу катають у відпаленому (сфероїдизованому) стані: σв ≈ 700 (ГОСТ 2283-79: відпалена ≤ ≈735), а не з патентованого дроту
    strip: { uts0: 700, a: 0.6 }
  },
  cu: {
    // ГОСТ 859-2014, М1: Cu+Ag ≥ 99,90; C не нормується (для іскрової проби = 0)
    chem: { Cu: [99.90, 100], O: [0, 0.05], Fe: [0, 0.005], Pb: [0, 0.005], S: [0, 0.004], Bi: [0, 0.001], C: [0, 0] },
    name: { uk: 'Мідь М1', en: 'Copper Cu-ETP', de: 'Kupfer Cu-ETP' },
    rho: 8900, cp: 0.40, pricePerKg: 120,
    K: 450, n: 0.40, eps0: 0.02,
    hot: { sref: 50, Tref: 800, beta: 0.004, m: 0.12 },
    Trec0: 200, Trec1: 550,
    forge: { Tmin: 650, Tmax: 950, Toverheat: 1000, Tburn: 1040, Tmelt: 1083 },
    epsCritCold: 2.3, blueBrittle: false,   // відпалена мідь при змащеній осадці практично не тріщить до ε ≈ 2…2,5
    wire: { uts0: 220, a: 0.6, delta0: 45, deltaMin: 1, epsLimit: 4.0, annealT: 500 }
  },
  dc04: {
    // ГОСТ 1050-2013, 08кп (DC04 за EN 10130: C ≤ 0,08; Mn ≤ 0,40; P ≤ 0,030; S ≤ 0,030)
    chem: { C: [0.05, 0.11], Mn: [0.25, 0.50], Si: [0, 0.03], S: [0, 0.035], P: [0, 0.030], Cr: [0, 0.10], Ni: [0, 0.25], Cu: [0, 0.25] },
    name: { uk: 'Сталь 08кп (лист для витягування)', en: 'DC04 deep-drawing sheet steel', de: 'DC04 Tiefziehblech' },
    rho: 7850, cp: 0.65, pricePerKg: 30,
    K: 530, n: 0.23, eps0: 0.01,
    hot: { sref: 65, Tref: 1100, beta: 0.0035, m: 0.15 },
    Trec0: 450, Trec1: 800,
    forge: { Tmin: 800, Tmax: 1250, Toverheat: 1300, Tburn: 1470, Tmelt: 1500 },
    epsCritCold: 1.3, blueBrittle: true,
    wire: { uts0: 320, a: 0.6, delta0: 38, deltaMin: 2, epsLimit: 2.8, annealT: 680 },
    sheet: { r: 1.8, uts: 320, ys: 180 }
  },
  al: {
    // ГОСТ 4784-2019, АД31 (≈ EN AW-6063): Al — решта; C не нормується (= 0)
    chem: { Mg: [0.45, 0.90], Si: [0.20, 0.60], Fe: [0, 0.50], Cu: [0, 0.10], Mn: [0, 0.10], Cr: [0, 0.10], Zn: [0, 0.20], Ti: [0, 0.15], C: [0, 0] },
    name: { uk: 'Алюмінієвий сплав АД31', en: 'Aluminium 6063', de: 'Aluminium EN AW-6063' },
    rho: 2700, cp: 1.0, pricePerKg: 60,
    K: 200, n: 0.20, eps0: 0.01,
    hot: { sref: 35, Tref: 450, beta: 0.006, m: 0.12 },
    Trec0: 150, Trec1: 380,
    forge: { Tmin: 380, Tmax: 500, Toverheat: 570, Tburn: 598, Tmelt: 615 }, // 520…530 — штатне гартування; 615 — солідус
    epsCritCold: 1.7, blueBrittle: false,   // стан O (відпалений); у стані T6 було б ≈ 0,8
    wire: { uts0: 130, a: 0.6, delta0: 25, deltaMin: 1.5, epsLimit: 3.0, annealT: 400 },
    roll: { Tfinish: 300 }                    // кінець гарячої прокатки 6xxx ≥ 300…310 °C (нижче — неповна рекристалізація)
  },
  // Сталь 40Х — легована хромиста поліпшувана (ГОСТ 4543-2016; EN 41Cr4 / 1.7035; AISI 5140).
  // Джерела: Марочник сталей и сплавов (ред. Сорокин, 1989; ред. Зубченко, 2003): кування 1250→800 °C,
  //   Ac1 743, Ac3 782 °C, ρ = 7820, HB ≤ 217 (відпал), після 860 °C/масло + 500 °C: σв ≥ 980, σт ≥ 785, δ ≥ 10 %;
  //   Ковка и штамповка, т.1 (ред. Семенов): інтервал 1200…800 °C (обрано консервативно);
  //   Kalpakjian, Table 2.3 (4135 annealed: K = 1015 МПа, n = 0,17) — холодна крива;
  //   Hensel–Spittel (41Cr4/42CrMo4: kf ≈ 95…110 МПа при 1100 °C, φ̇ = 1 с⁻¹) — гаряча; хром підвищує σs на ≈ 10 % щодо C45.
  //   Солідус ≈ 1450 °C (лінія JE Fe–C для 0,4 % C; Cr практично не змінює).
  st40x: {
    chem: { C: [0.36, 0.44], Mn: [0.50, 0.80], Si: [0.17, 0.37], Cr: [0.80, 1.10], S: [0, 0.035], P: [0, 0.035], Ni: [0, 0.30], Cu: [0, 0.30] },
    name: { uk: 'Сталь 40Х (хромиста)', en: '41Cr4 (AISI 5140) chromium steel', de: '41Cr4 Vergütungsstahl' },
    rho: 7820, cp: 0.65, pricePerKg: 40,
    K: 1000, n: 0.16, eps0: 0.01,
    hot: { sref: 100, Tref: 1100, beta: 0.0035, m: 0.15 },
    Trec0: 470, Trec1: 820,                // Cr трохи підвищує температуру рекристалізації
    forge: { Tmin: 800, Tmax: 1200, Toverheat: 1250, Tburn: 1350, Tmelt: 1450 },
    epsCritCold: 0.75, blueBrittle: true,  // відпалена; сфероїдизована ≈ 1,1 (Lange, Bd. 2)
    wire: { uts0: 650, a: 0.5, delta0: 18, deltaMin: 1.5, epsLimit: 1.6, annealT: 720 } // субкритичний відпал нижче Ac1 = 743
  },
  // 12Х18Н10Т — корозійностійка аустенітна хромонікелева, стабілізована титаном
  // (ГОСТ 5632-2014; EN X6CrNiTi18-10 / 1.4541; AISI 321). Джерела:
  //   Марочник сталей и сплавов: кування 1200→850 °C, ρ = 7900, після гартування 1050…1100 °C (вода/повітря)
  //   σв ≥ 510, σ0,2 ≥ 196 МПа, δ ≥ 40 % (ГОСТ 5949), солідус ≈ 1400 °C (ASM: AISI 321 1398…1446 °C);
  //   Ковка и штамповка, т.1: 1180…900 °C — вузький інтервал; вище ≈ 1220 °C — δ-ферит і ріст зерна (тріщини), нижче 900 —
  //   різке зростання опору деформації й тріщини; Сторожев–Попов: висока σs аустенітних сталей при гарячій деформації;
  //   Kalpakjian, Table 2.3 (304 annealed: K = 1275 МПа, n = 0,45) — холодна крива (σ0,2 ≈ 250 МПа при eps0 = 0,03);
  //   Hensel–Spittel (X10CrNiTi18-9: kf ≈ 150…170 МПа при 1100 °C, φ̇ = 1 с⁻¹) — майже вдвічі більше, ніж у C45.
  //   Немагнітна, α↔γ-перетворення немає → синьоламкості немає; термічно не зміцнюється, лише наклепом.
  ss321: {
    chem: { C: [0, 0.12], Cr: [17.0, 19.0], Ni: [9.0, 11.0], Ti: [0.4, 0.8], Mn: [0, 2.0], Si: [0, 0.80], S: [0, 0.020], P: [0, 0.035], Cu: [0, 0.30] }, // Ti = 5·C…0,8
    name: { uk: 'Сталь 12Х18Н10Т (нержавіюча)', en: 'AISI 321 stainless steel', de: 'X6CrNiTi18-10 Edelstahl' },
    rho: 7900, cp: 0.58, pricePerKg: 95,  // cp: 0,50 при 20 °C → ≈ 0,65 при 1000 °C, середнє для нагріву
    K: 1250, n: 0.45, eps0: 0.03,
    hot: { sref: 160, Tref: 1100, beta: 0.0032, m: 0.12 },
    Trec0: 700, Trec1: 1000,               // рекристалізація аустеніту ≈ 850…950 °C, відпал (гартування) 1050 °C
    forge: { Tmin: 900, Tmax: 1180, Toverheat: 1220, Tburn: 1330, Tmelt: 1400 },
    epsCritCold: 1.3, blueBrittle: false,
    wire: { uts0: 560, a: 0.9, delta0: 40, deltaMin: 2, epsLimit: 2.2, annealT: 1050 },
    sheet: { r: 1.0, uts: 560, ys: 240 }   // EN 10088-2 1.4541: Rm 500…700, Rp0,2 ≥ 220; r ≈ 0,9…1,1
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Паспорт марки (матеріалознавство): стандарт, аналоги, структура, властивості, як виготовляють, як розпізнати.
// Джерела: Марочник сталей и сплавов (ред. А. С. Зубченко, 2003; ред. В. Г. Сорокин, 1989); ГОСТ 380, 1050, 4543,
//   14959, 5632, 5949, 859, 4784; EN 10025-2, 10083-2, 10130, 10088; ASM Handbook Vol. 1, 2, 4; Гуляев А. П.
//   «Металловедение» (Fe–Fe₃C, Ac1/Ac3); Ковка и штамповка, т.1; Сторожев–Попов; Wieland/Aurubis (Cu-ETP).
// Поля: grade — марка за ГОСТ/ДСТУ; base — основний елемент («решта»); family — steel | stainless | copper | aluminium (для діаграми);
//   hb — твердість HB у стані постачання; uts [min, max], МПа, elong δ, % — стан постачання (state);
//   crit — критичні точки Ac1/Ac3, °C; magnetic; forms — реальні форми постачання:
//   slab (сляб → прокатка листа), billet (заготовка → пресування, кування), bar (пруток → осадка),
//   rod (катанка → волочіння), sheet (лист → штампування, витягування);
//   spark — підказки для іскрової проби: streak (довжина пучка 0…1), bursts (кількість «зірочок» вуглецю 0…1),
//   color (колір іскор), forks (розгалуження зірочок 0…3).
const tri = (uk, en, de) => ({ uk, en, de });
const cat = (...p) => tri(p.map(x => x.uk).join(' '), p.map(x => x.en).join(' '), p.map(x => x.de).join(' '));
const STEEL_ROUTE = tri(
  'Залізна руда (агломерат, окатиші) + кокс → доменна піч (чавун ≈ 4 % C) → кисневий конвертер або дугова електропіч (вигорають C, Si, Mn, P) → позапічна обробка в ковші (розкиснення, легування, ківш-піч, вакуумування) → МБЛЗ (сляб, блюм або заготовка) → гаряча прокатка.',
  'Iron ore (sinter, pellets) + coke → blast furnace (pig iron ≈ 4 % C) → basic oxygen converter or electric arc furnace (C, Si, Mn, P burnt out) → secondary (ladle) metallurgy: deoxidation, alloying, ladle furnace, vacuum degassing → continuous caster (slab, bloom or billet) → hot rolling.',
  'Eisenerz (Sinter, Pellets) + Koks → Hochofen (Roheisen ≈ 4 % C) → Sauerstoffblaskonverter oder Elektrolichtbogenofen (C, Si, Mn, P werden abgebrannt) → Sekundärmetallurgie in der Pfanne (Desoxidation, Legieren, Pfannenofen, Vakuumentgasung) → Stranggießanlage (Bramme, Vorblock oder Knüppel) → Warmwalzen.');

const INFO = {
  st3: {
    grade: 'Ст3сп', family: 'steel', base: 'Fe', standard: 'ГОСТ 380-2005 (прокат: ГОСТ 535-2005)',
    analogues: { EN: 'S235JR', DIN: '1.0038 (St 37-2)', AISI: 'A283 Gr. C / A36 (≈)' },
    class: tri('Вуглецева конструкційна сталь звичайної якості, спокійна (сп)', 'Non-alloy structural steel of ordinary quality, killed', 'Unlegierter Baustahl, beruhigt vergossen'),
    structure: tri('Ферит + ≈ 20–25 % перліту', 'Ferrite + ≈ 20–25 % pearlite', 'Ferrit + ≈ 20–25 % Perlit'),
    state: tri('гарячекатаний', 'hot-rolled', 'warmgewalzt'),
    hb: 131, uts: [370, 480], elong: 26, crit: { Ac1: 735, Ac3: 850 }, magnetic: true,
    ht: tri('Термічно практично не зміцнюється; нормалізація ≈ 900 °C вирівнює зерно.', 'Practically not hardenable; normalising at ≈ 900 °C refines the grain.', 'Praktisch nicht härtbar; Normalglühen bei ≈ 900 °C verfeinert das Korn.'),
    weldability: tri('Зварюється без обмежень, без підігріву.', 'Weldable without restrictions, no preheating.', 'Uneingeschränkt schweißbar, ohne Vorwärmen.'),
    uses: tri('Балки, кутики, швелери, арматура, кріплення, зварні конструкції, малонавантажені поковки.', 'Beams, angles, channels, rebar, fasteners, welded structures, lightly loaded forgings.', 'Träger, Winkel, U-Profile, Betonstahl, Befestigungsteile, Schweißkonstruktionen, gering belastete Schmiedeteile.'),
    made: cat(STEEL_ROUTE, tri('Спокійна: повністю розкиснена Mn, Si та Al, тому без газових пухирів.', 'Killed: fully deoxidised with Mn, Si and Al, so free of gas blowholes.', 'Beruhigt: mit Mn, Si und Al vollständig desoxidiert, daher ohne Gasblasen.')),
    forms: ['slab', 'billet', 'bar', 'rod', 'sheet'],
    recognize: tri('Магнітна. На точилі — довгі солом\'яно-жовті іскри з поодинокими простими «зірочками» вуглецю.', 'Magnetic. On a grinder — long straw-yellow sparks with a few simple carbon bursts.', 'Magnetisch. Am Schleifbock lange strohgelbe Funken mit wenigen einfachen Kohlenstoffsternchen.'),
    spark: { streak: 0.9, bursts: 0.25, forks: 1, color: '#ffd27a' }
  },
  dc04: {
    grade: '08кп', family: 'steel', base: 'Fe', standard: 'ГОСТ 1050-2013 (08кп); лист — ГОСТ 9045-93',
    analogues: { EN: 'DC04 (EN 10130)', DIN: '1.0338 (St 14)', AISI: '1008' },
    class: tri('Маловуглецева якісна сталь для холодного листового штампування; кп — кипляча', 'Low-carbon quality steel for cold sheet forming; «кп» = rimmed', 'Kohlenstoffarmer Qualitätsstahl zum Kaltumformen von Blech; «кп» = unberuhigt'),
    structure: tri('Ферит + ≈ 10 % перліту (третинний цементит по межах зерен)', 'Ferrite + ≈ 10 % pearlite (tertiary cementite at grain boundaries)', 'Ferrit + ≈ 10 % Perlit (Tertiärzementit an Korngrenzen)'),
    state: tri('холоднокатаний відпалений лист', 'cold-rolled annealed sheet', 'kaltgewalztes, geglühtes Blech'),
    hb: 100, uts: [270, 350], elong: 38, crit: { Ac1: 732, Ac3: 874 }, magnetic: true,
    ht: tri('Не гартується (мало вуглецю). Після холодної прокатки — рекристалізаційний відпал ≈ 680–720 °C і дресирування.', 'Not hardenable (too little carbon). After cold rolling: recrystallisation annealing ≈ 680–720 °C and skin-pass rolling.', 'Nicht härtbar (zu wenig C). Nach dem Kaltwalzen Rekristallisationsglühen ≈ 680–720 °C und Dressieren.'),
    weldability: tri('Зварюється без обмежень (контактне точкове зварювання кузовів).', 'Weldable without restrictions (resistance spot welding of car bodies).', 'Uneingeschränkt schweißbar (Widerstandspunktschweißen von Karosserien).'),
    uses: tri('Деталі глибокого витягування: кузовні деталі, корпуси, банки, посуд, фільтри.', 'Deep-drawn parts: car-body panels, housings, cans, cookware, filters.', 'Tiefziehteile: Karosserieteile, Gehäuse, Dosen, Geschirr, Filter.'),
    made: cat(STEEL_ROUTE, tri('Кипляча сталь (розкиснена лише Mn) кипить у виливниці, тому її лили лише в злитки; сучасний лист DC04 — алюмінієспокійна сталь (на кшталт 08Ю) з МБЛЗ: сляб → гаряча прокатка в рулон → травлення → холодна прокатка → відпал → дресирування.', 'Rimmed steel (deoxidised only with Mn) boils in the mould, so it could only be ingot-cast; modern DC04 sheet is aluminium-killed steel from the continuous caster: slab → hot strip coil → pickling → cold rolling → annealing → skin pass.', 'Unberuhigter Stahl (nur mit Mn desoxidiert) kocht in der Kokille und wurde daher nur im Block vergossen; heutiges DC04-Blech ist aluminiumberuhigter Strangguss: Bramme → Warmband → Beizen → Kaltwalzen → Glühen → Dressieren.')),
    forms: ['slab', 'sheet'],
    recognize: tri('Магнітна. Іскри довгі світло-жовті, майже без «зірочок» — вуглецю дуже мало. Тонкий матовий лист, легко гнеться.', 'Magnetic. Long light-yellow sparks with almost no bursts — very little carbon. Thin matt sheet, bends easily.', 'Magnetisch. Lange hellgelbe Funken fast ohne Sternchen — sehr wenig Kohlenstoff. Dünnes mattes Blech, leicht biegbar.'),
    spark: { streak: 1.0, bursts: 0.08, forks: 0, color: '#ffe08a' }
  },
  st45: {
    grade: '45', family: 'steel', base: 'Fe', standard: 'ГОСТ 1050-2013',
    analogues: { EN: 'C45', DIN: '1.0503', AISI: '1045' },
    class: tri('Вуглецева якісна конструкційна сталь (поліпшувана)', 'Non-alloy quality steel for quenching and tempering', 'Unlegierter Qualitäts-Vergütungsstahl'),
    structure: tri('Ферит + ≈ 55 % перліту; після поліпшення — сорбіт відпуску', 'Ferrite + ≈ 55 % pearlite; after quenching and tempering — tempered sorbite', 'Ferrit + ≈ 55 % Perlit; nach dem Vergüten — Vergütungsgefüge (Sorbit)'),
    state: tri('гарячекатаний (нормалізований)', 'hot-rolled (normalised)', 'warmgewalzt (normalgeglüht)'),
    hb: 207, uts: [600, 750], elong: 16, crit: { Ac1: 730, Ac3: 755 }, magnetic: true,
    ht: tri('Поліпшення: гартування 840 °C у воді + високий відпуск 550–600 °C; поверхневе гартування СВЧ до 45–55 HRC.', 'Quenching from 840 °C in water + high tempering 550–600 °C; induction surface hardening to 45–55 HRC.', 'Vergüten: Härten 840 °C in Wasser + Anlassen 550–600 °C; Induktionshärten der Randschicht auf 45–55 HRC.'),
    weldability: tri('Обмежена: потрібні підігрів 150–300 °C і подальша термообробка (ризик холодних тріщин).', 'Limited: needs preheating to 150–300 °C and post-weld heat treatment (cold-cracking risk).', 'Eingeschränkt: Vorwärmen auf 150–300 °C und Wärmenachbehandlung nötig (Kaltrissgefahr).'),
    uses: tri('Вали, осі, шестерні, шпинделі, пальці, фланці — після поліпшення або гартування СВЧ.', 'Shafts, axles, gears, spindles, pins, flanges — after quenching and tempering or induction hardening.', 'Wellen, Achsen, Zahnräder, Spindeln, Bolzen, Flansche — vergütet oder induktionsgehärtet.'),
    made: STEEL_ROUTE,
    forms: ['billet', 'bar', 'rod', 'sheet'],
    recognize: tri('Магнітна. Іскри коротші й яскравіші, ніж у Ст3, з багатьма розгалуженими «зірочками».', 'Magnetic. Sparks shorter and brighter than S235, with many forked carbon bursts.', 'Magnetisch. Funken kürzer und heller als bei S235, mit vielen verzweigten Sternchen.'),
    spark: { streak: 0.7, bursts: 0.6, forks: 2, color: '#ffe3a0' }
  },
  s65g: {
    grade: '65Г', family: 'steel', base: 'Fe', standard: 'ГОСТ 14959-2016',
    analogues: { EN: 'C67S (≈)', DIN: '1.1231 (Ck 67, ≈)', AISI: '1066' },
    class: tri('Ресорно-пружинна вуглецева сталь, легована марганцем', 'Carbon spring steel alloyed with manganese', 'Unlegierter, manganhaltiger Federstahl'),
    structure: tri('Перліт ≈ 80 % + ферит; після гартування й середнього відпуску — троостит', 'Pearlite ≈ 80 % + ferrite; after quenching and medium tempering — troostite', 'Perlit ≈ 80 % + Ferrit; nach Härten und mittlerem Anlassen — Troostit'),
    state: tri('відпалений', 'annealed', 'weichgeglüht'),
    hb: 241, uts: [650, 850], elong: 12, crit: { Ac1: 721, Ac3: 745 }, magnetic: true,
    ht: tri('Гартування 830 °C у маслі + відпуск 480 °C: σв ≥ 980 МПа, σт ≥ 785 МПа, δ ≥ 8 %. Катанку для пружинного дроту патентують.', 'Quench from 830 °C in oil + temper at 480 °C: UTS ≥ 980 MPa, yield ≥ 785 MPa, elongation ≥ 8 %. Wire rod for spring wire is patented.', 'Härten 830 °C in Öl + Anlassen 480 °C: Rm ≥ 980 MPa, Re ≥ 785 MPa, A ≥ 8 %. Walzdraht für Federdraht wird patentiert.'),
    weldability: tri('Для зварних конструкцій не застосовується.', 'Not used for welded structures.', 'Für Schweißkonstruktionen nicht verwendet.'),
    uses: tri('Пружини, ресори, пружинні шайби, пружинний дріт, диски зчеплення.', 'Springs, leaf springs, spring washers, spring wire, clutch discs.', 'Federn, Blattfedern, Federringe, Federdraht, Kupplungsscheiben.'),
    made: STEEL_ROUTE,
    forms: ['slab', 'billet', 'bar', 'rod', 'sheet'],
    recognize: tri('Магнітна, пружинить і важко пиляється. Густий сніп іскор з багатьма розгалуженими «зірочками»; марганець дає яскраві віялоподібні спалахи.', 'Magnetic, springy and hard to saw. Dense spark sheaf with many forked bursts; manganese adds bright fan-shaped flashes.', 'Magnetisch, federnd, schwer zu sägen. Dichtes Funkenbündel mit vielen verzweigten Sternchen; Mangan gibt helle fächerförmige Blitze.'),
    spark: { streak: 0.6, bursts: 0.85, forks: 3, color: '#fff0c0' }
  },
  st40x: {
    grade: '40Х', family: 'steel', base: 'Fe', standard: 'ГОСТ 4543-2016',
    analogues: { EN: '41Cr4', DIN: '1.7035', AISI: '5140' },
    class: tri('Легована конструкційна хромиста сталь (поліпшувана)', 'Low-alloy chromium steel for quenching and tempering', 'Niedriglegierter Chrom-Vergütungsstahl'),
    structure: tri('Ферит + перліт (відпалена); після поліпшення — сорбіт відпуску', 'Ferrite + pearlite (annealed); after quenching and tempering — tempered sorbite', 'Ferrit + Perlit (geglüht); vergütet — Vergütungsgefüge'),
    state: tri('відпалений', 'annealed', 'weichgeglüht'),
    hb: 217, uts: [590, 700], elong: 18, crit: { Ac1: 743, Ac3: 782 }, magnetic: true,
    ht: tri('Гартування 860 °C у маслі + відпуск 500 °C: σв ≥ 980 МПа, σт ≥ 785 МПа, δ ≥ 10 %. Хром підвищує прогартовуваність — гартують у маслі, а не у воді. Схильна до флокенів: поковки охолоджують повільно.', 'Quench from 860 °C in oil + temper at 500 °C: UTS ≥ 980 MPa, yield ≥ 785 MPa, elongation ≥ 10 %. Chromium raises hardenability — oil quenching instead of water. Prone to hydrogen flakes: cool forgings slowly.', 'Härten 860 °C in Öl + Anlassen 500 °C: Rm ≥ 980 MPa, Re ≥ 785 MPa, A ≥ 10 %. Chrom erhöht die Härtbarkeit — Ölhärtung statt Wasser. Flockenempfindlich: Schmiedeteile langsam abkühlen.'),
    weldability: tri('Важкозварювана: підігрів 200–300 °C і подальша термообробка.', 'Difficult to weld: preheat to 200–300 °C and post-weld heat treatment.', 'Schwer schweißbar: Vorwärmen auf 200–300 °C und Wärmenachbehandlung.'),
    uses: tri('Навантажені вали, осі, шестерні, вали-шестерні, шатунні болти — після поліпшення.', 'Highly loaded shafts, axles, gears, pinion shafts, con-rod bolts — quenched and tempered.', 'Hochbelastete Wellen, Achsen, Zahnräder, Ritzelwellen, Pleuelschrauben — vergütet.'),
    made: cat(STEEL_ROUTE, tri('Хром вводять феросплавом (ферохром) у ковші; вакуумування зменшує вміст водню (флокени).', 'Chromium is added as ferrochromium in the ladle; vacuum degassing lowers hydrogen (flakes).', 'Chrom wird als Ferrochrom in der Pfanne zugegeben; Vakuumentgasung senkt den Wasserstoff (Flocken).')),
    forms: ['billet', 'bar', 'rod'],
    recognize: tri('Магнітна. Іскри як у сталі 45, але коротші, темніші (оранжеві) і з меншою кількістю «зірочок» — хром їх пригнічує.', 'Magnetic. Sparks like C45 but shorter, darker (orange) and with fewer bursts — chromium suppresses them.', 'Magnetisch. Funken wie bei C45, aber kürzer, dunkler (orange) und mit weniger Sternchen — Chrom unterdrückt sie.'),
    spark: { streak: 0.55, bursts: 0.4, forks: 2, color: '#ffb060' }
  },
  ss321: {
    grade: '12Х18Н10Т', family: 'stainless', base: 'Fe', standard: 'ГОСТ 5632-2014 (прокат: ГОСТ 5949-2018)',
    analogues: { EN: 'X6CrNiTi18-10', DIN: '1.4541', AISI: '321' },
    class: tri('Корозійностійка (нержавіюча) аустенітна хромонікелева сталь, стабілізована титаном', 'Corrosion-resistant austenitic chromium-nickel steel, titanium-stabilised', 'Nichtrostender austenitischer Chrom-Nickel-Stahl, titanstabilisiert'),
    structure: tri('Аустеніт (ГЦК) + дрібні карбіди TiC, до кількох відсотків δ-фериту; α↔γ-перетворення немає', 'Austenite (fcc) + fine TiC carbides, up to a few per cent delta ferrite; no α↔γ transformation', 'Austenit (kfz) + feine TiC-Karbide, bis zu einigen Prozent δ-Ferrit; keine α↔γ-Umwandlung'),
    state: tri('загартований на аустеніт (1050 °C, вода)', 'solution-annealed (1050 °C, water)', 'lösungsgeglüht (1050 °C, Wasser)'),
    hb: 170, uts: [510, 700], elong: 40, magnetic: false,
    ht: tri('Термічно не зміцнюється — лише наклепом (n ≈ 0,45). Гартування на аустеніт 1050–1100 °C розчиняє карбіди і знімає наклеп.', 'Not hardenable by heat treatment — only by cold work (n ≈ 0.45). Solution annealing at 1050–1100 °C dissolves carbides and removes work hardening.', 'Nicht härtbar — nur durch Kaltverfestigung (n ≈ 0,45). Lösungsglühen bei 1050–1100 °C löst Karbide und beseitigt die Verfestigung.'),
    weldability: tri('Добре зварюється без підігріву; титан зв\'язує вуглець у TiC і запобігає міжкристалітній корозії біля шва.', 'Readily weldable without preheating; titanium binds carbon as TiC and prevents intergranular corrosion near the weld.', 'Gut schweißbar ohne Vorwärmen; Titan bindet Kohlenstoff als TiC und verhindert interkristalline Korrosion neben der Naht.'),
    uses: tri('Обладнання харчової (молочної) і хімічної промисловості, ємності, теплообмінники, фланці трубопроводів, вихлопні системи.', 'Food (dairy) and chemical equipment, tanks, heat exchangers, pipeline flanges, exhaust systems.', 'Lebensmittel- (Molkerei-) und Chemieanlagen, Behälter, Wärmetauscher, Rohrleitungsflansche, Abgasanlagen.'),
    made: tri(
      'Дугова електропіч (брухт нержавіючої сталі, ферохром, нікель) → аргоно-киснева декарбонізація AOD (вигорає вуглець, а хром лишається) → ківш, легування титаном → МБЛЗ → гаряча прокатка → гартування на аустеніт і травлення.',
      'Electric arc furnace (stainless scrap, ferrochromium, nickel) → argon-oxygen decarburisation AOD (carbon burns out, chromium stays) → ladle, titanium addition → continuous caster → hot rolling → solution annealing and pickling.',
      'Elektrolichtbogenofen (Edelstahlschrott, Ferrochrom, Nickel) → AOD-Konverter (Argon-Sauerstoff-Entkohlung: C brennt ab, Cr bleibt) → Pfanne, Titanzugabe → Stranggießanlage → Warmwalzen → Lösungsglühen und Beizen.'),
    forms: ['slab', 'billet', 'bar', 'rod', 'sheet'],
    recognize: tri('Немагнітна (магніт не тягне; після холодної деформації — слабко). Іскри короткі, тонкі, темно-оранжеві, майже без «зірочок». Сріблястий блиск, не іржавіє.', 'Non-magnetic (a magnet does not stick; slightly after cold work). Short thin dark-orange sparks, almost no bursts. Silvery lustre, does not rust.', 'Unmagnetisch (Magnet haftet nicht; nach Kaltumformung schwach). Kurze, dünne, dunkelorange Funken fast ohne Sternchen. Silberglanz, rostet nicht.'),
    spark: { streak: 0.35, bursts: 0.05, forks: 0, color: '#ff9a40' }
  },
  cu: {
    grade: 'М1', family: 'copper', base: 'Cu', standard: 'ГОСТ 859-2014',
    analogues: { EN: 'Cu-ETP (CW004A)', DIN: '2.0065 (E-Cu58)', UNS: 'C11000' },
    class: tri('Технічна мідь, ≥ 99,90 % Cu (з киснем до 0,05 %)', 'Commercially pure copper, ≥ 99.90 % Cu (oxygen up to 0.05 %)', 'Technisch reines Kupfer, ≥ 99,90 % Cu (Sauerstoff bis 0,05 %)'),
    structure: tri('Однофазна α-мідь (ГЦК) з двійниками відпалу; евтектика Cu–Cu₂O дрібними включеннями', 'Single-phase copper (fcc) with annealing twins; Cu–Cu₂O eutectic as fine inclusions', 'Einphasiges Kupfer (kfz) mit Glühzwillingen; Cu–Cu₂O-Eutektikum als feine Einschlüsse'),
    state: tri('м\'який (відпалений)', 'soft (annealed)', 'weich (geglüht)'),
    hb: 45, uts: [200, 260], elong: 40, magnetic: false,
    ht: tri('Термічно не зміцнюється. Рекристалізаційний відпал 400–600 °C знімає наклеп. Мідь з киснем не можна гріти у відновлювальній атмосфері — воднева хвороба.', 'Not heat-treatable. Recrystallisation annealing at 400–600 °C removes work hardening. Oxygen-bearing copper must not be heated in a reducing atmosphere — hydrogen embrittlement.', 'Nicht aushärtbar. Rekristallisationsglühen bei 400–600 °C beseitigt die Verfestigung. Sauerstoffhaltiges Kupfer nicht in reduzierender Atmosphäre glühen — Wasserstoffkrankheit.'),
    weldability: tri('Зварюється аргонодуговим чи газовим зварюванням з підігрівом (дуже висока теплопровідність); добре паяється.', 'Welded by TIG/MIG or gas welding with preheating (very high thermal conductivity); brazes and solders well.', 'WIG/MIG- oder Gasschweißen mit Vorwärmen (sehr hohe Wärmeleitfähigkeit); gut lötbar.'),
    uses: tri('Струмопровідні шини, обмотувальний дріт, контакти, теплообмінники.', 'Busbars, winding wire, electrical contacts, heat exchangers.', 'Stromschienen, Wickeldraht, Kontakte, Wärmetauscher.'),
    made: tri(
      'Сульфідна руда (≈ 0,5–2 % Cu) → збагачення флотацією (концентрат ≈ 20–30 % Cu) → плавка на штейн → конвертування (чорнова мідь ≈ 98–99 %) → вогневе рафінування (аноди) → електролітичне рафінування (катоди ≥ 99,9 %) → переплав → лиття злитків, заготовок або безперервне лиття катанки.',
      'Sulphide ore (≈ 0.5–2 % Cu) → flotation (concentrate ≈ 20–30 % Cu) → matte smelting → converting (blister copper ≈ 98–99 %) → fire refining (anodes) → electrolytic refining (cathodes ≥ 99.9 %) → remelting → casting of cakes, billets or continuous wire rod.',
      'Sulfiderz (≈ 0,5–2 % Cu) → Flotation (Konzentrat ≈ 20–30 % Cu) → Steinschmelzen → Konvertieren (Blisterkupfer ≈ 98–99 %) → Feuerraffination (Anoden) → elektrolytische Raffination (Kathoden ≥ 99,9 %) → Umschmelzen → Guss von Walzplatten, Bolzen oder Gießwalzdraht.'),
    forms: ['slab', 'billet', 'bar', 'rod', 'sheet'],
    recognize: tri('Немагнітна, червоно-рожева, дуже м\'яка і важка (8,9 г/см³); іскор на точилі немає.', 'Non-magnetic, reddish-pink, very soft and heavy (8.9 g/cm³); no sparks on a grinder.', 'Unmagnetisch, rötlich, sehr weich und schwer (8,9 g/cm³); keine Funken am Schleifbock.'),
    spark: { streak: 0, bursts: 0, forks: 0, color: null }
  },
  al: {
    grade: 'АД31', family: 'aluminium', base: 'Al', standard: 'ГОСТ 4784-2019',
    analogues: { EN: 'EN AW-6063 (AlMg0,7Si)', DIN: '3.3206 (AlMgSi0,5)', UNS: 'A96063' },
    class: tri('Деформівний термозміцнюваний алюмінієвий сплав системи Al–Mg–Si', 'Wrought heat-treatable aluminium alloy of the Al–Mg–Si system', 'Aushärtbare Al–Mg–Si-Knetlegierung'),
    structure: tri('α-твердий розчин алюмінію (ГЦК) + частинки Mg₂Si; у стані Т6 — дисперсні виділення β″', 'Aluminium solid solution (fcc) + Mg₂Si particles; in T6 — fine β″ precipitates', 'Al-Mischkristall (kfz) + Mg₂Si-Teilchen; im Zustand T6 feine β″-Ausscheidungen'),
    state: tri('відпалений (стан O / М)', 'annealed (temper O)', 'weichgeglüht (Zustand O)'),
    hb: 25, uts: [90, 130], elong: 20, magnetic: false,
    ht: tri('Гартування з 520–530 °C у воду + штучне старіння 160–180 °C (Т6): σв ≥ 215 МПа. Відпал 415 °C — стан O.', 'Solution treatment at 520–530 °C, water quench + artificial ageing at 160–180 °C (T6): UTS ≥ 215 MPa. Annealing at 415 °C gives temper O.', 'Lösungsglühen 520–530 °C, Wasserabschrecken + Warmauslagern 160–180 °C (T6): Rm ≥ 215 MPa. Glühen bei 415 °C — Zustand O.'),
    weldability: tri('Добре зварюється аргонодуговим зварюванням (TIG, MIG); у зоні шва знеміцнюється.', 'Readily weldable by TIG/MIG; softens in the heat-affected zone.', 'Gut WIG/MIG-schweißbar; Festigkeitsverlust in der Wärmeeinflusszone.'),
    uses: tri('Будівельні профілі (вікна, двері, фасади), радіатори, рами, меблева фурнітура, посуд.', 'Architectural profiles (windows, doors, facades), radiators, frames, furniture fittings, cookware.', 'Bauprofile (Fenster, Türen, Fassaden), Heizkörper, Rahmen, Möbelbeschläge, Geschirr.'),
    made: tri(
      'Боксит → глинозем Al₂O₃ (процес Байєра) → електроліз розчину глинозему в розплавленому кріоліті при ≈ 950–960 °C (Холл–Еру) → первинний алюміній → легування Mg і Si у міксері → напівбезперервне лиття плоских злитків (для прокатки) і круглих (для пресування) → гомогенізація ≈ 560–580 °C.',
      'Bauxite → alumina Al₂O₃ (Bayer process) → electrolysis of alumina dissolved in molten cryolite at ≈ 950–960 °C (Hall–Héroult) → primary aluminium → alloying with Mg and Si in a holding furnace → direct-chill casting of rolling slabs and extrusion logs → homogenisation ≈ 560–580 °C.',
      'Bauxit → Tonerde Al₂O₃ (Bayer-Verfahren) → Schmelzflusselektrolyse der in Kryolith gelösten Tonerde bei ≈ 950–960 °C (Hall-Héroult) → Hüttenaluminium → Legieren mit Mg und Si im Warmhalteofen → Stranggießen (DC-Guss) von Walzbarren und Pressbolzen → Homogenisieren ≈ 560–580 °C.'),
    forms: ['slab', 'billet', 'bar', 'rod', 'sheet'],
    recognize: tri('Немагнітний, сріблясто-сірий, утричі легший за сталь (2,7 г/см³); іскор немає, «засалює» точильний круг.', 'Non-magnetic, silvery grey, three times lighter than steel (2.7 g/cm³); no sparks, clogs the grinding wheel.', 'Unmagnetisch, silbergrau, dreimal leichter als Stahl (2,7 g/cm³); keine Funken, setzt die Schleifscheibe zu.'),
    spark: { streak: 0, bursts: 0, forks: 0, color: null }
  }
};
for (const id in MATERIALS) MATERIALS[id].info = INFO[id];

// ─────────────────────────────────────────────────────────────────────────────
// Теплофізика, окалина, межа крайових тріщин прокатки (docs/review/DECISIONS-B.md, Ф1, Ф2, Ф5, П1).
//  cp20  — теплоємність при 20 °C, кДж/(кг·К), для деформаційного розігріву (cp — середня 20…1150 °C, для печі);
//  emiss — ступінь чорноти (окиснена сталь 0,8; окиснена Cu 0,6; Al 0,15);
//  eEff  — ефективна теплова активність пари «заготовка–бойок» e = e₁e₂/(e₁+e₂), e = √(λρc), Вт·с^½/(м²·К):
//          контакт двох напівнескінченних тіл, потік ∝ 1/√t (Altan, Cold and Hot Forging, 2005, гл. 6);
//  scale — угар за нагрів: L = L·exp[−k·(1/T − 1/Tref)], k = Q/2R (параболічне окиснення; сталь Q ≈ 138 кДж/моль,
//          Paidassi за Birks–Meier; Cu₂O ≈ 160 кДж/моль); нижче 570 °C (немає FeO) — 0; Al — захисна плівка;
//  edgeRoll — гранична еквівалентна деформація φ = 1,155·ln(h₀/h) крайових тріщин холодної прокатки (квадратна кромка):
//          Cu до 99 % без відпалу (NIST, J. Res. 13, 1934); висока-C смуга > 60 % — тріщини на кромках (патенти POSCO).
const STEEL_SCALE = { L: 0.030, Tref: 1200, k: 8300 };
const PHYS = {
  st3:   { cp20: 0.46, emiss: 0.8, eEff: 5500, scale: STEEL_SCALE, edgeRoll: 2.6 },
  st45:  { cp20: 0.47, emiss: 0.8, eEff: 5500, scale: STEEL_SCALE, edgeRoll: 1.45 },
  s65g:  { cp20: 0.47, emiss: 0.8, eEff: 5500, scale: STEEL_SCALE, edgeRoll: 1.05 },
  cu:    { cp20: 0.385, emiss: 0.6, eEff: 8000, scale: { L: 0.008, Tref: 900, k: 9600 }, edgeRoll: 4.0 },
  dc04:  { cp20: 0.46, emiss: 0.8, eEff: 5500, scale: STEEL_SCALE, edgeRoll: 2.7 },
  al:    { cp20: 0.90, emiss: 0.15, eEff: 7100, scale: null, edgeRoll: 3.5 },
  st40x: { cp20: 0.46, emiss: 0.8, eEff: 5500, scale: { L: 0.025, Tref: 1200, k: 8300 }, edgeRoll: 1.3 },
  ss321: { cp20: 0.50, emiss: 0.7, eEff: 5400, scale: { L: 0.004, Tref: 1200, k: 8300 }, edgeRoll: 2.3 }
};
for (const id in MATERIALS) Object.assign(MATERIALS[id], PHYS[id]);

/** Угар (частка маси) за один нагрів до T, °C — параболічний закон окиснення */
export function scaleAt(mat, T) {
  const s = mat.scale;
  if (!s || T < 570) return 0;
  return s.L * Math.exp(-s.k * (1 / (T + 273) - 1 / (s.Tref + 273)));
}

/** Теплоємність для деформаційного розігріву: cp20 при 20 °C → cp при ≥ 600 °C */
export const cpAt = (mat, T) => mat.cp20 + (mat.cp - mat.cp20) * Math.min(1, Math.max(0, (T - 20) / 580));

// Теплообмін поковки (Ф1): випромінювання + конвекція на вільній поверхні; контакт із бойками — √t, обмежено α_max.
const SIGMA = 5.67e-8;
export const HEAT = { hConv: 15, Tdie: 150, htcDie: 20000, htcRest: 1000 }; // Вт/(м²·К); Altan 2005, с. 63–64: 20 кВт під тиском, 1 кВт — вільне лежання
/** Тепловий потік з вільної поверхні, Вт/м² */
export const qFree = (T, mat) => mat.emiss * SIGMA * ((T + 273.15) ** 4 - 293.15 ** 4) + HEAT.hConv * (T - 20);
/** Швидкість охолодження циліндра ⌀d × h (мм) на повітрі, К/с (бокова поверхня + два торці) */
export function airRate(T, d, h, mat) {
  return qFree(T, mat) * (4 / (d * 1e-3) + 2 / (h * 1e-3)) / (mat.rho * mat.cp * 1e3);
}
/** Під час ходу: бокова — повітря, два торці — бойки; tc — час від початку контакту, с */
export function contactRate(T, d, h, mat, tc) {
  const rc = mat.rho * mat.cp * 1e3;
  const hEff = Math.min(HEAT.htcDie, mat.eEff / Math.sqrt(Math.PI * Math.max(tc, 1e-4)));
  return qFree(T, mat) * (4 / (d * 1e-3)) / rc + 2 * hEff * Math.max(0, T - HEAT.Tdie) / (rc * h * 1e-3);
}

// Коефіцієнти тертя (Кулон) для різних мастил — Coulomb friction by lubricant
export const LUBRICANTS = {
  dry:      { name: { uk: 'Без мастила', en: 'Dry', de: 'Trocken' }, muCold: 0.15, muHot: 0.40 },
  oil:      { name: { uk: 'Мінеральне масло', en: 'Mineral oil', de: 'Mineralöl' }, muCold: 0.08, muHot: 0.35 },
  graphite: { name: { uk: 'Графітове мастило', en: 'Graphite lubricant', de: 'Graphitschmierstoff' }, muCold: 0.10, muHot: 0.15, research: 'graphite' },
  soap:     { name: { uk: 'Мильний порошок', en: 'Dry soap powder', de: 'Seifenpulver' }, muCold: 0.05, muHot: 0.30, research: 'soap', wireOnly: true }
};

export const PRESSES = {
  // ГОСТ 713-88, табл. 1: номінал 1,0 МН → допустиме 1,6 МН, ефективна енергія 3,15 / 5,0 кДж, 34 ходи/хв;
  // швидкість повзуна 0,6…1,2 м/с (Altan 2005, табл. 10.1). Прес енергетичний, як молот: робота > E → ще удар.
  screw: { name: { uk: 'Гвинтовий прес 1,0 МН (5 кДж)', en: 'Screw press 1.0 MN (5 kJ)', de: 'Spindelpresse 1,0 MN (5 kJ)' },
    Fnom: 1.0e6, Fmax: 1.6e6, E: 5000, spm: 34, maxBlows: 6, vMin: 400, vMax: 700 },
  hydro: { name: { uk: 'Гідравлічний прес 4,0 МН', en: 'Hydraulic press 4.0 MN', de: 'Hydraulische Presse 4,0 MN' }, Fmax: 4.0e6, vMin: 5, vMax: 60, research: 'hydro' }
};

export const COAL = { heatValue: 29000 /* кДж/кг */, price: 8 /* за кг */ };
export const FURNACE_EFF = { base: 0.06, chamber: 0.15 };

export const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Напруження текучості, МПа. Flow stress in MPa. */
export function flowStress(mat, T, eps, epsRate) {
  const cold = mat.K * Math.pow(mat.eps0 + Math.max(0, eps), mat.n) * Math.max(0.55, 1 - 0.0004 * (T - 20));
  const h = mat.hot;
  const hot = h.sref * Math.exp(-h.beta * (T - h.Tref)) * Math.pow(Math.max(1e-3, epsRate), h.m);
  const w = smoothstep(mat.Trec0, mat.Trec1, T);
  return (1 - w) * cold + w * Math.min(hot, cold);
}

/** Розжарений метал: колір свічення за температурою (приблизно). Glow colour by temperature. */
export function glowColor(T) {
  // [T, r, g, b] — від темно-червоного до білого
  const stops = [[480, 0, 0, 0], [580, 0.35, 0.02, 0], [700, 0.75, 0.08, 0.01], [850, 1, 0.25, 0.02], [1000, 1, 0.5, 0.08], [1150, 1, 0.78, 0.3], [1300, 1, 0.95, 0.75]];
  if (T <= stops[0][0]) return [0, 0, 0];
  for (let i = 1; i < stops.length; i++) {
    if (T <= stops[i][0]) {
      const [t0, ...a] = stops[i - 1], [t1, ...b] = stops[i];
      const k = (T - t0) / (t1 - t0);
      return a.map((v, j) => v + (b[j] - v) * k);
    }
  }
  return stops[stops.length - 1].slice(1);
}
