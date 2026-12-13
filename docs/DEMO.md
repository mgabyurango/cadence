# Demo del hackathon (12 y 13 de diciembre de 2026)

## Qué construimos y qué queda documentado

Con poco tiempo, priorizamos lo que el jurado tiene que **ver funcionando**: el ciclo del reto completo (se entrena → ve su trayectoria → recibe recomendaciones → practica → se compara → la Secretaría mide), con datos reales.

| Prioridad | Pieza | Estado en la demo |
|---|---|---|
| P0 | Fundamentos de la Confianza → diagnóstico de 50 preguntas → ruta Cultivando Confianza de 12 UA → diploma | Funcional (ver academico/README.md) |
| P0 | Liga Estela: 10 casos sembrados con razones reales de "no resuelto" de las encuestas (anonimizadas), con explicación citando el Manual v3 | Funcional |
| P0 | Lucero chatbot: el servidor cuenta un caso y sale un caso estructurado, listo para aprobar | Funcional (Claude, salida estructurada) |
| P0 | QR ciudadano: calificación de 20 segundos, con texto o voz | Funcional |
| P0 | Dashboard Secretaría General: línea base real por entidad y canal (13.000+ respuestas), ranking, los 4 indicadores | Funcional con datos reales + datos simulados del piloto, **marcados como simulados** |
| P1 | Perfil del servidor: trayectoria, Luces, racha, calificaciones privadas | Funcional |
| P1 | Borrador de newsletter con IA | Funcional |
| P2 | Extensión de navegador con Lucero (pausas) | Maqueta |
| P2 | WhatsApp, Teams, Moodle, Bookings | Documentado (ARQUITECTURA §3), con capturas de cómo se vería |
| P2 | Kubernetes / Azure | Documentado; la demo corre con `docker compose` |

Stack de la demo: Next.js + TypeScript, PostgreSQL (con el esquema de DATOS.md), FastAPI + SDK de Anthropic para Lucero, scripts de carga de los xlsx.

### Aviso sobre la plantilla de Croma

La plantilla `croma-clickhouse` del hackathon usa **ClickHouse**, que no está en la lista de bases de datos que acepta la Secretaría (PostgreSQL o MongoDB). Recomendamos reutilizar de la plantilla el cliente de Croma, la estructura del tablero y los componentes shadcn/ui, pero **guardar en PostgreSQL**. El volumen (decenas de miles de filas) no necesita un motor analítico aparte.

## Guion del video (90 segundos)

| Tiempo | Imagen | Voz |
|---|---|---|
| 0–10 s | Cifras: 6 personas, 120 sesiones, 1.500 certificados | "Seis personas sostienen el entrenamiento de miles de servidores. ¿Qué pasa entre una sesión y otra?" |
| 10–25 s | Daniela, SuperCADE Américas, 7:50 a. m. Lucero en WhatsApp: caso del día | "Daniela practica 3 minutos antes de abrir el módulo, con un caso real de su entidad." |
| 25–40 s | Atiende a un ciudadano sordo; después le cuenta el caso a Lucero, que le hace dos preguntas y lo convierte en lección | "Lo difícil de hoy es el caso de práctica de mañana para otros 400 compañeros." |
| 40–50 s | El ciudadano escanea el QR de su escarapela y deja una nota de voz | "La ciudadanía la califica a ella, no solo al punto." |
| 50–60 s | Perfil de Daniela: "3 ciudadanos destacaron tu claridad", racha de 12 días, sube a liga Oro con su compicuidador | "Reconocemos lo que hace bien, no solo lo que debe mejorar." |
| 60–80 s | Dashboard de la Secretaría: los 4 indicadores, ranking de entidades, −20 % de calificaciones bajas en puntos piloto vs. control | "El lunes, la Secretaría ve si el entrenamiento cambió la atención, y dónde." |
| 80–90 s | Logo de Estela + Lucero | "Estela: Cuidadores de la Confianza, todos los días." |

## Publicación (LinkedIn / X)

> En el #GovTechHackathon2026 diseñamos **Estela** para el reto Cuidadores de la Confianza de la @Secretaría General de Bogotá: práctica diaria con casos reales, una mascota-coach (Lucero ⭐), compicuidadores y un QR para que la ciudadanía califique a cada servidor. La Secretaría mide si el entrenamiento cambia la atención, sin depender de que el equipo esté en cada sesión. 🎥 [video] 💻 [repo]
