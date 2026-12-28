// Панель приладів кабіни, малює у 2D-canvas. Навігатор – у nav.js.
import { WARM, OVER, SCALE } from './brakes.js';

export const TXT = {
  kmh: { uk: 'км/год', en: 'km/h', de: 'km/h' }, rpm: { uk: 'об/хв × 1000', en: 'rpm × 1000', de: 'U/min × 1000' }, cargo: { uk: 'ВАНТАЖ', en: 'CARGO', de: 'LADUNG' }, fuel: { uk: 'ПАЛЬНЕ', en: 'FUEL', de: 'TANK' }, air: { uk: 'ПОВІТРЯ', en: 'AIR', de: 'LUFT' }, brakes: { uk: 'ГАЛЬМА', en: 'BRAKES', de: 'BREMSE' }, hot: { uk: 'ГАЛЬМА ГАРЯЧІ', en: 'HOT BRAKES', de: 'BREMSEN HEISS' },
  km: { uk: 'км', en: 'km', de: 'km' }, m: { uk: 'м', en: 'm', de: 'm' }, min: { uk: 'хв', en: 'min', de: 'min' }, t: { uk: 'т', en: 't', de: 't' }, free: { uk: 'Вільна їзда', en: 'Free driving', de: 'Freie Fahrt' }, damage: { uk: 'ПЕРЕВІР МАШИНУ', en: 'CHECK VEHICLE', de: 'FAHRZEUG PRÜFEN' }, low: { uk: 'МАЛО ПАЛЬНОГО', en: 'LOW FUEL', de: 'WENIG KRAFTSTOFF' }, speed: { uk: 'ПЕРЕВИЩЕННЯ', en: 'TOO FAST', de: 'ZU SCHNELL' }, park: { uk: 'СТОЯНКОВЕ ГАЛЬМО', en: 'PARKING BRAKE', de: 'FESTSTELLBREMSE' }, arrive: { uk: 'Прибуття', en: 'Arriving', de: 'Ankunft' }
};
const F = 'system-ui, "Segoe UI", Arial, sans-serif', PI = Math.PI;
const num = (v, d, lang) => (lang === 'en' ? v.toFixed(d) : v.toFixed(d).replace('.', ','));

