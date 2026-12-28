// Найпростіша шина подій. Модулі спілкуються лише через неї та контракти в docs/ARCHITECTURE.md.
export function createBus() {
  const map = new Map();
  return {
    on(type, fn) { (map.get(type) ?? map.set(type, new Set()).get(type)).add(fn); return () => map.get(type)?.delete(fn); },
    emit(type, data) { map.get(type)?.forEach(fn => fn(data)); }
  };
}
