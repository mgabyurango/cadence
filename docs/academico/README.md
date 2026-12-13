# Sistema académico v2 (P2)

Implementación de `prompt_maestro_confianza_v2.md` con el banco de `diagnostico_confianza_v2.json` (copiado en `apps/web/src/lib/academico/`). Todo es **propuesta del equipo**, no oferta ni reglas oficiales de la Secretaría: falta validarlo con el equipo EHS y un piloto.

## Qué funciona

| Flujo | Dónde | Estado |
|---|---|---|
| Fundamentos de la Confianza: 9 cursos (F-TEC-01 primero), talleres solo presenciales de 90 min, digitales con 80 %, evaluación integradora sin errores críticos, diploma único | `/servidor/diagnostico` (antes del diagnóstico) | Funciona. En la demo las aprobaciones se marcan como `simulado` |
| Diagnóstico de 50 preguntas (A01–A05, Q01–Q19, R01–R19, D01–D02, M01–M05), guarda avance, opciones en orden aleatorio estable, "No estoy seguro" y "No aplica" | `/servidor/diagnostico` | Funciona |
| Puntaje por familia K/R/C, prioridades P, motivación M y ruta de 12 UA con alternativas | `src/lib/academico/motor.ts` | Funciona, sin LLM, reproducible |
| Ruta Cultivando Confianza: objetivos, alternativas, experiencias inspiradoras, aceptar otra combinación si suma 12 UA | `/servidor/ruta` | Funciona |
| Diploma Cultivando: transaccional e idempotente, numerado, consume las UA para que no se reutilicen | `/servidor/ruta` | Funciona |
| Constelaciones Orientador, Conector y Resolutor; Puntos de Confianza en `core.evento_luces` | `/servidor/ruta` | Funciona |
| Catálogo EHS: crear curso con ID permanente, agente que propone clasificación, duplicados por nombre, cobertura por familia, publicar solo con objetivos, evaluación, fuentes y UA justificadas | `/secretaria/catalogo` | Funciona. El agente necesita el ai-service con llave de Claude |
| Capacidad de talleres (36 semanas, 50 cupos, 90 %) | `/secretaria/catalogo` | Cálculo con supuestos no validados |

## Archivos

| Archivo | Qué tiene |
|---|---|
| `apps/web/src/lib/academico/motor.ts` | Todas las reglas: puntaje, prioridades, motivación, ruta (programación dinámica), certificación, Fundamentos, constelaciones, capacidad |
| `apps/web/src/lib/academico/servidor.ts` | Lectura y escritura en la base, transacciones |
| `apps/web/src/lib/academico/catalogo.ts` | Cobertura, duplicados y requisitos para publicar |
| `apps/web/src/lib/academico/agente.ts` | Llama al agente y registra cada ejecución |
| `db/009_p2_academico.sql` | Esquema `academico` (separado de `core`) |
| `db/seed/003_academico.sql` | Generado con `node scripts/semilla-academico.mjs` desde el JSON |
| `services/ai` · `POST /agente/clasificar-curso` | Propuesta de clasificación con salida estructurada; descarta códigos y duplicados inventados |
| `apps/web/tests/unit/academico.test.ts`, `tests/integracion/academico.test.ts` | Los 3 perfiles ficticios y las pruebas de la §8 |

Para una base que ya existe: `psql -f db/009_p2_academico.sql` y `psql -f db/seed/003_academico.sql`. Docker los aplica solos en una base nueva.

## Inconsistencias con lo que ya estaba en el repositorio

Hay que decidirlas en equipo. No cambié nada de lo de P1 ni P3: las dos versiones conviven.

1. **Regla de certificación.** El reto, `docs/`, el tablero de P1, el indicador de recurrentes y `simular_piloto.py` usan la regla oficial: **3 sesiones en el año** (`core.certificacion`). La especificación v2 propone **Fundamentos (9 cursos + integradora) + Cultivando (12 UA)**. Mis diplomas van en `academico.diploma` y el tablero no los cuenta. Hay que decidir cuál muestra la demo.
2. **Momento del diagnóstico.** `docs/README.md` lo pone al inicio (PRE, 10 minutos, clasifica nuevo / con experiencia y arma 3 sesiones). La v2 lo pone **después de Fundamentos**, con 50 preguntas y sin niveles. Las tablas viejas `core.diagnostico_pregunta`, `core.diagnostico_resultado` y `core.ruta_item` quedan sin uso.
3. **Taxonomía.** `core.habilidad` tiene 15 habilidades y Lucero (P3) usa esas 15 en su prompt. La v2 usa 19 familias con código. Los casos de Lucero no quedan ligados a las familias.
4. **Puntos.** `docs/DATOS.md` §5 llama "Luces" a los puntos y da otros valores (asistir 100, caso publicado 150, compicuidador 30). La v2 dice "Puntos de Confianza" (caso comunitario 100, learning pal 25). Uso la tabla `core.evento_luces` existente con los valores v2 solo para lo nuevo; el caso publicado de P3 sigue dando 150.
5. **Nombres.** Compicuidador / learning pal; Miércoles de Servicio / Miércoles de Confianza.
6. **Calificación ciudadana → familias.** La v2 propone 7 correspondencias (orientación, canales, escucha…), pero el QR solo pregunta trato, claridad y tiempo. Mapeé provisionalmente claridad → TEC-04 y trato → SOC-05 (`MAPEO_CIUDADANO`).
7. **Rol "Atención directa" (A02)** no tiene fila en `role_mapping`: todas sus familias quedan transversales (30).
8. **Talleres solo presenciales.** La v2 elimina la opción virtual de los talleres de Fundamentos, pero hoy la mayoría se entrena virtual (Miércoles de Servicio, ~400 personas; 82,8 % virtual sincrónico en 2024). Afecta capacidad (1.620 estimados con 50 cupos semanales) y equidad para territorio.

## Pendiente

- **Trazabilidad con documentos institucionales:** desde aquí no se pudo descargar el Excel del Diagnóstico 2026 ni el informe 2025 (Google Drive bloqueado). Las referencias CI/TC/AC de cada pregunta se copiaron del JSON con `verificado: false`. Falta importar las 4 hojas (CI, TC, AC, ME) y la matriz de correspondencias.
- Agenda de sesiones, reservas, lista de espera, registro de rúbrica y Entrenamientos a la Medida.
- Edición versionada de cursos (hoy: crear y publicar), registro de ceremonia y pin (las columnas existen).
- Preferencias de modalidad (D02) para ordenar alternativas: se guardan, no se usan aún.
- Otras funciones del agente: buscar evidencia, proponer cronogramas, registro de speakers, borradores de rúbricas.
- Reevaluación cada 6 meses y regla de transición para certificados históricos.
- El agente no se probó contra Claude real (sin llave en este entorno); sí con pruebas automáticas que simulan su respuesta.
