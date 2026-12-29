// Перехрестя, де головна дорога повертає, і кільця: якими шляхами їдуть, хто кому поступається, коли рушати. Чистий модуль: без THREE і DOM.
//
// Перехрестя (world.network.junctions): { id, kind: 'T' | 'X' | 'round', s, x, z, r, light, arms: [{ id, a, main, stop, len, at(d, out) }] }
//   x, z – де сходяться осі плечей; a – куди плече йде від центра: курс, рад, як у грі – уперед (−sin a, −cos a), праворуч (cos a, −sin a), ліворуч курс росте; r – радіус осі головної в повороті, на кільці – середини смуги; entry – дуга в'їзду на кільце;
//   main – головна дорога; stop – м від центра до стоп-лінії; at(d, out) – точка осі плеча { x, z, heading } за d м від центра, heading – назовні (немає – плече пряме).
// Учасник: { path, d, v, len, a, top, side, soft, go } – d: м уздовж свого шляху до носа, a – розгін, top – найбільша швидкість, side – бік, з яким він проходить дуги, go – вже вирішив їхати й не зупиниться, held – скільки секунд стоїть біля лінії, stood – скільки стоїть загалом, разом із чергою, by – кого зараз пропускає, tail – перед ним до лінії ще хтось є, plan – перед ким (1) і після кого (−1) вирішив їхати, firm – не пропускає з ввічливості (гравець).
const LANE = 1.875, NEAR = 2.9;                      // середина смуги від осі, м; ближче за це два шляхи заважають один одному (дві ширини навпіл і запас)
const TAU = Math.PI * 2, HALF = Math.PI / 2;
export const GAP = { cross: 1.2, merge: 2.4, after: 0.4, soft: 4, side: 1.6, slow: 1.4, keep: 20, long: 12, polite: 25, patient: 20, cycle: 20 }, GAP_SNOW = { polite: 30, patient: 20, cycle: 30 };   // у сніг терплять довше: рушають і стають повільніше; patient однаковий, інакше машина збоку стояла б і все своє зелене, і чуже
const OWN = 6;   // с: стільки гравець стоїть на своєму зеленому, перш ніж його пропустять усі, хто може спокійно стати
const LET = 8;   // с: довше перед колом нікого не пропускають – раптом той, хто чекає, сам не може рушити
// cross, merge – запас часу перед тим, кого пропускають, с; after – після нього; soft – v²/soft м до лінії: далі рішення «їхати» вже не міняється (в автопоїзда me.soft = 2.2);
// side – бік на дузі, slow – гальмування перед нею, м/с²; keep – за скільки метрів до дуги чекають, доки на ній автопоїзд; long – довший за це, м, зрізає причепом; polite – стільки секунд машина стоїть (разом із чергою), перш ніж її пропустить той, хто має перевагу; patient – після стількох секунд перед нею вже стають, а не лише вповільнюються
const norm = a => ((a % TAU) + TAU) % TAU, turn = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Фази для бічних плечей: зелений лише тоді, коли в головної червоний, із секундою пустого перехрестя до й після. p – секунда циклу 43 с головної (24 зелений, 3 жовтий, 16 червоний) */
/**
 * Світлофор перехрестя: дві фази за напрямками. Плечі одне навпроти одного мають зелене разом, сусідні – по черзі, тож ніхто не їде своїм зеленим упоперек чужого.
 * g – фаза плеча (0 або 1, див. axes), p – с від початку її зеленого: GREEN с зелене, YELLOW с жовте, далі червоне; CLEAR с між фазами червоне всім
 */
export const LIGHT = { green: 20, yellow: 3, clear: 2 }; const TURN_S = LIGHT.green + LIGHT.yellow + LIGHT.clear, FULL = 2 * TURN_S;
export const armPhase = (t, off = 0, g = 0) => (((t + off - g * TURN_S) % FULL) + FULL) % FULL;
export const armLight = (t, off, g) => { const p = armPhase(t, off, g); return p < LIGHT.green ? 'green' : p < LIGHT.green + LIGHT.yellow ? 'yellow' : 'red'; };
/** id плеча → 0 або 1: 0 – плече, яким траса входить у вузол, і те, що навпроти нього */
export const axes = j => { const a0 = (j.arms.find(a => a.ring === 'in') ?? j.arms.find(a => a.main) ?? j.arms[0]).a; return new Map(j.arms.map(a => [a.id, Math.abs(Math.sin(a.a - a0)) < 0.7 ? 0 : 1])); };

