import { TIMEZONE } from "./config.js";

/** Quita acentos y pasa a minúsculas: "Reguetón" -> "regueton". */
export const norm = (s = "") =>
  String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const slug = (s = "") =>
  norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "sin-nombre";

/** Fecha de hoy (YYYY-MM-DD) en Costa Rica, sin importar dónde esté el visitante. */
export function todayCR(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(iso, days) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function fmtDate(iso) {
  if (!iso) return "Fecha por confirmar";
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d)) return iso;
  const s = new Intl.DateTimeFormat("es-CR", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function fmtTime(hora) {
  if (!hora) return "Hora por confirmar";
  const m = String(hora).match(/^(\d{1,2}):(\d{2})/);
  if (!m) return hora;
  let h = Number(m[1]);
  const suffix = h >= 12 ? "p. m." : "a. m.";
  h = h % 12 || 12;
  return `${h}:${m[2]} ${suffix}`;
}

/** Extrae un teléfono costarricense (8 dígitos) de un texto libre, si existe. */
export function extractPhone(text = "") {
  const m = String(text).replace(/[^\d+]/g, " ").match(/(?:\+?506\s*)?([2-9]\d{3})\s*(\d{4})\b/);
  return m ? `${m[1]}${m[2]}` : "";
}

export const waLink = (phone, text = "") =>
  `https://wa.me/506${String(phone).replace(/\D/g, "").slice(-8)}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

export const telLink = (phone) => `tel:+506${String(phone).replace(/\D/g, "").slice(-8)}`;

export function debounce(fn, ms = 180) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}
