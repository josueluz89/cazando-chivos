import { esc, fmtDate, fmtTime, todayCR } from "./utils.js";

export const emptyState = (title, hint = "") => `
  <div class="empty" role="status">
    <p class="empty-title">${esc(title)}</p>
    ${hint ? `<p class="muted">${esc(hint)}</p>` : ""}
  </div>`;

export function genreChips(genres, selected, action = "toggle-genre") {
  return `<div class="chips" role="group" aria-label="Géneros musicales">
    ${genres.map((g) => `
      <button type="button" class="chip ${selected.includes(g) ? "chip-on" : ""}"
        data-action="${action}" data-genre="${esc(g)}" aria-pressed="${selected.includes(g)}">${esc(g)}</button>`).join("")}
  </div>`;
}

const favBtn = (kind, id, isFav, label) => `
  <button type="button" class="icon-btn fav ${isFav ? "fav-on" : ""}" data-action="fav-${kind}" data-id="${esc(id)}"
    aria-pressed="${isFav}" aria-label="${isFav ? "Quitar de favoritos" : "Guardar en favoritos"}: ${esc(label)}"
    title="${isFav ? "Quitar de favoritos" : "Guardar en favoritos"}">${isFav ? "♥" : "♡"}</button>`;

export const followBtn = (bandId, name, following) => `
  <button type="button" class="btn btn-small ${following ? "btn-on" : ""}" data-action="follow-band"
    data-id="${esc(bandId)}" aria-pressed="${following}">${following ? "Siguiendo" : "Seguir"}</button>`;

export const logoImg = (logo, name, cls = "logo-img") => logo
  ? `<img class="${cls}" src="${esc(logo)}" alt="Logo de ${esc(name)}" loading="lazy" onerror="this.remove()">`
  : "";

// Portada del evento, mismo respaldo que la APK: afiche oficial, si no
// logo oficial de la banda, si no logo oficial del bar. Si el afiche no
// dibuja (ej. enlace a pagina de Facebook, no archivo), el onerror cae
// al siguiente candidato en vez de dejar el cuadro vacio.
export const coverCandidates = (e) =>
  [...new Set([e && e.flyer, e && e.bandLogo, e && e.barLogo].filter(Boolean))];
export const eventCover = (e) => coverCandidates(e)[0] || "";
const coverOnError = (fallback, failJs) =>
  `if(this.dataset.fallback){this.src=this.dataset.fallback;this.dataset.fallback=''}else{${failJs}}`;
export const coverImg = (e, alt, failJs) => {
  const [cover, fallback = ""] = coverCandidates(e);
  return cover
    ? `<img src="${esc(cover)}" data-fallback="${esc(fallback)}" alt="${esc(alt)}" loading="lazy" onerror="${coverOnError(fallback, failJs)}">`
    : "";
};

export function bandCard(b, { following = false, nextEvent = null } = {}) {
  return `<article class="card band-card"><div class="card-body">
    <div class="band-head">
      ${b.logo ? logoImg(b.logo, b.name) : `<span class="logo-fallback" aria-hidden="true">${esc((b.name || "?").slice(0, 1).toUpperCase())}</span>`}
      <div><h3 class="card-title">${esc(b.name)}</h3>
      <p class="card-meta">${esc(b.category || "Música en vivo")}${b.logo ? "" : " · Logo oficial por agregar"}</p></div>
    </div>
    ${nextEvent
      ? `<p class="card-next">Próximo: <a href="#/evento/${esc(nextEvent.id)}">${esc(fmtDate(nextEvent.date))} · ${esc(nextEvent.barName)}</a></p>`
      : `<p class="card-meta muted">Sin concierto próximo en cartelera</p>`}
    <div class="actions">${followBtn(b.id, b.name, following)}</div>
  </div></article>`;
}

