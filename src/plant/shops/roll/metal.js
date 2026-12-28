// Розкат: одна сітка, що тече крізь валки зі сталим об'ємом. Де який метал зараз – з геометрії осередку, без часу й подій.
import * as THREE from 'three';
import { hotMaterial } from '../../build.js';

const NA = 14, NB = 10, NC = 14, N = NA + NB + NC;            // станцій на виході, у валках і на вході
/** R – радіус валка, м; x = 0 – площина осей валків; y0 – верх роликів */
export function createMetal(kit, { R, y0, material }) {
  const g = new THREE.BufferGeometry(), P = new Float32Array((N * 8 + 8) * 3), UV = new Float32Array((N * 8 + 8) * 2), H = new Float32Array(N * 8 + 8), idx = [];
  for (let i = 0; i < N - 1; i++) for (let f = 0; f < 4; f++) { const a = (i * 8 + f * 2), b = a + 1, c = a + 8, d = b + 8; idx.push(a, c, b, b, c, d); }
  const q = N * 8; idx.push(q, q + 1, q + 2, q, q + 2, q + 3, q + 4, q + 6, q + 5, q + 4, q + 7, q + 6);
  g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(UV, 2).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('heat', new THREE.BufferAttribute(H, 1).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
  const m = hotMaterial(kit, material), base = m.onBeforeCompile; m.side = THREE.DoubleSide;
  // heat – де метал яскравіший: свіжа поверхня одразу за валками, холодніші кінці
  m.onBeforeCompile = s => { base(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute float heat; varying float vHeat;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vHeat = heat;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying float vHeat;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vHeat;'); }; m.customProgramCacheKey = () => 'roll-metal';
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = true;
  let p = null; const st = { x0: 0, x1: 0, T: 20 };
  /** Прохід: hin, hout, bin, bout, L – до проходу, м; dir – куди йде метал (1 – до ножиць); flip – чи передній кінець колись був заднім */
  function pass(o) {
    const dh = o.hin - o.hout, l = dh > 1e-6 ? Math.sqrt(R * R - (R - dh / 2) ** 2) : 0, tau = [0]; const hh = z => (l ? o.hout / 2 + R - Math.sqrt(Math.max(0, R * R - z * z)) : o.hout / 2);
    for (let i = 1; i <= 16; i++) tau.push(tau[i - 1] + l / 16 * 2 * hh(-l + l * (i - 0.5) / 16) * (o.bin + (o.bout - o.bin) * (i - 0.5) / 16) / (o.hin * o.bin)); p = { ...o, l, tau, hh, k: o.hin * o.bin / (o.hout * o.bout), Lout: o.L * o.hin * o.bin / (o.hout * o.bout) }; return p;
  }
  /** Метал, що зайшов за площину входу на m (довжина до проходу) → x уздовж руху */
  const place = m => { if (m <= 0) return m - p.l; const e = p.tau[16]; if (m >= e) return (m - e) * p.k; let i = 1; while (p.tau[i] < m) i++; return -p.l + p.l * (i - 1 + (m - p.tau[i - 1]) / (p.tau[i] - p.tau[i - 1])) / 16; };
  const inv = z => { if (z <= -p.l) return z + p.l; if (z >= 0) return p.tau[16] + z / p.k; const u = (z + p.l) / p.l * 16, i = Math.min(15, Math.floor(u)); return p.tau[i] + (p.tau[i + 1] - p.tau[i]) * (u - i); };
  /** s – скільки металу зайшло: від'ємне – ще на рольгангу перед валками */
  function set(s) {
    const { l, dir, L, hin, hout, bin, bout } = p, lead = place(s), tail = place(s - L); let k = 0, u = 0, w = 0; st.lead = lead; st.x0 = Math.min(dir * lead, dir * tail); st.x1 = Math.max(dir * lead, dir * tail);
    for (let j = 0; j < N; j++) {
      let z = j < NA ? lead + (Math.min(lead, Math.max(0, tail)) - lead) * j / (NA - 1) : j < NA + NB ? Math.min(lead, Math.max(tail, -l * (j - NA) / (NB - 1))) : Math.min(lead, -l) + (tail - Math.min(lead, -l)) * (j - NA - NB) / (NC - 1); z = Math.max(tail, Math.min(lead, z));
      const e = l ? Math.min(1, Math.max(0, (z + l) / l)) : 1, h = z <= -l ? hin / 2 : z >= 0 ? hout / 2 : p.hh(z), b = (bin + (bout - bin) * e) / 2, lift = z < -l ? (hin - hout) / 2 * Math.min(1, (-z - l) / 0.3) : 0, yc = y0 + hout / 2 + lift, f = Math.min(1, Math.max(0, (s - inv(z)) / L)), mat = (p.flip ? 1 - f : f) * 2.6, end = Math.min(f, 1 - f) * L, fresh = l && z >= 0 ? 0.34 * Math.exp(-z / 0.5) : 0, q = (0.7 + 0.3 * Math.min(1, end / 0.05)) * (p.first && z < 0 ? 0.86 : 1) + fresh, X = dir * z;
      const c = [[h, -b], [h, b], [h, b], [-h, b], [-h, b], [-h, -b], [-h, -b], [h, -b]]; for (let i = 0; i < 8; i++) { P[k++] = X; P[k++] = yc + c[i][0]; P[k++] = c[i][1]; UV[u++] = mat; UV[u++] = [0, 0.46, 0.46, 0.55, 0.55, 1.01, 1.01, 1.1][i]; H[w++] = q * (i > 1 && i !== 4 && i !== 5 ? 0.82 : 1); }
    }
    for (const j of [0, N - 1]) for (const i of [0, 2, 4, 6]) { const a = (j * 8 + i) * 3; P[k++] = P[a]; P[k++] = P[a + 1]; P[k++] = P[a + 2]; UV[u++] = i < 4 ? 0 : 0.1; UV[u++] = i % 4 ? 0.4 : 0; H[w++] = 0.72; }
    for (const n of ['position', 'uv', 'heat']) g.attributes[n].needsUpdate = true; g.computeVertexNormals();
  }
  return { mesh, pass, set, place, state: st, get p() { return p; }, /** скільки металу має зайти, щоб задній кінець став на відстані d за валками */ after: d => p.L + p.tau[16] + d / p.k, before: d => -(d - p.l), speed: () => 1 / p.k, setT(T) { st.T = T; m.userData.setT(T); }, dispose() { g.dispose(); m.dispose(); } };
}
