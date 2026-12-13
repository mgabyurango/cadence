# Reparto del hackathon · 3 personas

Objetivo de la demo: mostrar el ciclo completo del reto (se entrena → ve su trayectoria → recibe recomendaciones → practica → se compara → la Secretaría mide) con datos reales. Detalle en [`docs/DEMO.md`](docs/DEMO.md).

## Lo que ya está listo (base común)

| Pieza | Estado |
|---|---|
| `db/001_schema.sql`, `003_analytics.sql` | Esquema completo (37 tablas en `core`, vistas en `analytics`), probado en PostgreSQL |
| `db/seed/001_catalogos.sql` | 15 habilidades, 17 cursos del Plan 2026, 10 preguntas de diagnóstico, 3 casos publicados |
| `etl/cargar_encuestas.py` | Carga 12.977 respuestas ciudadanas reales (presencial, telefónico, virtual). Se puede repetir sin duplicar |
| `etl/simular_piloto.py` | ✅ Datos **simulados** marcados: 8.713 personas en 55 entidades, sesiones 2025–2026, asistencias, certificaciones, feedback, recordación, actividad y QR en 5 entidades piloto. Daniela queda con 2 sesiones en 2026 y certificada en 2025. `--borrar` limpia todo lo simulado |
| `/secretaria` | ✅ Tablero interactivo con paleta Bogotá (`components/tablero/`): filtros combinables de persona (sector, entidad, canal, vinculación, experiencia) y de sesión (modalidad, ciclo, temática, meses), clic en gráficos para filtrar, filtros en la URL para compartir la vista, pestañas Resumen / Entidades / Formación / Ciudadanía, "Ver tabla" en cada gráfico. Los datos llegan compactos (`lib/tablero-datos.ts`) y se agregan en el navegador |
| `/secretaria/personas` y `/secretaria/personas/[id]` | ✅ Seguimiento: a un paso, listos sin emitir, 1 sesión, certificados; trayectoria de cada persona |
| `/entidad/[id]` | ✅ Vista de entidad (el enlace solo ve la suya): a quién invitar, listos, asistencias, QR agregado n ≥ 5 |
| `/entidad/[id]` → ✨ Informe y `/secretaria/informes` | ✅ Informe motivador por entidad redactado por IA (logros, oportunidades, próximo paso), envío individual o masivo a enlaces (Graph o en cola), copiar / WhatsApp / descargar |
| `/servidor/perfil` | ✅ Trayectoria propia ("Tienes 2 acciones completas y te falta 1"); falta lo de Persona 2 |
| `services/ai` | Lucero relato → caso (probado con Claude: pregunta, luego arma el caso con 3 opciones y referencia al Manual), resumen de calificación, análisis de feedback, newsletter |
| `apps/web` | Next.js con `/secretaria` (línea base real), `/servidor/practica` (casos de la base) y páginas vacías con su lista de pendientes |

## Reglas de trabajo

- **Una rama por persona**: `p1-datos`, `p2-servidor`, `p3-lucero`. PR a `main` pequeños y seguido (mínimo cada 3 horas) para no chocar al final.
- **Dueña del esquema: Persona 1.** Si alguien necesita una columna o tabla nueva, la pide y P1 la agrega en `db/` (así no hay dos migraciones en conflicto). Cambios al esquema: archivo nuevo `db/004_….sql`, no editar los anteriores.
- **Datos simulados siempre marcados**: personas con correo `@demo.confia`; en tablas con columna `fuente` u `origen`, el valor `'simulado'`. En pantalla, una etiqueta "datos simulados del piloto". El jurado valora que no inventemos datos reales.
- **Nada de datos personales en el repo**: `data/raw/` está en `.gitignore`.
- Antes de cada PR: `cd apps/web && npx tsc --noEmit && npm run lint`.

---

## Persona 1 · Datos, métricas y tableros

