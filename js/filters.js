import { norm, todayCR, addDays } from "./utils.js";

// Filtros de conciertos/bares. La búsqueda ignora acentos y mayúsculas.
export function filterEvents(events, { query = "", genre = "", province = "", when = "all", date = "" } = {}) {
  const q = norm(query);
  const today = todayCR();
  const ranges = {
    all: [today, "9999-12-31"],
    today: [today, today],
    tomorrow: [addDays(today, 1), addDays(today, 1)],
    week: [today, addDays(today, 7)],
    month: [today, addDays(today, 30)],
    date: [date || today, date || today],
  };
  const [from, to] = ranges[when] || ranges.all;
  return events.filter((e) => {
    if (e.date && (e.date < from || e.date > to)) return false;
    if (genre && norm(e.category) !== norm(genre)) return false;
    if (province && norm(e.province) !== norm(province)) return false;
    if (q && !norm(`${e.band} ${e.barName} ${e.category} ${e.province} ${e.address}`).includes(q)) return false;
    return true;
  });
}

export function filterBars(bars, { query = "", genre = "", province = "" } = {}) {
  const q = norm(query);
  return bars.filter((b) => {
    if (genre && norm(b.category) !== norm(genre)) return false;
    if (province && norm(b.province) !== norm(province)) return false;
    if (q && !norm(`${b.name} ${b.address} ${b.style} ${b.category} ${b.province}`).includes(q)) return false;
    return true;
  });
}

/** Eventos de hoy en adelante, opcionalmente solo de los géneros elegidos. */
export function upcoming(events, genres = []) {
  const today = todayCR();
  const wanted = genres.map(norm);
  return events.filter((e) => e.date >= today && (!wanted.length || wanted.includes(norm(e.category))));
}
