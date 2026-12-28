// Написи на спорудах (INFO.labels у landmarks/<id>.js): один атлас і один меш на весь світ, тобто один виклик малювання.
// Атлас – біла маска, колір літер – у вершинах: однаковий напис різного кольору займає одне місце, а краї не темнішають.
// Напис із полем slot порожній у моделі: його текст дає гра, наприклад температуру для «градусника».
import * as THREE from 'three';
import { worldMat } from './shared.js';

const W = 1024, GAP = 6, F = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
/** Розмір клітинки в атласі: великі літери – 128 пікселів заввишки, дрібні – 64 */
export function cellSize(l) { const h = l.h >= 0.7 ? 128 : 64, k = Math.min(1, (W - 2 * GAP) / (h * l.w / l.h)); return [Math.round(h * k * l.w / l.h), Math.round(h * k)]; }
export const cellKey = l => (l.slot ? `slot:${l.slot}` : l.text) + '|' + cellSize(l).join('×');
/** Розкласти клітинки рядками; повертає { cells: Map(ключ → { x, y, w, h, l }), H } */
export function packLabels(list) {
  const cells = new Map(); let x = GAP, y = GAP, row = 0;
  for (const l of [...list].sort((a, b) => cellSize(b)[1] - cellSize(a)[1])) { const k = cellKey(l); if (cells.has(k)) continue; const [w, h] = cellSize(l); if (x + w + GAP > W) { x = GAP; y += row + GAP; row = 0; } cells.set(k, { x, y, w, h, l }); x += w + GAP; row = Math.max(row, h); }
  return { cells, H: Math.max(64, y + row + GAP) };
}
/** Температура для табло, °C: літо, як на полях; найтепліше о 15:00. Мінус – типографський */
export function temperature(weather, hours) {
  const [mid, amp] = { rain: [15, 2], snow: [-6, 2] }[weather] ?? [22, 6], t = Math.round(mid + amp * Math.cos((hours - 15) / 12 * Math.PI)); return (t > 0 ? '+' : t < 0 ? '−' : '') + Math.abs(t);
}

export function createLabels() {
  const items = [], slots = new Map(); let ctx = null, tex = null, cells = null;
  const draw = ({ x, y, w, h }, text) => { ctx.save(); ctx.beginPath(); ctx.rect(x - 1, y - 1, w + 2, h + 2); ctx.clip(); ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = '#fff'; ctx.font = `700 ${h * 0.81}px ${F}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (text) ctx.fillText(text, x + w / 2, y + h * 0.53, w); ctx.restore(); };
  return {
    /** Напис l споруди, що стоїть у (x, y, z) з поворотом h; lit – літери світяться вночі самі (вивіска, табло), інакше лише у світлі фар */
    add(l, x, y, z, h, lit = false) { items.push({ l, x, y, z, h, lit }); },
    get count() { return items.length; },
    mesh() {
      if (!items.length) return null; const pack = packLabels(items.map(i => i.l)), cv = document.createElement('canvas'), p = [], n = [], u = [], c = [], g = [], ix = [], col = new THREE.Color(); cells = pack.cells; cv.width = W; cv.height = pack.H; ctx = cv.getContext('2d'); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, pack.H);
      for (const e of cells.values()) draw(e, e.l.slot ? slots.get(e.l.slot) : e.l.text);
      for (const { l, x, y, z, h, lit } of items) {
        const e = cells.get(cellKey(l)), C = Math.cos(h), S = Math.sin(h), b = p.length / 3; col.set(l.color);   // площина лицем до −Z моделі: лівий край напису – з боку +X
        for (const [a, q] of [[1, -1], [-1, -1], [-1, 1], [1, 1]]) { const X = l.x + a * l.w / 2; p.push(x + C * X + S * l.z, y + l.y + q * l.h / 2, z - S * X + C * l.z); n.push(-S, 0, -C); u.push((a > 0 ? e.x : e.x + e.w) / W, 1 - (q < 0 ? e.y + e.h : e.y) / pack.H); c.push(col.r, col.g, col.b); g.push(lit ? 1 : 0); }
        ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      const geo = new THREE.BufferGeometry(); for (const [k, a, m] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3], ['lit', g, 1]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(a, m)); geo.setIndex(ix);
      tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8;
      const mat = worldMat({ alphaMap: tex, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, { vPars: 'attribute float lit; varying float vLit;', vBegin: 'vLit=lit;', fPars: 'varying float vLit;', fSnow: 'sk=0.;', fEmit: '{float d=length(vWP-cameraPosition);totalEmissiveRadiance+=diffuseColor.rgb*uNight*mix(.05+.42*smoothstep(130.,18.,d),1.1,vLit);}' });
      const m = new THREE.Mesh(geo, mat); m.name = 'labels'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = -1; return m;
    },
    /** Змінити текст змінного напису; без змін нічого не перемальовує */
    slot(id, text) { if (slots.get(id) === text) return; slots.set(id, text); if (!cells) return; for (const e of cells.values()) if (e.l.slot === id) { draw(e, text); tex.needsUpdate = true; } },
    dispose() { tex?.dispose(); }
  };
}