**Responde a:** Impacto público (30 %) y Solución técnica (25 %). Es lo que "ve la Secretaría General para medir el cambio".

| # | Tarea | Archivos | Listo cuando… | Prioridad |
|---|---|---|---|---|
| 1.1 | ✅ **Unificar entidades**: las encuestas traen variantes escritas a mano ("Hacienda", "Secretaria de hacienda", "Secretaría Distrital de Hacienda - SDH"). Hoy salen 61 "entidades" y hay duplicados. Crear `db/seed/002_entidades.sql` que fusione alias en `core.entidad_alias`. Hecho: 61 → 55 (54 activas; ENEL queda inactiva por no ser del Distrito), sectores "No aplica" corregidos, siglas; el ETL lo corre al final y agrupa nombres que solo cambian en tildes | `db/seed/`, `etl/` | `SELECT count(*) FROM core.entidad` da el número real de entidades y la línea base no repite entidades | P0 |
| 1.2 | ✅ **Simular el piloto** (`etl/simular_piloto.py`): ~800 personas en 5 entidades, vinculaciones, sesiones 2025–2026 con asistencias, certificaciones (algunas recurrentes), calificaciones QR antes/después con efecto realista (−20 % en notas 1–3 en puntos piloto), actividad mensual, recordación a 3 meses | `etl/` | Los 4 indicadores devuelven números creíbles y no vacíos | P0 |
| 1.3 | ✅ **Vista de los 4 indicadores** (`analytics.v_indicadores`) con el SQL de `docs/METRICAS.md` §1. Hecho en `db/007_indicadores.sql` (004 ya estaba tomado): 7 filas (los 4 del reto, la satisfacción partida en promedio / trato 1–3 / no resuelto, y casos publicados), con fuente real o simulada. En `/secretaria` → pestaña "Metas e indicadores" hay una tabla meta vs. real | `db/007_indicadores.sql`, `components/tablero/metas.tsx` | Una fila por indicador: valor, línea base, meta | P0 |
| 1.4 | ✅ **`/secretaria` completo** (piloto vs. control con diferencias en diferencias e IC 95 %, tendencia mensual de cada meta, «Lo que dice la ciudadanía» con las razones reales de no resuelto): tarjetas de los 4 indicadores, ranking de entidades (% certificado y trato), línea base real (ya existe), gráfica antes/después piloto vs. control | `apps/web/src/app/secretaria/` | Se puede mostrar en el video en 20 segundos | P0 |
| 1.5 | ✅ **`/entidad/[id]`** (más: encuestas reales de la entidad vs. Distrito y razones de no resuelto): % de la planta certificado vs. meta del 10 %, calificación agregada (n ≥ 5), posición frente a otras | `apps/web/src/app/entidad/` | Funciona para cualquier entidad del piloto | P1 |
| 1.6 | ✅ **Croma / SIGEP** (corrido el 12 dic: 54/54 entidades con código SIGEP y NIT; el directorio de personas de Croma está incompleto —2 personas en la SG, 0 en Hacienda— así que los conteos no se usan y la planta sale de la nómina del enlace; ver README): script que trae entidades de Bogotá y solo el conteo de servidores y contratistas (`etl/cargar_sigep.py`). Llave en `.env` como `CROMA_API_KEY`. Máximo 100 llamadas al día | `etl/` | `core.entidad.planta_sigep_*` llenos para las entidades del piloto | P1 |
| 1.7 | ✅ Sección "Lo que dicen los servidores" (pestaña Formación; comentarios simulados del piloto, análisis guardado en `core.analisis_feedback`) en `/secretaria` usando `POST /feedback-sesion/analisis` del ai-service (lo expone P3) | `apps/web/src/app/secretaria/` | Muestra temas + acciones para una sesión de ejemplo | P2 |

## Persona 2 · Experiencia del servidor y del ciudadano

**Responde a:** Innovación (20 %) y Viabilidad (15 %). Es "el día de un servidor usando la solución".

