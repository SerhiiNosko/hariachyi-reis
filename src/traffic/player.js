// Де гравець на кільці: стан для sim.js. Чиста функція – та сама в грі й у перевірках.
const P = {}, A = {}, T = {}, C = {};
/** b, tb – прямокутники тягача й напівпричепа { x, z, heading, hw, hl, speed }; пише в pl, повертає s тягача (або причепа, якщо тягач уже у дворі) чи null */
export function readPlayer(net, b, tb, pl) {
  (pl.parts ??= [])[0] = b; pl.parts[1] = tb;
  const at = net.project(b.x, b.z, P), ring = at && (net.junctions ?? []).find(j => j.kind === 'round' && (b.x - j.x) ** 2 + (b.z - j.z) ** 2 < (j.r + 9) ** 2);
  if (ring) {   // на колі lat сягає 17 м, а курс повертається на всі боки: напрямок лишається той, з яким в'їхав
    Object.assign(pl, { on: true, cross: false, gateS: null, s: at.s, lat: at.lat, tail: at.lat, dir: pl.on && !pl.cross && pl.dir ? pl.dir : 1, v: b.speed, front: b.hl, rear: Math.hypot(tb.x - b.x, tb.z - b.z) + tb.hl, hw: b.hw, round: ring.id }); return at.s;
  }
  pl.round = null; pl.on = !!at && Math.abs(at.lat) < 9; pl.gateS = at && Math.abs(at.lat) > 7 && Math.abs(b.speed) < 0.6 ? at.s : null;
  if (!pl.on) {   // тягач уже у дворі, а причіп ще перетинає дорогу: дорогу перекрито
    let near = 5.5, s = null, side = 1; for (const q of [-1, -0.5, 0, 0.5, 1]) { const c = net.project(tb.x + Math.sin(tb.heading) * tb.hl * q, tb.z + Math.cos(tb.heading) * tb.hl * q, C); if (c && Math.abs(c.lat) < near) { near = Math.abs(c.lat); s = c.s; } if (c && Math.abs(c.lat) > 5.5) side = Math.sign(c.lat); }
    if (s === null) return at?.s ?? null; Object.assign(pl, { on: true, gateS: null, s, lat: side * 9, tail: side * 9, cross: true, dir: 1, v: 0, front: 3, rear: 3, hw: 7 }); return s;
  }
  net.at(at.s, A); const c = Math.cos(b.heading - A.heading); pl.s = at.s; pl.lat = at.lat; pl.cross = Math.abs(c) < 0.6;
  if (pl.cross) { pl.dir = 1; pl.v = 0; pl.front = pl.rear = 3; pl.hw = 7; return at.s; }        // виїжджає з двору чи розвертається: перекрив обидві смуги
  pl.dir = c > 0 ? 1 : -1; pl.v = b.speed; pl.front = b.hl; pl.rear = Math.hypot(tb.x - b.x, tb.z - b.z) + tb.hl; pl.hw = b.hw;
  const k = tb.hl * 0.9, r = net.project(tb.x + Math.sin(tb.heading) * k, tb.z + Math.cos(tb.heading) * k, T); pl.tail = r ? r.lat : at.lat;   // де задній край причепа
  return at.s;
}
