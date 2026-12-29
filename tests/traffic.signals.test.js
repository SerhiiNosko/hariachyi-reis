import test from 'node:test'; import assert from 'node:assert/strict';
import { FLOW, createSignal } from '../src/traffic/signals.js'; import { LIGHT } from '../src/traffic/junction.js';
const H = 1 / 30, none = { any: false, late: false }, some = { any: true, late: false }, queue = { any: true, late: true };
/** Ганяє світлофор T с; who(q, t) – кого видно на фазі q. Повертає проміжки зеленого [{ q, from, to }] */
function run(who, T, off = 0, each = () => {}) { const s = createSignal(off), out = []; let was = [null, null]; for (let i = 0; i < T / H; i++) { const t = i * H; s.step(t, q => who(q, t)); for (const q of [0, 1]) { const st = s.state(q, t); if (st === 'green' && was[q] !== 'green') out.push({ q, from: t, to: T }); if (st !== 'green' && was[q] === 'green') out.findLast(g => g.q === q).to = t; was[q] = st; } each(s, t); } return out; }

test('світлофор за потоком: обидві фази ніколи не їдуть разом, а між ними 2 с червоного всім', () => {
  for (const off of [0, 17, 34, 51]) { let clear = 0, turns = 0, last = null; const g = run(() => queue, 400, off, (s, t) => { const a = s.state(0, t), b = s.state(1, t); assert.ok(a === 'red' || b === 'red', `обидва не червоні на ${t}`); if (a === b) clear += H; if (a === 'green') { if (last === 1) turns++; last = 0; } else if (b === 'green') { if (last === 0) turns++; last = 1; } }); assert.ok(turns >= 10); assert.ok(clear > turns * (LIGHT.clear - 0.1) && clear < (turns + 1.2) * (LIGHT.clear + 0.1), `${clear} с на ${turns} змін`); for (const x of g.slice(1, -1)) assert.ok(x.to - x.from >= FLOW.least - 0.1 && x.to - x.from <= FLOW.most + 0.1, `зелене ${x.to - x.from}`); }
});
test('збоку нікого – зелене не гасне; хтось під’їхав – дістає своє, щойно черга розійшлася', () => {
  const only = run(q => (q === 0 ? queue : none), 300); assert.equal(only.length, 1); assert.equal(only[0].to, 300);
  const g = run((q, t) => (q === 0 ? (t < 100 ? queue : some) : t > 90 ? some : none), 160).find(x => x.q === 1); assert.ok(g.from > 100 && g.from < 100 + FLOW.notice + LIGHT.yellow + LIGHT.clear + 0.2, `зелене збоку на ${g.from}`);
});
test('збоку черга, на головній потік не вщухає: чекати не довше за найдовше зелене', () => { const g = run(() => queue, 400); for (const q of [0, 1]) { const m = g.filter(x => x.q === q); for (let i = 1; i < m.length; i++) assert.ok(m[i].from - m[i - 1].to <= FLOW.most + 2 * (LIGHT.yellow + LIGHT.clear) + 0.2); } });
test('стан наперед не бреше: якщо зелене має горіти ще notice с, воно горить; минуле теж правдиве', () => {
  const log = []; run((q, t) => (Math.sin(t / 9 + q * 2) > -0.3 ? queue : none), 300, 17, (s, t) => { log.push([s.state(0, t), s.state(1, t), s.state(0, t + 5), s.state(1, t + 5), s.state(0, t - 0.5), s.state(1, t - 0.5)]); });
  for (let i = 30; i + 150 < log.length; i++) for (const q of [0, 1]) { assert.equal(log[i][2 + q], log[i + 150][q], `за 5 с, кадр ${i}`); assert.equal(log[i][4 + q], log[i - 15][q], `пів секунди тому, кадр ${i}`); }
});
test('у справжньому потоці ніхто не стоїть на червоному довше, ніж триває найдовше чуже зелене: і на бічних плечах теж', async () => {
  const { createTrafficSim } = await import('../src/traffic/sim.js'), { createLayout } = await import('../src/world/layout.js'); const LONG = FLOW.most + 2 * (LIGHT.yellow + LIGHT.clear) + 1; let sides = 0, most = 0;
  for (const [map, id] of [['east', 'x_valky'], ['kremenchuk', 'kriukiv_turn']]) { const net = createLayout(map).roads.network, sim = createTrafficSim(net, { count: 28, seed: 5 }), l = sim.lights.find(q => q.id === id), N = sim.nodes.list.find(n => n.j.id === id), red = new Map(); for (let i = 0; i < 600 * 30; i++) { sim.update(H, l.s, null); const now = new Set(); for (const c of N.X.cars) { if (c.d > c.path.stop || c.path.stop - c.d > 12 || c.v > 0.3 || l.stateFor(c.path.from) !== 'red') continue; now.add(c.id); const w = (red.get(c.id) ?? 0) + H; red.set(c.id, w); most = Math.max(most, w); if (!N.j.arms.find(a => a.id === c.path.from).ring && w > 1 && w < 1 + H * 1.5) sides++; } for (const k of red.keys()) if (!now.has(k)) red.delete(k); } }
  assert.ok(sides > 5, `бічних на червоному лише ${sides}`); assert.ok(most <= LONG, `стояв на червоному ${most.toFixed(0)} с`);
});
