// Поштовхи, яких немає у фізиці: повітря від зустрічної фури та ями. Лише для вигляду, траєкторії не торкається.
// Кузов – згасаючий маятник, який штовхнули раз: крен найбільший за 0,2 с, за 1,2 с усе стихає. Напівпричіп відгукується трохи пізніше.
const RAD = Math.PI / 180, LEAN = 0.6 * RAD, STEP = 1 / 120, LATE = 0.22;
/** Удар найбільшої сили (k = 1): крен рами, кабіни й кузова причепа, рад; просідання, м; клювання носом, рад */
const BUMP = { chassis: 0.8 * RAD, cab: 1.7 * RAD, trailer: 1.1 * RAD, heave: 0.022, cabHeave: 0.052, trailerHeave: 0.022, pitch: 0.8 * RAD, hop: 0.30 * RAD, hopHeave: 0.006 };   // hop – міст підскакує на шинах: дрібне швидке тремтіння, з якого й видно, що це яма, а не хвиля
/** Маятник із частотою f, Гц, і згасанням z; push(1) дає найбільше відхилення 1. */
function pendulum(f, z) {
  const w = 2 * Math.PI * f, q = Math.sqrt(1 - z * z), v1 = w * Math.exp(z / q * Math.acos(z)); let x = 0, v = 0;
  return { push(a) { v += a * v1; }, step(h) { v -= (w * w * x + 2 * z * w * v) * h; x += v * h; if (Math.abs(x) + Math.abs(v) < 1e-5) x = v = 0; return x; }, clear() { x = v = 0; } };
}
export function createSway() {
  const front = pendulum(1, 0.5), rear = pendulum(0.85, 0.5), late = []; let acc = 0, wa = 0, wb = 0;
  // ями: пружини осей жорсткіші за крен від вітру й гаснуть за два-три коливання
  const B = { roll: pendulum(1.7, 0.28), drop: pendulum(2.1, 0.30), nose: pendulum(1.9, 0.32), cabDrop: pendulum(1.5, 0.26), hop: pendulum(6.5, 0.16), tRoll: pendulum(1.5, 0.26), tDrop: pendulum(1.9, 0.28) }, b = { roll: 0, drop: 0, nose: 0, cabDrop: 0, hop: 0, tRoll: 0, tDrop: 0 }, soft = x => Math.tanh(x / 1.4) * 1.4;
  const s = {
    /** Крен, рад: чимось додатний – верх ліворуч (як rotation.z у three.js, перед – −Z). */
    chassis: 0, cab: 0, trailer: 0,
    /** Просідання, м, і клювання носом, рад: лише від ям. */
    heave: 0, cabHeave: 0, trailerHeave: 0, pitch: 0,
    /** side – куди штовхає: +1 праворуч (фура пройшла ліворуч), −1 ліворуч, як traffic.gust.side; k – сила 0…1. */
    push(side, k = 1) { const a = -Math.max(0, Math.min(1, +k || 0)) * Math.sign(+side || 0); if (!a) return; front.push(a); late.push(LATE, a); },
    /** Колесо в ямі: part – 'front' | 'rear' | 'trailer', side +1 – праве, k – сила 0…1. Машина просідає тим боком, яким заїхала. */
    bump(part, side, k) { const a = Math.max(0, Math.min(1, +k || 0)), q = -Math.sign(+side || 0) * a; if (!a) return; if (part === 'trailer') { B.tRoll.push(q * 0.7); B.tDrop.push(-a * 0.7); } else { const f = part === 'front'; B.roll.push(q * (f ? 1 : 0.6)); B.drop.push(-a * (f ? 1 : 0.7)); B.cabDrop.push(-a * (f ? 1 : 0.3)); B.hop.push(-a * (f ? 1 : 0.6)); B.nose.push(f ? -a : a * 0.6); } },
    /** Удар об перешкоду: (dx, dz) – куди штовхнуло машину в її системі, k – сила 0…1. Спереду – кабіна клює носом, збоку – хилиться. */
    hit(dx, dz, k) { const a = Math.max(0, Math.min(1, +k || 0)); if (!a) return; B.nose.push(-dz * 2.4 * a); B.roll.push(dx * 1.5 * a); B.tRoll.push(dx * 0.9 * a); B.cabDrop.push(-0.5 * a); },
    step(dt) {
      acc = Math.min(acc + dt, 0.1); 
      while (acc >= STEP) { acc -= STEP; for (let i = 0; i < late.length; i += 2) if ((late[i] -= STEP) <= 0) { rear.push(late[i + 1]); late.splice(i, 2); i -= 2; } wa = front.step(STEP); wb = rear.step(STEP); for (const n in B) b[n] = soft(B[n].step(STEP)); }
      const a = Math.max(-1.3, Math.min(1.3, wa)), c = Math.max(-1.3, Math.min(1.3, wb)); s.chassis = a * 0.4 * LEAN + b.roll * BUMP.chassis; s.cab = a * 0.6 * LEAN + b.roll * BUMP.cab; s.trailer = c * 0.6 * LEAN + b.tRoll * BUMP.trailer;
      s.heave = b.drop * BUMP.heave; s.cabHeave = b.cabDrop * BUMP.cabHeave + b.hop * BUMP.hopHeave; s.trailerHeave = b.tDrop * BUMP.trailerHeave; s.pitch = b.nose * BUMP.pitch + b.hop * BUMP.hop;
    },
    clear() { front.clear(); rear.clear(); late.length = 0; wa = wb = 0; for (const n in B) { B[n].clear(); b[n] = 0; } s.chassis = s.cab = s.trailer = s.heave = s.cabHeave = s.trailerHeave = s.pitch = 0; }
  };
  return s;
}
