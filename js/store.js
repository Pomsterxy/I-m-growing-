// Lokale Datenhaltung: alles bleibt im Browser dieses Geräts (localStorage).
const KEY = 'imgrowing.v1';

const EMPTY = () => ({
  version: 1,
  createdAt: new Date().toISOString(),
  onboarded: false,
  profile: { name: '', goals: ['', '', ''], stressStart: {}, selfCheck: {} },
  entries: [],
  stressChecks: [], // { date, values: {area: 0-10} }
  reviews: {}, // Wochennotizen: { 'YYYY-MM-DD' (Montag): { gelernt, angenehm, mitnehmen, offen } }
  program: {
    active: null,
    selbstkompass: { pos: { w: 1, d: 1 }, log: {}, paused: false, finished: false },
    scham: { pos: { w: 1, d: 1 }, log: {}, paused: false, finished: false },
  },
  kompass: {},
  learn: { triggers: {}, emotions: {} },
  settings: { theme: 'auto', reflectLimitMin: 10 },
});

let state = load();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY();
    return merge(EMPTY(), JSON.parse(raw));
  } catch (e) {
    console.error('Laden fehlgeschlagen', e);
    return EMPTY();
  }
}

function merge(base, data) {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return data ?? base;
  const out = { ...base };
  for (const k of Object.keys(data || {})) {
    out[k] = k in base && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) ? merge(base[k], data[k]) : data[k];
  }
  return out;
}

export function get() {
  return state;
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    alert('Speichern hat nicht geklappt – ist der Speicher voll? Bitte exportiere Deine Daten.');
  }
  listeners.forEach((fn) => fn(state));
}

export function update(fn) {
  fn(state);
  save();
}

export function onChange(fn) {
  listeners.add(fn);
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function today(d = new Date()) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export function upsertEntry(entry) {
  update((s) => {
    entry.updated = new Date().toISOString();
    const i = s.entries.findIndex((e) => e.id === entry.id);
    if (i >= 0) s.entries[i] = entry;
    else s.entries.unshift(entry);
  });
  return entry;
}

export function deleteEntry(id) {
  update((s) => {
    s.entries = s.entries.filter((e) => e.id !== id);
  });
}

export function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `im-growing-backup-${today()}.json`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
}

export async function importData(file) {
  const text = await file.text();
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || !Array.isArray(data.entries)) throw new Error('Keine gültige Sicherungsdatei.');
  state = merge(EMPTY(), data);
  save();
}

export function resetAll() {
  state = EMPTY();
  localStorage.removeItem(KEY);
  save();
}

export async function requestPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
  } catch (e) {}
  return false;
}
