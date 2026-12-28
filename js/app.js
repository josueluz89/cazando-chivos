import { loadData } from "./api.js";
import { getState, setState, toggleIn, wipeLocalData } from "./state.js";
import { debounce } from "./utils.js";
import * as V from "./views.js";
import { shareEvent, shareBar, downloadIcs, reserveMessage, reserveWhatsApp } from "./actions.js";

const main = document.getElementById("main");
const navLinks = [...document.querySelectorAll("[data-nav]")];
let data = null;
let accessError = "";
const filterValues = {
  conciertos: { query: "", genre: "", province: "", when: "all", date: "" },
  bares: { query: "", genre: "", province: "", when: "all", date: "" },
  bandas: { query: "", mode: "todas" },
};

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.hidden = true; }, 3200);
}

function parseRoute() {
  const hash = location.hash.replace(/^#\/?/, "") || "inicio";
  const [section, id] = hash.split("/");
  return { section, id: id ? decodeURIComponent(id) : "" };
}

function renderFooterContactos() {
  const el = document.getElementById("footer-contactos");
  if (!el || !data || !data.contacts) return;
  el.textContent = "";
  data.contacts.forEach((c, i) => {
    if (i) el.append(" · ");
    const a = document.createElement("a");
    a.href = `https://wa.me/506${String(c.phone).replace(/\D/g, "").slice(-8)}`;
    a.target = "_blank"; a.rel = "noopener";
    a.textContent = `${c.name} · ${c.phone}`;
    el.append(a);
  });
}

function render() {
  renderFooterContactos();
  const state = getState();
  if (!data) { main.innerHTML = `<p class="empty" role="status">Cargando cartelera…</p>`; return; }
  // Primero los géneros que desea el cliente, antes que la cuenta.
  if (!state.onboarded) { main.innerHTML = V.viewOnboarding(data, state); markNav(""); return; }
  if (!state.user) { main.innerHTML = V.viewAccess(accessError); markNav(""); return; }

  const { section, id } = parseRoute();
  markNav(section);
  const titles = { inicio: "Inicio", conciertos: "Conciertos", bares: "Bares", favoritos: "Favoritos", bandas: "Bandas", configuracion: "Configuración", contacto: "Contacto" };
  document.title = `${titles[section] || "Drinkers"} · Drinkers`;

  if (section === "evento") {
    const e = data.events.find((x) => x.id === id);
    main.innerHTML = e ? V.viewEventDetail(data, state, e) : V.viewEvents(data, state, filterValues.conciertos);
    if (e) document.title = `${e.band} · Drinkers`;
  } else if (section === "bar") {
    const b = data.bars.find((x) => x.id === id);
    main.innerHTML = b ? V.viewBarDetail(data, state, b) : V.viewBars(data, state, filterValues.bares);
    if (b) document.title = `${b.name} · Drinkers`;
  } else if (section === "conciertos") main.innerHTML = V.viewEvents(data, state, filterValues.conciertos);
  else if (section === "bares") main.innerHTML = V.viewBars(data, state, filterValues.bares);
  else if (section === "bandas") main.innerHTML = V.viewBands(data, state, filterValues.bandas);
  else if (section === "favoritos") main.innerHTML = V.viewFavorites(data, state);
  else if (section === "configuracion") main.innerHTML = V.viewSettings(data, state);
  else if (section === "contacto") main.innerHTML = V.viewContact(data);
  else main.innerHTML = V.viewHome(data, state);

  bindFilters(section);
  const pref = document.getElementById("pref-province");
  if (pref) pref.addEventListener("change", () => {
    setState({ province: pref.value });
    filterValues.conciertos.province = pref.value;
    filterValues.bares.province = pref.value;
    toast(pref.value ? `Provincia preferida: ${pref.value}` : "Todas las provincias");
  });
}

function markNav(section) {
  navLinks.forEach((a) => {
    const active = a.dataset.nav === section || (section === "evento" && a.dataset.nav === "conciertos") || (section === "bar" && a.dataset.nav === "bares");
    a.classList.toggle("nav-on", active);
    if (active) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  // La barra inferior se desliza: el activo se centra con movimiento.
  const activo = document.querySelector(".bottomnav a.nav-on");
  if (activo && activo.offsetParent !== null) {
    activo.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }
}

function bindFilters(section) {
  const form = document.getElementById("filters");
  if (!form || !filterValues[section]) return;
  const values = filterValues[section];
  form.addEventListener("submit", (ev) => ev.preventDefault());
  form.addEventListener("input", debounce((ev) => {
    values[ev.target.name] = ev.target.value;
    const keepFocus = ev.target.id;
    const pos = ev.target.selectionStart;
    render();
    const el = document.getElementById(keepFocus);
    if (el) { el.focus(); if (pos != null && el.setSelectionRange) try { el.setSelectionRange(pos, pos); } catch { /* select/date */ } }
  }, 160));
  form.addEventListener("change", (ev) => {
    values[ev.target.name] = ev.target.value;
    render();
    const el = document.getElementById(ev.target.id);
    if (el) el.focus();
  });
}

// --- Acceso local (correo o invitado) ---
document.addEventListener("submit", (ev) => {
  if (ev.target.id !== "access-form") return;
  ev.preventDefault();
  const fields = new FormData(ev.target);
  const name = String(fields.get("name") || "").trim();
  const email = String(fields.get("email") || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    accessError = "Escribí un correo válido, o entrá como invitado.";
    render();
    document.getElementById("acc-email")?.focus();
    return;
  }
  accessError = "";
  setState({ user: { name: name || email.split("@")[0], email, guest: false, createdAt: new Date().toISOString() } });
  render();
});

// --- Reserva por WhatsApp (mensaje al lugar) ---
let reserveEvent = null;
function openReserve(event) {
  reserveEvent = event;
  const dlg = document.getElementById("reserve-dialog");
  document.getElementById("reserve-title").textContent = `Reservar: ${event.band}`;
  document.getElementById("reserve-sub").textContent =
    `${event.barName} · La reserva se confirma directamente con el lugar por WhatsApp.`;
  document.getElementById("reserve-name").value = getState().user?.name || "";
  document.getElementById("reserve-note").textContent = event.reservePhone
    ? "Al tocar el botón se abre WhatsApp con el mensaje listo para enviar al lugar."
    : "Este lugar no publicó WhatsApp de reserva. Copiá el mensaje y llevalo, o reservá en el lugar.";
  document.getElementById("reserve-send").hidden = !event.reservePhone;
  if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
}
function reserveOpts() {
  return {
    name: document.getElementById("reserve-name").value.trim(),
    people: Number(document.getElementById("reserve-people").value) || 2,
  };
}

// --- Acciones globales (delegación) ---
document.addEventListener("click", async (ev) => {
  const btn = ev.target.closest("[data-action]");
  if (!btn) return;
  const { action, id, genre } = btn.dataset;
  const state = getState();
  try {
    if (action === "guest") {
      accessError = "";
      setState({ user: { name: "Invitado", email: "", guest: true, createdAt: new Date().toISOString() } });
      render();
    } else if (action === "finish-onboarding") {
      setState({ onboarded: true });
      if (!location.hash || location.hash === "#/") location.hash = "#/inicio";
      render();
    } else if (action === "toggle-genre") {
      setState({ genres: toggleIn(state.genres, genre) });
      render();
    } else if (action === "clear-genres") { setState({ genres: [] }); render(); }
    else if (action === "fav-event") {
      const on = !state.favEvents.includes(id);
      setState({ favEvents: toggleIn(state.favEvents, id) });
      toast(on ? "Guardado en favoritos" : "Quitado de favoritos");
      render();
    } else if (action === "fav-bar") {
      const on = !state.favBars.includes(id);
      setState({ favBars: toggleIn(state.favBars, id) });
      toast(on ? "Guardado en favoritos" : "Quitado de favoritos");
      render();
    } else if (action === "follow-band") {
      const on = !(state.followedBands || []).includes(id);
      setState({ followedBands: toggleIn(state.followedBands || [], id) });
      toast(on ? "Ahora seguís a esta banda" : "Dejaste de seguirla");
      render();
    } else if (action === "unfollow-all") {
      setState({ followedBands: [] }); toast("Ya no seguís ninguna banda"); render();
    } else if (action === "band-filter") {
      filterValues.bandas.mode = id; render();
    } else if (action === "share-event") {
      const e = data.events.find((x) => x.id === id);
      if (e) toast((await shareEvent(e)) === "copied" ? "Enlace copiado" : "Compartido");
    } else if (action === "share-bar") {
      const b = data.bars.find((x) => x.id === id);
      if (b) toast((await shareBar(b)) === "copied" ? "Enlace copiado" : "Compartido");
    } else if (action === "ics") {
      const e = data.events.find((x) => x.id === id);
      if (e && downloadIcs(e)) toast("Recordatorio descargado (.ics)");
    } else if (action === "open-reserve") {
      const e = data.events.find((x) => x.id === id);
      if (e) openReserve(e);
    } else if (action === "reserve-send" && reserveEvent) {
      const link = reserveWhatsApp(reserveEvent, reserveOpts());
      if (link) window.open(link, "_blank", "noopener");
      document.getElementById("reserve-dialog").close();
    } else if (action === "reserve-copy" && reserveEvent) {
      await navigator.clipboard.writeText(reserveMessage(reserveEvent, reserveOpts()));
      toast("Mensaje de reserva copiado");
    } else if (action === "logout") {
      setState({ user: null, onboarded: false });
      location.hash = "#/inicio";
      render();
    } else if (action === "wipe") {
      if (confirm("¿Borrar tu cuenta local, géneros y favoritos de este dispositivo?")) {
        wipeLocalData();
        location.hash = "#/inicio";
        render();
        toast("Datos locales borrados");
      }
    } else if (action === "reload-data") {
      toast("Actualizando cartelera…");
      data = await loadData();
      render();
      toast(data.source === "live" ? "Cartelera actualizada en vivo" : "Sin conexión: copia local");
    }
  } catch (err) {
    if (err && err.name === "AbortError") return; // el usuario canceló compartir
    toast("Algo no salió. Probá de nuevo.");
  }
});

window.addEventListener("hashchange", () => { render(); main.focus({ preventScroll: true }); window.scrollTo(0, 0); });

// Pantalla de carga: el brindis se ve un tiempo mínimo antes de géneros,
// y no se va hasta que la cartelera cargó. Toque para saltarla.
const splashStart = performance.now();
let splashGone = false;
function hideSplash() {
  if (splashGone) return;
  splashGone = true;
  const el = document.getElementById("splash");
  if (!el) return;
  el.classList.add("splash-out");
  setTimeout(() => el.remove(), 650);
}
document.getElementById("splash")?.addEventListener("click", hideSplash);
async function waitSplash() {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const minMs = reduced ? 0 : 3600;
  const left = minMs - (performance.now() - splashStart);
  if (left > 0) await new Promise((r) => setTimeout(r, left));
  hideSplash();
}

async function init() {
  const state = getState();
  if (state.province) {
    filterValues.conciertos.province = state.province;
    filterValues.bares.province = state.province;
  }
  render();
  try {
    data = await loadData();
  } catch {
    main.innerHTML = `<div class="empty" role="alert"><p class="empty-title">No pudimos cargar la cartelera.</p>
      <p class="muted">Revisá tu conexión y recargá la página.</p>
      <p><button type="button" class="btn btn-primary" onclick="location.reload()">Recargar</button></p></div>`;
    hideSplash();
    return;
  }
  render();
  waitSplash();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => { /* PWA opcional */ });
  }
}
init();
