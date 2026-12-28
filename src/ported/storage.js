// Шар збереження.
//  • Moodle / інша LMS (SCORM 1.2 або 2004): профіль = логін студента, стан — у cmi.suspend_data на сервері LMS,
//    оцінка — у журнал (cmi.score.raw). Нічого не треба хостити.
//  • Інакше — localStorage браузера, кілька профілів на одному комп'ютері (комп'ютерний клас).
//  • Код збереження: перенести гру на інший комп'ютер (копіювати/вставити).

function findAPI(name) {
  if (typeof window === 'undefined') return null;
  let w = window;
  for (let i = 0; i < 10 && w; i++) {
    try { if (w[name]) return w[name]; } catch { /* інший домен */ }
    if (w === w.parent) break;
    w = w.parent;
  }
  try { if (window.opener && window.opener[name]) return window.opener[name]; } catch { /* інший домен */ }
  return null;
}

const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* немає місця або заборонено */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* */ } }
};

class LocalBackend {
  kind = 'local';
  profiles() { try { return JSON.parse(ls.get('sloboda.profiles') || '[]'); } catch { return []; } }
  saveProfiles(list) { ls.set('sloboda.profiles', JSON.stringify(list)); }
  addProfile(name, group) {
    const p = { id: 'p' + Date.now().toString(36), name: String(name).slice(0, 60), group: String(group || '').slice(0, 30), created: Date.now() };
    this.saveProfiles([...this.profiles(), p]); return p;
  }
  removeProfile(id) { this.saveProfiles(this.profiles().filter(p => p.id !== id)); ls.del('sloboda.save.' + id); }
  /** Дописати позначку до профілю (напр. { tutorial: 1 }): лишається й після «Почати заново» */
  markProfile(id, patch) { this.saveProfiles(this.profiles().map(p => p.id === id ? { ...p, ...patch } : p)); }
  load(pid) {
    const raw = ls.get('sloboda.save.' + pid) ?? (pid === 'default' ? ls.get('sloboda.save.v1') : null);
    try { return raw ? JSON.parse(raw) : null; } catch { return null; }
  }
  save(pid, data) { ls.set('sloboda.save.' + pid, JSON.stringify(data)); }
  score() { /* лише в LMS */ }
}

class ScormBackend {
  constructor(api, v2004) {
    this.api = api; this.v = v2004; this.kind = v2004 ? 'scorm2004' : 'scorm12';
    this.call('Initialize', '');
    const st = this.get(v2004 ? 'cmi.completion_status' : 'cmi.core.lesson_status');
    if (!st || st === 'not attempted' || st === 'unknown') this.set(v2004 ? 'cmi.completion_status' : 'cmi.core.lesson_status', 'incomplete');
    window.addEventListener('pagehide', () => { this.call('Commit', ''); this.call('Terminate', ''); });
  }
  call(fn, arg) { const name = this.v ? fn : ({ Initialize: 'LMSInitialize', Terminate: 'LMSFinish', Commit: 'LMSCommit' }[fn]); try { return this.api[name](arg); } catch { return ''; } }
  get(k) { try { return this.v ? this.api.GetValue(k) : this.api.LMSGetValue(k); } catch { return ''; } }
  set(k, val) { try { return this.v ? this.api.SetValue(k, String(val)) : this.api.LMSSetValue(k, String(val)); } catch { return false; } }
  learner() {
    return { id: this.get(this.v ? 'cmi.learner_id' : 'cmi.core.student_id') || 'lms', name: this.get(this.v ? 'cmi.learner_name' : 'cmi.core.student_name') || 'LMS' };
  }
  profiles() { const l = this.learner(); return [{ id: 'lms', name: l.name, group: 'LMS', lms: true }]; }
  addProfile() { return this.profiles()[0]; }
  removeProfile() { }
  markProfile() { /* у LMS профіль — логін; позначка зберігається у стані гри (s.tips) */ }
  load() { try { const d = this.get('cmi.suspend_data'); return d ? JSON.parse(decode(d)) : null; } catch { return null; } }
  save(pid, data) { this.set('cmi.suspend_data', encode(JSON.stringify(compact(data)))); this.call('Commit', ''); }
  /** Оцінка 0–100 у журнал LMS */
  score(raw, passed) {
    if (this.v) { this.set('cmi.score.raw', raw); this.set('cmi.score.min', 0); this.set('cmi.score.max', 100); this.set('cmi.score.scaled', (raw / 100).toFixed(2)); if (passed) { this.set('cmi.success_status', 'passed'); this.set('cmi.completion_status', 'completed'); } }
    else { this.set('cmi.core.score.raw', raw); this.set('cmi.core.score.min', 0); this.set('cmi.core.score.max', 100); if (passed) this.set('cmi.core.lesson_status', 'passed'); }
    this.call('Commit', '');
  }
}

/** Прибрати з різних збережень те, що можна відновити (щоб влізти в ліміт suspend_data) */
function compact(d) {
  const c = structuredClone(d);
  if (c.save?.log) c.save.log = c.save.log.slice(-40);
  return c;
}
// base64 від UTF-8 (LMS іноді псують не-ASCII символи)
export const encode = s => {
  const b = new TextEncoder().encode(s); let r = '';
  for (let i = 0; i < b.length; i += 0x8000) r += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(r);
};
export const decode = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));

const api2004 = findAPI('API_1484_11'), api12 = api2004 ? null : findAPI('API');
export const storage = api2004 ? new ScormBackend(api2004, true) : api12 ? new ScormBackend(api12, false) : new LocalBackend();

/** Код збереження для перенесення між комп'ютерами */
export const exportCode = data => 'SLOBODA1:' + encode(JSON.stringify(data));
export function importCode(code) {
  const m = String(code).trim().match(/^SLOBODA1:([A-Za-z0-9+/=]+)$/);
  if (!m) throw new Error('code');
  return JSON.parse(decode(m[1]));
}