| # | Tarea | Archivos | Listo cuando… | Prioridad |
|---|---|---|---|---|
| 2.1 | **Diagnóstico** (`/servidor/diagnostico`): 3 bloques desde `core.diagnostico_pregunta`, puntaje por habilidad y eje, segmento nuevo / con experiencia, guarda `core.diagnostico_resultado` | `apps/web/src/app/servidor/diagnostico/`, `src/app/api/diagnostico/` | Al terminar se ve la ruta | P0 |
| 2.2 | **Ruta recomendada**: nuevo → 3 cursos de ciclo 1 en sus ejes más bajos; con experiencia → cursos de ciclo 2–3 que no ha tomado. Guarda `core.ruta_item` con `motivo`. Pantalla final con enlace a WhatsApp y compicuidador | mismo | La ruta cambia según las respuestas | P0 |
| 2.3 | **Liga Estela**: guardar `core.practica_intento`, sumar `core.evento_luces` (reglas en `docs/DATOS.md` §5), racha, tabla de la liga semanal | `apps/web/src/app/servidor/practica/`, `src/app/api/practica/` | Responder un caso sube las Luces y la racha | P0 |
| 2.4 | **QR ciudadano** (`/c/[token]`): formulario de 20 segundos con las mismas preguntas de las encuestas actuales, guarda `core.calificacion_ciudadana`. Campo de comentario listo para que P3 conecte la voz | `apps/web/src/app/c/` | Desde el celular se califica en menos de 30 segundos | P0 |
| 2.5 | **Mi perfil**: trayectoria, certificación, Luces, racha, liga, compicuidador y "lo que dicen los ciudadanos de ti" (privado) | `apps/web/src/app/servidor/perfil/` | Muestra a "Daniela" del guion con datos del piloto (pídeselos a P1) | P1 |
| 2.6 | **Diseño móvil y marca**: paleta, Lucero en la navegación, navegación inferior tipo app | `apps/web/src/components/`, `globals.css` | Se ve bien en un celular | P1 |
| 2.7 | Catálogo de sesiones e inscripción en un clic (`core.sesion`, `core.inscripcion`) | `apps/web/src/app/servidor/sesiones/` | Inscribirse aparece en la trayectoria | P2 |

Mientras P1 termina la simulación (1.2), usa una persona de prueba propia con correo `@demo.confia`.

## Persona 3 · Lucero (IA), contenido y pitch

**Responde a:** Innovación (20 %) y Pitch (10 %). Es la parte "wow" de la demo y la dueña del video.

