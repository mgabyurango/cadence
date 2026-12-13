# Cadence · Confía

**Confía** acompaña a los *Cuidadores de la Confianza* (servidores y colaboradores que atienden a la ciudadanía en Bogotá) antes, durante y después de sus sesiones de entrenamiento: diagnóstico y ruta, práctica diaria con casos reales (Liga Confía), Lucero (mascota y coach con IA), QR de calificación ciudadana por servidor y un tablero para que la Secretaría General mida si el entrenamiento cambia la atención.

GovTech Hackathon 2026 · reto *Cuidadores de la Confianza* · Secretaría General de la Alcaldía Mayor de Bogotá.

- Propuesta, arquitectura, modelo de datos y métricas: [`docs/`](docs/README.md)
- Reparto del trabajo del hackathon: [`TAREAS.md`](TAREAS.md)

## Estructura

```
apps/web/          Next.js + TypeScript: app del servidor, QR ciudadano, vistas de entidad y Secretaría
services/ai/       FastAPI + Claude: Lucero (relato → caso), resumen de calificaciones, feedback de sesiones, newsletter
db/                Esquema PostgreSQL (core, staging, analytics) y semillas
etl/               Cargas: encuestas ciudadanas reales (xlsx) → staging
scripts/           Descarga de insumos públicos del reto
docs/              Documentación de la propuesta
```

## Correr en local

Requisitos: Docker, Node 22+, Python 3.12+.

```bash
cp .env.example .env                      # pon tu ANTHROPIC_API_KEY (o usa `ant auth login`)

# 1. Base de datos (crea esquema y catálogos la primera vez)
docker compose up -d db

# 2. Datos reales del reto
./scripts/descargar_insumos.sh
python3 -m venv .venv && .venv/bin/pip install -r etl/requirements.txt
.venv/bin/python etl/cargar_encuestas.py   # ~13.000 respuestas ciudadanas, sep–dic 2026

# 3. Servicio de IA (en otra terminal)
.venv/bin/pip install -r services/ai/requirements.txt
cd services/ai && ../../.venv/bin/uvicorn app.main:app --reload --port 8000

# 4. Web (en otra terminal)
cd apps/web && cp .env.example .env.local && npm install && npm run dev
# → http://localhost:3000
```

**Migraciones nuevas** (`db/004_…sql` en adelante): Docker solo aplica los archivos la primera vez. Si tu base ya existía, aplícalas a mano (son seguras de repetir):

```bash
docker compose exec -T db psql -U confia -d confia < db/004_casos_lucero.sql
```

Sin Docker: cualquier PostgreSQL 15+ sirve. Aplica `db/001_schema.sql`, `db/003_analytics.sql` y `db/seed/001_catalogos.sql` (`002_vector.sql` es opcional y requiere pgvector).

## Datos

`data/raw/` no se sube al repo: las encuestas tienen comentarios ciudadanos. Se descargan con `scripts/descargar_insumos.sh` desde los enlaces públicos del reto.
