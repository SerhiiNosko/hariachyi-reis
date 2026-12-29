// Запобіжник від глухих кутів: гравець не стоїть через потік довше за 45 с. Чистий модуль: без THREE і DOM.
// Правила потоку ввічливі, і зрідка кілька машин чекають одна на одну по колу. Тоді від гравця йдемо ланцюжком «хто через кого стоїть» до першої машини й розв'язуємо його:
//   15 с – увесь ланцюжок дістає дозвіл їхати (c.must – до якої миті): «поступися» на нього не діє, а кузови інших – діють завжди;
//   30 с – кого з кабіни не видно, той зникає; хто перший і на видноті – з'їжджає на узбіччя (c.shoo), а на перехресті здає назад (c.retreat);
//   далі дозвіл поновлюється кожні 6 с.
// Окремо: гравець стоїть 15 с не через потік (зачепив припаркованих, уперся в розбиту чи в паркан), а ззаду впритул хтось чекає. Тоді черга позаду здає назад, щоб за причепом було 8 м: є куди від'їхати (c.give – до якої миті, c.giveTo – від кого, c.giveGap – скільки лишити).
// Не чіпає: червоне світло, зайнятий перехід, череду, розворот гравця, машини після удару й з аварійкою. Спрацювання – у log: якщо їх більше ніж одне на годину, шукати причину, а не радіти запобіжникові.
export const UNJAM = { go: 15, clear: 30, again: 6, near: 15, seen: 160, back: 60, links: 40, room: 8, next: 3, around: 45 };

/**
 * cars – машини потоку. Кожна сама каже, через кого стоїть: c.why – машина попереду, c.deny – хто не пускає у смугу, c.by – кого пропускає на перехресті (машина, її учасник { id } або 'player'), c.red – стоїть на законну вимогу.
 * remove(c) – прибрати машину з потоку
 */
export function createUnjam({ cars, remove }) {
  let still = 0, step = 0, next = 0, t = 0, from = 0, stay = 0, gave = false; const chain = [], log = [];
  const idle = c => c.numb ?? 0, whole = q => (q == null || q === 'player' ? q : q.id === 'player' ? 'player' : q.car ?? cars[q.id] ?? null);
  /** Через кого стоїть машина c: машина, 'player' або null */
  function cause(c) { const q = c.mode === 'cross' ? (c.wait ? c.by ?? c.why : c.why) : c.mode === 'lane' ? c.why : c.deny ?? c.why; return whole(q); }
  /** Чи видно машину з кабіни: до 160 м попереду або до 60 м позаду, у дзеркалах */
  function seen(c, eye) { if (!eye) return true; const x = c.x - eye.x, z = c.z - eye.z, far = Math.hypot(x, z), front = -Math.sin(eye.heading) * x - Math.cos(eye.heading) * z > -8; return far < (front ? UNJAM.seen : UNJAM.back); }
  /** Ланцюжок від first: 'stuck' – усі стоять без законної причини, 'red' – перший стоїть законно, 'flow' – хтось їде або це машина після удару */
  function follow(first) {
    chain.length = 0; let c = first; while (c && c !== 'player' && chain.length < UNJAM.links) {
      if (chain.includes(c)) break; if (c.red) return 'red'; if (c.v > 0.3) return 'flow'; if (c.body || c.limp || c.mode === 'park' || c.id >= 1000) { if (chain.length) break; return 'flow'; }   // уперлися в того, хто стоїть за своїми правилами: розв'язує той, хто перед ним
      chain.push(c); c = cause(c);
    }
    return 'stuck';
  }
  /** Чи стоїть гравець не через потік: попереду нікого або той, хто сам уже не поїде */
  const alone = q => q === null || q !== 'player' && (!!q.body || !!q.limp || q.mode === 'park' || q.id >= 1000);
  /** Чергу позаду причепа посунути назад: перший лишає 8 м, решта – по 3 м одне від одного */
  function giveRoom(me) {
    const line = me.behind(); if (line[0]?.stuck > 0 && stay < UNJAM.around) return;   // збирається об'їхати: спершу хай спробує
    let to = 'player', n = 0; for (const c of line) { if (c.mode === 'cross') c.retreat = t + 1; else { c.give = t + 1; c.giveTo = to; c.giveGap = n ? UNJAM.next : UNJAM.room; } to = c; n++; }
    if (n && !gave) { gave = true; log.push({ t: +t.toFixed(0), step: 0, still: +stay.toFixed(0), cars: ['гравцеві нікуди від\'їхати, позаду ' + n], s: +me.s.toFixed(0) }); }
  }
  return {
    log, chain, get still() { return still; },
    /** Скільки разів спрацював: щоразу, коли гравець простояв 15 с через тих, хто сам нікуди не їде */
    get count() { return log.filter(q => q.step === 1).length; },
    /** me: { v, s – м уздовж дороги, first – через кого стоїть гравець (машина, учасник або null), red – стоїть на законну вимогу чи у дворі, eye – кабіна { x, z, heading }, wait – перехрестя просить почекати, behind() – хто стоїть чергою за причепом, від ближчого } або null */
    update(dt, now, me) {
      t = now; for (const c of cars) c.numb = c.active && c.v < 0.2 ? (c.numb ?? 0) + dt : 0;
      if (!me || Math.abs(me.v) > 2 || Math.abs(me.s - from) > 6) { still = step = stay = 0; gave = false; from = me?.s ?? 0; return; }   // підповз на метр – однаково стоїть
      if (!me.red && !me.wait && alone(whole(me.first))) { if (Math.abs(me.v) < 0.3) stay += dt; } else if (Math.abs(me.v) < 0.3) stay = 0;
      if (stay > UNJAM.go && me.behind) giveRoom(me);
      const first = Math.abs(me.v) > 0.3 ? null : whole(me.first); if (!first || first === 'player') return;
      const how = me.red ? 'red' : follow(first); if (how === 'red') return; still += dt; if (how !== 'stuck' || still < UNJAM.go || idle(first) < UNJAM.go || t < next && step > 0 && !(step < 2 && still >= UNJAM.clear)) return;
      const head = chain.at(-1), say = n => log.push({ t: +t.toFixed(0), step: n, still: +still.toFixed(0), cars: chain.map(c => `${c.kind}#${c.id} ${c.mode === 'cross' ? c.path?.id : c.mode}`), s: +head.s.toFixed(0) });
      if (still >= UNJAM.clear && step < 2) {
        step = 2; say(2); for (const c of [...chain]) if (!seen(c, me.eye)) { remove(c); chain.splice(chain.indexOf(c), 1); }
        const h = chain.at(-1); if (h) { if (h.mode === 'cross') h.retreat = t + 5; else if (h.mode === 'lane' || h.mode === 'halt' || h.mode === 'join') h.shoo = t + 14; }
      } else if (step === 0) { step = 1; say(1); }
      for (const c of chain) if (!(c.retreat > t) && !(c.shoo > t)) c.must = t + UNJAM.again + 2; next = t + UNJAM.again;
    },
  };
}
