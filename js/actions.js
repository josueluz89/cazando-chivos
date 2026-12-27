import { waLink, fmtDate, fmtTime } from "./utils.js";

// Acciones externas: WhatsApp, Waze, Maps, compartir y recordatorio .ics.

export const wazeLink = (query) => `https://waze.com/ul?q=${encodeURIComponent(query)}&navigate=yes`;
export const mapsLink = (query) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

export function reserveMessage(event, { name = "", people = 2 } = {}) {
  return [
    "Hola, quiero reservar en el lugar para este concierto:",
    `• ${event.band}`,
    `• ${event.barName} — ${fmtDate(event.date)}, ${fmtTime(event.time)}`,
    name ? `• Nombre: ${name}` : null,
    `• Personas: ${people}`,
    "¿Me confirman disponibilidad? Gracias.",
  ].filter(Boolean).join("\n");
}

export function reserveWhatsApp(event, opts) {
  if (!event.reservePhone) return null;
  return waLink(event.reservePhone, reserveMessage(event, opts));
}

export async function shareEvent(event) {
  const url = `${location.origin}${location.pathname}#/evento/${event.id}`;
  const data = { title: `${event.band} en ${event.barName}`, text: `${event.band} — ${event.barName}, ${fmtDate(event.date)} ${fmtTime(event.time)}`, url };
  if (navigator.share) { await navigator.share(data); return "shared"; }
  await navigator.clipboard.writeText(`${data.text}\n${url}`);
  return "copied";
}

export async function shareBar(bar) {
  const url = `${location.origin}${location.pathname}#/bar/${bar.id}`;
  const data = { title: bar.name, text: `${bar.name} — ${bar.address}`, url };
  if (navigator.share) { await navigator.share(data); return "shared"; }
  await navigator.clipboard.writeText(`${data.text}\n${url}`);
  return "copied";
}

/** Descarga un recordatorio .ics (Costa Rica = UTC-6 fijo, sin horario de verano). */
export function downloadIcs(event) {
  const [y, mo, d] = (event.date || "").split("-").map(Number);
  const [h = 20, mi = 0] = (event.time || "20:00").split(":").map(Number);
  if (!y) return false;
  const start = new Date(Date.UTC(y, mo - 1, d, h + 6, mi)); // hora CR -> UTC
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const stamp = (dt) => dt.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Drinkers//Conciertos CR//ES",
    "BEGIN:VEVENT",
    `UID:${event.id}@drinkers`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${event.band} en ${event.barName}`,
    `LOCATION:${event.address || event.barName}`,
    `DESCRIPTION:${[event.cover, event.tickets].filter(Boolean).join(" · ")}`,
    "BEGIN:VALARM", "TRIGGER:-PT3H", "ACTION:DISPLAY", "DESCRIPTION:Concierto hoy", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = `${event.id}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return true;
}