export function createJunction(j, { lane = LANE } = {}) {
  const round = j.kind === 'round', arms = new Map(j.arms.map(a => [a.id, a])), R = j.r ?? (round ? 17 : 30), RE = j.entry ?? 24, mains = j.arms.filter(a => a.main);
  const fwd = a => [-Math.sin(a), -Math.cos(a)], course = (dx, dz) => Math.atan2(-dx, -dz), len = a => a.len ?? 120;
  // головна повертає: дуга радіуса R між двома плечима; tang – де вона починається, м від центра
  const bend = !round && mains.length === 2 ? Math.PI - Math.abs(turn(mains[0].a - mains[1].a)) : 0, tang = bend > 0.05 ? R * Math.tan(bend / 2) : 0;
  const axis = (a, d, o = {}) => { if (a.at) return a.at(d, o); const [x, z] = fwd(a.a); o.x = j.x + x * d; o.z = j.z + z * d; return o; };
  /** Точка смуги плеча a за d м від центра: inward – їде до центра. Смуга завжди праворуч від осі за ходом */
  const at = (a, d, inward) => { const p = axis(a, d), q = p.heading === undefined && axis(a, d + 0.5), h = q ? course(q.x - p.x, q.z - p.z) : p.heading, s = inward ? -lane : lane; return [p.x + Math.cos(h) * s, p.z - Math.sin(h) * s, inward ? h + Math.PI : h]; };
  const bezier = ([ax, az, ah], [bx, bz, bh], out, k = 0.38) => { const L = Math.hypot(bx - ax, bz - az) * k, [fx, fz] = fwd(ah), [gx, gz] = fwd(bh); for (let i = 1; i < 40; i++) { const t = i / 40, u = 1 - t; out.push([u ** 3 * ax + 3 * u * u * t * (ax + fx * L) + 3 * u * t * t * (bx - gx * L) + t ** 3 * bx, u ** 3 * az + 3 * u * u * t * (az + fz * L) + 3 * u * t * t * (bz - gz * L) + t ** 3 * bz]); } };
  const stopOf = a => a.stop ?? (round ? R + 7 : (a.main ? Math.max(tang, 8) : 8) + 2), CUT = a => Math.max(9, !a.main ? 0 : a.at && a.stop ? a.stop - 9 : tang);

  /** Шлях із плеча from у плече to: точки через 1 м, стоп-лінія stop, від in до out – саме перехрестя */
  function build(from, to) {
    const A = arms.get(from), B = arms.get(to), raw = [], push = (a, d0, d1, inward) => { const n = Math.max(1, Math.round(Math.abs(d1 - d0))); for (let i = 0; i <= n; i++) raw.push(at(a, d0 + (d1 - d0) * i / n, inward)); };
    const along = !round && A.main && B.main && from !== to; const ca = CUT(A), cb = CUT(B);
    if (round) {
      // як тягач: праворуч дугою RE на коло, лівою дугою колом, праворуч дугою RE у плече
      const off = lane + RE, ya = Math.sqrt((RE + R) ** 2 - off * off), hub = (a, s) => { const [x, z] = fwd(a.a); return [j.x + x * ya + Math.cos(a.a) * s * off, j.z + z * ya - Math.sin(a.a) * s * off]; }, phi = ([x, z]) => course(x - j.x, z - j.z);
      const E = hub(A, -1), X = hub(B, 1), f0 = phi(E), f1 = phi(X), all = norm(f1 - f0), arc = ([x, z], r, a0, da) => { const n = Math.max(1, Math.round(Math.abs(da) * r)); for (let i = 0; i <= n; i++) { const a = a0 + da * i / n; const [u, v] = fwd(a); raw.push([x + u * r, z + v * r]); } }, ea = A.a - HALF, eb = f0 + Math.PI, xa = f1 + Math.PI, xb = B.a + HALF;
      // плече може бути вигнуте, а дуга розрахована на пряме: різниця в стику сходить нанівець за EASE м плеча, інакше машина смикнулася б убік
      const EASE = 25, ease = (a, inward, k0, k1, [qx, qz]) => { const [px, pz] = at(a, ya, inward), n = raw.length; push(a, k0, k1, inward); for (let i = n; i < raw.length; i++) { const d = Math.abs(k1 - k0) * (i - n) / (raw.length - 1 - n), u = clamp(1 - (inward ? len(a) - ya - d : d) / EASE, 0, 1), w = u * u * (3 - 2 * u); raw[i] = [raw[i][0] + (qx - px) * w, raw[i][1] + (qz - pz) * w, raw[i][2]]; } };
      if (all > TAU - 0.5 && from !== to) { push(A, len(A), ya, true); bezier(at(A, ya, true), at(B, ya, false), raw); push(B, ya, len(B), false); }
      else { const p0 = fwd(ea), p1 = fwd(xb); ease(A, true, len(A), ya, [E[0] + p0[0] * RE, E[1] + p0[1] * RE]); arc(E, RE, ea, turn(eb - ea)); arc([j.x, j.z], R, f0, all); arc(X, RE, xa, turn(xb - xa)); ease(B, false, ya, len(B), [X[0] + p1[0] * RE, X[1] + p1[1] * RE]); }
    } else if (along && !A.at && tang) {   // уздовж головної, що повертає: справжня дуга осі зі зсувом на смугу
      const side = Math.sign(turn(B.a - A.a - Math.PI)) || 1, h0 = A.a + Math.PI, [fx, fz] = fwd(A.a), cx = j.x + fx * tang - Math.cos(h0) * side * R, cz = j.z + fz * tang + Math.sin(h0) * side * R, rr = R + side * lane;
      push(A, len(A), tang, true); const n = Math.max(2, Math.round(bend * rr)); for (let i = 1; i < n; i++) { const h = h0 + side * bend * i / n; raw.push([cx + Math.cos(h) * side * rr, cz - Math.sin(h) * side * rr]); } push(B, tang, len(B), false);
    } else if (along) { push(A, len(A), 0, true); push(B, 0, len(B), false); }
    else { push(A, len(A), ca, true); bezier(raw.at(-1), at(B, cb, false), raw); push(B, cb, len(B), false); }
    // рівний крок 1 м
    const xs = [], zs = []; let left = 0; for (let i = 1; i < raw.length; i++) { const [ax, az] = raw[i - 1], [bx, bz] = raw[i], l = Math.hypot(bx - ax, bz - az); if (l < 1e-6) continue; let u = left; for (; u <= l; u += 1) { xs.push(ax + (bx - ax) * u / l); zs.push(az + (bz - az) * u / l); } left = u - l; }
    const n = xs.length, ks = new Float32Array(n); for (let i = 3; i < n - 3; i++) { const a = course(xs[i] - xs[i - 3], zs[i] - zs[i - 3]), b = course(xs[i + 3] - xs[i], zs[i + 3] - zs[i]); ks[i] = turn(b - a) / 3; }
    const far = i => Math.hypot(xs[i] - j.x, zs[i] - j.z); let stop = 0, out = n - 1; const sd = stopOf(A), od = round ? R + 5 : CUT(B) + 2; while (stop < n - 1 && far(stop) > sd) { stop++; if (far(stop) > far(stop - 1)) break; } while (out > stop && far(out) > od) out--;
    const path = { id: from + '>' + to, from, to, A, B, along, xs, zs, ks, n, len: n - 1, stop, out, arc0: 0, arc1: 0, left: turn(B.a - A.a - Math.PI) > 0.5, straight: Math.abs(turn(B.a - A.a - Math.PI)) < 0.5 };
    for (let i = 0; i < n; i++) if (Math.abs(ks[i]) > 1 / 60) { path.arc0 ||= i; path.arc1 = i; }
    return path;
  }
  const paths = new Map(), path = (from, to) => { const k = from + '>' + to; let p = paths.get(k); if (!p) paths.set(k, p = build(from, to)); return p; };
  /** Точка шляху за d м від початку: { x, z, heading, curve } */
  /** Кут плавно переходить від точки до точки: сталий на кожному метрі, він стрибав би на дузі, а з ним і передні колеса */
  function place(p, d, o = {}) { const u = clamp(d, 0, p.len), i = Math.min(p.n - 2, Math.floor(u)), t = u - i; o.x = p.xs[i] + (p.xs[i + 1] - p.xs[i]) * t; o.z = p.zs[i] + (p.zs[i + 1] - p.zs[i]) * t; const a = Math.max(0, i - 1), e = Math.min(p.n - 1, i + 2), h0 = course(p.xs[i + 1] - p.xs[a], p.zs[i + 1] - p.zs[a]), h1 = course(p.xs[e] - p.xs[i], p.zs[e] - p.zs[i]); o.heading = h0 + turn(h1 - h0) * t; o.curve = p.ks[i]; return o; }
  /** Спільна ділянка двох шляхів: p їде нею від a0 до a1, q – від b0 до b1; merge – далі їдуть разом (на кільці завжди так). null – не заважають або виїхали з одного плеча */
  const shared = new Map();
  function clash(p, q) {
    if (p.from === q.from) return null; const key = p.id + '|' + q.id; if (shared.has(key)) return shared.get(key); let a0 = -1, a1 = -1, b0 = 1e9, b1 = -1;
    const i0 = Math.max(0, p.stop - 1), j0 = Math.max(0, q.stop - 1), i1 = Math.min(p.n - 1, p.out + 12), j1 = Math.min(q.n - 1, q.out + 12), first = [];
    for (let i = i0; i <= i1; i++) { let hit = false; for (let k = j0; k <= j1; k++) if ((p.xs[i] - q.xs[k]) ** 2 + (p.zs[i] - q.zs[k]) ** 2 < NEAR * NEAR) { hit = true; b0 = Math.min(b0, k); b1 = Math.max(b1, k); } if (hit) { if (a0 < 0) a0 = i; a1 = i; } else if (a0 >= 0 && round) { first.push([a0, a1, b0, b1]); a0 = -1; b0 = 1e9; b1 = -1; } }
    const got = first[0] ?? (a0 < 0 ? null : [a0, a1, b0, b1]), r = got && { a0: got[0], a1: got[1], b0: got[2], b1: got[3], merge: round || (p.to === q.to && got[1] >= p.out) }; shared.set(key, r); return r;
  }
  const axis2 = axes(j);
  /** Колір світлофора для плеча; null – світлофора немає */
  const light = (arm, t) => (!j.light ? null : j.signal ? j.signal.state(axis2.get(arm), t) : armLight(t, j.off ?? 0, axis2.get(arm))), greenLeft = (arm, t) => (j.signal ? j.signal.left(axis2.get(arm), t) : LIGHT.green - armPhase(t, j.off ?? 0, axis2.get(arm)));   // signal – світлофор, що дивиться на потік (signals.js); немає – рівні фази
  /** Чи має той, хто їде шляхом q, перевагу над тим, хто їде шляхом p (обидва ще перед перехрестям) */
  function first(q, p) {
    if (round || p.from === q.from) return false;                       // на кільце: хто вже на ньому, той і має перевагу – це вирішує go
    if (!j.light && !!q.A.main !== !!p.A.main) return !!q.A.main;       // головна дорога
    const rel = turn(q.A.a - p.A.a);                                     // плечі однакового рангу або зелений в обох
    if (Math.abs(Math.abs(rel) - Math.PI) < 0.6) return p.left && !q.left;   // зустрічний: лівий поворот поступається
    return Math.abs(turn(q.A.a - (p.A.a + Math.PI) + HALF)) < HALF;   // перевага того, хто праворуч
  }
  /** Швидкість, з якою їдуть кожним метром шляху: дуга на side м/с², гальмують перед нею завчасно, а розганяються, коли з неї вийшов хвіст */
  const capped = new Map();
  function caps(p, side = GAP.side, long = 4, slow = GAP.slow) {
    const L = Math.round(long), key = `${p.id}|${side}|${L}|${slow}`; let c = capped.get(key); if (c) return c; c = new Float32Array(p.n).fill(99);
    for (let i = 0; i < p.n; i++) { const k = Math.abs(p.ks[i]); if (k > 1e-3) { const u = Math.sqrt(side / k); for (let q = i; q <= Math.min(p.n - 1, i + L); q++) c[q] = Math.min(c[q], u); } } for (let i = p.n - 2; i >= 0; i--) c[i] = Math.min(c[i], Math.sqrt(c[i + 1] ** 2 + 2 * slow)); capped.set(key, c); return c;
  }
  /** Через скільки секунд ніс учасника буде на кожному метрі шляху, якщо йому ніхто не заважає */
  function forecast(q, t, his = false) {   // his – так його бачать інші: гравець може рушити жвавіше, ніж розраховує сам на себе
    const quick = his && q.firm, p = q.path, f = quick ? q.fq ??= { at: new Float32Array(400) } : q.fc ??= { at: new Float32Array(400) }; if (f.t === t && f.p === p && f.d === q.d) return f.at; f.t = t; f.p = p; f.d = q.d; if (f.at.length < p.n) f.at = new Float32Array(p.n + 40);
    const c = caps(p, q.side, q.len), top = Math.max(3, q.top ?? 14), a = quick ? 1.2 : q.a ?? 1.2, end = Math.min(p.n - 1, p.out + 45), i0 = Math.max(0, Math.ceil(q.d)); let v = q.v, s = 0, d = q.d; f.at.fill(0, 0, Math.min(i0, p.n));
    for (let i = i0; i <= end; i++) { const l = i - d, u = Math.min(top, c[i]), w = u < v ? Math.max(u, Math.sqrt(Math.max(0, v * v - 5 * l))) : Math.min(u, Math.sqrt(v * v + 2 * a * l)); s += l / Math.max(0.25, (v + w) / 2); v = w; d = i; f.at[i] = s; } f.at.fill(s, end + 1); return f.at;
  }
  /** Скільки метрів вільно на виїзді того плеча, куди веде p, після всіх, хто вже туди їде: Infinity – ніхто там не стоїть */
  function room(p, me, all) {
    let free = Infinity; for (const q of all) if (q !== me && q.path.to === p.to && q.v < 1.5 && q.d > q.path.out) free = Math.min(free, q.d - q.len - q.path.out);
    if (free === Infinity) return free; for (const q of all) if (q !== me && q.path.to === p.to && (q.go || q.d > q.path.stop) && q.d - q.len < q.path.out + free - 0.1 && !(q.v < 1.5 && q.d > q.path.out)) free -= q.len + 2.5; return free;
  }
  /** Чи має учасник q перевагу над me */
  const prior = (q, me) => first(q.path, me.path);
  /** Чи пропустить a того, хто довго чекає (b), хоча має перевагу: без світлофора – той, хто їде головною; на спільному зеленому бічних – той, хто чекає менше; перед колом – той, хто під'їжджає. Лише коли може спокійно стати; гравець – ніколи */
  const icy = a => (a.side ?? 1.6) < 1, wait = (a, b) => { const G = icy(a) ? GAP_SNOW : GAP; return b.firm ? (j.light ? G.cycle : G.polite) : G.patient; };   // скільки b має простояти, щоб a став і пропустив
  // без світлофора пропускають і того, хто повертає ліворуч із головної: інакше він чекав на всю зустрічну колону
  const yielded = (a, b) => !a.go && !a.firm && (round ? (a.held ?? 0) < LET : j.light ? axis2.get(a.path.from) === axis2.get(b.path.from) && ((b.own ?? 0) > OWN || (a.stood ?? 0) < b.stood && b.stood > wait(a, b)) : (!b.path.A.main || !b.path.along && a.path.along) && !!a.path.A.main) && b.wait && (j.light && !round && (b.own ?? 0) > OWN || (b.stood ?? 0) > (b.firm || j.light ? wait(a, b) : (icy(a) ? GAP_SNOW : GAP).polite)) && a.v * a.v / (icy(a) ? 2 : 3) < a.path.stop - a.d;
  /** Гравцеві щойно загорілося зелене: він рушає, хоч мить тому стояв на червоному. Не рушає – сам пропускає когось іншого, немає місця на виїзді або стоїть без причини */
  const ready = (q, me) => q.firm && !!j.light && !q.full && !(q.by && q.by !== me) && (q.open ?? 0) <= 4;
  /**
   * Чи їхати: null – їхати, не зупиняючись; інакше скільки метрів від носа до місця, де чекати. all – усі учасники біля перехрестя (і me), t – час світлофора.
   * Рішення «їхати» стале: щойно до лінії менше, ніж треба для спокійної зупинки, me.go = true, і далі поступаються вже йому.
   */
  function gate(me, all, t) {
    const p = me.path, dist = p.stop - me.d; if (dist < -0.3) { me.go = true; return null; } if (me.go) return null; if (dist > 90) return dist;
    const st = light(p.from, t), hold = Math.max(0, dist); me.full = false; if (st === 'red' || (st === 'yellow' && me.v * me.v / 5 < dist)) { me.by = null; return hold; }
    const my = forecast(me, t), when = i => my[Math.min(p.n - 1, Math.max(0, Math.round(i)))], calm = Math.min(1, (me.held ?? 0) / 40);   // довго чекає – задовольняється меншим запасом
    if (st === 'green' && dist > me.v * me.v / 4) {   // на зелений не встигає або хвіст не звільнить вузол, доки червоне всім, – спокійно гальмує
      const left = greenLeft(p.from, t); if (when(p.stop) + 0.4 > left || !me.firm && when(p.stop + 25 + me.len) > left + LIGHT.yellow + LIGHT.clear) return hold;   // гравця це не тримає: доки його причіп на вузлі, ніхто інший не рушить
    }
    if (room(p, me, all) < me.len + 2.5) { me.full = true; return hold; }                 // на виїзді немає місця: перехрестя й кільце не займати
    const plan = me.plan ??= new Map(); plan.clear(); const lead = me.tail = all.some(q => q !== me && q.path.from === p.from && q.d > me.d && q.d - q.len < p.stop); for (const q of all) {
      if (q === me || q.path.from === p.from) continue;
      if (q.firm && !round && q.path.to === p.from && !q.path.straight && (q.go || q.d > q.path.stop) && q.d - q.len < q.path.out) { me.by = q; return hold; }   // автопоїзд повертає на моє плече: причіп іде всередину дуги, далеко від шляху тягача, – рушати, коли мине хвіст
      const c = clash(p, q.path); if (!c || q.d - q.len > c.b1 + 1) continue; const past = q.d > q.path.stop + 0.3;
      if (me.firm && q.plan?.get(me.id) === -1 && q.d + q.v * q.v / (icy(q) ? 2 : 3) < c.b0 - 2) continue;   // рушив, але вирішив проїхати після гравця і ще може стати перед перетином: інакше обидва пропускали б одне одного
      if (!q.go && !past) { if (yielded(q, me)) continue; if (!prior(q, me) && !yielded(me, q)) continue; } const qs = light(q.path.from, t); if (!q.go && !past && ((qs && qs !== 'green') || (q.wait && !ready(q, me) && !yielded(me, q)) || (q.tail && q.v < 1))) continue;   // стоїть на червоний, сам чекає або стоїть за іншим – не заважає
      if (qs === 'green' && !q.go && !past && !q.firm && q.v > 0.5 && forecast(q, t, true)[q.path.stop] + 0.4 > greenLeft(q.path.from, t) && q.path.stop - q.d > q.v * q.v / 4) continue;   // на своє зелене не встигне й стане: чекати його нема чого
      if ((round || (q.stood ?? 0) > wait(me, q) && (me.held ?? 0) < LET) && yielded(me, q)) { me.by = q; return hold; }   // на колі проміжку між машинами замало, а на перехресті в щільній колоні його немає зовсім: стати й дати йому рушити
      const its = forecast(q, t, true), end = c.merge ? Math.min(c.b1, c.b0 + 3) : c.b1, gone = past && q.v < 0.8 && q.d < end + q.len ? 1e9 : its[Math.min(q.path.n - 1, Math.round(end + q.len))] * 1.1;
      const ahead = when(c.merge ? c.a0 + me.len : c.a1 + me.len + 1) + (c.merge ? GAP.merge : GAP.cross) * (1 - 0.45 * calm) < its[c.b0] * 0.95, behind = when(c.a0) > gone + GAP.after;
      if (!ahead && !behind) { me.by = q; return hold; } if (q.go || past || (q.firm && !ahead)) plan.set(q.id, ahead ? 1 : -1);   // гравець має знати, що його пропускають, ще до того, як рушить
    }
    me.by = null; if (!lead && dist < me.v * me.v / (me.soft ?? GAP.soft) + 2) me.go = true; return null;
  }
  /** Чи вже попереду за ходом на спільній ділянці той, хто їде шляхом q (d2), відносно того, хто їде шляхом p (d1). null – шляхи не зливаються */
  const leads = (p, d1, q, d2) => { const c = clash(p, q); return !c || !c.merge ? null : d2 - c.b0 > d1 - c.a0; };
  /** Чи їде a перед b, коли обоє вже рушили: так вирішив той, хто рушив другим. 1 – перед, −1 – після, 0 – не домовлялися */
  const order = (a, b) => a.plan?.get(b.id) ?? -(b.plan?.get(a.id) ?? 0);
  /** На дузі головної автопоїзд, його причіп зрізає: зустрічний чекає за GAP.keep м до дуги. null – не треба або вже запізно спокійно стати */
  function aside(me, all, t) {
    const p = me.path; if (!p.along || !p.arc1) return null; const dist = p.arc0 - GAP.keep - me.d;
    // уже стоїть біля лінії: рушає після довгого, що їде назустріч; обидва довгі щойно рушають – першим гравець, далі за номером
    if (dist <= 0 && me.d < p.stop + 1 && me.v < 2 && !me.firm) for (const q of all) if (q !== me && q.path.along && q.path.from !== p.from && q.len > GAP.long && q.d > q.path.stop - 14 && q.d - q.len < q.path.arc1 + 2 && (q.v > 1 || !q.tail && !q.wait && me.len > GAP.long && (q.firm || q.id < me.id))) return 0;
    if (dist < -1 || me.v * me.v / 5 > dist + 1 || dist > 90) return null;
    // гравець – першим: зустрічний, що вже стоїть біля лінії або ще встигає спокійно стати за GAP.keep м до дуги, за цим самим правилом чекає на нього
    // На своєму червоному гравець на це не розраховує: зустрічний довгий саме рушає на своє зелене, тож місце, де чекати, відоме здалеку й не стрибає ближче
    const mine = !me.firm || t === undefined || me.d > p.stop + 0.3 || (light(p.from, t) ?? 'green') === 'green';
    // Рішення стале: щойно він побачив гравця й почав гальмувати, він іде рівно межею «ще встигає», і без цього гравець за крок до дуги теж ставав би різко
    const waits = q => { if (!me.firm || q.firm || !mine) return false; const gap = q.path.arc0 - GAP.keep - q.d, w = q.v * q.v; if (q.v < 1 && q.d < q.path.stop + 1) return true; if (w / (icy(q) ? 2 : 3) < gap) { if (me.d > p.arc0 - 25 - me.v * 2) q.gives = p; return true; } if (w / 5 > gap + 1) return false; if (me.v * me.v / 3 > dist + 1) q.gives = p; return q.gives === p; };   // гравець уже не стане спокійно, а він ще може – чекає він
    for (const q of all) if (q !== me && !waits(q) && q.path.along && q.path.from !== p.from && q.len > GAP.long && q.d > q.path.arc0 - 25 - q.v * 2 && q.d - q.len < q.path.arc1 + 2) return Math.max(0, dist); return null;
  }
  return { id: j.id, j, round, arms, path, place, clash, first, light, caps, forecast, gate, aside, room, leads, order, tang };
}
