# Cadence · Confía

**Confía** acompaña a los *Cuidadores de la Confianza* (servidores y colaboradores que atienden a la ciudadanía en Bogotá) antes, durante y después de sus sesiones de entrenamiento: diagnóstico y ruta, práctica diaria con casos reales (Liga Confía), Lucero (mascota y coach con IA), QR de calificación ciudadana por servidor y un tablero para que la Secretaría General mida si el entrenamiento cambia la atención.

GovTech Hackathon 2026 · reto *Cuidadores de la Confianza* · Secretaría General de la Alcaldía Mayor de Bogotá.

## Prueba la demo

**https://confia-web-xi.vercel.app/login**

| Para ver… | Usuario | Contraseña |
|---|---|---|
| Funcionaria que **empieza** la ruta | `daniela` | `daniela` |
| Funcionario **avanzado** | `camilo` | `camilo` |
| Secretaría General | `secretaria` | `secretaria` |
| Enlace de entidad (Hacienda) | `enlace` | `enlace` |

Los datos de la demo (avances, sesiones, calificaciones y comentarios) son **simulados**; las encuestas de satisfacción son las reales.

- Propuesta, arquitectura, modelo de datos y métricas: [`docs/`](docs/README.md)
- Reparto del trabajo del hackathon: [`TAREAS.md`](TAREAS.md)

## Estructura

```
apps/web/          Next.js + TypeScript: app del servidor, QR ciudadano, vistas de entidad y Secretaría
apps/extension/    Extensión de Chrome y Edge: pausas de Lucero (sin conexión a la plataforma)
services/ai/       FastAPI + Claude: Lucero (relato → caso), resumen de calificaciones, feedback de sesiones, newsletter
db/                Esquema PostgreSQL (core, staging, analytics) y semillas
etl/               Cargas: encuestas ciudadanas reales (xlsx) → staging
scripts/           Descarga de insumos públicos del reto
docs/              Documentación de la propuesta
```

## Correr en local

### Todo con Docker (lo más fácil, sirve para la demo)

Requisitos: Docker y los datos del reto.

```bash
./scripts/descargar_insumos.sh            # encuestas a data/raw (no se suben al repo)
echo "ANTHROPIC_API_KEY=..." >> .env      # opcional: sin ella no hay IA ni casos sembrados
docker compose up --build
# → http://localhost:3000  (usuarios y claves de demo más abajo)
```

La primera vez, el servicio `preparar` llena la base con migraciones, encuestas, usuarios de demo, la simulación del piloto y del sistema académico, y casos sembrados con IA. Tarda unos minutos. Las siguientes veces ve que la base ya está lista y la web arranca de una. Para empezar de cero: `docker compose down -v`.

### Para desarrollar (web e IA por fuera de Docker)

Requisitos: Docker, Node 22+, Python 3.12+.

```bash
cp .env.example .env                      # pon tu ANTHROPIC_API_KEY (o usa `ant auth login`)
./scripts/descargar_insumos.sh

# 1. Base de datos lista (migraciones, encuestas, usuarios, simulación) — solo hace algo la primera vez
docker compose up -d db preparar

# 2. Servicio de IA (en otra terminal)
python3 -m venv .venv && .venv/bin/pip install -r services/ai/requirements.txt
cd services/ai && ../../.venv/bin/uvicorn app.main:app --reload --port 8000

# 3. Web (en otra terminal)
cd apps/web && cp .env.example .env.local && npm install && npm run dev
# → http://localhost:3000
```

Si quieres correr la carga a mano (sin el servicio `preparar`): `scripts/preparar-base.sh "postgresql://confia:confia@localhost:5432/confia"`, con `.venv` y `etl/requirements.txt` instalados (`PYTHON=.venv/bin/python`).

**Migraciones nuevas** en una base que ya existía: aplícalas a mano (son seguras de repetir):

```bash
docker compose exec -T db psql -U confia -d confia < db/004_casos_lucero.sql
```

Sin Docker: cualquier PostgreSQL 15+ sirve. Aplica `db/001_schema.sql`, `db/003_analytics.sql` y `db/seed/001_catalogos.sql` (`002_vector.sql` es opcional y requiere pgvector).

