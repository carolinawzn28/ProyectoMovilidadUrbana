
(function () {
    "use strict";

    const KEYS = {
        theme: "theme",
        favs: "pasajero.favoritos",
        avisosLeidos: "pasajero.avisosLeidos",
        reportes: "pasajero.reportes",
        sesion: "pasajero.sesion"
    };
    const MAX_FAVORITOS = 10;
    const DEFAULT_COORDS = [25.7905, -108.9860]; 
    const LOGIN_URL = "../Login/login.html";
    const IS_LOGIN_PAGE = document.body && document.body.dataset.page === "login";


    const Auth = {
        get() {
            try {
                const raw = sessionStorage.getItem(KEYS.sesion) || localStorage.getItem(KEYS.sesion);
                return raw ? JSON.parse(raw) : null;
            } catch { return null; }
        },
        start(usuario, recordar) {
            const sesion = { ...usuario, inicio: Date.now() };
            this.end();
            (recordar ? localStorage : sessionStorage).setItem(KEYS.sesion, JSON.stringify(sesion));
            return sesion;
        },
        end() {
            try { localStorage.removeItem(KEYS.sesion); sessionStorage.removeItem(KEYS.sesion); } catch { /* sin storage */ }
        }
    };

    if (!IS_LOGIN_PAGE && !Auth.get()) {
        const next = location.pathname.split("/").slice(-2).join("/") + location.search;
        location.replace(`${LOGIN_URL}?next=${encodeURIComponent(next)}`);
    }

    /* ------------------------------ UTILIDADES ------------------------------ */
    const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const icons = () => { if (window.lucide) window.lucide.createIcons(); };
    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
    const param = (name) => new URLSearchParams(location.search).get(name);

    const storage = {
        get(key, fallback) {
            try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); }
            catch { return fallback; }
        },
        set(key, value) {
            try { localStorage.setItem(key, JSON.stringify(value)); return true; }
            catch { return false; }
        }
    };

    /* -------------------------------- TOASTS -------------------------------- */
    function toast(message, type = "ok", action) {
        let stack = $(".toast-stack");
        if (!stack) {
            stack = document.createElement("div");
            stack.className = "toast-stack";
            stack.setAttribute("role", "status");
            stack.setAttribute("aria-live", "polite");
            document.body.appendChild(stack);
        }
        const icon = { ok: "check-circle", warn: "alert-triangle", danger: "x-circle", info: "info" }[type] || "info";
        const el = document.createElement("div");
        el.className = `toast ${type}`;
        el.innerHTML = `<i data-lucide="${icon}"></i><span>${esc(message)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ""}`;
        stack.appendChild(el);
        icons();
        const close = () => { el.classList.add("leaving"); setTimeout(() => el.remove(), 250); };
        if (action) el.querySelector("button").addEventListener("click", () => { action.onClick(); close(); });
        setTimeout(close, action ? 5000 : 3200);
    }

    
    function applyTheme(isDark) {
        document.body.classList.toggle("dark-mode", isDark);
        const btn = $("#themeToggleBtn");
        if (!btn) return;
        const light = $(".light-label", btn);
        const dark = $(".dark-label", btn);
        light.classList.toggle("active", !isDark);
        dark.classList.toggle("active", isDark);
        light.innerHTML = `<i data-lucide="sun"></i>${isDark ? "" : " Light"}`;
        dark.innerHTML = `<i data-lucide="moon"></i>${isDark ? " Dark" : ""}`;
        btn.setAttribute("aria-pressed", String(isDark));
        icons();
        document.dispatchEvent(new CustomEvent("pasajero:theme", { detail: { isDark } }));
    }

    function initTheme() {
        applyTheme(localStorage.getItem(KEYS.theme) === "dark");
        const btn = $("#themeToggleBtn");
        if (btn) btn.addEventListener("click", () => {
            const isDark = !document.body.classList.contains("dark-mode");
            localStorage.setItem(KEYS.theme, isDark ? "dark" : "light");
            applyTheme(isDark);
        });
    }

   
    function initDropdowns() {
        const triggers = $$("[data-dropdown]");
        const closeAll = (except) => $$(".dropdown-menu.show").forEach((m) => { if (m !== except) m.classList.remove("show"); });
        triggers.forEach((t) => {
            const menu = document.getElementById(t.dataset.dropdown);
            if (!menu) return;
            t.setAttribute("aria-haspopup", "true");
            t.addEventListener("click", (e) => {
                e.stopPropagation();
                closeAll(menu);
                const open = menu.classList.toggle("show");
                t.setAttribute("aria-expanded", String(open));
            });
            menu.addEventListener("click", (e) => e.stopPropagation());
        });
        document.addEventListener("click", () => closeAll());
        document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAll(); });
    }

    
    function initLogout() {
        $$("[data-logout]").forEach((b) => b.addEventListener("click", (e) => {
            e.preventDefault();
            if (confirm("¿Seguro que deseas cerrar tu sesión de pasajero?")) {
                Auth.end();
                window.location.href = LOGIN_URL;
            }
        }));
    }

    
    function initUser() {
        const s = Auth.get();
        if (!s) return;
        const nombre = s.nombre || "Pasajero";
        const iniciales = nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
        $$("[data-user-name]").forEach((el) => { el.textContent = nombre; });
        $$("[data-user-first]").forEach((el) => { el.textContent = nombre.split(/\s+/)[0]; });
        $$("[data-user-email]").forEach((el) => { el.textContent = s.email || ""; });
        $$("[data-user-initials]").forEach((el) => {
            if (s.foto) el.innerHTML = `<img src="${esc(s.foto)}" alt="" referrerpolicy="no-referrer" style="width:100%;height:100%;border-radius:50%;object-fit:cover">`;
            else el.textContent = iniciales;
        });
    }

    async function renderSidebarExtras() {
        const f = Favs.get();
        $$('[data-count="favs"]').forEach((el) => { el.textContent = f.rutas.length + f.paradas.length || ""; });
        $$('[data-count="reportes"]').forEach((el) => { el.textContent = storage.get(KEYS.reportes, []).length || ""; });
        const cont = $("#sidebarLines");
        if (!cont || !window.PasajeroAPI) return;
        try {
            const rutas = await PasajeroAPI.getRutas();
            cont.innerHTML = f.rutas.map((id) => rutas.find((r) => r.id === id)).filter(Boolean)
                .map((r) => `<a href="../Rutas/rutas.html?ruta=${r.id}" title="${esc(r.nombre)}">${lineBadge(r)}</a>`).join("") +
                `<a class="line-add" href="../Favoritos/favoritos.html" title="Agregar línea favorita"><i data-lucide="plus"></i></a>`;
            icons();
        } catch (err) { console.error(err); }
    }

   
    async function initNotifications() {
        const list = $("#notificationList");
        const badge = $("#bellBadge");
        if (!list || !window.PasajeroAPI) return;
        let avisos = [];
        try { avisos = await PasajeroAPI.getAvisos(); } catch (err) { console.error(err); }
        const icon = { warn: "clock", danger: "alert-triangle", ok: "check-circle", info: "info" };

        const render = () => {
            const leidos = storage.get(KEYS.avisosLeidos, []);
            const pendientes = avisos.filter((a) => !leidos.includes(a.id)).length;
            badge.textContent = pendientes;
            badge.hidden = pendientes === 0;
            list.innerHTML = avisos.length ? avisos.map((a) => `
                <div class="notif-item ${a.tipo} ${leidos.includes(a.id) ? "" : "is-unread"}">
                    <i data-lucide="${icon[a.tipo] || "info"}"></i>
                    <div><strong>${esc(a.titulo)}</strong><small>${esc(a.texto)} · ${esc(a.hace)}</small></div>
                </div>`).join("") : `<div class="empty-state">Sin avisos por ahora.</div>`;
            icons();
        };
        render();
        const markBtn = $("#markReadBtn");
        if (markBtn) markBtn.addEventListener("click", () => { storage.set(KEYS.avisosLeidos, avisos.map((a) => a.id)); render(); });
    }

    
    const Favs = {
        max: MAX_FAVORITOS,
        get() {
            const data = storage.get(KEYS.favs, null);
            if (data === null) {                       // primera visita: ejemplo inicial
                const seed = { rutas: ["L1", "L2"], paradas: ["P01"] };
                storage.set(KEYS.favs, seed);
                return seed;
            }
            return { rutas: data.rutas || [], paradas: data.paradas || [] };
        },
        total() { const f = this.get(); return f.rutas.length + f.paradas.length; },
        has(tipo, id) { return this.get()[tipo].includes(id); },
        /** tipo: "rutas" | "paradas". Devuelve { ok, added, reason } */
        toggle(tipo, id) {
            const f = this.get();
            if (f[tipo].includes(id)) {
                f[tipo] = f[tipo].filter((x) => x !== id);
                storage.set(KEYS.favs, f);
                this.emit();
                return { ok: true, added: false };
            }
            if (f.rutas.length + f.paradas.length >= MAX_FAVORITOS) {
                return { ok: false, reason: `Límite de ${MAX_FAVORITOS} favoritos alcanzado` };
            }
            f[tipo].push(id);
            storage.set(KEYS.favs, f);
            this.emit();
            return { ok: true, added: true };
        },
        emit() { document.dispatchEvent(new CustomEvent("pasajero:favs", { detail: this.get() })); }
    };

    /** Botón de favorito estándar: maneja toggle + toast + deshacer */
    function handleFavClick(tipo, id, label) {
        const res = Favs.toggle(tipo, id);
        if (!res.ok) { toast(res.reason, "warn"); return res; }
        if (res.added) toast(`${label} guardada en favoritos`, "ok");
        else toast(`${label} quitada de favoritos`, "info", { label: "Deshacer", onClick: () => Favs.toggle(tipo, id) });
        return res;
    }


    const Time = {
        toMin(hhmm) { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; },
        now() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); },
        fmt(min) { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; },
        fmt12(min) {
            const m = ((Math.round(min) % 1440) + 1440) % 1440;
            const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, "0");
            return `${h % 12 || 12}:${mm} ${h < 12 ? "a. m." : "p. m."}`;
        },
        turno(min) { return min < 720 ? "manana" : min < 1140 ? "tarde" : "noche"; },
        turnoNombre: { manana: "Mañana", tarde: "Tarde", noche: "Noche" },
        frecuencia(ruta, min) { return ruta.horario.frecuencias[this.turno(min)]; },
        /** Salidas desde la terminal de origen durante el día */
        salidas(ruta) {
            const out = [];
            let t = this.toMin(ruta.horario.primera);
            const fin = this.toMin(ruta.horario.ultima);
            while (t <= fin) { out.push(t); t += this.frecuencia(ruta, t); }
            return out;
        },
        /** Minutos por tramo entre paradas consecutivas */
        tramo(ruta) { return ruta.tiempo / (ruta.paradas.length - 1); },
        /** Próximos pasos por una parada. sentido 1 = ida, -1 = vuelta */
        pasosEnParada(ruta, paradaId, desde, n = 3, sentido = 1) {
            if (ruta.servicio.estado === "fuera") return [];
            const i = ruta.paradas.indexOf(paradaId);
            if (i < 0) return [];
            const idx = sentido === 1 ? i : ruta.paradas.length - 1 - i;
            const offset = idx * this.tramo(ruta) + (ruta.servicio.retrasoMin || 0);
            return this.salidas(ruta).map((s) => Math.round(s + offset)).filter((t) => t >= desde).slice(0, n);
        },
        enServicio(ruta, min = this.now()) {
            return min >= this.toMin(ruta.horario.primera) && min <= this.toMin(ruta.horario.ultima) + ruta.tiempo;
        },
        relativo(diff) { return diff <= 0 ? "Llegando" : diff < 60 ? `${diff} min` : `${Math.floor(diff / 60)} h ${diff % 60} min`; }
    };

 
    function estadoRuta(ruta, min = Time.now()) {
        const s = ruta.servicio;
        if (s.estado === "fuera") return { cls: "danger", label: "Fuera de servicio", key: "fuera" };
        if (!Time.enServicio(ruta, min)) return { cls: "muted", label: "Fuera de horario", key: "horario" };
        if (s.estado === "retraso") return { cls: "warn", label: `Retraso +${s.retrasoMin} min`, key: "retraso" };
        return { cls: "ok", label: "A tiempo", key: "a-tiempo" };
    }
    const badge = (info, extra = "") => `<span class="badge badge--${info.cls} ${extra}">${esc(info.label)}</span>`;
    const lineStyle = (ruta) => `style="--line-color:${esc(ruta.color)}"`;
    const lineBadge = (ruta, sm = false) => `<span class="line-badge ${sm ? "line-badge--sm" : ""}" ${lineStyle(ruta)} aria-label="Línea ${esc(ruta.id)}">${esc(ruta.id)}</span>`;
    const lineChip = (ruta) => `<span class="line-chip" ${lineStyle(ruta)}>${esc(ruta.id)}</span>`;

 
    /** Próximas llegadas de todas las líneas (ambos sentidos) a una parada. */
    function llegadasEnParada(rutas, paradas, paradaId, desde = Time.now(), porSentido = 2) {
        const nombre = (id) => (paradas.find((p) => p.id === id) || {}).nombre || id;
        const out = [];
        rutas.forEach((ruta) => {
            const i = ruta.paradas.indexOf(paradaId);
            if (i < 0) return;
            [1, -1].forEach((sentido) => {
                const esFinal = sentido === 1 ? i === ruta.paradas.length - 1 : i === 0;
                if (esFinal) return; // ahí termina el recorrido en ese sentido
                const hacia = nombre(sentido === 1 ? ruta.paradas[ruta.paradas.length - 1] : ruta.paradas[0]);
                Time.pasosEnParada(ruta, paradaId, desde, porSentido, sentido)
                    .forEach((t) => out.push({ ruta, t, sentido, hacia }));
            });
        });
        return out.sort((a, b) => a.t - b.t);
    }

    function etaRow(item, now = Time.now()) {
        const diff = item.t - now;
        return `
            <div class="eta-row ${diff <= 5 ? "is-soon" : ""}" ${lineStyle(item.ruta)}>
                ${lineBadge(item.ruta, true)}
                <div class="eta-row__body">${esc(item.ruta.nombre)}<small>Hacia ${esc(item.hacia)}</small></div>
                <div class="eta-row__time">${Time.relativo(diff)}<small>${Time.fmt12(item.t)}</small></div>
            </div>`;
    }

  
    const Geo = {
        defaultCoords: DEFAULT_COORDS,
        distancia([lat1, lon1], [lat2, lon2]) {
            const R = 6371000, rad = Math.PI / 180;
            const dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
            const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
            return 2 * R * Math.asin(Math.sqrt(a));
        },
        caminata(m) { return Math.max(1, Math.round(m / 75)); }, // ~4.5 km/h
        fmtDist(m) { return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`; },
        cercanas(coords, paradas, n = 5) {
            return paradas.map((p) => ({ ...p, dist: this.distancia(coords, p.coords) }))
                .sort((a, b) => a.dist - b.dist).slice(0, n);
        },
        /** Resuelve { coords, real }. Si no hay permiso, usa Plaza Central. */
        ubicar() {
            return new Promise((resolve) => {
                if (!navigator.geolocation) return resolve({ coords: DEFAULT_COORDS, real: false });
                navigator.geolocation.getCurrentPosition(
                    (pos) => resolve({ coords: [pos.coords.latitude, pos.coords.longitude], real: true }),
                    () => resolve({ coords: DEFAULT_COORDS, real: false }),
                    { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
                );
            });
        }
    };

    window.Pasajero = {
        KEYS, LOGIN_URL, Auth, esc, icons, $, $$, param, storage, toast,
        Favs, handleFavClick, Time, Geo,
        estadoRuta, badge, lineStyle, lineBadge, lineChip,
        llegadasEnParada, etaRow
    };

    document.addEventListener("DOMContentLoaded", () => {
        initTheme();
        if (!IS_LOGIN_PAGE) {
            initUser();
            initDropdowns();
            initLogout();
            initNotifications();
            renderSidebarExtras();
            document.addEventListener("pasajero:favs", renderSidebarExtras);
            document.addEventListener("pasajero:reportes", renderSidebarExtras);
        }
        icons();
    });
})();
