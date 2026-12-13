#!/usr/bin/env bash
# Lo corre el servicio `preparar` de docker-compose: prepara la base solo si está vacía.
set -euo pipefail
cd "$(dirname "$0")/.."
URL="${DATABASE_URL:?Falta DATABASE_URL}"

# Lista = ya tiene usuarios (preparada aquí o a mano con preparar-base.sh)
if [ "$(psql "$URL" -tAc "SELECT to_regclass('core.credencial') IS NOT NULL AND EXISTS (SELECT 1 FROM core.credencial)")" = "t" ]; then
  echo "La base ya está preparada. Nada que hacer (para empezar de cero: docker compose down -v)."
  exit 0
fi
if [ "$(psql "$URL" -tAc "SELECT to_regclass('core.persona') IS NOT NULL")" = "t" ]; then
  echo "La base quedó a medio preparar en un intento anterior. Bórrala con: docker compose down -v"
  exit 1
fi
for f in data/raw/encuesta_presencial.xlsx data/raw/encuesta_telefonico.xlsx data/raw/encuesta_virtual.xlsx; do
  [ -f "$f" ] || { echo "Falta $f. Descarga los insumos con scripts/descargar_insumos.sh y vuelve a correr docker compose up."; exit 1; }
done
if [ -z "${ANTHROPIC_API_KEY:-}" ]; then
  echo "Sin ANTHROPIC_API_KEY en .env: se omiten los casos sembrados con IA."
  export SIN_CASOS=1
else
  echo "Esperando al ai-service…"
  for _ in $(seq 1 30); do python -c "import urllib.request,os; urllib.request.urlopen(os.environ['AI_SERVICE_URL']+'/docs')" 2>/dev/null && break; sleep 2; done
fi
exec scripts/preparar-base.sh "$URL"
