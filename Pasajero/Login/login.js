/* Pasajero/Login/login.js · Inicio de sesión (correo / Google), registro y recuperación */

/* ---------------------------------------------------------------------------
   GOOGLE SIGN-IN
   1. Crea un "ID de cliente de OAuth (Aplicación web)" en Google Cloud Console.
   2. Agrega tu dominio (y http://localhost) en "Orígenes de JavaScript autorizados".
   3. Pega el ID aquí. Tu backend debe verificar el token en backend/api/auth/google.php.
   Mientras esté vacío, el botón funciona en MODO DEMO (sin contactar a Google).
--------------------------------------------------------------------------- */
const GOOGLE_CLIENT_ID = "";

document.addEventListener("DOMContentLoaded", () => {
    "use strict";
    const P = window.Pasajero;
    const { Auth, $, $$ } = P;
    const API = window.PasajeroAuthAPI;

    // 0. Si ya hay sesión, directo a la app
    const destino = () => {
        const next = P.param("next") || "";
        return /^[A-Za-z]+\/[\w-]+\.html(\?[\w=&%.-]*)?$/.test(next) ? `../${next}` : "../Inicio/inicio.html";
    };
    if (Auth.get()) { location.replace(destino()); return; }

    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    // 1. PESTAÑAS / PANELES
    const tabs = $("#authTabs");
    function mostrar(panel) {
        $$(".auth-panel").forEach((s) => { s.hidden = s.id !== `panel-${panel}`; });
        $$("button", tabs).forEach((b) => {
            const on = b.dataset.panel === panel;
            b.classList.toggle("active", on);
            b.setAttribute("aria-selected", String(on));
        });
        tabs.hidden = panel === "recuperar";
        const url = new URL(location.href);
        url.searchParams.set("modo", panel);
        history.replaceState(null, "", url);
        const primero = $(`#panel-${panel} input`);
        if (primero) primero.focus();
    }
    tabs.addEventListener("click", (e) => { const b = e.target.closest("[data-panel]"); if (b) mostrar(b.dataset.panel); });
    document.addEventListener("click", (e) => { const b = e.target.closest("[data-go]"); if (b) mostrar(b.dataset.go); });

    // 2. UTILIDADES DE FORMULARIO
    function setError(input, msg) {
        input.classList.toggle("is-invalid", !!msg);
        input.setAttribute("aria-invalid", String(!!msg));
        const out = $(`#${input.id}Error`);
        if (out) out.textContent = msg || "";
        return !msg;
    }
    function alerta(id, msg) { const el = $(`#${id}`); el.textContent = msg || ""; el.hidden = !msg; }
    function cargando(btn, on, texto) {
        btn.disabled = on;
        if (on) { btn.dataset.html = btn.innerHTML; btn.innerHTML = `<i data-lucide="loader"></i> ${texto}`; }
        else if (btn.dataset.html) btn.innerHTML = btn.dataset.html;
        P.icons();
    }
    function entrar(usuario, recordar) {
        Auth.start(usuario, recordar);
        P.toast(`¡Hola, ${usuario.nombre.split(" ")[0]}!`, "ok");
        setTimeout(() => location.replace(destino()), 450);
    }

    $$("[data-pw-toggle]").forEach((b) => b.addEventListener("click", () => {
        const input = $(`#${b.dataset.pwToggle}`);
        const ver = input.type === "password";
        input.type = ver ? "text" : "password";
        b.setAttribute("aria-label", ver ? "Ocultar contraseña" : "Mostrar contraseña");
        b.innerHTML = `<i data-lucide="${ver ? "eye-off" : "eye"}"></i>`;
        P.icons();
    }));

    // 3. INICIAR SESIÓN
    const lf = { form: $("#loginForm"), email: $("#loginEmail"), pass: $("#loginPassword"), remember: $("#rememberMe"), btn: $("#loginSubmit") };
    const validarLogin = () => [
        setError(lf.email, !lf.email.value.trim() ? "Escribe tu correo." : !EMAIL_RE.test(lf.email.value.trim()) ? "Ese correo no parece válido." : ""),
        setError(lf.pass, lf.pass.value ? "" : "Escribe tu contraseña.")
    ].every(Boolean);

    lf.form.addEventListener("submit", async (e) => {
        e.preventDefault();
        alerta("loginAlert", "");
        if (!validarLogin()) return;
        cargando(lf.btn, true, "Entrando…");
        try {
            const { usuario } = await API.login({ email: lf.email.value.trim(), password: lf.pass.value });
            entrar(usuario, lf.remember.checked);
        } catch (err) {
            alerta("loginAlert", err.userMessage || "No pudimos iniciar sesión. Intenta de nuevo.");
            lf.pass.value = "";
            lf.pass.focus();
            cargando(lf.btn, false);
        }
    });
    [lf.email, lf.pass].forEach((i) => i.addEventListener("input", () => { if (i.classList.contains("is-invalid")) validarLogin(); }));

    $("#demoText").textContent = `${API.demo.email} · ${API.demo.password}`;
    $("#useDemo").addEventListener("click", () => {
        lf.email.value = API.demo.email;
        lf.pass.value = API.demo.password;
        lf.form.requestSubmit();
    });

    // 4. REGISTRO
    const rf = {
        form: $("#registerForm"), nombre: $("#regNombre"), email: $("#regEmail"),
        pass: $("#regPassword"), confirm: $("#regConfirm"), terms: $("#regTerms"),
        meter: $("#pwMeter"), hint: $("#pwHint"), btn: $("#registerSubmit")
    };
    function fuerza(pw) {
        let s = 0;
        if (pw.length >= 8) s++;
        if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
        if (/\d/.test(pw)) s++;
        if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) s++;
        return pw ? Math.max(1, s) : 0;
    }
    rf.pass.addEventListener("input", () => {
        const s = fuerza(rf.pass.value);
        rf.meter.dataset.score = s;
        rf.hint.textContent = ["Usa 8+ caracteres con letras y números.", "Muy débil", "Regular: agrega mayúsculas o números", "Buena", "¡Excelente contraseña!"][s];
        if (rf.pass.classList.contains("is-invalid")) validarRegistro();
    });

    const reglasRegistro = {
        nombre: () => {
            const v = rf.nombre.value.trim();
            if (!v) return "Escribe tu nombre.";
            if (v.length < 3 || !/^[\p{L}\s'.-]+$/u.test(v)) return "Usa solo letras (mínimo 3).";
            return "";
        },
        email: () => !rf.email.value.trim() ? "Escribe tu correo." : !EMAIL_RE.test(rf.email.value.trim()) ? "Ese correo no parece válido." : "",
        pass: () => {
            const v = rf.pass.value;
            if (v.length < 8) return "Debe tener al menos 8 caracteres.";
            if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return "Combina letras y números.";
            return "";
        },
        confirm: () => !rf.confirm.value ? "Confirma tu contraseña." : rf.confirm.value !== rf.pass.value ? "Las contraseñas no coinciden." : "",
        terms: () => rf.terms.checked ? "" : "Debes aceptar los términos para continuar."
    };
    const validarRegistro = () => Object.entries(reglasRegistro).map(([k, fn]) => setError(rf[k], fn())).every(Boolean);

    ["nombre", "email", "confirm"].forEach((k) => rf[k].addEventListener("input", () => { if (rf[k].classList.contains("is-invalid")) setError(rf[k], reglasRegistro[k]()); }));
    rf.terms.addEventListener("change", () => setError(rf.terms, reglasRegistro.terms()));

    rf.form.addEventListener("submit", async (e) => {
        e.preventDefault();
        alerta("registerAlert", "");
        if (!validarRegistro()) { const inv = $(".is-invalid", rf.form); if (inv) inv.focus(); return; }
        cargando(rf.btn, true, "Creando cuenta…");
        try {
            const { usuario } = await API.registro({ nombre: rf.nombre.value.trim(), email: rf.email.value.trim(), password: rf.pass.value });
            entrar(usuario, true);
        } catch (err) {
            alerta("registerAlert", err.userMessage || "No pudimos crear tu cuenta. Intenta de nuevo.");
            cargando(rf.btn, false);
        }
    });

    // 5. RECUPERAR CONTRASEÑA
    const rec = { form: $("#recoverForm"), email: $("#recEmail"), btn: $("#recoverSubmit") };
    rec.form.addEventListener("submit", async (e) => {
        e.preventDefault();
        alerta("recoverAlert", "");
        if (!setError(rec.email, !EMAIL_RE.test(rec.email.value.trim()) ? "Escribe un correo válido." : "")) return;
        cargando(rec.btn, true, "Enviando…");
        try {
            await API.recuperar({ email: rec.email.value.trim() });
            alerta("recoverAlert", "Si el correo está registrado, recibirás un enlace en unos minutos. Revisa también tu carpeta de spam.");
        } catch {
            P.toast("No pudimos enviar el enlace. Intenta más tarde.", "danger");
        } finally { cargando(rec.btn, false); }
    });

    // 6. GOOGLE
    const decodeJwt = (token) => {
        const b64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        return JSON.parse(decodeURIComponent(atob(b64).split("").map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join("")));
    };
    async function conGoogle(credential, perfil) {
        $$("[data-google]").forEach((b) => { b.disabled = true; });
        try {
            const { usuario } = await API.google({ credential, perfil });
            entrar(usuario, true);
        } catch (err) {
            P.toast(err.userMessage || "No pudimos entrar con Google.", "danger");
            $$("[data-google]").forEach((b) => { b.disabled = false; });
        }
    }

    const puedeUsarGoogle = GOOGLE_CLIENT_ID && location.protocol !== "file:";
    if (puedeUsarGoogle) {
        const s = document.createElement("script");
        s.src = "https://accounts.google.com/gsi/client";
        s.async = true; s.defer = true;
        s.onload = () => {
            google.accounts.id.initialize({
                client_id: GOOGLE_CLIENT_ID,
                callback: ({ credential }) => {
                    const d = decodeJwt(credential);   // solo para mostrar; la verificación la hace el backend
                    conGoogle(credential, { nombre: d.name, email: d.email, foto: d.picture });
                },
                ux_mode: "popup",
                cancel_on_tap_outside: true
            });
            $$(".google-slot").forEach((slot) => {
                const host = $(".google-host", slot);
                $("[data-google]", slot).hidden = true;
                host.hidden = false;
                google.accounts.id.renderButton(host, { theme: "outline", size: "large", shape: "pill", text: "continue_with", locale: "es", width: 360 });
            });
        };
        s.onerror = () => P.toast("No se pudo cargar Google. Usa tu correo.", "warn");
        document.head.appendChild(s);
    }
    $$("[data-google]").forEach((b) => b.addEventListener("click", () => {
        P.toast("Modo demo: configura GOOGLE_CLIENT_ID para usar tu cuenta real de Google.", "info");
        conGoogle(null, { nombre: "Pasajero Google", email: "pasajero.demo@gmail.com", foto: null });
    }));

    // 7. INICIO
    const modo = P.param("modo");
    mostrar(["registro", "recuperar"].includes(modo) ? modo : "login");
    P.icons();
});
