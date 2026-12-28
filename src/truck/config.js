// Розміри й технічні дані автопоїзда. Метри, кілограми, радіани, Н·м.
// Опорна точка кінематики – середина задньої осі тягача; усі поздовжні відстані «вперед» додатні.
export const DIM = {
  wheelbase: 3.7, frontOverhang: 1.4, rearOverhang: 0.95,
  hitch: 0.6,                    // сідло попереду задньої осі
  hitchY: 1.22,                  // висота сідла
  halfWidth: 1.25,
  trackFront: 2.06, trackRear: 1.86, trackTrailer: 2.04,
  wheelR: 0.5,
  tr: { axle: 7.7, axleStep: 1.31, front: 1.6, rear: 12.0, halfWidth: 1.275, floorY: 1.28 }  // від шворня
};
/** Центр габаритної коробки тягача відносно задньої осі та її півдовжина. */
export const TRACTOR_BOX = { c: (DIM.wheelbase + DIM.frontOverhang - DIM.rearOverhang) / 2, hl: (DIM.wheelbase + DIM.frontOverhang + DIM.rearOverhang) / 2, hw: DIM.halfWidth };
/** Те саме для напівпричепа відносно шворня (центр позаду, тому від'ємний). */
export const TRAILER_BOX = { c: (DIM.tr.front - DIM.tr.rear) / 2, hl: (DIM.tr.front + DIM.tr.rear) / 2, hw: DIM.tr.halfWidth };

export const MASS = { tractor: 7800, trailer: 6900, maxCargo: 24000, car: 1500, driveAxleEmpty: 4500, driveAxleShare: 0.29 };

export const ENGINE = {
  idle: 560, launch: 950, max: 2100,
  curve: [[500, 1200], [700, 1800], [900, 2400], [1000, 2550], [1350, 2550], [1600, 2200], [1800, 1950], [1950, 1500], [2100, 0]],
  // 12 передач із рівним кроком 1,28; головна передача 2,64
  ratios: Array.from({ length: 12 }, (_, i) => 1.28 ** (11 - i)), reverse: 13.2, final: 2.64, eff: 0.91,
  tankKg: 340, bsfc: 0.2 /* кг/(кВт·год) */, idleKgS: 0.0005,
  fuelGameFactor: 12             // у грі перегони короткі, тож витрату пришвидшено: бака вистачає приблизно на 20 рейсів
};

// mu – зчеплення сухе/мокре, cr – опір кочення, bump – нерівність, м
export const SURFACES = {
  asphalt:  { dry: 0.78, wet: 0.50, cr: 0.0065, bump: 0.0025 },
  yard:     { dry: 0.74, wet: 0.48, cr: 0.0080, bump: 0.0040 },
  shoulder: { dry: 0.62, wet: 0.42, cr: 0.0180, bump: 0.0110 },
  grass:    { dry: 0.48, wet: 0.30, cr: 0.0550, bump: 0.0260 }
};

// Зчеплення на снігу – частка від сухого асфальту, за рішенням користувача від 28.12.2026: суцільний сніг і накатана колія, де видно асфальт.
// Діапазони: Wallman C.-G., Åström H. Friction measurement methods and the correlation between road friction and traffic safety. VTI meddelande 911A, 2001, с. 37:
// сухий асфальт 0,8–1,0; укочений сніг 0,20–0,30; пухкий сніг і каша 0,20–0,50. У грі виходить 0,23 і 0,35.
export const SNOW = { cover: 0.30, track: 0.45, wheel: 1.0 /* м від осі машини до середини коліс */ };

export const DRIVE = {
  steerMax: 0.80,                // 46° – повний викрут коліс
  steerLat: 3.9,                 // м/с² – стільки бокового прискорення дає повний викрут на швидкості
  understeer: 0.0025,
  brakeMaxN: 235000,             // повний тиск у пневмосистемі
  limiter: 25.0,                 // 90 км/год – обмежувач швидкості
  reverseMax: 3.6,
  articForward: 1.22,            // 70° – більше вперед не складаємо
  articMax: 1.45,                // 83° – далі кабіна торкається напівпричепа
  dragArea: 3.3                  // 0,5·ρ·Cx·S, Н/(м/с)²
};

/** Поліпшення з гаража, рівні 0…2. Рівень 0 – заводський стан. */
export const UPGRADES = {
  engine: { torque: [1, 1.15, 1.32] },
  brakes: { force: [1, 1.13, 1.26], rise: [1, 1.3, 1.6], abs: [0.94, 0.965, 0.985] },
  lashing: { stress: [1, 0.62, 0.36] }
};
/** Коли вантаж починає страждати: поріг бокового й поздовжнього прискорення в частках g. */
export const CARGO = { lat: 0.28, lon: 0.42, rate: 0.25 };
