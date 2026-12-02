/* Pasajero/Planificador/planificador.js · Origen → destino con transbordos */

/**
 * Motor de planificación (sin DOM). Busca viajes directos, con 1 transbordo y (si no hay) con 2.
 * @param {Object} o
 * @param {Array}  o.rutas
 * @param {Array}  o.origenes  [{ id, walkMin, dist }] paradas candidatas de subida
 * @param {String} o.destino   id de parada destino
 * @param {Number} o.salida    minuto del día en que el pasajero sale
 * @param {Object} o.Time      utilidades de Pasajero.Time
 * @returns {Array} opciones ordenadas por hora de llegada
 */
function planificarViaje({ rutas, origenes, destino, salida, Time, transbordoMin = 3 }) {
    const activas = rutas.filter((r) => r.servicio.estado !== "fuera");

    const tramo = (ruta, desde, hasta, listo) => {
        const i = ruta.paradas.indexOf(desde), j = ruta.paradas.indexOf(hasta);
        if (i < 0 || j < 0 || i === j) return null;
        const sentido = j > i ? 1 : -1;
        const sube = Time.pasosEnParada(ruta, desde, listo, 1, sentido)[0];
        if (sube === undefined) return null;
        const n = Math.abs(j - i);
        return {
            ruta, desde, hasta, sentido, sube,
            baja: Math.round(sube + n * Time.tramo(ruta)),
            paradas: n,
            espera: sube - listo,
            hacia: sentido === 1 ? ruta.paradas[ruta.paradas.length - 1] : ruta.paradas[0]
        };
    };

    const opciones = [];
    origenes.forEach((o) => {
        if (o.id === destino) return;
        const listo = salida + (o.walkMin || 0);

        // Directos
        activas.forEach((r) => {
            const t = tramo(r, o.id, destino, listo);
            if (t) opciones.push({ origen: o, tramos: [t] });
        });

        // Un transbordo: A (tiene origen, no destino) → B (tiene destino, no origen)
        activas.forEach((A) => {
            if (!A.paradas.includes(o.id) || A.paradas.includes(destino)) return;
            activas.forEach((B) => {
                if (B === A || !B.paradas.includes(destino) || B.paradas.includes(o.id)) return;
                A.paradas.filter((s) => s !== o.id && s !== destino && B.paradas.includes(s)).forEach((s) => {
                    const t1 = tramo(A, o.id, s, listo);
                    if (!t1) return;
                    const t2 = tramo(B, s, destino, t1.baja + transbordoMin);
                    if (t2) opciones.push({ origen: o, tramos: [t1, t2], transbordo: s });
                });
            });
        });
    });

    // Dos transbordos (A → B → C): solo si no hubo opciones más simples
    if (!opciones.length) {
        origenes.forEach((o) => {
            if (o.id === destino) return;
            const listo = salida + (o.walkMin || 0);
            activas.filter((A) => A.paradas.includes(o.id)).forEach((A) => {
                activas.filter((C) => C !== A && C.paradas.includes(destino)).forEach((C) => {
                    activas.filter((B) => B !== A && B !== C).forEach((B) => {
                        A.paradas.filter((s1) => s1 !== o.id && B.paradas.includes(s1)).forEach((s1) => {
                            B.paradas.filter((s2) => s2 !== s1 && s2 !== destino && C.paradas.includes(s2)).forEach((s2) => {
                                const t1 = tramo(A, o.id, s1, listo);
                                const t2 = t1 && tramo(B, s1, s2, t1.baja + transbordoMin);
                                const t3 = t2 && tramo(C, s2, destino, t2.baja + transbordoMin);
                                if (t3) opciones.push({ origen: o, tramos: [t1, t2, t3] });
                            });
                        });
                    });
                });
            });
        });
    }

    // Mejor opción por combinación de líneas
    const mejores = new Map();
    opciones.forEach((op) => {
        op.llegada = op.tramos[op.tramos.length - 1].baja;
        op.total = op.llegada - salida;
        const key = op.tramos.map((t) => t.ruta.id).join(">");
        const prev = mejores.get(key);
        if (!prev || op.llegada < prev.llegada) mejores.set(key, op);
    });
    return [...mejores.values()]
        .sort((a, b) => a.llegada - b.llegada || a.tramos.length - b.tramos.length)
        .slice(0, 4);
}
window.planificarViaje = planificarViaje;

