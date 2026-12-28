// Дані матеріалів: хімічний склад, паспорт марки, послідовність температур, розумні діапазони; паспорт рендериться.
import test from 'node:test';
import assert from 'node:assert';
import { MATERIALS, flowStress } from '../../src/ported/sim/materials.js';
import { renderPassport, MATERIAL_TEXTS, carbonOf } from '../../src/ported/card/materialCard.js';
import { BASE_MODULE } from '../../src/ported/content/base.js';
import { simulateUpsetting } from '../../src/ported/sim/upsetting.js';

const LANG3 = o => o && typeof o.uk === 'string' && o.uk && o.en && o.de;
const FORMS = ['slab', 'billet', 'bar', 'rod', 'sheet'];

for (const [id, m] of Object.entries(MATERIALS)) {
  test('material data: ' + id, () => {
    // хімічний склад
    assert.ok(m.chem && Array.isArray(m.chem.C), 'chem.C');
    for (const [el, r] of Object.entries(m.chem)) {
      assert.ok(Array.isArray(r) && r.length === 2 && r[0] >= 0 && r[0] <= r[1] && r[1] <= 100, `${id}.chem.${el}`);
    }
    // паспорт
    const i = m.info;
    assert.ok(i, 'info');
    for (const k of ['standard', 'grade', 'family', 'base']) assert.ok(typeof i[k] === 'string' && i[k], `${id}.info.${k}`);
    assert.ok(['steel', 'stainless', 'copper', 'aluminium'].includes(i.family));
    assert.ok(i.analogues && Object.keys(i.analogues).length >= 2, 'analogues');
    for (const k of ['structure', 'class', 'weldability', 'uses', 'made', 'recognize', 'state']) assert.ok(LANG3(i[k]), `${id}.info.${k} uk/en/de`);
    assert.ok(i.hb > 10 && i.hb < 400, 'hb');
    assert.ok(Array.isArray(i.uts) && i.uts[0] > 50 && i.uts[0] < i.uts[1] && i.uts[1] < 1500, 'uts');
    assert.ok(i.elong > 3 && i.elong < 70, 'elong');
    assert.ok(typeof i.magnetic === 'boolean');
    assert.ok(i.forms.length >= 1 && i.forms.every(f => FORMS.includes(f)), 'forms');
    // температури
    const f = m.forge;
    assert.ok(m.Trec0 < m.Trec1, 'Trec0 < Trec1');
    assert.ok(f.Tmin < f.Tmax && f.Tmax < f.Toverheat && f.Toverheat < f.Tburn && f.Tburn < f.Tmelt, 'Tmin<Tmax<Toverheat<Tburn<Tmelt');
    assert.ok(m.Trec1 <= f.Tmax, 'hot working above recrystallisation');
    if (i.crit) assert.ok(i.crit.Ac1 < i.crit.Ac3 && i.crit.Ac3 < f.Tmin + 100, 'Ac1 < Ac3, forging in austenite');
    // розумні діапазони
    assert.ok(m.rho > 2000 && m.rho < 9500 && m.cp > 0.3 && m.cp < 1.2 && m.pricePerKg > 0);
    assert.ok(m.K > 100 && m.K < 2000 && m.n > 0.05 && m.n < 0.6 && m.eps0 > 0 && m.eps0 < 0.1);
    assert.ok(m.hot.sref > 10 && m.hot.sref < 300 && m.hot.beta > 0 && m.hot.m > 0 && m.hot.m < 0.4);
    assert.ok(m.epsCritCold > 0.2 && m.epsCritCold < 3 && typeof m.blueBrittle === 'boolean');
    assert.ok(m.wire.uts0 > 50 && m.wire.epsLimit > 0.5 && m.wire.annealT < f.Tmelt);
    if (m.sheet) assert.ok(m.sheet.r > 0.3 && m.sheet.uts > 50);
    // сталі: склад сталі (до 2,14 % C), солідус Fe–C, магнітні — крім аустенітних
    if (i.base === 'Fe') {
      assert.ok(m.chem.C[1] <= 2.14 && f.Tmelt > 1350 && f.Tmelt < 1540);
      assert.equal(i.magnetic, i.family !== 'stainless');
    } else assert.equal(i.magnetic, false);
    assert.ok(carbonOf(m) >= 0 && carbonOf(m) < 2.14);
  });
}

