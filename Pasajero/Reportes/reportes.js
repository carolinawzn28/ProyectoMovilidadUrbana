/* Pasajero/Reportes/reportes.js · Formulario validado + historial de reportes */
document.addEventListener("DOMContentLoaded", async () => {
    "use strict";
    const P = window.Pasajero;
    const { esc, storage, KEYS } = P;

    const DESC_MAX = 300, DESC_MIN = 15;
    const REQUIERE_DESC = ["otro", "conduccion"];
    const ESTADOS = {
        enviado:   { cls: "info",  label: "Enviado" },
        revision:  { cls: "warn",  label: "En revisión" },
        resuelto:  { cls: "ok",    label: "Resuelto" },
        cancelado: { cls: "muted", label: "Cancelado" }
    };

    const els = {
        form: P.$("#reportForm"),
        tipoGrid: P.$("#tipoGrid"),
        linea: P.$("#linea"),
        parada: P.$("#parada"),
        fechaHora: P.$("#fechaHora"),
        unidad: P.$("#unidad"),
        descripcion: P.$("#descripcion"),
        descReq: P.$("#descReq"),
        descCounter: P.$("#descCounter"),
        seguimiento: P.$("#seguimiento"),
        btn: P.$("#btnEnviar"),
        filters: P.$("#reportFilters"),
        list: P.$("#reportList"),
        count: P.$("#reportCount")
    };

    let rutas, paradas, tipos;
    try {
        [rutas, paradas, tipos] = await Promise.all([PasajeroAPI.getRutas(), PasajeroAPI.getParadas(), PasajeroAPI.getTiposReporte()]);
    } catch (err) {
        console.error(err);
        P.toast("No pudimos cargar el formulario", "danger");
        return;
    }
    const rutaById = (id) => rutas.find((r) => r.id === id);
    const paradaById = (id) => paradas.find((p) => p.id === id);
    const tipoById = (id) => tipos.find((t) => t.id === id);

    let intentoEnvio = false;
    let filtro = "all";
    let ultimoFolio = null;

    // 1. CONSTRUCCIÓN DEL FORMULARIO
    els.tipoGrid.setAttribute("role", "radiogroup");
    els.tipoGrid.innerHTML = tipos.map((t) => `
        <div class="incident-option">
            <input type="radio" name="tipo" id="tipo-${t.id}" value="${t.id}">
            <label for="tipo-${t.id}"><i data-lucide="${t.icono}"></i>${esc(t.nombre)}</label>
        </div>`).join("");

    els.linea.innerHTML = `<option value="">Selecciona una línea</option>` +
        rutas.map((r) => `<option value="${r.id}">${esc(r.id)} · ${esc(r.nombre)}</option>`).join("");

    function fillParadas() {
        const r = rutaById(els.linea.value);
        els.parada.disabled = !r;
        els.parada.innerHTML = r
            ? `<option value="">No estoy seguro / no aplica</option>` + r.paradas.map((id) => `<option value="${id}">${esc(paradaById(id).nombre)}</option>`).join("")
            : `<option value="">Primero elige una línea</option>`;
    }

    const pad = (n) => String(n).padStart(2, "0");
    const toLocalInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    function resetFecha() {
        const now = new Date();
        els.fechaHora.value = toLocalInput(now);
        els.fechaHora.max = toLocalInput(now);
        els.fechaHora.min = toLocalInput(new Date(now.getTime() - 7 * 864e5));
    }

    // 2. VALIDACIÓN
    const tipoSeleccionado = () => (P.$('input[name="tipo"]:checked', els.tipoGrid) || {}).value || "";

    const reglas = {
        tipo: () => tipoSeleccionado() ? "" : "Selecciona qué tipo de problema ocurrió.",
        linea: () => els.linea.value ? "" : "Elige la línea afectada.",
        fechaHora: () => {
            const v = els.fechaHora.value;
            if (!v) return "Indica cuándo ocurrió.";
            const d = new Date(v);
            if (isNaN(d)) return "Fecha no válida.";
            if (d.getTime() > Date.now() + 5 * 60000) return "No puede ser una hora futura.";
            if (d.getTime() < Date.now() - 7 * 864e5) return "Solo se aceptan incidencias de los últimos 7 días.";
            return "";
        },
        unidad: () => {
            const v = els.unidad.value.trim();
            return !v || /^U-?\d{3}$/i.test(v) ? "" : "Usa el formato del letrero de la unidad, ej. U-203.";
        },
        descripcion: () => {
            const len = els.descripcion.value.trim().length;
            if (REQUIERE_DESC.includes(tipoSeleccionado()) && len < DESC_MIN) return `Para este tipo de reporte describe lo ocurrido (mín. ${DESC_MIN} caracteres).`;
            if (len > DESC_MAX) return `Máximo ${DESC_MAX} caracteres.`;
            return "";
        }
    };
    const campos = { tipo: els.tipoGrid, linea: els.linea, fechaHora: els.fechaHora, unidad: els.unidad, descripcion: els.descripcion };

    function validarCampo(nombre) {
        const msg = reglas[nombre]();
        campos[nombre].classList.toggle("is-invalid", !!msg);
        campos[nombre].setAttribute("aria-invalid", String(!!msg));
        P.$(`#${nombre}Error`).textContent = msg;
        return !msg;
    }
    const validarTodo = () => Object.keys(reglas).map(validarCampo).every(Boolean);

    function actualizarDescripcion() {
        const len = els.descripcion.value.length;
        els.descCounter.textContent = `${len} / ${DESC_MAX}`;
        els.descReq.textContent = REQUIERE_DESC.includes(tipoSeleccionado()) ? "(obligatorio)" : "(opcional)";
    }

    // 3. EVENTOS DE CAMPOS (validación en vivo tras el primer intento o al salir del campo)
    els.tipoGrid.addEventListener("change", () => { actualizarDescripcion(); if (intentoEnvio) { validarCampo("tipo"); validarCampo("descripcion"); } });
    els.linea.addEventListener("change", () => { fillParadas(); if (intentoEnvio) validarCampo("linea"); });
    ["fechaHora", "unidad", "descripcion"].forEach((n) => {
        campos[n].addEventListener("blur", () => { if (campos[n].value) validarCampo(n); });
        campos[n].addEventListener("input", () => { if (intentoEnvio || campos[n].classList.contains("is-invalid")) validarCampo(n); });
    });
    els.descripcion.addEventListener("input", actualizarDescripcion);
    els.unidad.addEventListener("input", () => { els.unidad.value = els.unidad.value.toUpperCase(); });

    // 4. ENVÍO
    els.form.addEventListener("submit", async (e) => {
        e.preventDefault();
        intentoEnvio = true;
        if (!validarTodo()) {
            const primero = P.$(".is-invalid", els.form);
            if (primero) (primero.matches("input, select, textarea") ? primero : P.$("input", primero)).focus();
            P.toast("Revisa los campos marcados", "warn");
            return;
        }

        const unidad = els.unidad.value.trim().toUpperCase().replace(/^U-?(\d{3})$/, "U-$1");
        const payload = {
            tipo: tipoSeleccionado(),
            linea: els.linea.value,
            parada: els.parada.value || null,
            fechaHora: new Date(els.fechaHora.value).toISOString(),
            unidad: unidad || null,
            descripcion: els.descripcion.value.trim(),
            seguimiento: els.seguimiento.checked
        };

        els.btn.disabled = true;
        els.btn.innerHTML = `<i data-lucide="loader"></i> Enviando…`;
        P.icons();
        try {
            const res = await PasajeroAPI.enviarReporte(payload);   // POST backend/api/reportes.php
            const reportes = storage.get(KEYS.reportes, []);
            reportes.unshift({ ...payload, folio: res.folio, creado: Date.now(), cancelado: false });
            storage.set(KEYS.reportes, reportes.slice(0, 50));
            document.dispatchEvent(new CustomEvent("pasajero:reportes"));
            ultimoFolio = res.folio;
            P.toast(`Reporte ${res.folio} enviado. ¡Gracias!`, "ok");
            resetForm();
            renderList();
        } catch (err) {
            console.error(err);
            P.toast("No se pudo enviar. Inténtalo de nuevo.", "danger");
        } finally {
            els.btn.disabled = false;
            els.btn.innerHTML = `<i data-lucide="send"></i> Enviar reporte`;
            P.icons();
        }
    });

    function resetForm() {
        const lineaPrevia = els.linea.value;
        els.form.reset();
        els.linea.value = lineaPrevia;      // conserva la línea: suele reportarse varias veces la misma
        fillParadas();
        resetFecha();
        intentoEnvio = false;
        Object.keys(campos).forEach((n) => { campos[n].classList.remove("is-invalid"); P.$(`#${n}Error`).textContent = ""; });
        actualizarDescripcion();
    }

    // 5. HISTORIAL "MIS REPORTES"
    function estadoDe(r) {
        if (r.cancelado) return "cancelado";
        const min = (Date.now() - r.creado) / 60000;   // simulación de avance mientras no hay backend
        return min < 2 ? "enviado" : min < 10 ? "revision" : "resuelto";
    }
    function haceTexto(ts) {
        const min = Math.round((Date.now() - ts) / 60000);
        if (min < 1) return "Justo ahora";
        if (min < 60) return `Hace ${min} min`;
        const h = Math.round(min / 60);
        return h < 24 ? `Hace ${h} h` : new Date(ts).toLocaleDateString("es-MX", { day: "numeric", month: "short" });
    }

    function renderList() {
        const reportes = storage.get(KEYS.reportes, []);
        const visibles = reportes.filter((r) => filtro === "all" || estadoDe(r) === filtro);
        els.count.textContent = reportes.length;
        els.list.innerHTML = visibles.length ? visibles.map((r) => {
            const t = tipoById(r.tipo) || { nombre: r.tipo, icono: "file-text" };
            const ruta = rutaById(r.linea);
            const est = estadoDe(r);
            const parada = r.parada ? paradaById(r.parada) : null;
            return `<article class="report-item ${r.folio === ultimoFolio ? "is-new" : ""}">
                <div class="report-item__head">
                    ${ruta ? P.lineBadge(ruta, true) : ""}
                    <div><strong>${esc(t.nombre)}</strong><small>${esc(r.folio)} · ${haceTexto(r.creado)}${parada ? ` · ${esc(parada.nombre)}` : ""}${r.unidad ? ` · ${esc(r.unidad)}` : ""}</small></div>
                    <span class="badge badge--${ESTADOS[est].cls}">${ESTADOS[est].label}</span>
                </div>
                ${r.descripcion ? `<p>${esc(r.descripcion)}</p>` : ""}
                <div class="report-item__foot">
                    <span>Ocurrió: ${new Date(r.fechaHora).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
                    ${est === "enviado" ? `<button type="button" class="link-btn" data-cancel="${esc(r.folio)}">Cancelar</button>` : ""}
                </div>
            </article>`;
        }).join("") : `<div class="empty-state"><i data-lucide="inbox"></i><span>${reportes.length ? "No hay reportes con este estado." : "Aún no has enviado reportes."}</span></div>`;
        P.icons();
    }

    els.filters.addEventListener("click", (e) => {
        const c = e.target.closest("[data-estado]");
        if (!c) return;
        filtro = c.dataset.estado;
        P.$$(".chip", els.filters).forEach((x) => x.classList.toggle("active", x === c));
        renderList();
    });
    els.list.addEventListener("click", (e) => {
        const b = e.target.closest("[data-cancel]");
        if (!b || !confirm("¿Cancelar este reporte?")) return;
        const reportes = storage.get(KEYS.reportes, []);
        const r = reportes.find((x) => x.folio === b.dataset.cancel);
        if (r) { r.cancelado = true; storage.set(KEYS.reportes, reportes); document.dispatchEvent(new CustomEvent("pasajero:reportes")); P.toast("Reporte cancelado", "info"); renderList(); }
    });

    // 6. INICIO (?ruta=L2 preselecciona la línea)
    const rutaParam = P.param("ruta");
    if (rutaById(rutaParam)) els.linea.value = rutaParam;
    fillParadas();
    resetFecha();
    actualizarDescripcion();
    renderList();
    P.icons();
    setInterval(renderList, 60000);
});
