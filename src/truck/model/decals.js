// Атлас наклейок: номерний знак, світловідбивна стрічка, попереджувальні таблички.
import { canvasTexture, rng } from './kit.js';
const W = 1024, H = 512, reg = (x, y, w, h) => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H];
export const DECAL = { plate: reg(4, 4, 520, 112), tape: reg(4, 124, 512, 28), chevron: reg(4, 160, 512, 90), load: reg(540, 4, 220, 150), axle: reg(540, 164, 220, 80), hot: reg(780, 4, 220, 220) };
export function decalTexture() {
  return canvasTexture(W, H, c => {
    c.fillStyle = '#888'; c.fillRect(0, 0, W, H);
    const box = (x, y, w, h, bg) => { c.fillStyle = bg; c.fillRect(x, y, w, h); }, text = (s, x, y, font, col) => { c.fillStyle = col; c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); }, F = 'Arial, sans-serif';
    box(4, 4, 520, 112, '#f4f4f0'); c.strokeStyle = '#111'; c.lineWidth = 5; c.strokeRect(9, 9, 510, 102); box(12, 12, 46, 48, '#1d5fbf'); box(12, 60, 46, 48, '#f3cf1a'); text('UA', 35, 88, `bold 24px ${F}`, '#123'); text('ГАРТ 40Х', 292, 64, `bold 84px ${F}`, '#111');
    for (let i = 0; i < 16; i++) box(4 + i * 32, 124, 32, 28, i & 1 ? '#f3f3f3' : '#d8201a');
    box(4, 160, 512, 90, '#f2c21a'); c.save(); c.beginPath(); c.rect(4, 160, 512, 90); c.clip(); c.fillStyle = '#c81a14'; for (let i = -2; i < 10; i++) { c.beginPath(); c.moveTo(i * 64, 250); c.lineTo(i * 64 + 32, 250); c.lineTo(i * 64 + 122, 160); c.lineTo(i * 64 + 90, 160); c.fill(); } c.restore();
    box(540, 4, 220, 150, '#e8e8e4'); text('КОРИСНЕ', 650, 34, `bold 26px ${F}`, '#222'); text('НАВАНТАЖЕННЯ', 650, 64, `bold 24px ${F}`, '#222'); text('25 000 кг', 650, 114, `bold 40px ${F}`, '#222');
    box(540, 164, 220, 80, '#e8e8e4'); text('8,5 бар', 650, 206, `bold 42px ${F}`, '#222');
    box(780, 4, 220, 220, '#f2c21a'); c.strokeStyle = '#111'; c.lineWidth = 10; c.beginPath(); c.moveTo(890, 26); c.lineTo(984, 196); c.lineTo(796, 196); c.closePath(); c.stroke(); text('!', 890, 136, `bold 110px ${F}`, '#111');
    const r = rng(9); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(60,48,32,${r() * 0.14})`; c.fillRect(r() * W, r() * H, 2 + r() * 10, 1 + r() * 3); }
  }, { srgb: true, repeat: false });
}
