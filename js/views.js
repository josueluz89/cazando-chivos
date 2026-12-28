import { esc, fmtDate, fmtTime, waLink, telLink, todayCR, norm } from "./utils.js";
import { eventCard, barCard, bandCard, followBtn, logoImg, emptyState, filterBar, genreChips, eventCover, coverImg } from "./components.js";
import { slug } from "./utils.js";
import { filterEvents, filterBars, upcoming } from "./filters.js";
import { wazeLink, mapsLink, reserveWhatsApp } from "./actions.js";
import { CONTACTS, APP_NAME } from "./config.js";

const evOpts = (state, e, isFav) => ({ isFav, bandId: slug(e.band),
  following: (state.followedBands || []).includes(slug(e.band)) });
const logoVideo = `<video class="logo-video" src="video/drinkers-brindis.mp4" poster="icons/icon-512.png" autoplay muted loop playsinline preload="metadata" aria-label="Drinkers: dos jarras DRIN y KERS brindando"></video>`;
const grid = (cards) => `<div class="grid">${cards.join("")}</div>`;
// Solo bares con chivo: próximo evento en cartelera con imagen oficial
// (afiche del evento o logo oficial del bar/banda). Sin imagen no sale.
// La publicidad de bares va por aparte, no se mezcla aquí.
export const imagenOficialBar = (b, next) =>
  (next && eventCover({ ...next, barLogo: next.barLogo || b.logo })) || b.logo || "";
export const proximoDeBar = (data, b) =>
  upcoming(data.events).find((e) => e.barId === b.id || norm(e.barName) === norm(b.name)) || null;
export const baresConChivo = (data) => data.bars
  .map((b) => ({ b, next: proximoDeBar(data, b) }))
  .filter(({ b, next }) => next && imagenOficialBar(b, next))
  .sort((a, b2) => `${a.next.date} ${a.next.time || ""}`.localeCompare(`${b2.next.date} ${b2.next.time || ""}`)
    || a.b.name.localeCompare(b2.b.name));
const sectionHead = (title, sub = "") =>
  `<div class="section-head"><h2>${esc(title)}</h2>${sub ? `<p class="muted">${esc(sub)}</p>` : ""}</div>`;

export function viewHome(data, state) {
  const mine = upcoming(data.events, state.genres);
  const today = mine.filter((e) => e.date === todayCR());
  const fav = (e) => state.favEvents.includes(e.id);
  const conChivo = baresConChivo(data);
  const barsWithNext = conChivo.slice(0, 6);
  const name = state.user?.name ? `, ${state.user.name.split(" ")[0]}` : "";
  return `
  <section class="hero">
    ${logoVideo}
    <p class="eyebrow">Drinkers · Música en vivo · Costa Rica</p>
    <h1>Hola${esc(name)}. ¿Qué suena hoy?</h1>
    <p class="hero-sub">${data.events.length} conciertos y ${conChivo.length} bares con chivo en cartelera,
      en ${data.provincias.length} provincias. Datos actualizados ${esc(fmtDate((data.updatedAt || "").slice(0, 10)))}.</p>
    ${state.genres.length
      ? `<p class="hero-genres">Tus géneros: ${state.genres.map((g) => `<span class="badge">${esc(g)}</span>`).join(" ")}
         <a href="#/configuracion">Cambiar</a></p>`
      : `<p class="hero-genres">Estás viendo todos los géneros. <a href="#/configuracion">Elegí los tuyos</a></p>`}
    <div class="hero-actions">
      <a class="btn btn-primary" href="#/conciertos">Ver conciertos</a>
      <a class="btn" href="#/bares">Bares con chivo</a>
    </div>
  </section>
  ${today.length ? `<section>${sectionHead("Hoy en vivo", "Conciertos de hoy según tus géneros")}
    ${grid(today.map((e) => eventCard(e, evOpts(state, e, fav(e)))))}</section>` : ""}
  <section>${sectionHead(state.genres.length ? "Próximos para vos" : "Próximos conciertos")}
    ${mine.length ? grid(mine.slice(0, 9).map((e) => eventCard(e, evOpts(state, e, fav(e)))))
      : emptyState("No hay conciertos próximos con esos géneros.", "Probá quitar un género en Configuración.")}
    <p class="more"><a class="btn" href="#/conciertos">Ver todos los conciertos</a></p>
  </section>
  ${(state.followedBands || []).length ? `<section>${sectionHead("De las bandas que seguís")}
    ${(() => { const mine2 = upcoming(data.events).filter((e) => state.followedBands.includes(slug(e.band)));
      return mine2.length ? grid(mine2.slice(0, 6).map((e) => eventCard(e, evOpts(state, e, fav(e)))))
        : emptyState("Tus bandas seguidas no tienen concierto próximo en cartelera."); })()}
    <p class="more"><a class="btn" href="#/bandas">Ver bandas</a></p></section>` : ""}
  <section>${sectionHead("Bares con chivo", "Ordenados por fecha más cercana")}
    ${grid(barsWithNext.map(({ b, next }) => barCard(b, { isFav: state.favBars.includes(b.id), nextEvent: next })))}
    <p class="more"><a class="btn" href="#/bares">Ver bares con chivo</a></p>
  </section>`;
}

