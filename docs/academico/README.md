# Sistema académico v2 (P2)

Implementación de `prompt_maestro_confianza_v2.md` con el banco de `diagnostico_confianza_v2.json` (copiado en `apps/web/src/lib/academico/`). Todo es **propuesta del equipo**, no oferta ni reglas oficiales de la Secretaría: falta validarlo con el equipo EHS y un piloto. La matriz de necesidades y la verificación de las preguntas se hicieron contra los documentos institucionales (ver abajo).

## Qué funciona

| Flujo | Dónde | Estado |
|---|---|---|
| Fundamentos de la Confianza: 9 cursos (F-TEC-01 primero), talleres solo presenciales de 90 min, digitales con 80 %, evaluación integradora con 80 % (las opciones graves no bloquean), diploma único | `/servidor/diagnostico` (antes del diagnóstico) | Funciona. En la demo las aprobaciones se marcan como `simulado` |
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

## Decisiones del equipo (13 dic 2026)

| Tema | Decisión |
|---|---|
| Certificación | Se usan las reglas v2 (Fundamentos + Cultivando de 12 UA) en toda la plataforma: cada diploma queda en `core.certificacion` (db/012), y el tablero, los indicadores, los informes y el boletín los cuentan. El avance se mide con `academico.nivel(año)` (0 sin iniciar, 1 en curso, 2 a un paso, 3 cumple) en lugar de sesiones. Los certificados de 2025 (3 sesiones) se conservan |
| Diagnóstico | Va después de Fundamentos, con 50 preguntas y sin duración fija |
| Puntos | Se llaman **Luces** en toda la plataforma |
| Calificación ciudadana | claridad → TEC-04 y trato → SOC-05 (`MAPEO_CIUDADANO`) |
| Talleres de Fundamentos | Solo presenciales; el equipo ya lo está teniendo en cuenta |
| Familias | Las 19 del JSON, también en el catálogo de habilidades y en Lucero |

## Trazabilidad con los documentos institucionales

Revisada contra el Excel *Diagnóstico y cronograma de Entrenamiento 2026* (4 hojas), el Manual de Servicio v3 cap. II y III (nov 2025), el Informe de Necesidades 2025 y el Plan Anual 2026.

- **Numeración:** «CI 4» es la fila 4 de Excel de la hoja *Consolidado de insumos* (lo mismo para TC y AC).
- **Correspondencias de la especificación §3:** todas coinciden con el tema de su fila.
- **Referencias de las 19 preguntas:** 44 coherentes y 5 parciales. Q06 citaba AC 6 (*Equipamiento urbano - POT*, Hábitat), que no tenía relación: se corrigió a TC 7 en la copia del JSON del repo.
- **Respuestas correctas:** 13 de 19 tienen respaldo directo en el Manual v3 (por ejemplo Q12 ↔ III 2.5 crisis emocional, Q15 ↔ III 2.2 caída de canales, Q13 ↔ III 1.10 discapacidad). Las otras 6 (Q05, Q06, Q16, Q17, Q18, Q19) no tienen un protocolo específico en los capítulos II y III.
- **Filas sin familia:** 3 filas del Consolidado quedan *pendientes*: 14 (actualización del Manual en la Red CADE), 17 y 18 (curso virtual y protocolos a grupos poblacionales). No se fuerzan.
- Detalle por pregunta: `apps/web/src/lib/academico/trazabilidad.ts`. Detalle por fila: `db/seed/004_insumo_familia.sql`. En pantalla: `/secretaria/catalogo/matriz`.

Para la demo, después de `etl/simular_piloto.py` corre `etl/simular_academico.py`: traduce lo simulado a las reglas v2 (certificado 2026 → diploma Fundamentos; 1 sesión → en curso; 2 o más → a un paso).

Para cargar el Excel: guardarlo en `data/raw/diagnostico_2026.xlsx` (no se sube al repo: trae nombres del equipo) y correr `python etl/cargar_insumos_ehs.py`.

## Lo que sigue distinto del resto del repositorio

1. **Recurrencia el mismo año:** `core.certificacion` guarda un registro por persona y año, así que quien recibe Fundamentos y Cultivando en el mismo año cuenta como recurrente solo al año siguiente.
2. **Habilidades viejas:** las 15 de `core.habilidad` siguen ahí para no romper casos publicados.
3. **Valores de Luces:** `docs/DATOS.md` §5 y el caso publicado de P3 (150) no coinciden con los valores v2 (caso comunitario 100).
4. **Rol "Atención directa" (A02)** no tiene fila en `role_mapping`: todas sus familias quedan transversales (30).

## Pendiente

- Agenda de sesiones, reservas, lista de espera, registro de rúbrica y Entrenamientos a la Medida.
- Edición versionada de cursos (hoy: crear y publicar), registro de ceremonia y pin (las columnas existen).
- Preferencias de modalidad (D02) para ordenar alternativas: se guardan, no se usan aún.
- Otras funciones del agente: buscar evidencia, proponer cronogramas, registro de speakers, borradores de rúbricas.
- Reevaluación cada 6 meses y regla de transición para certificados históricos.
- Validación del equipo EHS de las correspondencias (`validado_ehs`).
- El agente no se probó contra Claude real (sin llave en este entorno); sí con pruebas automáticas que simulan su respuesta.

## Instalar en Railway sin terminal

Si la base publicada no tiene todavía el sistema académico, la app no se cae: el tablero usa la regla anterior (sesiones) y las pantallas de diagnóstico, ruta y catálogo muestran un aviso de Lucero.

Para instalarlo, quien tenga acceso al proyecto en Railway:

1. Abre el servicio **Postgres** → pestaña **Database** → **Data** → **Query** (si no aparece, activa «Raw SQL Query Tab» en railway.com/account/feature-flags).
2. Copia todo el contenido de `scripts/railway/p2_instalar_todo.sql`, pégalo y córrelo. Al final muestra cuántas personas van en curso, a un paso y cumplen.
3. Se puede correr de nuevo sin duplicar nada. No hay que reiniciar la app.

El archivo se arma con `scripts/railway/armar-p2.sh` (vuelve a correrlo si cambias alguna migración de P2). `scripts/preparar-base.sh` ya incluye todo esto para las bases nuevas.
