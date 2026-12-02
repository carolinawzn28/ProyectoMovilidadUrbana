/* Pasajero/Inicio/inicio.js · Panel principal: hero + próximos camiones / detalle / llegada */
document.addEventListener("DOMContentLoaded", async () => {
    "use strict";
    const P = window.Pasajero;
    const { esc, Time, Geo, Favs } = P;

    const els = {
        greeting: P.$("#greeting"),
        heroSub: P.$("#heroSub"),
        clock: P.$("#heroClock"),
        search: P.$("#homeSearch"),
        results: P.$("#searchResults"),
        serviceRatio: P.$("#serviceRatio"),
        serviceLabel: P.$("#serviceLabel"),
        serviceDate: P.$("#serviceDate"),
        stopSelect: P.$("#stopSelect"),
        arrivals: P.$("#arrivalsList"),
        arrivalsCount: P.$("#arrivalsCount"),
        locateBtn: P.$("#locateBtn"),
        detail: P.$("#tripDetail"),
        arrival: P.$("#arrivalCard")
    };

    // 1. SALUDO + RELOJ
    function renderClock() {
        const d = new Date();
        const h = d.getHours();
        els.greeting.textContent = h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
        const texto = Time.fmt12(h * 60 + d.getMinutes());     // "8:15 a. m."
        const corte = texto.indexOf(" ");
        const [hm, ampm] = [texto.slice(0, corte), texto.slice(corte + 1)];
        els.clock.innerHTML = `${hm}<small>${ampm}</small>`;
        els.serviceDate.textContent = `Los Mochis · ${d.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "short" })}`;
    }
    renderClock();
    setInterval(renderClock, 15000);

    // 2. DATOS
    let rutas = [], paradas = [], avisos = [];
    try {
        [rutas, paradas, avisos] = await Promise.all([PasajeroAPI.getRutas(), PasajeroAPI.getParadas(), PasajeroAPI.getAvisos()]);
    } catch (err) {
        console.error(err);
        els.arrivals.innerHTML = `<div class="empty-state"><i data-lucide="wifi-off"></i><strong>No pudimos cargar el servicio</strong><span>Revisa tu conexión.</span></div>`;
        P.icons();
        return;
    }
    const paradaById = (id) => paradas.find((p) => p.id === id);

    const state = {
        parada: Favs.get().paradas[0] || "P01",
        sel: 0,           // índice de la llegada seleccionada
        llegadas: []
    };

    // 3. TARJETA DE SERVICIO (líneas operando)
    function renderService() {
        const operando = rutas.filter((r) => ["a-tiempo", "retraso"].includes(P.estadoRuta(r).key)).length;
        const retraso = rutas.filter((r) => P.estadoRuta(r).key === "retraso").length;
        els.serviceRatio.textContent = `${operando}/${rutas.length}`;
        els.serviceLabel.textContent = retraso ? `Líneas operando · ${retraso} con retraso` : "Líneas operando";
    }

    // 4. PARADA ACTUAL
    function fillStopSelect() {
        const favIds = Favs.get().paradas;
        const conServicio = paradas.filter((p) => rutas.some((r) => r.paradas.includes(p.id)));
        const opt = (p) => `<option value="${p.id}">${esc(p.nombre)}</option>`;
        const favs = favIds.map(paradaById).filter(Boolean);
        const resto = conServicio.filter((p) => !favIds.includes(p.id)).sort((a, b) => a.nombre.localeCompare(b.nombre));
        els.stopSelect.innerHTML = (favs.length ? `<optgroup label="★ Favoritas">${favs.map(opt).join("")}</optgroup>` : "") +
            `<optgroup label="Todas las paradas">${resto.map(opt).join("")}</optgroup>`;
        els.stopSelect.value = state.parada;
    }

    // 5. COLUMNA 1: PRÓXIMOS CAMIONES
    function renderArrivals() {
        const now = Time.now();
        state.llegadas = P.llegadasEnParada(rutas, paradas, state.parada, now, 2).slice(0, 4);
        if (state.sel >= state.llegadas.length) state.sel = 0;
        els.arrivalsCount.textContent = state.llegadas.length || "";
        els.heroSub.textContent = state.llegadas.length
            ? `Tu próximo camión en ${paradaById(state.parada).nombre} pasa ${state.llegadas[0].t - now <= 0 ? "ahora" : `en ${Time.relativo(state.llegadas[0].t - now)}`}.`
            : `Ya no hay salidas por hoy en ${paradaById(state.parada).nombre}.`;

        els.arrivals.innerHTML = state.llegadas.length ? state.llegadas.map((it, i) => {
            const est = P.estadoRuta(it.ruta, now);
            return `<button type="button" class="bus-card" role="option" data-idx="${i}" aria-selected="${i === state.sel}" ${P.lineStyle(it.ruta)}>
                <span class="bus-card__icons"><span>${esc(it.ruta.id)}</span><span><i data-lucide="${est.key === "retraso" ? "clock-alert" : "bus"}"></i></span></span>
                <span class="bus-card__title">${esc(it.ruta.id)} · ${esc(it.ruta.nombre)}</span>
                <span class="bus-card__eta">${Time.relativo(it.t - now)}</span>
                <span class="bus-card__sub">
                    <span><i data-lucide="navigation"></i> Hacia ${esc(it.hacia)}</span>
                    <span><i data-lucide="clock"></i> ${Time.fmt12(it.t)}</span>
                </span>
            </button>`;
        }).join("") : `<div class="empty-state"><i data-lucide="moon-star"></i><strong>Sin más salidas por hoy</strong>
            <a class="link-more" href="../Horario/horario.html?parada=${state.parada}">Ver primer camión</a></div>`;
    }

    // 6. COLUMNA 2: DETALLE DEL VIAJE SELECCIONADO
    function renderDetail() {
        const it = state.llegadas[state.sel];
        if (!it) {
            els.detail.innerHTML = `<div class="empty-state"><i data-lucide="bus"></i><span>Elige una parada con servicio para ver el detalle.</span></div>`;
            return;
        }
        const now = Time.now();
        const r = it.ruta;
        const est = P.estadoRuta(r, now);
        const tramo = Time.tramo(r);
        const orden = it.sentido === 1 ? r.paradas : [...r.paradas].reverse();
        const desde = orden.indexOf(state.parada);
        const restantes = orden.slice(desde);
        const muestra = restantes.length > 4 ? [...restantes.slice(0, 3), restantes[restantes.length - 1]] : restantes;
        const aviso = avisos.find((a) => a.ruta === r.id);
        const fav = Favs.has("rutas", r.id);
        const avisoIcon = { warn: "clock", danger: "alert-triangle", ok: "check", info: "info" };

        els.detail.innerHTML = `
            <h3>${P.lineBadge(r, true)} ${esc(r.id)} · ${esc(r.nombre)}</h3>
            <p>Va hacia <strong>${esc(it.hacia)}</strong>. En este turno pasa cada ${Time.frecuencia(r, now)} min
               y hace ${r.tiempo} min de punta a punta (${r.km} km).${r.servicio.retrasoMin ? ` Hoy reporta un retraso de ${r.servicio.retrasoMin} min.` : ""}</p>
            <div class="detail-meta">
                ${P.badge(est)}
                <span><i data-lucide="users"></i> ${r.servicio.unidades} unidades</span>
                <span><i data-lucide="calendar"></i> ${Time.fmt12(it.t)}</span>
            </div>

            <div class="detail-section">
                <span class="detail-section__icon"><i data-lucide="route"></i></span>
                <div><h4>Tu recorrido desde aquí</h4>
                    <ul class="mini-route">${muestra.map((id) => {
                        const pasos = Math.abs(orden.indexOf(id) - desde);
                        const cls = id === state.parada ? "is-here" : id === restantes[restantes.length - 1] ? "is-end" : "";
                        return `<li class="${cls}"><span>${esc(paradaById(id).nombre)}</span><span>${Time.fmt12(it.t + Math.round(pasos * tramo))}</span></li>`;
                    }).join("")}</ul>
                </div>
            </div>

            <div class="detail-section">
                <span class="detail-section__icon"><i data-lucide="mouse-pointer-click"></i></span>
                <div><h4>Accesos de la línea</h4>
                    <div class="shortcut-row">
                        <a class="shortcut" href="../Mapa/Mapa.html?ruta=${r.id}"><i data-lucide="map"></i>Mapa</a>
                        <a class="shortcut" href="../Horario/horario.html?ruta=${r.id}&parada=${state.parada}"><i data-lucide="clock"></i>Horario</a>
                        <a class="shortcut" href="../Planificador/planificador.html?origen=${state.parada}"><i data-lucide="navigation"></i>Planear</a>
                        <button type="button" class="shortcut shortcut--dashed ${fav ? "is-fav" : ""}" data-fav-ruta="${r.id}" aria-pressed="${fav}">
                            <i data-lucide="${fav ? "star" : "plus"}"></i>${fav ? "Guardada" : "Guardar"}</button>
                    </div>
                </div>
            </div>

            <div class="detail-section">
                <span class="detail-section__icon"><i data-lucide="message-circle"></i></span>
                <div><h4>Avisos de la línea</h4>
                    ${aviso ? `<div class="detail-aviso ${aviso.tipo}"><span class="dot"><i data-lucide="${avisoIcon[aviso.tipo] || "info"}"></i></span>${esc(aviso.texto)}</div>`
                        : `<div class="detail-aviso ok"><span class="dot"><i data-lucide="check"></i></span>Sin avisos para esta línea.</div>`}
                </div>
            </div>`;
    }

    // 7. COLUMNA 3: ANILLO DE LLEGADA
    function renderRing() {
        const it = state.llegadas[state.sel];
        if (!it) {
            els.arrival.innerHTML = `<span class="arrival-card__label">Sin servicio</span><div class="empty-state" style="padding:14px"><span>Vuelve mañana desde las ${Time.fmt12(Math.min(...rutas.map((r) => Time.toMin(r.horario.primera))))}.</span></div>`;
            return;
        }
        const diff = Math.max(0, it.t - Time.now());
        const TICKS = 48, ESCALA = 30;     // el anillo completo representa 30 min
        const encendidos = Math.round(Math.min(diff, ESCALA) / ESCALA * TICKS);
        const ticks = Array.from({ length: TICKS }, (_, i) => {
            const a = (i / TICKS) * 2 * Math.PI - Math.PI / 2;
            const [x1, y1, x2, y2] = [50 + 40 * Math.cos(a), 50 + 40 * Math.sin(a), 50 + 46 * Math.cos(a), 50 + 46 * Math.sin(a)];
            return `<line class="tick ${i < encendidos ? "on" : ""}" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}"/>`;
        }).join("");
        els.arrival.innerHTML = `
            <span class="arrival-card__label">${diff <= 2 ? "¡Ya casi llega!" : "En camino"}</span>
            <div class="ring" role="img" aria-label="Faltan ${diff} minutos para que llegue la ${esc(it.ruta.id)}">
                <svg viewBox="0 0 100 100" aria-hidden="true">${ticks}</svg>
                <div class="ring__value"><strong>${diff}</strong><small>min para llegar</small></div>
            </div>
            <span class="arrival-card__foot">${esc(it.ruta.id)} · llega ${Time.fmt12(it.t)}</span>`;
    }

    function renderAll() { renderService(); renderArrivals(); renderDetail(); renderRing(); P.icons(); }

    // 8. EVENTOS
    els.arrivals.addEventListener("click", (e) => {
        const card = e.target.closest(".bus-card");
        if (!card) return;
        state.sel = Number(card.dataset.idx);
        P.$$(".bus-card", els.arrivals).forEach((c) => c.setAttribute("aria-selected", String(c === card)));
        renderDetail(); renderRing(); P.icons();
    });
    els.arrivals.addEventListener("keydown", (e) => {
        if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
        e.preventDefault();
        const cards = P.$$(".bus-card", els.arrivals);
        const i = (state.sel + (e.key === "ArrowDown" ? 1 : -1) + cards.length) % cards.length;
        cards[i].focus(); cards[i].click();
    });
    els.detail.addEventListener("click", (e) => {
        const b = e.target.closest("[data-fav-ruta]");
        if (b) P.handleFavClick("rutas", b.dataset.favRuta, `Ruta ${b.dataset.favRuta}`);
    });
    document.addEventListener("pasajero:favs", () => { renderDetail(); P.icons(); });

    els.stopSelect.addEventListener("change", () => { state.parada = els.stopSelect.value; state.sel = 0; renderAll(); });
    els.locateBtn.addEventListener("click", async () => {
        els.locateBtn.disabled = true;
        const { coords, real } = await Geo.ubicar();
        const conServicio = paradas.filter((p) => rutas.some((r) => r.paradas.includes(p.id)));
        const [cercana] = Geo.cercanas(coords, conServicio, 1);
        state.parada = cercana.id; state.sel = 0;
        els.stopSelect.value = cercana.id;
        renderAll();
        els.locateBtn.disabled = false;
        P.toast(real ? `Parada más cercana: ${cercana.nombre} (${Geo.fmtDist(cercana.dist)})` : "No pudimos ubicarte; mostramos Plaza Central", real ? "ok" : "warn");
    });

    // 9. BUSCADOR CON SUGERENCIAS
    const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    let focusIdx = -1;
    function search(q) {
        const t = norm(q.trim());
        if (!t) return [];
        const rh = rutas.filter((r) => norm([r.id, r.nombre, ...r.paradas.map((id) => `${paradaById(id).nombre} ${paradaById(id).colonia}`)].join(" ")).includes(t))
            .slice(0, 4).map((r) => ({ href: `../Rutas/rutas.html?ruta=${r.id}`, html: `${P.lineBadge(r, true)}<div>${esc(r.nombre)}<small>${r.paradas.length} paradas · ${r.tiempo} min</small></div>` }));
        const ph = paradas.filter((p) => norm(`${p.nombre} ${p.colonia}`).includes(t))
            .slice(0, 4).map((p) => ({ href: `../Planificador/planificador.html?destino=${p.id}`, html: `<span class="hit-icon"><i data-lucide="map-pin"></i></span><div>${esc(p.nombre)}<small>${esc(p.colonia)} · Planear viaje hasta aquí</small></div>` }));
        return [...(rh.length ? [{ header: "Rutas" }, ...rh] : []), ...(ph.length ? [{ header: "Paradas" }, ...ph] : [])];
    }
    const closeSearch = () => { els.results.hidden = true; els.search.setAttribute("aria-expanded", "false"); };
    els.search.addEventListener("input", () => {
        focusIdx = -1;
        if (!els.search.value.trim()) return closeSearch();
        const items = search(els.search.value);
        els.results.innerHTML = items.length
            ? items.map((i) => i.header ? `<h4>${i.header}</h4>` : `<a class="search-hit" role="option" href="${i.href}">${i.html}<i data-lucide="chevron-right" class="hit-go"></i></a>`).join("")
            : `<div class="empty-state" style="padding:18px"><span>Sin resultados para “${esc(els.search.value)}”.</span></div>`;
        els.results.hidden = false;
        els.search.setAttribute("aria-expanded", "true");
        P.icons();
    });
    els.search.addEventListener("keydown", (e) => {
        const links = P.$$(".search-hit", els.results);
        if ((e.key === "ArrowDown" || e.key === "ArrowUp") && links.length) {
            e.preventDefault();
            focusIdx = (focusIdx + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
            links.forEach((l, i) => l.classList.toggle("is-focus", i === focusIdx));
        } else if (e.key === "Enter" && links.length) {
            e.preventDefault(); window.location.href = links[Math.max(focusIdx, 0)].href;
        } else if (e.key === "Escape") closeSearch();
    });
    document.addEventListener("click", (e) => { if (!e.target.closest(".home-search")) closeSearch(); });
    document.addEventListener("keydown", (e) => {
        if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) { e.preventDefault(); els.search.focus(); }
    });

    // 10. INICIO + REFRESCO CADA 30 s
    fillStopSelect();
    renderAll();
    setInterval(renderAll, 30000);
});
