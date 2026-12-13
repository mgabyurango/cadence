#!/usr/bin/env bash
# Descarga los insumos públicos del reto a data/raw/ (no se suben al repo: tienen comentarios ciudadanos).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p data/raw
get() { curl -sSL --max-time 120 "https://drive.google.com/uc?export=download&id=$2" -o "data/raw/$1"; echo "ok  data/raw/$1"; }
get encuesta_presencial.xlsx 125euZPvY6EDHrVqPAXYWK8uBmS_4o-xG
get encuesta_telefonico.xlsx 15UvzJxHiWufc5VH1jg48KxCfIrCfgPj6
get encuesta_virtual.xlsx    1AowCKtUukB4mF-SWl200HekqZDTe3aiT
get diagnostico_2026.xlsx    1Xl8XvmcLR_ZFogDLRl9KjSP6P07qUluL
get diagnostico_2025.pdf     1QCSw2Sr843_5e_DlPcW4ZzFnI2ECnGgO
curl -sSL --max-time 120 "https://www.gobiernobogota.gov.co/sites/default/files/2026-07/Manual%20de%20Servicio%20a%20la%20Ciudadan%C3%ADa%20del%20Distrito%20Capital%20Versi%C3%B3n%203_cap_1_Generalidades.pdf" -o data/raw/manual_v3_cap1.pdf && echo "ok  data/raw/manual_v3_cap1.pdf"
