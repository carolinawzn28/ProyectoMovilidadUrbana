/* Pasajero/Horario/horario.js · Salidas, frecuencias por turno y primer/último camión */
document.addEventListener("DOMContentLoaded", async () => {
    "use strict";
    const P = window.Pasajero;
    const { esc, Time, Favs } = P;

    const TURNOS = { manana: [300, 719], tarde: [720, 1139], noche: [1140, 1439] }; // minutos del día

    const els = {
        horaActual: P.$("#horaActual"),
        lineChips: P.$("#lineChips"),
        turnoTabs: P.$("#turnoTabs"),
        list: P.$("#horariosList"),
        paradaSelect: P.$("#paradaSelect"),
        arrivals: P.$("#paradaArrivals")
    };

    let rutas, paradas;
    try {
        [rutas, paradas] = await Promise.all([PasajeroAPI.getRutas(), PasajeroAPI.getParadas()]);
    } catch (err) {
        console.error(err);
        els.list.innerHTML = `<div class="card empty-state"><i data-lucide="wifi-off"></i><strong>No pudimos cargar los horarios</strong></div>`;
        P.icons();
        return;
    }
    const rutaById = (id) => rutas.find((r) => r.id === id);
    const paradaById = (id) => paradas.find((p) => p.id === id);

    const state = {
        linea: rutaById(P.param("ruta")) ? P.param("ruta") : "all",
        turno: Time.turno(Time.now()),
        parada: (paradaById(P.param("parada")) && P.param("parada")) || Favs.get().paradas[0] || "P02"
    };

    // 1. FILTROS
    function renderLineChips() {
        els.lineChips.innerHTML = `<button type="button" class="chip ${state.linea === "all" ? "active" : ""}" data-linea="all">Todas</button>` +
            rutas.map((r) => `<button type="button" class="chip ${state.linea === r.id ? "active" : ""}" data-linea="${r.id}" ${P.lineStyle(r)}><span class="dot"></span>${esc(r.id)}</button>`).join("");
    }
    function syncTurnoTabs() {
        P.$$("button", els.turnoTabs).forEach((b) => {
            b.classList.toggle("active", b.dataset.turno === state.turno);
            b.setAttribute("aria-selected", String(b.dataset.turno === state.turno));
        });
    }

    els.lineChips.addEventListener("click", (e) => {
        const c = e.target.closest("[data-linea]");
        if (!c) return;
        state.linea = c.dataset.linea;
        const url = new URL(location.href);
        if (state.linea === "all") url.searchParams.delete("ruta"); else url.searchParams.set("ruta", state.linea);
        history.replaceState(null, "", url);
        renderAll();
    });
    els.turnoTabs.addEventListener("click", (e) => {
        const b = e.target.closest("[data-turno]");
        if (!b) return;
        state.turno = b.dataset.turno;
        renderAll();
    });

    // 2. TARJETAS DE HORARIO POR LÍNEA
    function salidasDelTurno(r, now) {
        const [ini, fin] = TURNOS[state.turno];
        const desde = Time.turno(now) === state.turno ? now : ini;
        return Time.salidas(r).filter((t) => t >= desde && t <= fin).slice(0, 8);
    }

    function cardHTML(r) {
        const now = Time.now();
        const est = P.estadoRuta(r, now);
        const fuera = r.servicio.estado === "fuera";
        const primera = Time.toMin(r.horario.primera), ultima = Time.toMin(r.horario.ultima);
        const origen = paradaById(r.paradas[0]);
        const proxima = fuera ? undefined : Time.salidas(r).find((t) => t >= now);
        const freqs = r.horario.frecuencias;
        const minFreq = Math.min(...Object.values(freqs));
        const delTurno = fuera ? [] : salidasDelTurno(r, now);
        const retraso = r.servicio.retrasoMin || 0;

        return `<article class="card schedule-card ${fuera ? "is-disabled" : ""}" ${P.lineStyle(r)}>
            <div class="schedule-card__head">
                ${P.lineBadge(r)}
                <div><h3>${esc(r.nombre)}</h3><p>Sale de ${esc(origen.nombre)}</p></div>
                ${P.badge(est)}
            </div>

            <div class="hora-grid">
                <div class="hora-box"><span><i data-lucide="sunrise"></i> Primer camión</span><strong>${Time.fmt12(primera)}</strong></div>
                <div class="hora-box"><span><i data-lucide="moon"></i> Último camión</span><strong>${Time.fmt12(ultima)}</strong></div>
                <div class="hora-box"><span><i data-lucide="repeat"></i> Frecuencia</span><strong>${freqs[state.turno]} min</strong><small>Turno ${Time.turnoNombre[state.turno].toLowerCase()}</small></div>
                <div class="hora-box ${proxima !== undefined ? "is-next" : ""}"><span><i data-lucide="play-circle"></i> Próxima salida</span>
                    ${fuera ? `<strong>—</strong><small>${esc(r.servicio.motivo || "Sin servicio")}</small>`
                        : proxima !== undefined ? `<strong>${Time.fmt12(proxima + retraso)}</strong><small>en ${Time.relativo(proxima + retraso - now)}${retraso ? ` (incluye +${retraso} min)` : ""}</small>`
                        : `<strong>Mañana</strong><small>${Time.fmt12(primera)}</small>`}
                </div>
            </div>

            <div>
                <span class="label-sm">Frecuencia por turno (barra más larga = pasa más seguido)</span>
                <div class="freq-bars">
                    ${Object.entries(freqs).map(([k, f]) => `<div class="freq-bar ${k === state.turno ? "is-active" : ""}">
                        ${Time.turnoNombre[k]}<div class="freq-bar__track"><span style="width:${Math.round((minFreq / f) * 100)}%"></span></div>cada ${f} min</div>`).join("")}
                </div>
            </div>

            <div>
                <span class="label-sm">Salidas desde ${esc(origen.nombre)} · turno ${Time.turnoNombre[state.turno].toLowerCase()}</span>
                <div class="time-chips">
                    ${delTurno.length ? delTurno.map((t, i) => `<span class="time-chip ${i === 0 && Time.turno(now) === state.turno ? "is-first" : ""}">${Time.fmt12(t)}</span>`).join("")
                        : `<span class="text-muted" style="font-size:13px;font-weight:600">${fuera ? "Sin salidas: línea fuera de servicio." : "No quedan salidas en este turno."}</span>`}
                </div>
            </div>
        </article>`;
    }

    function renderList() {
        const list = state.linea === "all" ? rutas : [rutaById(state.linea)];
        els.list.innerHTML = list.map(cardHTML).join("");
    }

    // 3. PANEL: PRÓXIMOS EN UNA PARADA
    function fillParadas() {
        const favIds = Favs.get().paradas;
        const conServicio = paradas.filter((p) => rutas.some((r) => r.paradas.includes(p.id)));
        const opt = (p) => `<option value="${p.id}">${esc(p.nombre)}</option>`;
        const favs = favIds.map(paradaById).filter(Boolean);
        const resto = conServicio.filter((p) => !favIds.includes(p.id)).sort((a, b) => a.nombre.localeCompare(b.nombre));
        els.paradaSelect.innerHTML = (favs.length ? `<optgroup label="★ Favoritas">${favs.map(opt).join("")}</optgroup>` : "") +
            `<optgroup label="Todas">${resto.map(opt).join("")}</optgroup>`;
        els.paradaSelect.value = state.parada;
    }
    function renderArrivals() {
        const now = Time.now();
        const filtroRutas = state.linea === "all" ? rutas : rutas.filter((r) => r.id === state.linea);
        const items = P.llegadasEnParada(filtroRutas, paradas, state.parada, now, 3).slice(0, 6);
        els.arrivals.innerHTML = items.length ? items.map((it) => P.etaRow(it, now)).join("")
            : `<div class="empty-state"><i data-lucide="moon-star"></i><span>${state.linea !== "all" && !rutaById(state.linea).paradas.includes(state.parada) ? `La ${esc(state.linea)} no pasa por esta parada.` : "Sin más llegadas por hoy."}</span></div>`;
    }
    els.paradaSelect.addEventListener("change", () => { state.parada = els.paradaSelect.value; renderArrivals(); P.icons(); });

    // 4. RENDER GENERAL + RELOJ
    function renderAll() {
        const now = Time.now();
        els.horaActual.textContent = `Son las ${Time.fmt12(now)} · Turno ${Time.turnoNombre[Time.turno(now)].toLowerCase()}`;
        renderLineChips();
        syncTurnoTabs();
        renderList();
        renderArrivals();
        P.icons();
    }

    fillParadas();
    renderAll();
    setInterval(renderAll, 30000);
});
