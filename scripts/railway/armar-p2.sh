#!/usr/bin/env bash
# Arma scripts/railway/p2_instalar_todo.sql: todo lo del sistema académico (P2) en un solo archivo para pegar
# en el panel de Railway (Postgres → Data → Query). Se puede correr más de una vez.
set -euo pipefail
cd "$(dirname "$0")/../.."
{
  echo "-- GENERADO por scripts/railway/armar-p2.sh. Instala el sistema académico v2 (P2) en una base que ya tiene"
  echo "-- las migraciones del equipo (001–008 y 010) y la simulación del piloto. Se puede repetir sin duplicar."
  for f in db/009_p2_academico.sql db/seed/003_academico.sql db/011_p2_insumos.sql db/seed/004_insumo_familia.sql \
           db/seed/005_habilidades_familias.sql db/012_p2_certificacion_v2.sql scripts/railway/p2_simulacion_academica.sql; do
    printf '\n-- ==================== %s ====================\n' "$f"
    cat "$f"
  done
} > scripts/railway/p2_instalar_todo.sql
echo "ok  scripts/railway/p2_instalar_todo.sql"
