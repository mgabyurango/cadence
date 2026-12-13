#!/usr/bin/env bash
# Prepara una base PostgreSQL vacía (por ejemplo la de Railway) desde tu computador:
# migraciones, encuestas reales, usuarios con claves NUEVAS, simulación del piloto y casos sembrados.
#
# Uso:  scripts/preparar-base.sh "postgresql://usuario:clave@host:puerto/base"
#   PYTHON=.venv/bin/python   intérprete con etl/requirements.txt (por defecto python3)
#   AI_SERVICE_URL=...         ai-service para sembrar casos (por defecto el local, http://localhost:8000);
#                              SIN_CASOS=1 para saltar ese paso.
# Requiere psql, Node (apps/web con npm install) y los xlsx en data/raw (scripts/descargar_insumos.sh).
set -euo pipefail
URL="${1:?Pasa la URL de la base: scripts/preparar-base.sh "postgresql://..."}"
PY="${PYTHON:-python3}"
cd "$(dirname "$0")/.."

sql() { psql "$URL" -v ON_ERROR_STOP=1 -q -f "$1"; echo "  ✓ $1"; }

echo "1/5 Migraciones"
sql db/001_schema.sql
if psql "$URL" -v ON_ERROR_STOP=1 -q -f db/002_vector.sql 2>/dev/null; then
  echo "  ✓ db/002_vector.sql"
else
  echo "  · db/002_vector.sql omitida: esta base no tiene pgvector (es opcional)"
fi
for f in db/003_analytics.sql db/004_casos_lucero.sql db/005_auth.sql db/006_informes.sql db/007_indicadores.sql \
         db/008_sigep_feedback.sql db/seed/001_catalogos.sql db/010_boletin.sql \
         db/009_p2_academico.sql db/seed/003_academico.sql db/011_p2_insumos.sql db/seed/004_insumo_familia.sql \
         db/seed/005_habilidades_familias.sql db/012_p2_certificacion_v2.sql \
         db/013_gamificacion.sql db/seed/006_ftec01_sin_agua.sql db/014_racha_liga_compi.sql; do
  sql "$f"
done

echo "2/5 Encuestas ciudadanas reales"
DATABASE_URL="$URL" "$PY" etl/cargar_encuestas.py

# CLAVE_DANIELA / CLAVE_CAMILO / CLAVE_SECRETARIA / CLAVE_ENLACE fijan la clave (solo en local, docker-compose);
# sin ellas se genera una nueva.
echo "3/5 Usuarios (claves nuevas: se muestran UNA sola vez, guárdalas)"
(
  cd apps/web
  export DATABASE_URL="$URL"
  node scripts/crear-usuario.mjs --usuario daniela --nombre "Daniela (demo)" --rol servidor --correo daniela@demo.confia \
    --entidad "Secretaría Distrital de Hacienda - SDH" --canal presencial ${CLAVE_DANIELA:+--clave "$CLAVE_DANIELA" --demo}
  node scripts/crear-usuario.mjs --usuario camilo --nombre "Camilo (demo)" --rol servidor --correo camilo@demo.confia \
    --entidad "Secretaría Distrital de Hacienda - SDH" --canal telefonico ${CLAVE_CAMILO:+--clave "$CLAVE_CAMILO" --demo}
  node scripts/crear-usuario.mjs --usuario secretaria --nombre "Equipo Secretaría (demo)" --rol equipo_central --correo equipo@demo.confia \
    --entidad "Secretaría General Alcaldía Mayor de Bogotá" ${CLAVE_SECRETARIA:+--clave "$CLAVE_SECRETARIA" --demo}
  node scripts/crear-usuario.mjs --usuario enlace --nombre "Enlace Hacienda (demo)" --rol enlace_entidad --correo enlace@demo.confia \
    --entidad "Secretaría Distrital de Hacienda - SDH" --canal backoffice ${CLAVE_ENLACE:+--clave "$CLAVE_ENLACE" --demo}
)

echo "4/5 Simulación del piloto"
DATABASE_URL="$URL" "$PY" etl/simular_piloto.py
DATABASE_URL="$URL" "$PY" etl/simular_academico.py   # certificación v2: Fundamentos/Cultivando (P2)
DATABASE_URL="$URL" "$PY" etl/perfiles_demo.py        # Daniela empieza, Camilo va avanzado en la ruta
if [ -f data/raw/diagnostico_2026.xlsx ]; then
  DATABASE_URL="$URL" "$PY" etl/cargar_insumos_ehs.py   # matriz de necesidades EHS (P2)
fi

if [ -z "${SIN_CASOS:-}" ]; then
  echo "5/5 Casos sembrados desde las encuestas (quedan en revisión)"
  # Si la IA falla, la base igual queda lista: los casos se pueden sembrar después.
  DATABASE_URL="$URL" "$PY" etl/sembrar_casos.py || echo "  · No se pudieron sembrar los casos (revisa el ai-service); el resto quedó listo."
else
  echo "5/5 Casos sembrados: omitido (SIN_CASOS)"
fi
echo "Listo."