| # | Tarea | Archivos | Listo cuando… | Prioridad |
|---|---|---|---|---|
| 3.1 | ✅ backend · 🎨 falta diseño — **Chat con Lucero** (`/servidor/lucero`): conversación contra `POST /api/lucero/caso` (ya existe el proxy). Cuando `listo = true`, vista previa del caso y guardado en `core.caso` + `core.caso_opcion` con estado `en_revision` | `apps/web/src/app/servidor/lucero/`, `src/app/api/casos/` | El caso de la demo (adulto mayor y el predial) sale de punta a punta | P0 |
| 3.2 | ✅ backend · 🎨 falta diseño — **Aprobación de casos** (`/secretaria/casos`): lista `en_revision` → publicar (+150 Luces al autor, `core.evento_luces`) | `apps/web/src/app/secretaria/casos/` | Un caso aprobado aparece en la Liga Estela | P0 |
| 3.3 | ✅ (15 casos de 15 entidades en revisión; falta que la Secretaría los revise y publique en `/secretaria/casos`) **Sembrar casos reales**: script que toma razones de "no resuelto" y observaciones de `staging.encuesta_canal_respuesta`, las pasa por el ai-service y deja 10–15 casos `en_revision` (revisar a mano antes de publicar; nada con nombres ni números de radicado) | `etl/sembrar_casos.py` | ≥ 10 casos publicados de entidades distintas | P0 |
| 3.4 | **Voz en el QR ciudadano**: grabar y transcribir (para la demo: Web Speech API del navegador; en producción: Azure AI Speech, ya documentado) → `POST /calificacion/resumen` → guardar `ia_resumen` | `apps/web/src/app/c/` (con P2), `services/ai/` | Una nota de voz queda como resumen en el perfil del servidor | P1 |
| 3.5 | ✅ **Newsletter** (hecho como **Boletín** en `/secretaria/boletin`: próximas sesiones con enlace de Bookings, reconocimientos a entidades, a quienes comparten casos y a compis; la Secretaría quita a quien no quiera aparecer y lo envía por correo a los enlaces + texto de WhatsApp): botón en `/secretaria` que arma el borrador de la semana desde las vistas de P1 (`POST /newsletter/borrador`) con vista previa del texto de WhatsApp | `apps/web/src/app/secretaria/boletin/` | Se genera en el video | P1 |
| 3.6 | **Pitch**: guion (`docs/DEMO.md`), dibujo de Lucero, take-home flyer y una flashcard de muestra (PDF o imagen), grabación del video de 90 s, post de LinkedIn | `docs/pitch/` | Video listo antes de la entrega | P0 desde la mitad del tiempo |
| 3.7 | ✅ (extensión real, no maqueta, con las expresiones oficiales de Lucero) Pausas de Lucero: maqueta de la extensión de navegador (una imagen o un popup HTML simple) | `apps/extension/` | Aparece 5 segundos en el video | P2 |

---

### API de casos (lista para el diseño)

| Endpoint | Body | Respuesta |
|---|---|---|
| `POST /api/lucero/caso` | `{ mensajes: [{ rol: "servidor" \| "lucero", texto }] }` (máx. 12, el último del servidor) | `{ listo, respuesta_a_servidor, caso, caso_id? }`. Con `listo = true` el caso ya quedó guardado `en_revision` |
| `GET /api/casos?estado=en_revision` | — | Lista con opciones, habilidades, autor y alerta de datos personales |
| `POST /api/casos/:id/revision` | `{ decision: "publicar" \| "rechazar", motivo?, confirma_sin_datos_personales? }` | `{ ok, estado, luces_otorgadas }`. 409 si ya fue revisado; 422 si hay datos personales sin confirmar |

Tipos en `apps/web/src/lib/lucero.ts`. Todas las APIs exigen sesión: `POST /api/lucero/caso` solo para funcionarios y `/api/casos` solo para la Secretaría (401 sin sesión, 403 con otro perfil). En páginas usa `requerirUsuario(ROLES.x)` y en APIs `usuarioApi(ROLES.x)` (`src/lib/auth.ts`). Perfiles y menú en `src/lib/roles.ts`.

## Puntos de integración

| Quién necesita | De quién | Qué | Cuándo |
|---|---|---|---|
| P2 (perfil) | P1 | Persona "Daniela" con historia completa en la simulación | Después de 1.2 |
| P1 (newsletter, feedback) | P3 | Endpoints del ai-service estables | Ya existen; avisar si cambian los esquemas |
| P3 (voz en QR) | P2 | Formulario `/c/[token]` con campo de comentario | Después de 2.4 |
| P3 (video) | P1 y P2 | Pantallas finales | Congelar funcionalidades 3 horas antes de la entrega |

## Cronograma sugerido (ajústenlo a la hora de entrega)

| Momento | Meta |
|---|---|
| Inicio | Las 3 corren el proyecto en local (README) y crean su rama |
| +3 h | Todos los P0 a medio camino; primer merge a `main` |
| +8 h | P0 terminados e integrados; recorrido completo de la demo funciona |
| +12 h | P1 de cada persona; P3 empieza a grabar |
| Entrega − 3 h | **Congelamiento**: solo arreglos. Grabación final del video |
| Entrega − 1 h | Video, post y repo publicados |
