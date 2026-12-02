/* Pasajero/Favoritos/favoritos.js · Rutas y paradas guardadas (localStorage) */
document.addEventListener("DOMContentLoaded", async () => {
    "use strict";
    const P = window.Pasajero;
    const { esc, Time, Favs } = P;

    const els = {
        tabs: P.$("#favTabs"),
        countRutas: P.$("#countRutas"),
        countParadas: P.$("#countParadas"),
        total: P.$("#favTotal"),
        progress: P.$("#favProgress"),
        savedTitle: P.$("#savedTitleText"),
        saved: P.$("#savedList"),
        addTitle: P.$("#addTitleText"),
        search: P.$("#addSearch"),
        available: P.$("#availableList")
    };

    let rutas, paradas;
    try {
        [rutas, paradas] = await Promise.all([PasajeroAPI.getRutas(), PasajeroAPI.getParadas()]);
    } catch (err) {
        console.error(err);
        els.saved.innerHTML = `<div class="card empty-state"><i data-lucide="wifi-off"></i><strong>No pudimos cargar tus favoritos</strong></div>`;
        P.icons();
        return;
    }
    const rutaById = (id) => rutas.find((r) => r.id === id);
    const paradaById = (id) => paradas.find((p) => p.id === id);
    const lineasDe = (id) => rutas.filter((r) => r.paradas.includes(id));
    const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

    const state = { tab: P.param("tab") === "paradas" ? "paradas" : "rutas", q: "" };

    // 1. RESUMEN Y PESTAÑAS
    function renderSummary() {
        const f = Favs.get();
        const total = f.rutas.length + f.paradas.length;
        els.countRutas.textContent = f.rutas.length;
        els.countParadas.textContent = f.paradas.length;
        els.total.textContent = `${total} / ${Favs.max}`;
        els.progress.firstElementChild.style.width = `${(total / Favs.max) * 100}%`;
        els.progress.classList.toggle("is-full", total >= Favs.max);
        P.$$("button", els.tabs).forEach((b) => {
            b.classList.toggle("active", b.dataset.tab === state.tab);
            b.setAttribute("aria-selected", String(b.dataset.tab === state.tab));
        });
        els.savedTitle.textContent = state.tab === "rutas" ? "Rutas guardadas" : "Paradas guardadas";
        els.addTitle.textContent = state.tab === "rutas" ? "Agregar rutas" : "Agregar paradas";
        els.search.placeholder = state.tab === "rutas" ? "Buscar línea o colonia…" : "Buscar parada o colonia…";
    }

    // 2. GUARDADOS
    function rutaFavHTML(r) {
        const now = Time.now();
        const est = P.estadoRuta(r, now);
        const origen = paradaById(r.paradas[0]), destino = paradaById(r.paradas[r.paradas.length - 1]);
        const prox = r.servicio.estado === "fuera" ? undefined : Time.salidas(r).find((t) => t >= now);
        return `<article class="card route-card" ${P.lineStyle(r)}>
            <div class="route-card__head">
                ${P.lineBadge(r)}
                <div class="route-card__title"><h3>${esc(r.nombre)}</h3><p>${esc(origen.nombre)} → ${esc(destino.nombre)}</p></div>
                <button type="button" class="btn-fav is-fav" data-fav-tipo="rutas" data-fav-id="${r.id}" aria-label="Quitar ${esc(r.id)} de favoritos"><i data-lucide="star"></i></button>
            </div>
            <div class="route-card__status">
                ${P.badge(est)}
                <span class="text-muted" style="font-size:13px;font-weight:700">
                    ${prox !== undefined ? `Próxima salida ${Time.fmt12(prox + (r.servicio.retrasoMin || 0))} · cada ${Time.frecuencia(r, now)} min` : esc(r.servicio.motivo || `Primer camión ${Time.fmt12(Time.toMin(r.horario.primera))}`)}
                </span>
            </div>
            <div class="route-card__actions">
                <a class="btn btn--ghost btn--sm" href="../Rutas/rutas.html?ruta=${r.id}"><i data-lucide="list"></i> Paradas</a>
                <a class="icon-action" href="../Mapa/Mapa.html?ruta=${r.id}" title="Ver en mapa"><i data-lucide="map"></i></a>
                <a class="icon-action" href="../Horario/horario.html?ruta=${r.id}" title="Horario"><i data-lucide="clock"></i></a>
            </div>
        </article>`;
    }

    function paradaFavHTML(p) {
        const now = Time.now();
        const llegadas = P.llegadasEnParada(rutas, paradas, p.id, now, 1).slice(0, 3);
        return `<article class="card stop-card">
            <div class="stop-card__head">
                <div class="stop-card__icon"><i data-lucide="map-pin"></i></div>
                <div style="flex:1;min-width:0"><h3>${esc(p.nombre)}</h3><p>${esc(p.colonia)}</p>
                    <div class="stop-card__lines">${lineasDe(p.id).map(P.lineChip).join("")}</div></div>
                <button type="button" class="btn-fav is-fav" data-fav-tipo="paradas" data-fav-id="${p.id}" aria-label="Quitar ${esc(p.nombre)} de favoritos"><i data-lucide="star"></i></button>
            </div>
            <div class="eta-list">${llegadas.length ? llegadas.map((it) => P.etaRow(it, now)).join("") : '<span class="text-muted" style="font-size:13px;font-weight:600">Sin más llegadas por hoy.</span>'}</div>
            <div class="route-card__actions">
                <a class="btn btn--primary btn--sm" href="../Planificador/planificador.html?destino=${p.id}"><i data-lucide="navigation"></i> Ir aquí</a>
                <a class="icon-action" href="../Planificador/planificador.html?origen=${p.id}" title="Salir desde aquí"><i data-lucide="circle-dot"></i></a>
                <a class="icon-action" href="../Mapa/Mapa.html?parada=${p.id}" title="Ver en mapa"><i data-lucide="map"></i></a>
            </div>
        </article>`;
    }

    function renderSaved() {
        const f = Favs.get();
        const items = state.tab === "rutas" ? f.rutas.map(rutaById).filter(Boolean) : f.paradas.map(paradaById).filter(Boolean);
        els.saved.innerHTML = items.length
            ? items.map(state.tab === "rutas" ? rutaFavHTML : paradaFavHTML).join("")
            : `<div class="card empty-state" style="grid-column:1/-1"><i data-lucide="star-off"></i>
                <strong>Aún no guardas ${state.tab === "rutas" ? "rutas" : "paradas"}</strong>
                <span>Toca la estrella ☆ en la lista de abajo para tenerlas a un clic.</span></div>`;
    }

    // 3. DISPONIBLES PARA AGREGAR
    function renderAvailable() {
        const f = Favs.get();
        const t = norm(state.q.trim());
        const lleno = f.rutas.length + f.paradas.length >= Favs.max;
        let html;
        if (state.tab === "rutas") {
            const list = rutas.filter((r) => !f.rutas.includes(r.id))
                .filter((r) => !t || norm(`${r.id} ${r.nombre} ${r.paradas.map((id) => paradaById(id).colonia).join(" ")}`).includes(t));
            html = list.map((r) => `<div class="list-card" ${P.lineStyle(r)}>
                ${P.lineBadge(r)}
                <div class="list-card__body"><span class="list-card__title">${esc(r.nombre)}</span>
                    <span class="list-card__sub"><i data-lucide="timer"></i> ${r.tiempo} min · ${r.km} km · ${r.paradas.length} paradas</span></div>
                <div class="list-card__aside">${P.badge(P.estadoRuta(r))}
                    <button type="button" class="btn-fav" data-fav-tipo="rutas" data-fav-id="${r.id}" ${lleno ? 'title="Límite alcanzado"' : ""} aria-label="Agregar ${esc(r.id)} a favoritos"><i data-lucide="star"></i></button></div>
            </div>`).join("");
        } else {
            const list = paradas.filter((p) => !f.paradas.includes(p.id) && lineasDe(p.id).length)
                .filter((p) => !t || norm(`${p.nombre} ${p.colonia}`).includes(t))
                .sort((a, b) => a.nombre.localeCompare(b.nombre));
            html = list.map((p) => `<div class="list-card">
                <div class="stop-card__icon"><i data-lucide="map-pin"></i></div>
                <div class="list-card__body"><span class="list-card__title">${esc(p.nombre)}</span>
                    <span class="list-card__sub">${esc(p.colonia)} · ${lineasDe(p.id).map(P.lineChip).join(" ")}</span></div>
                <div class="list-card__aside">
                    <button type="button" class="btn-fav" data-fav-tipo="paradas" data-fav-id="${p.id}" aria-label="Agregar ${esc(p.nombre)} a favoritos"><i data-lucide="star"></i></button></div>
            </div>`).join("");
        }
        els.available.innerHTML = html || `<div class="card empty-state"><i data-lucide="check-circle"></i><span>${t ? "Sin coincidencias." : "¡Ya guardaste todo!"}</span></div>`;
    }

    function renderAll() { renderSummary(); renderSaved(); renderAvailable(); P.icons(); }

    // 4. EVENTOS
    els.tabs.addEventListener("click", (e) => {
        const b = e.target.closest("[data-tab]");
        if (!b) return;
        state.tab = b.dataset.tab;
        state.q = ""; els.search.value = "";
        const url = new URL(location.href); url.searchParams.set("tab", state.tab); history.replaceState(null, "", url);
        renderAll();
    });
    els.search.addEventListener("input", () => { state.q = els.search.value; renderAvailable(); P.icons(); });

    document.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-fav-tipo]");
        if (!btn) return;
        const { favTipo, favId } = btn.dataset;
        const label = favTipo === "rutas" ? `Ruta ${favId}` : "Parada";
        P.handleFavClick(favTipo, favId, label); // dispara "pasajero:favs" → re-render
    });
    document.addEventListener("pasajero:favs", renderAll);

    renderAll();
    setInterval(() => { renderSaved(); P.icons(); }, 30000);
});