## Prototipo en línea (Vercel)

**https://confia-web-xi.vercel.app/login** · usuarios de demo con la clave igual al usuario: `daniela`, `camilo`, `secretaria`, `enlace` (solo para la demo de la hackathon).

Equipo **cadence** en Vercel, tres piezas:

| Pieza | Proyecto | Variables |
|---|---|---|
| Web (`apps/web`) | `confia-web` → confia-web-xi.vercel.app | `DATABASE_URL` (la pone Neon), `AI_SERVICE_URL=https://confia-ai.vercel.app`, `AI_TOKEN`, `APP_URL`, `WHATSAPP_COMUNIDAD_URL` (enlace del grupo de la comunidad) |
| IA (`services/ai`) | `confia-ai` → confia-ai.vercel.app | `ANTHROPIC_API_KEY`, `AI_TOKEN` (el mismo de la web: sin él la IA responde 401) |
| Base | Neon `confia-db` (marketplace de Vercel) | — |

Desplegar: `vercel deploy --prod` dentro de `apps/web` o de `services/ai` (ya están enlazados con `vercel link`). Las direcciones `*.vercel.app` son de todo Vercel: confirma la tuya con `vercel inspect`.

La base se prepara una vez desde tu computador con la URL sin pooler (`DATABASE_URL_UNPOOLED`, de `vercel env pull`):

```bash
CLAVE_DANIELA=daniela CLAVE_CAMILO=camilo CLAVE_SECRETARIA=secretaria CLAVE_ENLACE=enlace \
PYTHON=.venv/bin/python scripts/preparar-base.sh "postgresql://…"
```

Sin `CLAVE_*` se generan claves nuevas (se muestran una sola vez).

## Tests

```bash
cd apps/web && npm test          # Vitest: unitarios + integración contra la base local
cd services/ai && pip install -r requirements-dev.txt && python -m pytest -q   # ai-service, sin llamar al modelo
cd apps/extension && npm test   # lógica de las pausas de Lucero (node --test, sin dependencias)
```

- `apps/web/tests/unit/`: formato de números y fechas, diagnóstico de entidades, informes (validación y errores del ai-service) y una regla anti-hidratación: ningún componente de cliente puede usar `toLocaleString` (Node y el navegador formatean distinto y React se rompe). Usa `src/lib/formato.ts`.
- `apps/web/tests/integracion/`: corre todas las consultas de los tableros y calcula los hechos del informe para **todas** las entidades. Si no hay base con datos, se saltan solos.
- `services/ai/tests/`: endpoints con el modelo reemplazado por un doble (informe, reglas de Lucero, reintento, rechazo).
- GitHub Actions (`.github/workflows/tests.yml`) corre `tsc`, lint y los tests en cada PR.

## Usuarios y acceso

No hay registro abierto: el equipo crea los usuarios. Hay dos perfiles principales:

| Perfil | Rol en la base | Ve |
|---|---|---|
| **Funcionario** | `servidor` | Diagnóstico, Liga Confía, Cuéntale a Lucero, Mi perfil |
| **Secretaría General** | `equipo_central` | Secretaría General, Casos por revisar (con aviso de casos nuevos), Vista entidad |

También existen `enlace_entidad` (solo Vista entidad) y `admin`. El QR ciudadano (`/c/...`) es público y no aparece en ningún menú.

### Usuarios de demo (públicos)

Para el hackathon todas usamos los mismos usuarios de prueba. Créalos en tu base con:

```bash
cd apps/web && npm run usuarios:demo     # después de cargar las encuestas (usa sus entidades)
```

| Perfil | Usuario | Contraseña |
|---|---|---|
| Funcionaria que **empieza** la ruta (Hacienda, presencial: 1 de 9 cursos de Fundamentos) | `daniela` | `vjH8DbA3Y0Bz` |
| Funcionario **avanzado** (Hacienda, telefónico: Fundamentos 2026 y ruta Cultivando 8/12 UA) | `camilo` | `Tz6Wc9Ln3Rb8` |
| Secretaría General | `secretaria` | `CDdLllI63DZh` |
| Enlace de entidad (Hacienda) | `enlace` | `Ql7Rk2Vw9Hn4` |