export function eventCard(e, { isFav = false, following = false, bandId = "" } = {}) {
  const isToday = e.date === todayCR();
  return `<article class="card event-card">
    ${eventCover(e)
      ? `<a class="card-media" href="#/evento/${esc(e.id)}" aria-label="Ver detalle de ${esc(e.band)}">
           ${coverImg(e, `Afiche de ${e.band}`, "this.closest('.card-media').classList.add('media-fallback');this.remove()")}
         </a>`
      : `<a class="card-media media-fallback" href="#/evento/${esc(e.id)}" aria-label="Ver detalle de ${esc(e.band)}"><span aria-hidden="true">♪</span></a>`}
    <div class="card-body">
      <div class="card-top">
        <span class="badge">${esc(e.category || "Música en vivo")}</span>
        ${isToday ? `<span class="badge badge-today">¡HOY!</span>` : ""}
        ${favBtn("event", e.id, isFav, e.band)}
      </div>
      <h3 class="card-title">${logoImg(e.bandLogo, e.band, "logo-inline")}<a href="#/evento/${esc(e.id)}">${esc(e.band)}</a></h3>
      <p class="card-meta">${esc(e.barName)}${e.province ? ` · ${esc(e.province)}` : ""}</p>
      <p class="card-meta"><time datetime="${esc(e.date)}">${esc(fmtDate(e.date))}</time> · ${esc(fmtTime(e.time))}</p>
      ${e.cover ? `<p class="card-cover">${esc(e.cover)}</p>` : ""}
      ${bandId ? `<div class="actions">${followBtn(bandId, e.band, following)}</div>` : ""}
    </div>
  </article>`;
}

export function barCard(b, { isFav = false, nextEvent = null } = {}) {
  // Imagen oficial: afiche del chivo o logo oficial. Sin imagen no se publica
  // (las vistas solo llaman barCard con bares con chivo e imagen oficial).
  const imgEvent = nextEvent ? { ...nextEvent, barLogo: nextEvent.barLogo || b.logo } : { barLogo: b.logo };
  const img = eventCover(imgEvent);
  const isToday = nextEvent && nextEvent.date === todayCR();
  return `<article class="card bar-card">
    ${img ? `<a class="card-media" href="#/bar/${esc(b.id)}" aria-label="Ver ${esc(b.name)}">
           ${coverImg(imgEvent, `Imagen oficial de ${nextEvent ? nextEvent.band : b.name}`, "this.closest('.card-media').remove()")}
         </a>` : ""}
    <div class="card-body">
      <div class="card-top">
        <span class="badge">${esc(b.category || "Bar")}</span>
        ${b.province ? `<span class="badge badge-soft">${esc(b.province)}</span>` : ""}
        ${isToday ? `<span class="badge badge-today">¡HOY!</span>` : ""}
        ${favBtn("bar", b.id, isFav, b.name)}
      </div>
      <h3 class="card-title">${logoImg(b.logo, b.name, "logo-inline")}<a href="#/bar/${esc(b.id)}">${esc(b.name)}</a></h3>
      ${b.style ? `<p class="card-meta">${esc(b.style)}</p>` : ""}
      ${b.address ? `<p class="card-meta">${esc(b.address)}</p>` : ""}
      ${nextEvent
        ? `<p class="card-next">Próximo chivo: <a href="#/evento/${esc(nextEvent.id)}">${esc(nextEvent.band)}</a> · ${esc(fmtDate(nextEvent.date))} · ${esc(fmtTime(nextEvent.time))}</p>`
        : `<p class="card-meta muted">Sin eventos próximos en cartelera</p>`}
    </div>
  </article>`;
}

export function filterBar({ genres, provincias, values, showDate = true }) {
  const opts = (list, current, allLabel) =>
    `<option value="">${allLabel}</option>` +
    list.map((x) => `<option value="${esc(x)}" ${x === current ? "selected" : ""}>${esc(x)}</option>`).join("");
  return `<form class="filters" id="filters" aria-label="Filtros">
    <div class="field grow">
      <label for="f-query">Buscar</label>
      <input id="f-query" name="query" type="search" inputmode="search" autocomplete="off"
        placeholder="Banda, bar, provincia… (sin acentos también)" value="${esc(values.query)}">
    </div>
    <div class="field">
      <label for="f-genre">Género</label>
      <select id="f-genre" name="genre">${opts(genres, values.genre, "Todos los géneros")}</select>
    </div>
    <div class="field">
      <label for="f-province">Provincia</label>
      <select id="f-province" name="province">${opts(provincias, values.province, "Todas")}</select>
    </div>
    ${showDate ? `<div class="field">
      <label for="f-when">Fecha</label>
      <select id="f-when" name="when">
        ${[["all", "Próximos"], ["today", "Hoy"], ["tomorrow", "Mañana"], ["week", "Esta semana"], ["month", "Este mes"], ["date", "Fecha exacta…"]]
          .map(([v, l]) => `<option value="${v}" ${values.when === v ? "selected" : ""}>${l}</option>`).join("")}
      </select>
    </div>
    <div class="field" ${values.when === "date" ? "" : "hidden"}>
      <label for="f-date">Día</label>
      <input id="f-date" name="date" type="date" value="${esc(values.date)}">
    </div>` : ""}
  </form>`;
}