export function viewEvents(data, state, values) {
  const list = filterEvents(data.events, values);
  return `<section>${sectionHead("Conciertos", `${list.length} de ${data.events.length} en cartelera`)}
    ${filterBar({ genres: data.genres, provincias: data.provincias, values })}
    ${list.length ? grid(list.map((e) => eventCard(e, evOpts(state, e, state.favEvents.includes(e.id)))))
      : emptyState("Ningún concierto calza con esos filtros.", "Probá con otro género, provincia o fecha.")}
  </section>`;
}

export function viewBars(data, state, values) {
  // Solo bares con chivo en cartelera (con imagen oficial), por fecha cercana.
  // Los bares sin actividad no salen: su publicidad va por aparte.
  const q = norm(values.query || "");
  const list = baresConChivo(data).filter(({ b, next }) => {
    if (values.genre && norm(next.category) !== norm(values.genre) && norm(b.category) !== norm(values.genre)) return false;
    if (values.province && norm(b.province || next.province) !== norm(values.province)) return false;
    if (q && !norm(`${b.name} ${b.address} ${b.style} ${b.category} ${b.province} ${next.band}`).includes(q)) return false;
    return true;
  });
  return `<section>${sectionHead("Bares con chivo", `${list.length} bares con concierto en cartelera · ordenados por fecha más cercana`)}
    ${filterBar({ genres: data.genres, provincias: data.provincias, values, showDate: false })}
    ${list.length ? grid(list.map(({ b, next }) => barCard(b, { isFav: state.favBars.includes(b.id), nextEvent: next })))
      : emptyState("Ningún bar con chivo calza con esos filtros.", "Solo salen los bares que tienen concierto en cartelera.")}
  </section>`;
}

export function viewFavorites(data, state) {
  const events = data.events.filter((e) => state.favEvents.includes(e.id));
  const bars = baresConChivo(data).filter(({ b }) => state.favBars.includes(b.id));
  if (!events.length && !bars.length) {
    return `<section>${sectionHead("Favoritos")}
      ${emptyState("Todavía no guardaste favoritos.", "Tocá el corazón ♡ en un concierto o un bar para guardarlo aquí.")}
      <p class="more"><a class="btn btn-primary" href="#/conciertos">Buscar conciertos</a></p></section>`;
  }
  return `<section>${sectionHead("Favoritos", "Guardados en este dispositivo")}
    ${events.length ? `<h3 class="subhead">Conciertos (${events.length})</h3>${grid(events.map((e) => eventCard(e, evOpts(state, e, true))))}` : ""}
    ${bars.length ? `<h3 class="subhead">Bares con chivo (${bars.length})</h3>${grid(bars.map(({ b, next }) => barCard(b, { isFav: true, nextEvent: next })))}` : ""}
  </section>`;
}