test('steels: more carbon → lower solidus and lower Tmax (Fe–C)', () => {
  const steels = Object.values(MATERIALS).filter(m => m.info.family === 'steel').sort((a, b) => carbonOf(a) - carbonOf(b));
  for (let k = 1; k < steels.length; k++) assert.ok(steels[k].forge.Tmelt <= steels[k - 1].forge.Tmelt, steels[k].info.grade);
  assert.ok(MATERIALS.s65g.forge.Tmax < MATERIALS.st3.forge.Tmax);
});

test('new grades: 40Kh stronger than 45 hot; 12Kh18N10T ≈ 2× carbon steel hot, narrow range, strong hardening', () => {
  const s = (id, T, e = 0.3) => flowStress(MATERIALS[id], T, e, 1);
  assert.ok(s('st40x', 1100) > s('st45', 1100));
  assert.ok(s('ss321', 1100) > 1.6 * s('st45', 1100));
  const f = MATERIALS.ss321.forge, g = MATERIALS.st3.forge;
  assert.ok(f.Tmax - f.Tmin < 0.7 * (g.Tmax - g.Tmin));
  assert.ok(MATERIALS.ss321.n > 2 * MATERIALS.st3.n && !MATERIALS.ss321.blueBrittle);
  assert.ok(MATERIALS.st40x.chem.Cr[0] >= 0.8 && MATERIALS.ss321.chem.Cr[0] >= 17 && MATERIALS.ss321.chem.Ni[0] >= 9);
});

test('new-grade orders exist; 40Kh gear blank needs the hydraulic press and more force than the same part in steel 45', () => {
  const o = BASE_MODULE.orders.find(x => x.material === 'st40x'), o2 = BASE_MODULE.orders.find(x => x.material === 'ss321');
  assert.ok(o && o2 && o.requires === 'hydro' && o2.requires === 'hydro');
  const feasible = (mat, press) => {
    for (const d0 of o.upsetting.stock) for (let T0 = 800; T0 <= 1300; T0 += 10) {
      const r = simulateUpsetting({ material: mat, d0, partD: o.upsetting.partD, partH: o.upsetting.partH, T0, lube: 'graphite', press, v: press === 'screw' ? 550 : 30 });
      if (!r.scrap && r.quality >= 80) return true;
    }
    return false;
  };
  assert.ok(!feasible('st40x', 'screw') && feasible('st40x', 'hydro'));
  // ⌀120 × 40 потребує ≈ 38 кДж — понад енергію 1-МН гвинтового преса (5 кДж × 6 ударів); контраст 40Х/45 — за зусиллям
  const F = (mat) => simulateUpsetting({ material: mat, d0: 70, partD: o.upsetting.partD, partH: o.upsetting.partH, T0: 1000, lube: 'graphite', press: 'hydro', v: 30 }).Fpeak;
  assert.ok(F('st40x') > 1.05 * F('st45'), `${F('st40x')} vs ${F('st45')}`);
});

test('articles: metal origin and steel grades, 3-option quizzes in uk/en/de', () => {
  for (const id of ['metal-origin', 'steel-grades']) {
    const a = BASE_MODULE.articles.find(x => x.id === id);
    assert.ok(a && LANG3(a.title) && LANG3(a.body) && a.quiz.options.length === 3);
    assert.ok(a.quiz.options.every(LANG3) && LANG3(a.quiz.q) && a.quiz.options[a.quiz.answer]);
  }
});

test('passport renders HTML for every material; i18n keys in all languages', () => {
  for (const id of Object.keys(MATERIALS)) {
    const html = renderPassport(id);
    assert.ok(html.includes('class="passport"') && html.includes('mp-diagram'), id);
    assert.ok(html.includes(MATERIALS[id].info.standard.split(' ')[0]), id + ' standard');
    assert.ok(!/undefined|NaN|mp\.\w/.test(html), id + ': no missing values/keys');
  }
  assert.equal(renderPassport('nope'), '');
  const k = Object.keys(MATERIAL_TEXTS.uk);
  for (const l of ['en', 'de']) assert.deepEqual(Object.keys(MATERIAL_TEXTS[l]).sort(), [...k].sort(), l);
});
