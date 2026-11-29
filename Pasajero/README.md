# Módulo Pasajero · Movilidad Urbana

Pasajero/
├── pasajero-theme.css   ← variables (:root / dark-mode) y componentes compartidos
├── pasajero-core.js     ← tema, menús, avisos, logout, toasts, Favoritos (localStorage), horarios, geolocalización
├── pasajero-data.js     ← datos simulados + PasajeroAPI (fetch a ../../backend/api/*.php)
├── Inicio/        inicio.html · inicio.css · inicio.js
├── Mapa/          Mapa.html · mapa.css · mapa.js   (Leaflet)
├── Planificador/  planificador.html · planificador.css · planificador.js
├── Rutas/         rutas.html · rutas.js
├── Horario/       horario.html · horario.css · horario.js
├── Favoritos/     favoritos.html · favoritos.js
└── Reportes/      reportes.html · reportes.css · reportes.js

Orden de scripts en cada vista: pasajero-data.js → pasajero-core.js → <vista>.js

## Conectar el backend
En pasajero-data.js cambia `useMock: true` → `false` y crea:
GET  backend/api/rutas.php · paradas.php · unidades.php · avisos.php · tipos-reporte.php
POST backend/api/reportes.php   (JSON: tipo, linea, parada, fechaHora, unidad, descripcion, seguimiento → { folio })
Cada GET debe devolver el mismo formato que los arreglos MOCK.

## Parámetros de URL entre vistas
Mapa.html?ruta=L2 | ?parada=P03 · planificador.html?origen=P01&destino=P08
rutas.html?ruta=L1 | ?q=toledo · horario.html?ruta=L2 | ?parada=P03
favoritos.html?tab=paradas · reportes.html?ruta=L2

## Login de pasajeros (Login/login.html)
- Todas las vistas redirigen a ../Login/login.html si no hay sesión (y regresan a la vista pedida con ?next=).
- Cuenta demo: pasajero@movilidad.mx / Pasajero123 (solo en modo simulado).
- Google: pega tu ID de cliente OAuth en GOOGLE_CLIENT_ID (Login/login.js) y sirve el proyecto por http(s)
  (no funciona desde file://). Verifica el token en backend/api/auth/google.php.
- Endpoints: POST backend/api/auth/login.php · registro.php · google.php · recuperar.php
  Respuesta esperada: { "usuario": { "id", "nombre", "email", "proveedor", "foto" } } o { "mensaje" } con código 4xx.
- El cifrado/validación real de contraseñas va en PHP (password_hash / password_verify); el SHA-256 local es solo para la maqueta.