export function viewEventDetail(data, state, event) {
  const bar = data.bars.find((b) => b.id === event.barId);
  const isFav = state.favEvents.includes(event.id);
  const reserve = reserveWhatsApp(event, { name: state.user?.name || "" });
  const ticketUrl = (event.tickets.match(/https?:\/\/\S+/) || [])[0];
  return `<article class="detail">
    <p><a href="#/conciertos">← Volver a conciertos</a></p>
    <div class="detail-grid">
      <div class="detail-media ${eventCover(event) ? "" : "media-fallback"}">
        ${eventCover(event) ? coverImg(event, `Afiche de ${event.band}`, "this.parentElement.classList.add('media-fallback');this.remove()") : `<span aria-hidden="true">♪</span>`}
      </div>
      <div>
        <div class="card-top">
          <span class="badge">${esc(event.category || "Música en vivo")}</span>
          ${event.date === todayCR() ? `<span class="badge badge-today">¡HOY!</span>` : ""}
        </div>
        <h1>${logoImg(event.bandLogo, event.band, "logo-inline logo-big")}${esc(event.band)}</h1>
        <dl class="facts">
          <div><dt>Lugar</dt><dd>${bar ? `<a href="#/bar/${esc(bar.id)}">${esc(event.barName)}</a>` : esc(event.barName)}</dd></div>
          <div><dt>Fecha</dt><dd><time datetime="${esc(event.date)}">${esc(fmtDate(event.date))}</time> · ${esc(fmtTime(event.time))}</dd></div>
          ${event.address ? `<div><dt>Dirección</dt><dd>${esc(event.address)}${event.province ? `, ${esc(event.province)}` : ""}</dd></div>` : ""}
          ${event.cover ? `<div><dt>Cover</dt><dd>${esc(event.cover)}</dd></div>` : ""}
          ${event.tickets ? `<div><dt>Entradas</dt><dd>${esc(event.tickets)}${ticketUrl ? ` · <a href="${esc(ticketUrl)}" target="_blank" rel="noopener">Comprar entradas</a>` : ""}</dd></div>` : ""}
        </dl>
        ${event.note ? `<p class="note">${esc(event.note)}</p>` : ""}
        <div class="actions" role="group" aria-label="Acciones del concierto">
          <button type="button" class="btn btn-primary" data-action="open-reserve" data-id="${esc(event.id)}">Reservar por WhatsApp</button>
          <a class="btn" href="${esc(wazeLink(event.address || event.barName))}" target="_blank" rel="noopener">Cómo llegar · Waze</a>
          <a class="btn" href="${esc(mapsLink(event.address || event.barName))}" target="_blank" rel="noopener">Google Maps</a>
          <button type="button" class="btn" data-action="share-event" data-id="${esc(event.id)}">Compartir</button>
          <button type="button" class="btn" data-action="ics" data-id="${esc(event.id)}">Recordatorio (.ics)</button>
          ${followBtn(slug(event.band), event.band, (state.followedBands || []).includes(slug(event.band)))}
          <button type="button" class="btn ${isFav ? "btn-on" : ""}" data-action="fav-event" data-id="${esc(event.id)}" aria-pressed="${isFav}">${isFav ? "♥ En favoritos" : "♡ Guardar favorito"}</button>
        </div>
        <p class="muted small">${reserve
          ? "La reserva se hace directamente con el lugar por WhatsApp; Drinkers solo prepara el mensaje."
          : "Este lugar no publicó un WhatsApp de reserva: la reserva es en el lugar. Podés copiar el mensaje de reserva desde el botón."}</p>
      </div>
    </div>
  </article>`;
}