> ⚠️ Estas claves son públicas y sirven solo para la demo en local (Docker). En la [demo en línea](https://confia-web-xi.vercel.app/login) la clave de cada usuario es igual a su nombre de usuario. Los avances de Daniela y Camilo son simulados (`etl/perfiles_demo.py`). Si la app se publica en internet, borra estos usuarios o cámbiales la contraseña (`npm run usuario -- --usuario daniela --nombre "..." --rol servidor` genera una nueva).

### Crear más usuarios

```bash
cd apps/web
npm run usuario -- --usuario ana --nombre "Ana Pérez" --rol servidor --entidad "Secretaría Distrital de Hacienda - SDH" --canal presencial
npm run usuario -- --usuario jorge --nombre "Jorge Díaz" --rol equipo_central
```

Si no pasas `--clave`, el script genera una y la muestra una sola vez. Correr el mismo comando otra vez cambia la contraseña.

**Ingreso con Microsoft (opcional):** registra una app en Entra ID (tipo Web, redirect `{APP_URL}/api/auth/microsoft/callback`, permiso `User.Read`) y llena `AZURE_AD_*` en `apps/web/.env.local`. Solo entran personas ya creadas con `--correo` igual a su correo institucional.

Migraciones para bases existentes (las nuevas solo se aplican solas con un volumen vacío):

```bash
docker compose exec -T db psql -U confia -d confia < db/005_auth.sql
docker compose exec -T db psql -U confia -d confia < db/006_informes.sql   # informes para entidades
docker compose exec -T db psql -U confia -d confia < db/007_indicadores.sql   # indicadores del reto
docker compose exec -T db psql -U confia -d confia < db/008_sigep_feedback.sql   # SIGEP y lo que dicen los servidores
docker compose exec -T db psql -U confia -d confia < db/010_boletin.sql   # boletín: inscripción a sesiones y borradores
# P2 · sistema académico v2 (el tablero las necesita: la certificación sale de aquí)
for f in db/009_p2_academico.sql db/seed/003_academico.sql db/011_p2_insumos.sql db/seed/004_insumo_familia.sql \
         db/seed/005_habilidades_familias.sql db/012_p2_certificacion_v2.sql; do
  docker compose exec -T db psql -U confia -d confia < $f
done
.venv/bin/python etl/simular_academico.py   # después de simular_piloto.py
```

### SIGEP (Croma): tamaño de la planta de cada entidad

```bash
echo 'CROMA_API_KEY=...' >> .env                 # llave del equipo
.venv/bin/python etl/cargar_sigep.py --plan      # ver emparejamiento y qué contaría hoy
.venv/bin/python etl/cargar_sigep.py             # cuenta servidores y contratistas (piloto primero)
```

Llena `core.entidad.planta_sigep_servidores`, `planta_sigep_contratistas` y `planta_sigep_as_of`. Solo guarda **conteos**: pide 1 resultado por página y no escribe datos de personas. Respeta el límite de 100 llamadas al día por endpoint (cuenta en `data/cache/`, ignorado por git); cada entidad gasta 2, así que unas 47 por día y el resto al día siguiente. Croma cuenta hasta 1.000 personas por consulta: si una entidad tiene más, queda marcado `planta_sigep_minimo`. Si una entidad no se empareja sola, se agrega a `MANUAL` en el script.

**Hallazgo (12 dic 2026):** las 54 entidades se emparejan con su código SIGEP y NIT, pero el directorio de personas de SIGEP en Croma está muy incompleto (2 personas en la Secretaría General, 0 en Hacienda, máximo 14 en las 47 revisadas). Por eso el script **no guarda conteos por debajo de 20 personas** (`MINIMO_CREIBLE`) y solo anota la fecha de revisión para no gastar llamadas otra vez en 7 días. La planta de referencia para la meta del 10 % sigue siendo la nómina de atención que carga el enlace (como prevé `docs/ARQUITECTURA.md`).

### Pausas de Lucero (extensión de navegador)

`apps/extension/` es una extensión Manifest V3 para Chrome y Edge, sin build ni dependencias. Para probarla: `chrome://extensions` (o `edge://extensions`) → activar **Modo de desarrollador** → **Cargar descomprimida** → escoger `apps/extension`. Ver [`apps/extension/README.md`](apps/extension/README.md).

### Casos reales desde las encuestas ciudadanas

`etl/sembrar_casos.py` convierte lo que escribió la ciudadanía en las encuestas en casos de práctica:
- Usa las razones de «no resuelto» y las observaciones, solo de personas que **autorizaron** el uso de sus datos y de atenciones con problema.
- Escoge un texto por entidad y le quita números largos, correos y teléfonos.
- Lucero (ai-service, `/caso/desde-encuesta`) arma el caso sin nombres ni radicados, o descarta el texto si no sirve para practicar.
- Los casos quedan **en revisión** (origen `encuesta_ciudadana`). La Secretaría los revisa y publica en `/secretaria/casos`; nada se publica solo.

```bash
python etl/sembrar_casos.py --ver      # muestra los textos escogidos, sin llamar a la IA
python etl/sembrar_casos.py            # hasta 15 casos de entidades distintas (--n 10 para menos)
python etl/sembrar_casos.py --rehacer  # borra los sembrados que siguen en revisión y vuelve a sembrar
```

### Boletín para todas las entidades

En `/secretaria` → **Boletín**, Lucero (ai-service, `/newsletter/borrador`) redacta el boletín con los datos de la plataforma:
- **Sesiones de los próximos 60 días**, cada una con su botón de inscripción (`core.sesion.inscripcion_url`, la página de Microsoft Bookings).
- **Reconocimientos** a entidades (certificaciones nuevas en 30 días), a quienes compartieron casos con Lucero (90 días) y a los compis del cuidado más activos.

Las fechas, los enlaces y los nombres los pone la plataforma, nunca la IA: Lucero solo escoge entre los candidatos (por `ref`) y escribe el motivo. Antes de enviar, la Secretaría puede **quitar** a quien no quiera aparecer. Se envía un correo por entidad a sus enlaces (o queda en cola sin buzón de Microsoft 365) y el texto de WhatsApp queda listo para el canal. En la demo, las sesiones de enero de 2027 y los compis son **simulados** (`etl/simular_piloto.py`).

### Lo que dicen los servidores

En `/secretaria` → Formación, la tarjeta **Lo que dicen los servidores** toma los comentarios del final de las sesiones de una temática («qué mejorarías», «qué vas a aplicar»), se los pasa sin nombres al ai-service (`/feedback-sesion/analisis`) y muestra temas y acciones por prioridad. El análisis queda guardado en `core.analisis_feedback`. En la demo los comentarios son **simulados** (`etl/simular_piloto.py`).

### Indicadores del reto

`SELECT * FROM analytics.v_indicadores;` (o `analytics.indicadores(2025)` para otro año) devuelve una fila por indicador con valor, línea base, meta del piloto, si se cumple, el cambio con la fórmula del reto y de dónde sale cada número (`fuente_valor` = `simulado` cuando viene del piloto simulado). La satisfacción compara calificaciones del QR de personas certificadas contra no certificadas en las mismas entidades (METRICAS §3.2); las encuestas actuales reales quedan como referencia en la nota, porque son otro instrumento.

### Informes para las entidades

En la vista de entidad, el botón **Informe para la entidad** pide a Lucero (ai-service, `/entidad/informe`) un informe corto y motivador con logros, oportunidades y el próximo paso, calculado solo con los datos de la plataforma (`lib/informes.ts`, cada cifra queda guardada en `core.informe_entidad.metricas`). En `/secretaria/informes` se redactan y envían varios a la vez. Se envían por correo a los enlaces de la entidad (rol `enlace_entidad`) con Microsoft Graph si están `GRAPH_MAIL_SENDER` y las credenciales de Azure con permiso `Mail.Send`; si no, quedan **en cola** en `core.mensaje_saliente`. También se pueden copiar, abrir en el correo propio, copiar para WhatsApp o descargar.

## Datos

`data/raw/` no se sube al repo: las encuestas tienen comentarios ciudadanos. Se descargan con `scripts/descargar_insumos.sh` desde los enlaces públicos del reto.
