// Технологічна карта (спільна для всіх процесів): параметри → проба (3D + графік + дефекти) → затвердження → серія.
import { t, L } from '../i18n.js';
import { MATERIALS } from '../sim/materials.js';
import { PROCESSES } from '../processes/index.js';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let view = null, cleanup = null;

export function openCard(game, order, { toast, onClose, onManual }) {
  const tpl = game.tpl(order);
  const proc = PROCESSES[tpl.process];
  const mat = MATERIALS[tpl.material];
  $('#card').hidden = false;
  $('#cardTitle').textContent = `${L(proc.name)} — ${L(tpl.title)}`;
  $('#cardSub').textContent = `${L(tpl.client)} · ${L(mat.name)} · ${t('qty')}: ${order.qty}${proc.unit === 'kg' ? ' kg' : ''}`;
  $('#trialBtn').textContent = t('trial');
  $('#seriesBtn').textContent = t('runSeries');
  $('#manualBtn').hidden = !proc.Manual;
  $('#manualBtn').textContent = t('manualMode');

  const canvas = $('#cardCanvas');
  view?.dispose();
  view = new proc.View(canvas);
  let res = null;
  const p = { ...proc.defaults(tpl, game), ...(order.card?.params || {}), furnace: game.furnace() };

  // ---------- параметри (генеруються з опису процесу) ----------
  let ctrls = [];
  function renderParams() {
    ctrls = proc.controls(p, tpl, game);
    $('#params').innerHTML = ctrls.map(c => {
      if (c.type === 'spec') return `<div class="spec">${c.lines.filter(Boolean).join('<br>')}</div>`;
      if (c.type === 'seg') return `<label>${esc(c.label)}</label><div class="seg" data-seg="${c.name}">${c.options.map(([v, label, dis]) =>
        `<button data-v="${esc(v)}" class="${String(p[c.name]) === String(v) ? 'on' : ''}" ${dis ? 'disabled' : ''}>${esc(label)}</button>`).join('')}</div>`;
      if (c.type === 'range') return `<label>${esc(c.label)}<span class="val" id="v-${c.name}">${p[c.name]}${c.unit || ''}</span></label>
        <input type="range" data-r="${c.name}" min="${c.min}" max="${c.max}" step="${c.step}" value="${p[c.name]}">`;
      return '';
    }).join('') + `<p class="muted">${t('furnace')}: ${t('furnace.' + p.furnace)}</p>`;
  }
  renderParams();
  view.setup(p);
  $('#viewHint').textContent = t('viewHint');

  const chart = $('#chart');
  const redrawChart = upto => proc.chart(chart, res, upto, p);
  redrawChart();
  renderResult(null);
  $('#seriesBtn').disabled = !order.card;

  // ---------- події ----------
  const onInput = e => {
    const name = e.target.dataset.r; if (!name) return;
    const c = ctrls.find(x => x.name === name);
    p[name] = +e.target.value; $('#v-' + name).textContent = p[name] + (c?.unit || '');
    if (c?.live) view.live(p);
    if (c?.rerender) { renderParams(); view.setup(p); }
  };
  const onChange = e => { if (e.target.dataset.r) { renderParams(); view.setup(p); } };
  const onClick = e => {
    const b = e.target.closest('.seg button'); if (!b || b.disabled) return;
    const name = b.parentElement.dataset.seg, v = b.dataset.v;
    p[name] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v;
    renderParams(); view.setup(p);
  };
  const params = $('#params');
  params.addEventListener('input', onInput); params.addEventListener('change', onChange); params.addEventListener('click', onClick);

  const trial = () => {
    res = proc.simulate({ ...p });
    const eco = proc.economics(res, p);
    game.s.money -= eco.trialCost; game.s.coal = Math.max(0, game.s.coal - (eco.coalPerUnit || 0));
    view.onProgress = (upto, end) => { redrawChart(upto); if (end) finish(); };
    view.play(res, p);
    $('#trialBtn').disabled = true; $('#seriesBtn').disabled = true;
    renderResult(null, true);
    game.emit('change');
  };
  const finish = () => {
    view.onProgress = null;
    $('#trialBtn').disabled = false;
    redrawChart();
    renderResult(res);
    game.logTrial?.(tpl.process, res);
    if (!res.scrap) { game.approveCard(order.uid, { ...p }, res); $('#seriesBtn').disabled = false; }
    else $('#seriesBtn').disabled = true;
  };
  const series = () => {
    if (game.startSeries(order.uid)) { close(); toast(t('seriesReady'), 'good'); }
    else toast(t('buildingBusy', { b: t('bld.' + proc.building) }), 'bad');
  };
  const close = () => {
    $('#card').hidden = true; view?.dispose(); view = null;
    cleanup?.(); onClose?.();
  };
  $('#trialBtn').onclick = trial;
  $('#seriesBtn').onclick = series;
  $('#cardClose').onclick = close;
  $('#manualBtn').onclick = () => { close(); onManual?.(order, { ...p }); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  cleanup = () => {
    params.removeEventListener('input', onInput); params.removeEventListener('change', onChange); params.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKey); cleanup = null;
  };

  // ---------- результат ----------
  function renderResult(r, running) {
    const box = $('#resBox');
    if (running) { box.innerHTML = `<p class="muted">…</p>`; return; }
    if (!r) { box.innerHTML = `<p class="muted">${t('noTrial')}</p>`; return; }
    const eco = proc.economics(r, p);
    const unit = eco.unitCost + (eco.coalPerUnit || 0) * 8;
    const per = proc.unit === 'kg' ? ' (kg)' : '';
    const defects = r.defects.map(d => `<div class="defect ${d.scrap ? '' : 'minor'}">${esc(t('def.' + d.key, d.vars))}</div>`).join('');
    const qColor = r.scrap ? 'var(--bad)' : r.quality >= 85 ? 'var(--ok)' : 'var(--acc)';
    const kv = [...proc.kv(r, p), [t('costPc') + per, unit.toFixed(1) + ' ₴'],
      [t('profitPc') + per, r.scrap ? '—' : (order.price * (0.6 + 0.4 * r.quality / 100) - unit).toFixed(1) + ' ₴']];
    box.innerHTML = `<div style="display:flex;align-items:baseline;gap:10px"><span class="qbig" style="color:${qColor}">${r.quality}</span><span class="muted">${t('quality')}</span></div>
      ${defects}<div class="kv">${kv.map(([k, v]) => `<span>${esc(k)}</span><span>${esc(v)}</span>`).join('')}</div>
      <p class="muted">${r.scrap ? t('seriesBlocked') : t('seriesReady')}</p>`;
  }
}