export function viewBarDetail(data, state, bar) {
  const isFav = state.favBars.includes(bar.id);
  const next = upcoming(data.events).filter((e) => e.barId === bar.id || norm(e.barName) === norm(bar.name));
  return `<article class="detail">
    <p><a href="#/bares">← Volver a bares</a></p>
    <div class="card-top">
      <span class="badge">${esc(bar.category || "Bar")}</span>
      ${bar.province ? `<span class="badge badge-soft">${esc(bar.province)}</span>` : ""}
    </div>
    <h1>${logoImg(bar.logo, bar.name, "logo-inline logo-big")}${esc(bar.name)}</h1>
    ${bar.logo ? "" : `<p class="muted small">Logo oficial por agregar.</p>`}
    ${bar.style ? `<p class="hero-sub">${esc(bar.style)}</p>` : ""}
    <dl class="facts">
      ${bar.address ? `<div><dt>Dirección</dt><dd>${esc(bar.address)}${bar.province ? `, ${esc(bar.province)}` : ""}</dd></div>` : ""}
      ${bar.phone ? `<div><dt>Teléfono</dt><dd><a href="${esc(telLink(bar.phone))}">${esc(bar.phone)}</a></dd></div>` : ""}
    </dl>
    <div class="actions" role="group" aria-label="Acciones del local">
      ${bar.phone ? `<a class="btn btn-primary" href="${esc(waLink(bar.phone, `Hola ${bar.name}, quiero consultar por una reserva.`))}" target="_blank" rel="noopener">Reservar por WhatsApp</a>
                     <a class="btn" href="${esc(telLink(bar.phone))}">Llamar</a>` : ""}
      <a class="btn" href="${esc(wazeLink(bar.address || bar.name))}" target="_blank" rel="noopener">Cómo llegar · Waze</a>
      <a class="btn" href="${esc(mapsLink(bar.address || bar.name))}" target="_blank" rel="noopener">Google Maps</a>
      <button type="button" class="btn" data-action="share-bar" data-id="${esc(bar.id)}">Compartir</button>
      <button type="button" class="btn ${isFav ? "btn-on" : ""}" data-action="fav-bar" data-id="${esc(bar.id)}" aria-pressed="${isFav}">${isFav ? "♥ En favoritos" : "♡ Guardar favorito"}</button>
    </div>
    ${bar.phone ? "" : `<p class="muted small">Este local no publicó teléfono: la reserva es en el lugar.</p>`}
    <section>${sectionHead("Próximos eventos aquí")}
      ${next.length ? grid(next.map((e) => eventCard(e, evOpts(state, e, state.favEvents.includes(e.id)))))
        : emptyState("Sin eventos próximos en cartelera para este local.")}
    </section>
    ${bar.history.length ? `<section>${sectionHead("Han tocado aquí")}
      <ul class="history">${bar.history.map((h) => `<li>${esc(h)}</li>`).join("")}</ul></section>` : ""}
    ${bar.menuUrl ? `<section>${sectionHead("Menú")}<p><a class="btn" href="${esc(bar.menuUrl)}" target="_blank" rel="noopener">Ver menú oficial</a></p></section>` : ""}
    ${bar.menu.length ? `<section>${sectionHead("Menú")}
      <ul class="history">${bar.menu.map((m) => `<li>${esc(typeof m === "string" ? m : JSON.stringify(m))}</li>`).join("")}</ul></section>` : ""}
  </article>`;
}

