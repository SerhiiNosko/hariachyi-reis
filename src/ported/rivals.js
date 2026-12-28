// Конкуренти — вигадані слободи-суперники. Вони беруть участь у тендерах і поступово освоюють нові процеси.
// Чим кращу технологію (нижчу собівартість, вищу якість → репутацію) має гравець, тим частіше він виграє.

export const RIVALS = [
  { id: 'yar', color: '#7fb0d6',
    name: { uk: 'Мануфактура «Залізний Яр»', en: 'Iron Ravine Works', de: 'Manufaktur Eisenschlucht' },
    motto: { uk: 'Дешево і багато', en: 'Cheap and plenty', de: 'Billig und viel' },
    // день, з якого освоює процес
    learns: { upsetting: 1, drawing: 6, rolling: 12, deepdrawing: 18 } },
  { id: 'kuznia', color: '#c98bd6',
    name: { uk: 'Товариство «Чорна Кузня»', en: 'Black Forge Company', de: 'Gesellschaft Schwarze Schmiede' },
    motto: { uk: 'Якість понад усе', en: 'Quality above all', de: 'Qualität vor allem' },
    learns: { upsetting: 1, extrusion: 9, drawing: 14, deepdrawing: 20 } }
];

export function newRivals() {
  return [
    { id: 'yar', rep: 12, money: 2500, eff: 1.02, quality: 0.85, orders: 0 },
    { id: 'kuznia', rep: 16, money: 2000, eff: 1.12, quality: 0.97, orders: 0 }
  ];
}

/** Пропозиція конкурента як множник до базової ціни, або null, якщо процес ще не освоєно */
export function rivalBid(r, tpl, day) {
  const def = RIVALS.find(x => x.id === r.id);
  const since = def.learns[tpl.process];
  if (since == null || day < since) return null;
  if (Math.random() < 0.25) return null; // не на всі тендери встигають
  const fresh = Math.min(1, (day - since) / 6);       // щойно освоєний процес — дорожче
  return +(r.eff * (1.12 - 0.12 * fresh) * (0.9 + Math.random() * 0.16)).toFixed(3);
}

/** Щоденний розвиток: суперники потроху вдосконалюють технологію */
export function rivalDay(r, day) {
  r.eff = Math.max(0.82, r.eff * 0.996);
  if (day % 5 === 0) r.rep += 1;
}
