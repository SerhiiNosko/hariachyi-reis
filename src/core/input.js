// Клавіатура й геймпад → нормалізований стан. Стрілки або WASD; працює за фізичними клавішами (e.code), тож розкладка не важлива.
const AXES = { throttle: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], handbrake: ['Space'], run: ['ShiftLeft', 'ShiftRight'] };
const PRESS = { KeyE: 'action', Enter: 'action', KeyC: 'camera', KeyL: 'lights', KeyH: 'horn', KeyR: 'recover', KeyF: 'cruise', KeyP: 'auto', KeyT: 'fix', KeyM: 'map', Escape: 'menu', KeyQ: 'indLeft', KeyX: 'indRight' };

export function createInput(target = window) {
  const down = new Set(); let pressed = new Set();
  const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '');
  const kd = e => {
    if (typing(e)) return;
    if (!e.repeat && PRESS[e.code]) pressed.add(PRESS[e.code]);
    down.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  };
  const ku = e => down.delete(e.code), blur = () => down.clear();
  target.addEventListener('keydown', kd); target.addEventListener('keyup', ku); target.addEventListener('blur', blur);
  const held = name => AXES[name].some(c => down.has(c));
  return {
    /** Кнопка на екрані діє так само, як клавіша */
    press(name) { pressed.add(name); },
    /** Викликати рівно раз на кадр. steer: −1 ліворуч … +1 праворуч */
    poll() {
      const gp = navigator.getGamepads?.().find(g => g?.connected);
      const ax = gp ? (Math.abs(gp.axes[0]) > 0.08 ? gp.axes[0] : 0) : 0;
      const s = {
        throttle: Math.max(held('throttle') ? 1 : 0, gp?.buttons[7]?.value ?? 0),
        brake: Math.max(held('brake') ? 1 : 0, gp?.buttons[6]?.value ?? 0),
        steer: Math.max(-1, Math.min(1, (held('right') ? 1 : 0) - (held('left') ? 1 : 0) + ax)),
        handbrake: held('handbrake'), run: held('run'), pressed
      };
      pressed = new Set();
      return s;
    },
    dispose() { target.removeEventListener('keydown', kd); target.removeEventListener('keyup', ku); target.removeEventListener('blur', blur); }
  };
}