export function viewSettings(data, state) {
  const u = state.user;
  return `<section>${sectionHead("Configuración")}
    <div class="panel">
      <h3>Tu cuenta en este dispositivo</h3>
      ${u ? `<p>${u.guest ? "Estás como <strong>invitado</strong>." : `<strong>${esc(u.name || "")}</strong> · ${esc(u.email || "")}`}</p>
             <p class="muted small">Cuenta local: tus datos viven solo en este navegador, sin contraseña ni servidor.
             Cuando exista el backend real podrás crear una cuenta de verdad y sincronizar favoritos.</p>
             <div class="actions">
               <button type="button" class="btn" data-action="logout">Cerrar sesión</button>
               <button type="button" class="btn btn-danger" data-action="wipe">Borrar mis datos locales</button>
             </div>`
          : `<p class="muted">No has iniciado sesión.</p>`}
    </div>
    <div class="panel">
      <h3>Tus géneros</h3>
      <p class="muted">Elegí varios. Tocá para agregar o quitar; si no elegís ninguno, ves todos.</p>
      ${genreChips(data.genres, state.genres)}
      <p class="small" aria-live="polite">${state.genres.length
        ? `${state.genres.length} género(s) elegido(s): ${esc(state.genres.join(", "))}`
        : "Sin selección: se muestran todos los géneros."}</p>
      ${state.genres.length ? `<button type="button" class="btn" data-action="clear-genres">Quitar todos</button>` : ""}
    </div>
    <div class="panel">
      <h3>Provincia preferida</h3>
      <label class="field"><span>Se aplica como filtro inicial en Conciertos y Bares</span>
        <select id="pref-province">
          <option value="">Todas las provincias</option>
          ${data.provincias.map((p) => `<option value="${esc(p)}" ${state.province === p ? "selected" : ""}>${esc(p)}</option>`).join("")}
        </select>
      </label>
    </div>
    <div class="panel">
      <h3>Bandas que seguís</h3>
      <p class="muted">${(state.followedBands || []).length} banda(s) seguida(s) en este dispositivo.</p>
      <div class="actions"><a class="btn" href="#/bandas">Ver bandas</a>
      ${(state.followedBands || []).length ? `<button type="button" class="btn" data-action="unfollow-all">Dejar de seguir todas</button>` : ""}</div>
    </div>
    <div class="panel">
      <h3>Datos</h3>
      <p class="muted small">Cartelera: ${data.events.length} conciertos · ${data.bars.length} locales · ${data.bands.length} bandas ·
        ${data.categorias.length} categorías · ${data.provincias.length} provincias.
        Actualizado ${esc(fmtDate((data.updatedAt || "").slice(0, 10)))} (${data.source === "live" ? "en vivo" : "copia local, sin conexión"}).</p>
      <button type="button" class="btn" data-action="reload-data">Actualizar cartelera</button>
    </div>
  </section>`;
}

export function viewContact(data) {
  const contacts = (data && data.contacts && data.contacts.length) ? data.contacts : CONTACTS;
  return `<section>${sectionHead("Contacto", `Hablá con el equipo de ${APP_NAME} por WhatsApp o llamada`)}
    <div class="grid">
      ${contacts.map((c) => `<article class="card"><div class="card-body">
        <h3 class="card-title">${esc(c.name)}</h3>
        <p class="card-meta">${esc(c.role)} · ${esc(c.phone)}</p>
        <div class="actions">
          <a class="btn btn-primary" href="${esc(waLink(c.phone, `Hola ${c.name}, te escribo desde Drinkers.`))}" target="_blank" rel="noopener">WhatsApp</a>
          <a class="btn" href="${esc(telLink(c.phone))}">Llamar</a>
        </div>
      </div></article>`).join("")}
    </div>
    <div class="panel">
      <h3>¿Tu bar o tu banda quiere salir en Drinkers?</h3>
      <p class="muted">Escribinos por WhatsApp con el nombre del local o la banda, fecha, hora, lugar y cover,
      y lo sumamos a la cartelera.</p>
    </div>
  </section>`;
}

