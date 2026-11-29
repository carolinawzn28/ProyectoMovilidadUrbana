(function () {
    "use strict";

    const API_CONFIG = {
        baseURL: "../../backend/api",   
        useMock: true,
        mockLatency: 220               
    };

    const PARADAS = [
     
        { id: "P01", nombre: "Mercado Independencia (Degollado y Zaragoza)", colonia: "Centro",                 coords: [25.7912, -108.9918] },
        { id: "P02", nombre: "Terminal Centro (Calle Allende y Morelos)",     colonia: "Centro",                 coords: [25.7928, -108.9942] },
        { id: "P03", nombre: "Calle Gabriel Leyva y Blvd. Rosendo G. Castro", colonia: "Centro",                 coords: [25.7885, -108.9910] },
        { id: "P04", nombre: "Plazuela 27 de Septiembre (Hidalgo y Leyva)",   colonia: "Centro",                 coords: [25.7936, -108.9905] },
        { id: "P05", nombre: "Central Camionera (Blvd. Rosendo G. Castro)",   colonia: "Centro",                 coords: [25.7872, -108.9835] },

        
        { id: "P06", nombre: "Blvd. Antonio Rosales y Blvd. Jiquilpan",       colonia: "Jiquilpan",              coords: [25.7988, -108.9985] },
        { id: "P07", nombre: "Hospital General (Blvd. Macario Gaxiola)",      colonia: "Raúl Romanillo",         coords: [25.8035, -108.9995] },
        { id: "P08", nombre: "Ciudad Universitaria UAS (Blvd. Rosales)",      colonia: "Ciudad Universitaria",   coords: [25.8095, -109.0055] },
        { id: "P09", nombre: "Blvd. Antonio Rosales y Blvd. Pedro Anaya",     colonia: "Las Canteras",           coords: [25.8148, -109.0092] },
        { id: "P10", nombre: "Fracc. Viñedos (Blvd. Pedro Anaya)",            colonia: "Viñedos",                coords: [25.8185, -109.0145] },
        { id: "P11", nombre: "Fracc. Valle de la Rosa",                       colonia: "Valle de la Rosa",       coords: [25.8220, -109.0190] },

        
        { id: "P12", nombre: "Plaza Paseo Los Mochis (Blvd. Centenario)",     colonia: "Las Fuentes",            coords: [25.8018, -108.9832] },
        { id: "P13", nombre: "Col. Scally (Blvd. Jiquilpan y Río Fuerte)",    colonia: "Scally",                 coords: [25.8058, -108.9810] },
        { id: "P14", nombre: "IMSS Clínica 49 (Blvd. López Mateos)",          colonia: "Las Fuentes",            coords: [25.8065, -108.9885] },
        { id: "P15", nombre: "Fracc. El Parque (Blvd. Macario Gaxiola)",      colonia: "El Parque",              coords: [25.8115, -108.9785] },
        { id: "P16", nombre: "Fracc. El Real (Blvd. Zacatecas)",              colonia: "El Real",                coords: [25.8140, -108.9735] },
        { id: "P17", nombre: "Infonavit Macapule (Callejón Sinaloa)",         colonia: "Infonavit Macapule",     coords: [25.8165, -108.9690] },

       
        { id: "P18", nombre: "Col. Bienestar (Calle Bienestar y Degollado)",  colonia: "Bienestar",              coords: [25.7865, -108.9990] },
        { id: "P19", nombre: "Lienzo Charro / Blvd. Macario Gaxiola",         colonia: "Bienestar",              coords: [25.7825, -109.0035] },
        { id: "P20", nombre: "Parque Antonio Toledo Corro (Calle Chihuahua)", colonia: "Antonio Toledo Corro",   coords: [25.7775, -109.0075] },
        { id: "P21", nombre: "Ampliación Toledo Corro",                       colonia: "Ampliación Toledo",      coords: [25.7730, -109.0115] },
        { id: "P22", nombre: "Infonavit Palos Verdes (Blvd. 10 de Mayo)",     colonia: "Infonavit Palos Verdes", coords: [25.7880, -109.0085] },
        { id: "P23", nombre: "Fracc. Las Mañanitas (Blvd. Pedro Anaya)",      colonia: "Las Mañanitas",          coords: [25.7925, -109.0160] },

        
        { id: "P24", nombre: "Col. Tabachines 1 (Blvd. Macario Gaxiola)",     colonia: "Tabachines",             coords: [25.7795, -108.9925] },
        { id: "P25", nombre: "Col. 72 (Calle 72 y Ángel Flores)",             colonia: "Colonia 72",             coords: [25.7745, -108.9960] },
        { id: "P26", nombre: "Fracc. Siglo XXI (Blvd. Chihuahuita)",          colonia: "Siglo XXI",              coords: [25.7685, -108.9985] },
        { id: "P27", nombre: "Fracc. Nuevo Horizonte",                        colonia: "Nuevo Horizonte",        coords: [25.7640, -109.0020] },

     
        { id: "P28", nombre: "Col. Morelos (Calle Morelos y Santos Degollado)",colonia: "Morelos",                coords: [25.7880, -108.9805] },
        { id: "P29", nombre: "Col. Malvinas (Calle Octubre y Marzo)",         colonia: "Malvinas",               coords: [25.7850, -108.9750] },
        { id: "P30", nombre: "Col. Ignacio Zaragoza (Blvd. Centenario)",      colonia: "Zaragoza",               coords: [25.7810, -108.9695] },
        { id: "P31", nombre: "Fracc. Los Naranjos (Blvd. Canuto Ibarra)",     colonia: "Los Naranjos",           coords: [25.7765, -108.9640] },
        { id: "P32", nombre: "Urbi Villa del Rey (Blvd. Canuto Ibarra)",      colonia: "Urbi Villa del Rey",     coords: [25.7720, -108.9585] },

       
        { id: "P33", nombre: "Col. Independencia (Blvd. Independencia)",      colonia: "Independencia",          coords: [25.7825, -108.9840] },
        { id: "P34", nombre: "Fracc. Praderas de Villa",                      colonia: "Praderas de Villa",      coords: [25.7740, -108.9825] },
        { id: "P35", nombre: "Fracc. San Fernando",                           colonia: "San Fernando",           coords: [25.7690, -108.9780] },

        
        { id: "P36", nombre: "Instituto Tecnológico de Los Mochis (ITLM)",    colonia: "Zona Industrial",        coords: [25.7765, -108.9730] },
        { id: "P37", nombre: "Infonavit Bachomo (Blvd. Juan de Dios Bátiz)",  colonia: "Infonavit Bachomo",      coords: [25.7860, -108.9680] }
    ];

    const RUTAS = [
        {
            id: "R01", nombre: "Centro - Macapule", color: "#7c6fcd",
            tiempo: 35, km: 11.4,
            paradas: ["P01", "P04", "P12", "P13", "P15", "P16", "P17"],
            horario: { primera: "05:30", ultima: "22:00", frecuencias: { manana: 10, tarde: 12, noche: 18 } },
            servicio: { estado: "a-tiempo", retrasoMin: 0, unidades: 4 }
        },
        {
            id: "R02", nombre: "Centro - UAS - Viñedos", color: "#38a169",
            tiempo: 30, km: 9.6,
            paradas: ["P02", "P01", "P06", "P08", "P09", "P10", "P11"],
            horario: { primera: "05:45", ultima: "22:15", frecuencias: { manana: 8, tarde: 10, noche: 15 } },
            servicio: { estado: "retraso", retrasoMin: 6, unidades: 5 }
        },
        {
            id: "R03", nombre: "Centro - Toledo Corro", color: "#dd6b20",
            tiempo: 30, km: 8.9,
            paradas: ["P02", "P03", "P18", "P19", "P20", "P21"],
            horario: { primera: "05:40", ultima: "21:50", frecuencias: { manana: 12, tarde: 14, noche: 20 } },
            servicio: { estado: "a-tiempo", retrasoMin: 0, unidades: 3 }
        },
        {
            id: "R04", nombre: "Centro - Malvinas - Naranjos", color: "#d53f8c",
            tiempo: 40, km: 13.8,
            paradas: ["P01", "P05", "P28", "P29", "P30", "P31", "P32"],
            horario: { primera: "05:15", ultima: "22:30", frecuencias: { manana: 12, tarde: 15, noche: 20 } },
            servicio: { estado: "a-tiempo", retrasoMin: 0, unidades: 4 }
        },
        {
            id: "R05", nombre: "Centro - 72 - Nuevo Horizonte", color: "#3182ce",
            tiempo: 38, km: 12.1,
            paradas: ["P02", "P03", "P24", "P25", "P26", "P27"],
            horario: { primera: "05:30", ultima: "21:45", frecuencias: { manana: 12, tarde: 15, noche: 22 } },
            servicio: { estado: "a-tiempo", retrasoMin: 0, unidades: 3 }
        },
        {
            id: "R06", nombre: "Centro - Cedros - Virreyes", color: "#00b5d8",
            tiempo: 32, km: 10.2,
            paradas: ["P02", "P06", "P22", "P23"],
            horario: { primera: "06:00", ultima: "21:30", frecuencias: { manana: 15, tarde: 15, noche: 25 } },
            servicio: { estado: "a-tiempo", retrasoMin: 0, unidades: 3 }
        },
        {
            id: "R07", nombre: "Centro - Independencia - San Fernando", color: "#805ad5",
            tiempo: 35, km: 10.8,
            paradas: ["P01", "P05", "P33", "P34", "P35"],
            horario: { primera: "05:45", ultima: "21:30", frecuencias: { manana: 15, tarde: 18, noche: 25 } },
            servicio: { estado: "a-tiempo", retrasoMin: 0, unidades: 2 }
        },
        {
            id: "R08", nombre: "Circuito Hospital General - IMSS - ITLM", color: "#e53e3e",
            tiempo: 45, km: 15.6,
            paradas: ["P07", "P14", "P12", "P05", "P37", "P36", "P33", "P24"],
            horario: { primera: "06:00", ultima: "21:00", frecuencias: { manana: 18, tarde: 20, noche: 30 } },
            servicio: { estado: "fuera", retrasoMin: 0, unidades: 0, motivo: "Ajuste operativo en horario nocturno" }
        }
    ];

    const UNIDADES = [
        { id: "U-102", ruta: "R01", progreso: 0.15, sentido: 1,  ocupacion: "baja" },
        { id: "U-105", ruta: "R01", progreso: 0.45, sentido: -1, ocupacion: "media" },
        { id: "U-109", ruta: "R01", progreso: 0.80, sentido: 1,  ocupacion: "baja" },
        { id: "U-201", ruta: "R02", progreso: 0.20, sentido: 1,  ocupacion: "llena" },
        { id: "U-204", ruta: "R02", progreso: 0.50, sentido: -1, ocupacion: "alta" },
        { id: "U-208", ruta: "R02", progreso: 0.75, sentido: 1,  ocupacion: "alta" },
        { id: "U-301", ruta: "R03", progreso: 0.30, sentido: 1,  ocupacion: "media" },
        { id: "U-304", ruta: "R03", progreso: 0.70, sentido: -1, ocupacion: "baja" },
        { id: "U-402", ruta: "R04", progreso: 0.25, sentido: 1,  ocupacion: "media" },
        { id: "U-406", ruta: "R04", progreso: 0.65, sentido: -1, ocupacion: "baja" },
        { id: "U-501", ruta: "R05", progreso: 0.40, sentido: 1,  ocupacion: "media" },
        { id: "U-602", ruta: "R06", progreso: 0.55, sentido: -1, ocupacion: "baja" },
        { id: "U-701", ruta: "R07", progreso: 0.35, sentido: 1,  ocupacion: "media" }
    ];

    const AVISOS = [
        { id: "A1", tipo: "warn",   ruta: "R02", titulo: "R02 con carga vehicular",       texto: "Tráfico intenso sobre Blvd. Antonio Rosales a la altura de UAS. Demora de 6 min.", hace: "Hace 8 min" },
        { id: "A2", tipo: "ok",     ruta: "R04", titulo: "R04 operando con normalidad",   texto: "Unidades circulando en tiempo hacia Malvinas, Los Naranjos y Urbi Villa.",          hace: "Hace 25 min" },
        { id: "A3", tipo: "danger", ruta: "R08", titulo: "Circuito R08 sin unidades",     texto: "Servicio suspendido temporalmente. Usa R01 o R02 hacia zona de hospitales.",        hace: "Hace 1 h" },
        { id: "A4", tipo: "info",   ruta: null,  titulo: "Cobertura ATUSUM actualizada",  texto: "Se integraron paradas de Urbi Villa del Rey, Valle de la Rosa y Nuevo Horizonte.",  hace: "Hoy" }
    ];

    const TIPOS_REPORTE = [
        { id: "retraso",      nombre: "Retraso",              icono: "clock" },
        { id: "llena",        nombre: "Unidad llena",         icono: "users" },
        { id: "no-paro",      nombre: "No se detuvo",         icono: "octagon-x" },
        { id: "mal-estado",   nombre: "Unidad en mal estado", icono: "wrench" },
        { id: "conduccion",   nombre: "Conducción insegura",  icono: "shield-alert" },
        { id: "otro",         nombre: "Otro",                 icono: "message-square" }
    ];

    const MOCK = {
        "rutas": RUTAS,
        "paradas": PARADAS,
        "unidades": UNIDADES,
        "avisos": AVISOS,
        "tipos-reporte": TIPOS_REPORTE
    };

    const clone = (v) => JSON.parse(JSON.stringify(v));
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));

    async function request(endpoint, options = {}) {
        if (API_CONFIG.useMock) {
            await wait(API_CONFIG.mockLatency);
            if (options.method === "POST") {
                const body = JSON.parse(options.body || "{}");
                return { ok: true, folio: "RP-" + Date.now().toString(36).toUpperCase().slice(-6), recibido: body };
            }
            if (!(endpoint in MOCK)) throw new Error(`Endpoint simulado no existe: ${endpoint}`);
            return clone(MOCK[endpoint]);
        }
        const res = await fetch(`${API_CONFIG.baseURL}/${endpoint}.php`, {
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            ...options
        });
        if (!res.ok) throw new Error(`Error ${res.status} en ${endpoint}`);
        return res.json();
    }

    const USERS_KEY = "pasajero.usuarios";
    const DEMO = { nombre: "Carolina Soto", email: "pasajero@movilidad.mx", password: "Pasajero123" };

    async function sha256(texto) {
        if (window.crypto && crypto.subtle) {
            const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
            return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
        }
        let h = 0; for (const c of texto) h = (h * 31 + c.charCodeAt(0)) | 0;
        return "x" + h;
    }
    async function usuarios() {
        let lista = null;
        try { lista = JSON.parse(localStorage.getItem(USERS_KEY)); } catch { /* vacío */ }
        if (!Array.isArray(lista)) {
            lista = [{ id: "U-0001", nombre: DEMO.nombre, email: DEMO.email, hash: await sha256(DEMO.password), proveedor: "correo" }];
            localStorage.setItem(USERS_KEY, JSON.stringify(lista));
        }
        return lista;
    }
    const publico = (u) => ({ id: u.id, nombre: u.nombre, email: u.email, proveedor: u.proveedor, foto: u.foto || null });
    const fallo = (mensaje) => { const e = new Error(mensaje); e.userMessage = mensaje; throw e; };

    const mockAuth = {
        async login({ email, password }) {
            const u = (await usuarios()).find((x) => x.email === email.trim().toLowerCase());
            if (!u || u.proveedor !== "correo" || u.hash !== await sha256(password)) fallo("Correo o contraseña incorrectos.");
            return { usuario: publico(u) };
        },
        async registro({ nombre, email, password }) {
            const lista = await usuarios();
            const correo = email.trim().toLowerCase();
            if (lista.some((x) => x.email === correo)) fallo("Ya existe una cuenta con ese correo. Inicia sesión.");
            const u = { id: "U-" + Date.now().toString(36).toUpperCase(), nombre: nombre.trim(), email: correo, hash: await sha256(password), proveedor: "correo" };
            lista.push(u);
            localStorage.setItem(USERS_KEY, JSON.stringify(lista));
            return { usuario: publico(u) };
        },
        async google({ perfil }) {
            const lista = await usuarios();
            let u = lista.find((x) => x.email === perfil.email.toLowerCase());
            if (!u) {
                u = { id: "G-" + Date.now().toString(36).toUpperCase(), nombre: perfil.nombre, email: perfil.email.toLowerCase(), foto: perfil.foto, proveedor: "google" };
                lista.push(u);
                localStorage.setItem(USERS_KEY, JSON.stringify(lista));
            }
            return { usuario: publico(u) };
        },
        async recuperar() { return { ok: true } }
    };

    async function authRequest(accion, datos) {
        if (API_CONFIG.useMock) { await wait(API_CONFIG.mockLatency + 250); return mockAuth[accion](datos); }
        const res = await fetch(`${API_CONFIG.baseURL}/auth/${accion}.php`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(datos)
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) fallo(json.mensaje || "No pudimos completar la solicitud.");
        return json;
    }

    window.PasajeroAuthAPI = {
        demo: { email: DEMO.email, password: DEMO.password },
        login:     (d) => authRequest("login", d),
        registro:  (d) => authRequest("registro", d),
        google:    (d) => authRequest("google", d),
        recuperar: (d) => authRequest("recuperar", d)
    };

    window.PasajeroAPI = {
        config: API_CONFIG,
        getRutas:        () => request("rutas"),
        getParadas:      () => request("paradas"),
        getUnidades:     () => request("unidades"),
        getAvisos:       () => request("avisos"),
        getTiposReporte: () => request("tipos-reporte"),
        enviarReporte:   (data) => request("reportes", { method: "POST", body: JSON.stringify(data) })
    };
})();