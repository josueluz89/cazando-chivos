import { DATA_URL_LIVE, DATA_URL_FALLBACK, ASSETS_BASE, CONTACTS } from "./config.js";
import { slug, norm, extractPhone } from "./utils.js";

// Carga los datos en vivo desde GitHub Pages; si falla (sin red, etc.)
// usa la copia relativa data/app.json incluida con la web.
// OJO: el campo de origen de cada evento NUNCA se muestra ni se usa en la UI.
export async function loadData() {
  let raw = null, source = "live";
  try {
    const res = await fetch(DATA_URL_LIVE, { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    raw = await res.json();
  } catch {
    const res = await fetch(DATA_URL_FALLBACK);
    if (!res.ok) throw new Error("No se pudieron cargar los datos ni en vivo ni de la copia local.");
    raw = await res.json();
    source = "fallback";
  }
  return { ...normalize(raw), source };
}

const asset = (u) => (u ? (String(u).startsWith("http") ? u : ASSETS_BASE + u) : "");

function normalize(raw) {
  const categorias = Array.isArray(raw.categorias) ? raw.categorias : [];
  const provincias = Array.isArray(raw.provincias) ? raw.provincias : [];
  const genres = categorias.filter((c) => norm(c) !== "todos");

  const bars = (raw.locales || []).map((l) => ({
    id: slug(l.nombre),
    name: l.nombre || "Local sin nombre",
    address: l.direccion || "",
    style: l.estilo || "",
    history: Array.isArray(l.historial) ? l.historial : [],
    phone: extractPhone(l.telefono || ""),
    category: l.categoria || "",
    province: l.provincia || "",
    menu: Array.isArray(l.menu) ? l.menu : [],
    menuUrl: l.menu_url || "",
    logo: asset(l.logo), // solo logo real/oficial del repo; "" = sin logo
  }));

  const barByName = new Map(bars.map((b) => [norm(b.name), b]));

  const events = (raw.eventos || []).map((e) => {
    const bar = barByName.get(norm(e.bar)) || null;
    return {
      id: `${slug(e.banda)}-${e.fecha || "sin-fecha"}-${slug(e.bar)}`,
      band: e.banda || "Artista por confirmar",
      barName: e.bar || "Lugar por confirmar",
      barId: bar ? bar.id : "",
      date: e.fecha || "",
      time: e.hora || "",
      cover: e.cover || "",
      // Solo imagen real oficial: placeholder generico categorias/*.svg no se muestra.
      flyer: e.flyer && !String(e.flyer).startsWith("categorias/") ? asset(e.flyer) : "",
      bandLogo: asset(e.logo_banda),
      // Respaldo de portada (igual que la APK): logo oficial del bar.
      barLogo: bar ? bar.logo : "",
      address: e.direccion_display || (bar ? bar.address : ""),
      note: e.nota || "",
      tickets: e.entradas || "",
      category: e.categoria || "",
      province: e.provincia || e.region || "",
      // Teléfono de reserva: el que venga en entradas o el del local.
      reservePhone: extractPhone(e.entradas || "") || (bar ? bar.phone : ""),
    };
  }).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  // Catalogo de bandas del repo (nombre/categoria/logo oficial) + las de
  // cartelera que falten, para poder seguirlas. Sin logo oficial: "".
  const bandMap = new Map();
  for (const b of raw.bandas || []) {
    if (!b.nombre) continue;
    bandMap.set(norm(b.nombre), { id: slug(b.nombre), name: b.nombre,
      category: b.categoria || "", logo: asset(b.logo) });
  }
  for (const e of events) {
    const k = norm(e.band);
    if (!bandMap.has(k)) bandMap.set(k, { id: slug(e.band), name: e.band,
      category: e.category, logo: e.bandLogo || "" });
    else if (!bandMap.get(k).logo && e.bandLogo) bandMap.get(k).logo = e.bandLogo;
  }
  const bands = [...bandMap.values()].sort((a, b) => a.name.localeCompare(b.name));

  // Contacto desde el repo (data/app.json contactos); el config local
  // es solo respaldo si el repo no trae nada. Cambiar numero en el repo
  // actualiza web y APK sin recompilar.
  const contacts = (Array.isArray(raw.contactos) ? raw.contactos : [])
    .filter((c) => c && (c.nombre || c.name) && (c.telefono || c.phone))
    .map((c) => ({ name: c.nombre || c.name, role: c.rol || c.role || "Contacto Drinkers",
                   phone: String(c.telefono || c.phone) }));

  return {
    contacts: contacts.length ? contacts : CONTACTS,
    updatedAt: raw.actualizado || "",
    windowDays: raw.ventana_dias || null,
    categorias, genres, provincias, events, bars, bands,
  };
}