export function viewAccess(error = "") {
  return `<section class="access" aria-labelledby="access-title">
    ${logoVideo}
    <p class="eyebrow">Música en vivo · Costa Rica</p>
    <h1 id="access-title">Bienvenido a ${APP_NAME}</h1>
    <p class="hero-sub">Conciertos, bares y favoritos en un solo lugar. Entrá con tu correo o como invitado.</p>
    ${error ? `<p class="alert" role="alert">${esc(error)}</p>` : ""}
    <form id="access-form" class="panel" novalidate>
      <div class="field"><label for="acc-name">Nombre</label>
        <input id="acc-name" name="name" type="text" autocomplete="name" placeholder="Tu nombre"></div>
      <div class="field"><label for="acc-email">Correo</label>
        <input id="acc-email" name="email" type="email" autocomplete="email" inputmode="email" placeholder="vos@correo.com"></div>
      <button type="submit" class="btn btn-primary btn-block">Entrar con mi correo</button>
      <button type="button" class="btn btn-block" data-action="guest">Entrar como invitado</button>
      <p class="muted small">Cuenta local en este dispositivo: no se envía nada a ningún servidor y no hay contraseña.
      Sirve para guardar tus géneros y favoritos aquí.</p>
    </form>
  </section>`;
}

export function viewOnboarding(data, state) {
  return `<section class="access" aria-labelledby="onb-title">
    ${logoVideo}
    <p class="eyebrow">Drinkers · primero tus géneros</p>
    <h1 id="onb-title">¿Qué géneros te gustan?</h1>
    <p class="hero-sub">Elegí varios. Tu inicio se arma con estos géneros y podés cambiarlos cuando querás en Configuración.</p>
    <div class="panel">
      ${genreChips(data.genres, state.genres)}
      <p class="small" aria-live="polite">${state.genres.length ? `${state.genres.length} elegido(s)` : "Ninguno elegido: verás todos."}</p>
      <button type="button" class="btn btn-primary btn-block" data-action="finish-onboarding">Ver conciertos</button>
    </div>
  </section>`;
}

export function viewBands(data, state, values = { query: "", mode: "todas" }) {
  const followed = state.followedBands || [];
  const nextOf = (b) => upcoming(data.events).find((e) => slug(e.band) === b.id) || null;
  let list = data.bands.map((b) => ({ b, next: nextOf(b) }));
  if (values.mode === "sigo") list = list.filter((x) => followed.includes(x.b.id));
  if (values.mode === "proximo") list = list.filter((x) => x.next);
  if (values.query) {
    const q = norm(values.query);
    list = list.filter((x) => norm(`${x.b.name} ${x.b.category}`).includes(q));
  }
  list.sort((a, b2) => (a.next && b2.next ? a.next.date.localeCompare(b2.next.date)
    : a.next ? -1 : b2.next ? 1 : a.b.name.localeCompare(b2.b.name)));
  const chip = (mode, label) => `<button type="button" class="chip ${values.mode === mode ? "chip-on" : ""}"
    data-action="band-filter" data-id="${mode}" aria-pressed="${values.mode === mode}">${label}</button>`;
  const mine = upcoming(data.events).filter((e) => followed.includes(slug(e.band)));
  return `<section>${sectionHead("Bandas", `${data.bands.length} bandas · seguí las que te gustan y mirá sus próximos conciertos`)}
    ${followed.length ? `<h3 class="subhead">Bandas que seguís (${followed.length})</h3>
      ${mine.length ? grid(mine.slice(0, 6).map((e) => eventCard(e, evOpts(state, e, state.favEvents.includes(e.id)))))
        : emptyState("Tus bandas seguidas no tienen concierto próximo en cartelera.")}` : ""}
    <form class="filters" id="filters" aria-label="Buscar bandas">
      <div class="field grow"><label for="f-query">Buscar banda</label>
      <input id="f-query" name="query" type="search" inputmode="search" autocomplete="off"
        placeholder="Nombre o género… (sin acentos también)" value="${esc(values.query)}"></div>
    </form>
    <div class="chips" role="group" aria-label="Filtro de bandas">
      ${chip("todas", "Todas")}${chip("sigo", "Las que sigo")}${chip("proximo", "Con concierto próximo")}
    </div>
    ${list.length ? grid(list.map(({ b, next }) => bandCard(b, { following: followed.includes(b.id), nextEvent: next })))
      : emptyState("Ninguna banda calza con ese filtro.")}
  </section>`;
}
