/* Pasajero/Mapa/mapa.js · Mapa en tiempo real (Leaflet) */
document.addEventListener("DOMContentLoaded", async () => {
    "use strict";
    const P = window.Pasajero;
    const { esc, Time, Geo, Favs } = P;

    const SIM_SPEED = 6;        // la simulación corre 6× más rápido que el tiempo real
    const TICK_MS = 1000;

    const els = {
        subtitle: P.$("#mapSubtitle"),
        filters: P.$("#lineFilters"),
        mapCard: P.$("#mapCard"),
        locateBtn: P.$("#locateBtn"),
        busesBtn: P.$("#toggleBusesBtn"),
        fullscreenBtn: P.$("#fullscreenBtn"),
        tabs: P.$("#panelTabs"),
        note: P.$("#panelNote"),
        list: P.$("#panelList")
    };

    // 1. DATOS
    let rutas, paradas, unidades;
    try {
        [rutas, paradas, unidades] = await Promise.all([PasajeroAPI.getRutas(), PasajeroAPI.getParadas(), PasajeroAPI.getUnidades()]);
    } catch (err) {
        console.error(err);
        els.subtitle.textContent = "No se pudo cargar el mapa";
        return;
    }
    const rutaById = (id) => rutas.find((r) => r.id === id);
    const paradaById = (id) => paradas.find((p) => p.id === id);

    const state = {
        linea: P.param("ruta") && rutaById(P.param("ruta")) ? P.param("ruta") : "all",
        tab: "cercanas",
        busesVisibles: true,
        userCoords: Geo.defaultCoords,
        userReal: false
    };

    // 2. MAPA Y CAPAS BASE (claro/oscuro)
    const map = L.map("map", { zoomControl: false }).setView(Geo.defaultCoords, 14);
    L.control.zoom({ position: "bottomright" }).addTo(map);
    const tiles = {
        light: L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }),
        dark: L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", { maxZoom: 19, attribution: "© OpenStreetMap © CARTO" })
    };
    const setTiles = (isDark) => {
        map.removeLayer(isDark ? tiles.light : tiles.dark);
        (isDark ? tiles.dark : tiles.light).addTo(map);
    };
    setTiles(document.body.classList.contains("dark-mode"));
    document.addEventListener("pasajero:theme", (e) => setTiles(e.detail.isDark));

    // 3. GEOMETRÍA DE CADA RUTA (para interpolar unidades)
    const geom = {};
    rutas.forEach((r) => {
        const pts = r.paradas.map((id) => paradaById(id).coords);
        const cum = [0];
        for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Geo.distancia(pts[i - 1], pts[i]));
        geom[r.id] = { pts, cum, total: cum[cum.length - 1] };
    });
    function puntoEn(rutaId, progreso) {
        const g = geom[rutaId];
        const d = Math.min(Math.max(progreso, 0), 1) * g.total;
        let i = 0;
        while (i < g.cum.length - 2 && d > g.cum[i + 1]) i++;
        const seg = g.cum[i + 1] - g.cum[i] || 1;
        const t = (d - g.cum[i]) / seg;
        const [a, b] = [g.pts[i], g.pts[i + 1]];
        return { latlng: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], tramo: i };
    }

    // 4. RECORRIDOS
    const polylines = {};
    rutas.forEach((r) => {
        polylines[r.id] = L.polyline(geom[r.id].pts, {
            color: r.color, weight: 5, opacity: 0.85,
            dashArray: r.servicio.estado === "fuera" ? "8 10" : null
        }).addTo(map).bindTooltip(`${r.id} · ${r.nombre}`, { sticky: true });
        polylines[r.id].on("click", () => setLinea(r.id));
    });

    // 5. PARADAS (popup dinámico con próximas llegadas)
    const lineasDe = (paradaId) => rutas.filter((r) => r.paradas.includes(paradaId));
    const stopMarkers = {};

    function popupParada(p) {
        const llegadas = P.llegadasEnParada(rutas, paradas, p.id, Time.now(), 1).slice(0, 4);
        const fav = Favs.has("paradas", p.id);
        return `<div class="pop">
            <h4>${esc(p.nombre)}</h4>
            <p>${esc(p.colonia)} · ${lineasDe(p.id).map(P.lineChip).join(" ")}</p>
            <div class="eta-list">${llegadas.length ? llegadas.map((it) => P.etaRow(it)).join("") : '<span class="text-muted">Sin más llegadas hoy</span>'}</div>
            <div class="pop-actions">
                <button type="button" class="btn btn--ghost" data-fav-parada="${p.id}">${fav ? "★ Guardada" : "☆ Guardar"}</button>
                <a class="btn btn--primary" href="../Planificador/planificador.html?destino=${p.id}">Ir aquí</a>
            </div>
        </div>`;
    }

    paradas.forEach((p) => {
        const lineas = lineasDe(p.id);
        if (!lineas.length) return;
        const m = L.circleMarker(p.coords, {
            radius: lineas.length > 1 ? 8 : 6,
            color: lineas.length > 1 ? "#1d1a30" : lineas[0].color,
            weight: 3, fillColor: "#ffffff", fillOpacity: 1
        }).addTo(map);
        m.bindPopup(() => popupParada(p));
        m.on("popupopen", () => P.icons());
        stopMarkers[p.id] = m;
    });

    document.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-fav-parada]");
        if (!btn) return;
        const p = paradaById(btn.dataset.favParada);
        const res = P.handleFavClick("paradas", p.id, "Parada");
        if (res.ok) btn.textContent = Favs.has("paradas", p.id) ? "★ Guardada" : "☆ Guardar";
    });

    // 6. UNIDADES EN MOVIMIENTO (simulación; con backend: PasajeroAPI.getUnidades() cada N s)
    const OCUPACION = { baja: ["ok", "Asientos libres"], media: ["info", "Ocupación media"], alta: ["warn", "Casi llena"], llena: ["danger", "Llena"] };
    const busLayer = L.layerGroup().addTo(map);

    function infoUnidad(u) {
        const r = rutaById(u.ruta);
        const { tramo } = puntoEn(u.ruta, u.progreso);
        const siguiente = paradaById(u.sentido === 1 ? r.paradas[tramo + 1] : r.paradas[tramo]);
        const hacia = paradaById(u.sentido === 1 ? r.paradas[r.paradas.length - 1] : r.paradas[0]);
        return { r, siguiente, hacia, occ: OCUPACION[u.ocupacion] };
    }
    function popupUnidad(u) {
        const { r, siguiente, hacia, occ } = infoUnidad(u);
        return `<div class="pop"><h4>${esc(u.id)} · ${esc(r.id)}</h4><p>${esc(r.nombre)}</p>
            <dl><dt>Hacia</dt><dd>${esc(hacia.nombre)}</dd><dt>Próxima</dt><dd>${esc(siguiente.nombre)}</dd>
            <dt>Estado</dt><dd>${P.badge(P.estadoRuta(r))}</dd><dt>Cupo</dt><dd><span class="badge badge--${occ[0]}">${occ[1]}</span></dd></dl></div>`;
    }

    const activas = unidades.filter((u) => rutaById(u.ruta) && rutaById(u.ruta).servicio.estado !== "fuera");
    activas.forEach((u) => {
        const r = rutaById(u.ruta);
        u.marker = L.marker(puntoEn(u.ruta, u.progreso).latlng, {
            icon: L.divIcon({
                className: "",
                html: `<div class="bus-pin ${u.ocupacion === "llena" ? "is-full" : ""}" style="--line-color:${r.color};position:relative">${r.id}</div>`,
                iconSize: [34, 34], iconAnchor: [17, 17]
            }),
            title: `Unidad ${u.id} (${r.id})`
        }).addTo(busLayer);
        u.marker.bindPopup(() => popupUnidad(u));
    });

    function tick() {
        activas.forEach((u) => {
            const r = rutaById(u.ruta);
            const factor = r.servicio.estado === "retraso" ? 0.75 : 1;
            u.progreso += u.sentido * (SIM_SPEED * factor * TICK_MS / 1000) / (r.tiempo * 60);
            if (u.progreso >= 1) { u.progreso = 1; u.sentido = -1; }
            if (u.progreso <= 0) { u.progreso = 0; u.sentido = 1; }
            u.marker.setLatLng(puntoEn(u.ruta, u.progreso).latlng);
            if (u.marker.isPopupOpen()) u.marker.setPopupContent(popupUnidad(u));
        });
        const visibles = activas.filter((u) => state.linea === "all" || u.ruta === state.linea).length;
        els.subtitle.textContent = `${visibles} unidades en ruta · Actualizado ${new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
    }

    // 7. FILTRO POR LÍNEA
    function renderFilters() {
        els.filters.innerHTML = `<button type="button" class="chip ${state.linea === "all" ? "active" : ""}" data-linea="all">Todas</button>` +
            rutas.map((r) => `<button type="button" class="chip ${state.linea === r.id ? "active" : ""}" data-linea="${r.id}" ${P.lineStyle(r)}>
                <span class="dot"></span>${esc(r.id)} · ${esc(r.nombre.replace("Centro - ", ""))}${r.servicio.estado === "fuera" ? " (sin servicio)" : ""}</button>`).join("");
    }
    els.filters.addEventListener("click", (e) => {
        const chip = e.target.closest("[data-linea]");
        if (chip) setLinea(chip.dataset.linea);
    });

    function setLinea(id) {
        state.linea = id;
        rutas.forEach((r) => {
            const on = id === "all" || r.id === id;
            polylines[r.id].setStyle({ opacity: on ? 0.85 : 0.12, weight: on && id !== "all" ? 7 : 5 });
            if (on && id !== "all") polylines[r.id].bringToFront();
        });
        Object.entries(stopMarkers).forEach(([pid, m]) => {
            const on = id === "all" || rutaById(id).paradas.includes(pid);
            m.setStyle({ opacity: on ? 1 : 0.15, fillOpacity: on ? 1 : 0.15 });
        });
        activas.forEach((u) => {
            const on = state.busesVisibles && (id === "all" || u.ruta === id);
            if (on) busLayer.addLayer(u.marker); else busLayer.removeLayer(u.marker);
        });
        if (id !== "all") map.flyToBounds(polylines[id].getBounds(), { padding: [40, 40], duration: 0.8 });
        const url = new URL(location.href);
        if (id === "all") url.searchParams.delete("ruta"); else url.searchParams.set("ruta", id);
        history.replaceState(null, "", url);
        renderFilters();
        renderPanel();
        tick();
    }

    // 8. PANEL LATERAL (paradas cercanas / unidades)
    function renderPanel() {
        if (state.tab === "cercanas") {
            const base = state.linea === "all" ? paradas.filter((p) => lineasDe(p.id).length) : rutaById(state.linea).paradas.map(paradaById);
            const cercanas = Geo.cercanas(state.userCoords, base, 6);
            els.note.textContent = state.userReal ? "Ordenadas por distancia a tu ubicación." : "Ordenadas desde Plaza Central. Toca 📍 para usar tu ubicación.";
            els.list.innerHTML = cercanas.map((p) => {
                const prox = P.llegadasEnParada(rutas, paradas, p.id, Time.now(), 1)[0];
                return `<button type="button" class="panel-item" data-parada="${p.id}">
                    <div class="panel-item__body"><strong>${esc(p.nombre)}</strong>
                        <small>${Geo.fmtDist(p.dist)} · ${Geo.caminata(p.dist)} min caminando</small>
                        <div class="panel-item__lines">${lineasDe(p.id).map(P.lineChip).join("")}</div></div>
                    <div class="panel-item__aside">${prox ? `${Time.relativo(prox.t - Time.now())}<small>${esc(prox.ruta.id)} · ${Time.fmt12(prox.t)}</small>` : "<small>Sin salidas</small>"}</div>
                </button>`;
            }).join("");
        } else {
            const lista = activas.filter((u) => state.linea === "all" || u.ruta === state.linea);
            els.note.textContent = `${lista.length} unidades circulando ahora.`;
            els.list.innerHTML = lista.length ? lista.map((u) => {
                const { r, siguiente, hacia, occ } = infoUnidad(u);
                return `<button type="button" class="panel-item" data-unidad="${u.id}" ${P.lineStyle(r)}>
                    ${P.lineBadge(r, true)}
                    <div class="panel-item__body"><strong>${esc(u.id)} · hacia ${esc(hacia.nombre)}</strong><small>Próxima: ${esc(siguiente.nombre)}</small></div>
                    <span class="badge badge--${occ[0]}">${occ[1]}</span>
                </button>`;
            }).join("") : `<div class="empty-state"><i data-lucide="bus"></i><span>Esta línea no tiene unidades en ruta.</span></div>`;
        }
        P.icons();
    }

    els.tabs.addEventListener("click", (e) => {
        const b = e.target.closest("[data-tab]");
        if (!b) return;
        state.tab = b.dataset.tab;
        P.$$("button", els.tabs).forEach((x) => x.classList.toggle("active", x === b));
        renderPanel();
    });

    els.list.addEventListener("click", (e) => {
        const item = e.target.closest(".panel-item");
        if (!item) return;
        if (item.dataset.parada) {
            const m = stopMarkers[item.dataset.parada];
            map.flyTo(m.getLatLng(), 16, { duration: 0.7 });
            setTimeout(() => m.openPopup(), 700);
        } else {
            const u = activas.find((x) => x.id === item.dataset.unidad);
            map.flyTo(u.marker.getLatLng(), 16, { duration: 0.7 });
            setTimeout(() => u.marker.openPopup(), 700);
        }
    });

    // 9. CONTROLES DEL MAPA
    let meMarker = null;
    els.locateBtn.addEventListener("click", async () => {
        const { coords, real } = await Geo.ubicar();
        state.userCoords = coords;
        state.userReal = real;
        if (meMarker) meMarker.setLatLng(coords);
        else meMarker = L.marker(coords, { icon: L.divIcon({ className: "", html: '<div class="me-pin"></div>', iconSize: [18, 18] }), zIndexOffset: 1000 }).addTo(map).bindTooltip("Tú estás aquí");
        map.flyTo(coords, 15, { duration: 0.8 });
        state.tab = "cercanas";
        P.$$("button", els.tabs).forEach((x) => x.classList.toggle("active", x.dataset.tab === "cercanas"));
        renderPanel();
        if (!real) P.toast("No pudimos acceder a tu ubicación; usamos Plaza Central", "warn");
    });

    els.busesBtn.addEventListener("click", () => {
        state.busesVisibles = !state.busesVisibles;
        els.busesBtn.setAttribute("aria-pressed", String(state.busesVisibles));
        setLinea(state.linea);
    });

    els.fullscreenBtn.addEventListener("click", () => {
        if (els.mapCard.requestFullscreen && !document.fullscreenElement) els.mapCard.requestFullscreen();
        else if (document.fullscreenElement) document.exitFullscreen();
        else { els.mapCard.classList.toggle("is-fullscreen"); setTimeout(() => map.invalidateSize(), 50); }
    });
    document.addEventListener("fullscreenchange", () => setTimeout(() => map.invalidateSize(), 50));

    // 10. INICIALIZACIÓN (?ruta=L2 · ?parada=P03)
    renderFilters();
    setLinea(state.linea);
    if (state.linea === "all") map.fitBounds(L.featureGroup(Object.values(polylines)).getBounds(), { padding: [30, 30] });
    const paradaParam = P.param("parada");
    if (paradaParam && stopMarkers[paradaParam]) {
        map.setView(stopMarkers[paradaParam].getLatLng(), 16);
        stopMarkers[paradaParam].openPopup();
    }
    setInterval(tick, TICK_MS);
    setInterval(() => { if (state.tab === "cercanas") renderPanel(); }, 30000);
    setInterval(() => { if (state.tab === "unidades") renderPanel(); }, 4000);
});