document.addEventListener("DOMContentLoaded", async () => {
    "use strict";
    const P = window.Pasajero;
    const { esc, Time, Geo, Favs } = P;

    const els = {
        form: P.$("#plannerForm"),
        origen: P.$("#origen"),
        destino: P.$("#destino"),
        swap: P.$("#swapBtn"),
        whenTabs: P.$("#whenTabs"),
        hora: P.$("#horaSalida"),
        planBtn: P.$("#planBtn"),
        results: P.$("#results"),
        meta: P.$("#resultsMeta")
    };

    let rutas, paradas;
    try {
        [rutas, paradas] = await Promise.all([PasajeroAPI.getRutas(), PasajeroAPI.getParadas()]);
    } catch (err) {
        console.error(err);
        els.results.innerHTML = `<div class="card empty-state"><i data-lucide="wifi-off"></i><strong>No pudimos cargar las rutas</strong></div>`;
        P.icons();
        return;
    }
    const paradaById = (id) => paradas.find((p) => p.id === id);
    const conServicio = paradas.filter((p) => rutas.some((r) => r.paradas.includes(p.id)));
    let modoHora = "now";

    // 1. SELECTS (favoritas primero)
    function fillSelects() {
        const favIds = Favs.get().paradas;
        const opt = (p) => `<option value="${p.id}">${esc(p.nombre)} · ${esc(p.colonia)}</option>`;
        const favs = favIds.map(paradaById).filter(Boolean);
        const resto = conServicio.filter((p) => !favIds.includes(p.id)).sort((a, b) => a.nombre.localeCompare(b.nombre));
        const grupos = (favs.length ? `<optgroup label="★ Favoritas">${favs.map(opt).join("")}</optgroup>` : "") +
            `<optgroup label="Paradas">${resto.map(opt).join("")}</optgroup>`;
        els.origen.innerHTML = `<option value="" disabled selected>Selecciona punto de partida</option>
            <option value="GPS">📍 Mi ubicación actual</option>${grupos}`;
        els.destino.innerHTML = `<option value="" disabled selected>¿A dónde quieres ir?</option>${grupos}`;
        const o = P.param("origen"), d = P.param("destino");
        if (o && paradaById(o)) els.origen.value = o;
        if (d && paradaById(d)) els.destino.value = d;
    }

    // 2. VALIDACIÓN
    function setError(field, msg) {
        field.classList.toggle("is-invalid", !!msg);
        P.$(`#${field.id}Error`).textContent = msg || "";
    }
    function validar() {
        let ok = true;
        setError(els.origen, ""); setError(els.destino, "");
        if (!els.origen.value) { setError(els.origen, "Elige desde dónde sales."); ok = false; }
        if (!els.destino.value) { setError(els.destino, "Elige tu destino."); ok = false; }
        if (ok && els.origen.value === els.destino.value) { setError(els.destino, "El destino debe ser distinto al origen."); ok = false; }
        if (modoHora === "at" && !els.hora.value) { P.toast("Indica la hora de salida", "warn"); ok = false; }
        return ok;
    }

    // 3. INTERACCIONES DEL FORMULARIO
    els.swap.addEventListener("click", () => {
        const o = els.origen.value, d = els.destino.value;
        if (o === "GPS") { P.toast("Tu ubicación solo puede usarse como origen", "warn"); return; }
        if (d) els.origen.value = d;
        if (o) els.destino.value = o;
    });
    els.whenTabs.addEventListener("click", (e) => {
        const b = e.target.closest("[data-when]");
        if (!b) return;
        modoHora = b.dataset.when;
        P.$$("button", els.whenTabs).forEach((x) => x.classList.toggle("active", x === b));
        els.hora.hidden = modoHora !== "at";
        if (modoHora === "at" && !els.hora.value) els.hora.value = Time.fmt(Time.now() + 30);
    });
    [els.origen, els.destino].forEach((s) => s.addEventListener("change", () => setError(s, "")));

    els.form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!validar()) return;
        const salida = modoHora === "at" ? Time.toMin(els.hora.value) : Time.now();
        els.planBtn.disabled = true;
        els.results.innerHTML = `<div class="card empty-state"><i data-lucide="loader"></i><span>Buscando las mejores opciones…</span></div>`;
        P.icons();

        let origenes;
        if (els.origen.value === "GPS") {
            const { coords, real } = await Geo.ubicar();
            if (!real) P.toast("No pudimos ubicarte; usamos Plaza Central como origen", "warn");
            origenes = Geo.cercanas(coords, conServicio, 3)
                .filter((p, i) => i === 0 || p.dist <= 1500)
                .map((p) => ({ id: p.id, dist: p.dist, walkMin: Geo.caminata(p.dist), gps: true }));
        } else {
            origenes = [{ id: els.origen.value, dist: 0, walkMin: 0 }];
        }

        const opciones = planificarViaje({ rutas, origenes, destino: els.destino.value, salida, Time });
        render(opciones, salida);
        els.planBtn.disabled = false;

        const url = new URL(location.href);
        url.searchParams.set("destino", els.destino.value);
        if (els.origen.value !== "GPS") url.searchParams.set("origen", els.origen.value); else url.searchParams.delete("origen");
        history.replaceState(null, "", url);
    });

    // 4. RESULTADOS
    function sinOpciones(destinoId, salida) {
        const dest = paradaById(destinoId);
        const sirven = rutas.filter((r) => r.paradas.includes(destinoId));
        const fuera = sirven.filter((r) => r.servicio.estado === "fuera");
        let msg, extra = "";
        if (sirven.length && fuera.length === sirven.length) {
            msg = `La línea que llega a ${esc(dest.nombre)} (${fuera.map((r) => r.id).join(", ")}) está fuera de servicio.`;
            const alternativas = conServicio.filter((p) => p.id !== destinoId && rutas.some((r) => r.servicio.estado !== "fuera" && r.paradas.includes(p.id)));
            const [cerca] = Geo.cercanas(dest.coords, alternativas, 1);
            if (cerca) extra = `<button type="button" class="btn btn--primary" data-replan="${cerca.id}"><i data-lucide="footprints"></i> Ir a ${esc(cerca.nombre)} (${Geo.fmtDist(cerca.dist)} caminando de tu destino)</button>`;
        } else {
            const primera = Math.min(...sirven.filter((r) => r.servicio.estado !== "fuera").map((r) => Time.toMin(r.horario.primera)));
            msg = salida > 20 * 60 && isFinite(primera)
                ? `Ya no hay salidas que conecten este trayecto hoy. El servicio inicia a las ${Time.fmt12(primera)}`
                : "No encontramos un trayecto directo ni con transbordos. Prueba desde Terminal Centro o Plaza Central.";
        }
        return `<div class="card empty-state"><i data-lucide="route-off"></i><strong>Sin opciones disponibles</strong><span>${msg}</span>${extra}</div>`;
    }

    function stepHTML({ cls = "", style = "", icon, iconText, title, sub, time }) {
        return `<li class="step ${cls}" ${style}>
            <span class="step__icon">${iconText ? esc(iconText) : `<i data-lucide="${icon}"></i>`}</span>
            <div class="step__body"><strong>${title}</strong>${sub ? `<small>${sub}</small>` : ""}</div>
            ${time !== undefined ? `<span class="step__time">${Time.fmt12(time)}</span>` : ""}
        </li>`;
    }

    function opcionHTML(op, idx, salida) {
        const steps = [];
        const origen = paradaById(op.origen.id);
        if (op.origen.gps) {
            steps.push(stepHTML({ cls: "step--walk", icon: "footprints", title: `Camina a ${esc(origen.nombre)}`, sub: `${Geo.fmtDist(op.origen.dist)} · ${op.origen.walkMin} min`, time: salida }));
        }
        op.tramos.forEach((t, k) => {
            if (k > 0) {
                const espera = t.sube - op.tramos[k - 1].baja;
                steps.push(stepHTML({ icon: "repeat", title: `Transbordo en ${esc(paradaById(t.desde).nombre)}`, sub: `Baja de la ${esc(op.tramos[k - 1].ruta.id)} y espera la ${esc(t.ruta.id)} · ${espera} min`, time: op.tramos[k - 1].baja }));
            }
            steps.push(stepHTML({
                cls: "step--ride", style: P.lineStyle(t.ruta), iconText: t.ruta.id,
                title: `Toma la ${esc(t.ruta.id)} hacia ${esc(paradaById(t.hacia).nombre)}`,
                sub: `En ${esc(paradaById(t.desde).nombre)}${k === 0 ? ` · espera ${t.espera} min` : ""} · ${t.paradas} ${t.paradas === 1 ? "parada" : "paradas"}, ~${t.baja - t.sube} min${t.ruta.servicio.estado === "retraso" ? ` · <b style="color:var(--warn)">retraso +${t.ruta.servicio.retrasoMin} min</b>` : ""}`,
                time: t.sube
            }));
        });
        const destino = paradaById(op.tramos[op.tramos.length - 1].hasta);
        steps.push(stepHTML({ cls: "step--end", icon: "flag", title: `Llegas a ${esc(destino.nombre)}`, sub: esc(destino.colonia), time: op.llegada }));

        const badges = [];
        if (idx === 0) badges.push('<span class="badge badge--info badge--plain">⚡ Más rápida</span>');
        const nT = op.tramos.length - 1;
        badges.push(nT === 0 ? '<span class="badge badge--ok">Directa</span>' : `<span class="badge badge--warn">${nT} ${nT === 1 ? "transbordo" : "transbordos"}</span>`);
        if (op.tramos.some((t) => t.ruta.servicio.estado === "retraso")) badges.push('<span class="badge badge--warn badge--plain">Incluye retraso</span>');

        const fav = Favs.has("paradas", destino.id);
        return `<article class="card option-card ${idx === 0 ? "is-best" : ""}">
            <div class="option-head">
                <div>
                    <div class="option-total">${op.total}<small>min</small></div>
                    <div class="option-times">Sales ${Time.fmt12(salida)} · Llegas ${Time.fmt12(op.llegada)}</div>
                </div>
                <div class="stack" style="gap:8px;align-items:flex-end">
                    <div class="option-badges">${badges.join("")}</div>
                    <div class="option-lines">${op.tramos.map((t) => P.lineBadge(t.ruta, true)).join('<i data-lucide="chevron-right"></i>')}</div>
                </div>
            </div>
            <ol class="steps">${steps.join("")}</ol>
            <div class="option-actions">
                ${op.tramos.map((t) => `<a class="btn btn--ghost btn--sm" href="../Mapa/Mapa.html?ruta=${t.ruta.id}"><i data-lucide="map"></i> Ver ${esc(t.ruta.id)} en mapa</a>`).join("")}
                <a class="btn btn--ghost btn--sm" href="../Horario/horario.html?ruta=${op.tramos[0].ruta.id}"><i data-lucide="clock"></i> Horario</a>
                <button type="button" class="btn btn--ghost btn--sm" data-fav-parada="${destino.id}"><i data-lucide="star"></i> ${fav ? "Destino guardado" : "Guardar destino"}</button>
            </div>
        </article>`;
    }

    function render(opciones, salida) {
        els.meta.textContent = opciones.length ? `${opciones.length} ${opciones.length === 1 ? "opción" : "opciones"} · salida ${Time.fmt12(salida)}` : "";
        els.results.innerHTML = opciones.length ? opciones.map((op, i) => opcionHTML(op, i, salida)).join("") : sinOpciones(els.destino.value, salida);
        P.icons();
    }

    els.results.addEventListener("click", (e) => {
        const fav = e.target.closest("[data-fav-parada]");
        if (fav) {
            const res = P.handleFavClick("paradas", fav.dataset.favParada, "Parada");
            if (res.ok) P.$$(`[data-fav-parada="${fav.dataset.favParada}"]`).forEach((b) => {
                b.innerHTML = `<i data-lucide="star"></i> ${res.added ? "Destino guardado" : "Guardar destino"}`;
            });
            P.icons();
        }
        const replan = e.target.closest("[data-replan]");
        if (replan) { els.destino.value = replan.dataset.replan; els.form.requestSubmit(); }
    });

    // 5. INICIO
    fillSelects();
    if (els.origen.value && els.destino.value) els.form.requestSubmit();
});
