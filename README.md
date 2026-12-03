# Movilidad Urbana · Módulo Pasajero

**Movilidad Urbana** es una aplicación web desarrollada como proyecto integrador de **Metodologías Ágiles de Desarrollo de Software**, enfocada en mejorar la experiencia de los usuarios del transporte público en **Los Mochis, Sinaloa**.

## Problemática y objetivo

- **Problema:** Los pasajeros del transporte público urbano suelen carecer de información centralizada y accesible sobre los recorridos exactos de las líneas, paradas cercanas, frecuencias por horario y opciones de transbordo, lo que genera tiempos de espera innecesarios e incertidumbre en sus traslados diarios.
- **Usuario principal:** Pasajeros habituales y ocasionales del transporte público urbano en Los Mochis.
- **Objetivo:** Brindar una herramienta web intuitiva y responsiva que permita consultar rutas, visualizar paradas y unidades en el mapa, planificar viajes entre distintos puntos de la ciudad y reportar incidencias del servicio.

## Alcance funcional del módulo

El módulo **Pasajero** cubre las siguientes funcionalidades clave:

- **Acceso y gestión de sesión:** Inicio de sesión con correo electrónico o cuenta de Google, registro de nuevos pasajeros y recuperación de contraseña.
- **Panel de inicio:** Vista rápida de próximos arribos según la ubicación del usuario, buscador general y estado operativo de las líneas en tiempo real.
- **Mapa interactivo:** Visualización geográfica de rutas, paradas cercanas y seguimiento de unidades sobre el mapa de la ciudad.
- **Planificador de rutas:** Cálculo de trayectos desde un origen hasta un destino, contemplando caminatas iniciales, rutas directas y combinaciones con transbordo.
- **Catálogo de rutas y horarios:** Consulta detallada de todas las líneas disponibles, sus paradas por sentido, primer y último camión, y frecuencias por turno (mañana, tarde y noche).
- **Favoritos:** Guardado personalizado de líneas y paradas frecuentes para acceso inmediato.
- **Reportes ciudadanos:** Canal para que los pasajeros envíen incidencias sobre unidades, paradas o servicio, generando un folio de seguimiento.


## Enfoque metodológico

El proyecto se gestionó bajo un marco híbrido **Scrumban**:

- **Backlog del producto:** Definición de historias de usuario bajo criterios **INVEST**, priorizadas con **MoSCoW** y estimadas mediante **Planning Poker**.
- **Flujo de trabajo:** Tablero Kanban con límites **WIP**, políticas explícitas y criterios de terminado (**Definition of Done**) verificados por funcionalidad.
- **Entregas incrementales:** Desarrollo iterativo con seguimiento mediante métricas ágiles (*velocity*, *burndown* y *lead time*) y mejora continua en retrospectivas.


## Tecnologías empleadas

- **Frontend:** HTML5, CSS3 (diseño responsivo con modo claro/oscuro) y JavaScript (ES6+).
- **Mapas e iconografía:** Leaflet.js y Lucide Icons.
- **Arquitectura de datos:** Capa desacoplada preparada para consumo de servicios REST en PHP.

## Enlace Documentación Proyecto Movilidad Urbana
[Ver documento PDF](Pasajero/MetodoligaAgilesProyecto.pdf)

## Enlace video Proyecto Movilidad Urbana
- [Ver video de presentación (Google Drive)](https://drive.google.com/drive/folders/1FFWWpsqwU0ZAjFSUXcm5sywd45Kkhw-y?usp=sharing)
  

## Equipo de desarrollo

- Universidad Autónoma de Sinaloa
- Metodologías Ágiles de Desarrollo de Sotfware
- **Ciclo 2026–2027**

| Integrante | Rol |
| :--- | :--- |
| **Carolina**  | Scrum Master |
| **Naomi**     | Product Owner |
| **Carlos**    | Developer |
| **Jesús**     | Developer |
