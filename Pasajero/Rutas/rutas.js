/* Pasajero/Rutas/rutas.js · Catálogo de rutas, paradas y estado del servicio */
document.addEventListener("DOMContentLoaded", async () => {
    "use strict";
    const P = window.Pasajero;
    const { esc, Time, Favs } = P;

    const els = {
        subtitle: P.$("#rutasSubtitle"),
        stats: P.$("#statsRow"),
        search: P.$("#rutaSearch"),
        chips: P.$("#statusChips"),
        sort: P.$("#sortSelect"),
        count: P.$("#resultsCount"),
        grid: P.$("#rutasGrid")
    };

    let rutas, paradas;
    try {
        [rutas, paradas] = await Promise.all([PasajeroAPI.getRutas(), PasajeroAPI.getParadas()]);
    } catch (err) {
        console.error(err);
        els.grid.innerHTML = `<div class="card empty-state"><i data-lucide="wifi-off"></i><strong>No pudimos cargar las rutas</strong></div>`;
        P.icons();
        return;
    }
    const paradaById = (id) => paradas.find((p) => p.id === id);
    const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

    const state = {
        q: P.param("q") || "",
        status: "all",
        sort: "id",
        abierta: P.param("ruta") || null
    };
    els.search.value = state.q;

    // 1. RESUMEN
    function renderStats() {
        const now = Time.now();
        const est = rutas.map((r) => P.estadoRuta(r, now).key);
        els.subtitle.textContent = `${rutas.length} líneas · ${paradas.length} paradas en Los Mochis`;
        els.stats.innerHTML = [
            ["ok", "check-circle", est.filter((e) => e === "a-tiempo").length, "A tiempo"],
            ["warn", "clock-alert", est.filter((e) => e === "retraso").length, "Con retraso"],
            ["danger", "circle-off", est.filter((e) => e === "fuera").length, "Fuera de servicio"],
            ["info", "star", Favs.get().rutas.length, "Tus favoritas"]
        ].map(([cls, icon, v, label]) => `<div class="stat"><div class="stat__icon ${cls}"><i data-lucide="${icon}"></i></div><div><strong>${v}</strong><span>${label}</span></div></div>`).join("");
    }

    // 2. FILTRADO Y ORDEN
    function filtradas() {
        const now = Time.now();
        const t = norm(state.q.trim());
        const favs = Favs.get().rutas;
        let list = rutas.filter((r) => {
            const texto = norm([r.id, r.nombre, ...r.paradas.map((id) => `${paradaById(id).nombre} ${paradaById(id).colonia}`)].join(" "));
            if (t && !texto.includes(t)) return false;
            if (state.status === "favs") return favs.includes(r.id);
            if (state.status !== "all") {
                const key = P.estadoRuta(r, now).key;
                return state.status === "a-tiempo" ? key === "a-tiempo" || key === "horario" : key === state.status;
            }
            return true;
        });
        const sorters = {
            id: (a, b) => a.id.localeCompare(b.id),
            tiempo: (a, b) => a.tiempo - b.tiempo,
            frecuencia: (a, b) => Time.frecuencia(a, now) - Time.frecuencia(b, now)
        };
        return list.sort(sorters[state.sort]);
    }

    // 3. TARJETAS
    function cardHTML(r) {
        const now = Time.now();
        const est = P.estadoRuta(r, now);
        const primera = paradaById(r.paradas[0]), ultima = paradaById(r.paradas[r.paradas.length - 1]);
        const fav = Favs.has("rutas", r.id);
        const abierta = state.abierta === r.id;
        const timeline = r.paradas.map((id, i) => {
            const p = paradaById(id);
            const otras = rutas.filter((x) => x.id !== r.id && x.paradas.includes(id));
            const min = Math.round(i * Time.tramo(r));
            return `<li class="${i === 0 || i === r.paradas.length - 1 ? "is-terminal" : ""}">
                ${esc(p.nombre)} <small>· ${i === 0 ? "Salida" : `+${min} min`}</small>
                ${otras.length ? `<small>Transbordo:</small> ${otras.map(P.lineChip).join(" ")}` : ""}
            </li>`;
        }).join("");

        return `<article class="card route-card ${est.key === "fuera" ? "is-disabled" : ""}" id="ruta-${r.id}" ${P.lineStyle(r)}>
            <div class="route-card__head">
                ${P.lineBadge(r)}
                <div class="route-card__title">
                    <h3>${esc(r.nombre)}</h3>
                    <p>${esc(primera.nombre)} → ${esc(ultima.nombre)}</p>
                </div>
                <button type="button" class="btn-fav ${fav ? "is-fav" : ""}" data-fav="${r.id}" aria-pressed="${fav}" aria-label="${fav ? "Quitar" : "Agregar"} ${esc(r.id)} de favoritos"><i data-lucide="star"></i></button>
            </div>
            <div class="meta-row">
                <span><i data-lucide="timer"></i> ${r.tiempo} min</span>
                <span><i data-lucide="ruler"></i> ${r.km} km</span>
                <span><i data-lucide="map-pin"></i> ${r.paradas.length} paradas</span>
                <span><i data-lucide="repeat"></i> Cada ${Time.frecuencia(r, now)} min</span>
            </div>
            <div class="route-card__status">
                ${P.badge(est, est.key === "a-tiempo" || est.key === "retraso" ? "" : "")}
                <span class="text-muted" style="font-size:12px;font-weight:700">
                    ${r.servicio.estado === "fuera" ? esc(r.servicio.motivo || "") : `${r.servicio.unidades} unidades · ${Time.fmt12(Time.toMin(r.horario.primera))} a ${Time.fmt12(Time.toMin(r.horario.ultima))}`}
                </span>
            </div>
            <div class="collapsible ${abierta ? "open" : ""}" id="paradas-${r.id}">
                <div><div class="route-card__extra">
                    <p>Recorrido de ida (la vuelta hace el camino inverso):</p>
                    <ol class="timeline">${timeline}</ol>
                </div></div>
            </div>
            <div class="route-card__actions">
                <button type="button" class="btn btn--ghost btn--sm" data-toggle="${r.id}" aria-expanded="${abierta}" aria-controls="paradas-${r.id}">
                    <i data-lucide="${abierta ? "chevron-up" : "list"}"></i> ${abierta ? "Ocultar paradas" : "Ver paradas"}
                </button>
                <a class="icon-action" href="../Mapa/Mapa.html?ruta=${r.id}" title="Ver en mapa"><i data-lucide="map"></i></a>
                <a class="icon-action" href="../Horario/horario.html?ruta=${r.id}" title="Horario"><i data-lucide="clock"></i></a>
                <a class="icon-action" href="../Reportes/reportes.html?ruta=${r.id}" title="Reportar un problema"><i data-lucide="alert-circle"></i></a>
            </div>
        </article>`;
    }

    function render() {
        const list = filtradas();
        els.count.textContent = `Mostrando ${list.length} de ${rutas.length} rutas`;
        els.grid.innerHTML = list.length ? list.map(cardHTML).join("")
            : `<div class="card empty-state" style="grid-column:1/-1"><i data-lucide="search-x"></i><strong>Sin resultados</strong>
               <span>Prueba con otra colonia o quita los filtros.</span><button type="button" class="btn btn--ghost btn--sm" id="clearFilters">Limpiar filtros</button></div>`;
        P.icons();
    }

    // 4. EVENTOS
    els.search.addEventListener("input", () => { state.q = els.search.value; render(); });
    els.sort.addEventListener("change", () => { state.sort = els.sort.value; render(); });
    els.chips.addEventListener("click", (e) => {
        const chip = e.target.closest("[data-status]");
        if (!chip) return;
        state.status = chip.dataset.status;
        P.$$(".chip", els.chips).forEach((c) => c.classList.toggle("active", c === chip));
        render();
    });

    els.grid.addEventListener("click", (e) => {
        const favBtn = e.target.closest("[data-fav]");
        if (favBtn) {
            P.handleFavClick("rutas", favBtn.dataset.fav, `Ruta ${favBtn.dataset.fav}`);
            return;
        }
        const toggle = e.target.closest("[data-toggle]");
        if (toggle) {
            state.abierta = state.abierta === toggle.dataset.toggle ? null : toggle.dataset.toggle;
            render();
            return;
        }
        if (e.target.closest("#clearFilters")) {
            state.q = ""; state.status = "all"; els.search.value = "";
            P.$$(".chip", els.chips).forEach((c) => c.classList.toggle("active", c.dataset.status === "all"));
            render();
        }
    });

    // Se re-renderiza al cambiar favoritos (incluye "Deshacer" del toast)
    document.addEventListener("pasajero:favs", () => { render(); renderStats(); P.icons(); });

    // 5. INICIO (?ruta=L1 abre y resalta · ?q=texto)
    renderStats();
    render();
    if (state.abierta) {
        const card = P.$(`#ruta-${CSS.escape(state.abierta)}`);
        if (card) { card.classList.add("is-highlight"); card.scrollIntoView({ behavior: "smooth", block: "center" }); }
    }
    setInterval(() => { renderStats(); render(); }, 60000);
});