function dial(c, x, y, R, v, max, step, label, zone, night, lang) {
  const A = 0.78 * PI, B = 2.22 * PI, at = k => A + (B - A) * k;
  const g = c.createRadialGradient(x, y, R * 0.2, x, y, R); g.addColorStop(0, '#0d1622'); g.addColorStop(0.85, '#101c2b'); g.addColorStop(1, '#1b2c40'); c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill();
  c.lineWidth = 9; c.strokeStyle = '#223448'; c.beginPath(); c.arc(x, y, R - 6, A, B); c.stroke(); if (zone) { c.strokeStyle = '#3fbf74'; c.beginPath(); c.arc(x, y, R - 6, at(zone[0] / max), at(zone[1] / max)); c.stroke(); c.strokeStyle = '#d8402f'; c.beginPath(); c.arc(x, y, R - 6, at(zone[2] / max), B); c.stroke(); }
  c.strokeStyle = c.fillStyle = night ? '#ffdcae' : '#eef4fa'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${R * 0.17}px ${F}`;
  for (let k = 0; k <= max + 1e-6; k += step / 2) { const a = at(k / max), big = Math.abs(k / step - Math.round(k / step)) < 1e-6, r1 = R - 14, r0 = r1 - (big ? R * 0.13 : R * 0.07); c.lineWidth = big ? 4 : 2; c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.stroke(); if (big) c.fillText(String(Math.round(k * 10) / 10).replace('.', lang === 'en' ? '.' : ','), x + Math.cos(a) * (r0 - R * 0.15), y + Math.sin(a) * (r0 - R * 0.15)); }
  c.font = `500 ${R * 0.105}px ${F}`; c.fillStyle = '#8fa5ba'; c.fillText(label, x, y + R * 0.72);
  const a = at(Math.max(0, Math.min(1, v / max))); c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#ff5a36'; c.beginPath(); c.moveTo(-R * 0.16, -4); c.lineTo(R * 0.8, -1.6); c.lineTo(R * 0.8, 1.6); c.lineTo(-R * 0.16, 4); c.fill(); c.restore();
  c.fillStyle = '#1c2836'; c.beginPath(); c.arc(x, y, R * 0.13, 0, 7); c.fill(); c.strokeStyle = '#52677c'; c.lineWidth = 2; c.stroke();
}
function bar(c, x, y, w, h, v, label, col) { c.fillStyle = '#8fa5ba'; c.font = `700 16px ${F}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(label, x, y - 7); c.fillStyle = '#1c2a3a'; c.fillRect(x, y, w, h); c.fillStyle = col; c.fillRect(x, y, Math.max(0, Math.min(1, v)) * w, h); c.fillStyle = '#0b121b'; for (let i = 1; i < 6; i++) c.fillRect(x + w * i / 6, y, 2, h); }
function arrow(c, x, y, dir, on) { c.fillStyle = on ? '#42e07c' : '#1d2b39'; c.beginPath(); c.moveTo(x + dir * 24, y); c.lineTo(x, y - 18); c.lineTo(x, y - 8); c.lineTo(x - dir * 20, y - 8); c.lineTo(x - dir * 20, y + 8); c.lineTo(x, y + 8); c.lineTo(x, y + 18); c.fill(); }
export function limitSign(c, x, y, r, v) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.lineWidth = r * 0.24; c.strokeStyle = '#d8231d'; c.beginPath(); c.arc(x, y, r * 0.88, 0, 7); c.stroke(); c.fillStyle = '#111'; c.font = `700 ${r * 0.95}px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(v), x, y + r * 0.05); }

/** d: { speed, rpm, gear, fuel, damage, stress, massKg, air, limit, blink, lights, handbrake, night, odo, hours, loaded, brakeT (°C) } */
export function drawCluster(c, W, H, d, lang) {
  const T = k => TXT[k][lang] ?? TXT[k].uk, kmh = Math.abs(d.speed) * 3.6, over = d.limit && kmh > d.limit + 5;
  c.fillStyle = '#080d14'; c.fillRect(0, 0, W, H); dial(c, 176, 200, 158, d.rpm / 1000, 2.5, 0.5, T('rpm'), [1, 1.5, 2.1], d.night, lang); dial(c, W - 176, 200, 158, kmh, 120, 20, T('kmh'), null, d.night, lang);
  arrow(c, 372, 44, -1, d.blink & 1); arrow(c, W - 372, 44, 1, d.blink & 2);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 22px ${F}`; c.fillStyle = d.lights ? '#5fb0ff' : '#22303f'; c.fillText('≡◗', W / 2 - 44, 45); c.fillStyle = '#9db2c6'; const h = Math.floor(d.hours), m = Math.floor((d.hours - h) * 60); if (Number.isFinite(h)) c.fillText(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`, W / 2 + 34, 45);
  c.font = `700 104px ${F}`; c.fillStyle = over ? '#ff7a5c' : '#f3f8fd'; c.fillText(String(Math.round(kmh)), W / 2, 138); c.font = `500 22px ${F}`; c.fillStyle = '#8fa5ba'; c.fillText(T('kmh'), W / 2, 200);
  c.fillStyle = '#14202e'; c.fillRect(W / 2 - 72, 222, 144, 46); c.font = `700 34px ${F}`; c.fillStyle = '#ffd08a'; c.fillText(d.gear < 0 ? 'R' : d.gear ? `D ${d.gear}` : 'N', W / 2, 247);
  if (d.limit) limitSign(c, W / 2 + 128, 138, 34, d.limit);
  if (d.cruise) { c.fillStyle = '#42e07c'; c.font = `700 26px ${F}`; c.fillText(String(d.cruise), W / 2 - 128, 152); c.strokeStyle = '#42e07c'; c.lineWidth = 4; c.beginPath(); c.arc(W / 2 - 128, 126, 17, 0.85 * PI, 0.15 * PI); c.moveTo(W / 2 - 128, 126); c.lineTo(W / 2 - 118, 115); c.stroke(); }
  const warn = d.handbrake ? 'park' : over ? 'speed' : d.brakeT >= WARM ? 'hot' : d.fuel < 0.12 ? 'low' : d.damage > 0.4 ? 'damage' : null; if (warn) { c.font = `700 20px ${F}`; c.fillStyle = warn === 'park' || warn === 'speed' || (warn === 'hot' && d.brakeT >= OVER) ? '#ff6a4d' : '#ffb347'; c.fillText(warn === 'hot' ? `${T('hot')} ${Math.round(d.brakeT)} °C` : T(warn), W / 2, 291); } else { c.font = `500 20px ${F}`; c.fillStyle = '#8fa5ba'; c.fillText(`${num(d.massKg / 1000, 1, lang)} ${T('t')}   ${num(d.odo, 1, lang)} ${T('km')}`, W / 2, 291); }
  bar(c, 340, 344, 80, 20, d.fuel, T('fuel'), d.fuel < 0.12 ? '#ff6a4d' : '#6fc3ff'); bar(c, 428, 344, 80, 20, d.air, T('air'), '#7fe0a6'); bar(c, 516, 344, 80, 20, d.loaded ? 1 - d.stress : 0, T('cargo'), d.stress > 0.3 ? '#ffb347' : '#7fe0a6');
  const bt = d.brakeT ?? 20; bar(c, 604, 344, 80, 20, bt / SCALE, T('brakes'), bt >= OVER ? '#ff6a4d' : bt >= WARM ? '#ffb347' : '#7fe0a6'); c.fillStyle = '#eef4fa'; c.font = `700 16px ${F}`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(`${Math.round(bt)}°`, 682, 355);
}
