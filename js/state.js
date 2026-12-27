import { STORAGE_KEY } from "./config.js";

// Estado local del dispositivo. Las cuentas son LOCALES (localStorage):
// no hay servidor de autenticación; GitHub Pages solo sirve archivos.
const defaults = () => ({
  user: null, // { name, email, guest, createdAt }
  genres: [], // géneros elegidos; [] = todos
  province: "", // provincia preferida ("" = todas)
  favEvents: [],
  favBars: [],
  followedBands: [], // ids de bandas que sigue (local, por usuario/invitado)
  onboarded: false,
});

let state = defaults();
try {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) state = { ...defaults(), ...JSON.parse(raw) };
} catch { /* almacenamiento no disponible: se trabaja en memoria */ }

const listeners = new Set();
export const getState = () => state;
export function setState(patch) {
  state = { ...state, ...patch };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* sin persistencia */ }
  listeners.forEach((fn) => fn(state));
}
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export function toggleIn(list, id) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}
export function wipeLocalData() {
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* noop */ }
  state = defaults();
  listeners.forEach((fn) => fn(state));
}
