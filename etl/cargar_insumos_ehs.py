"""Carga las 4 hojas de "Diagnóstico y cronograma de Entrenamiento 2026.xlsx" a academico.insumo_ehs,
con hoja y número de fila de Excel, sin alterar el texto original.

Uso:  python etl/cargar_insumos_ehs.py [ruta.xlsx]   (por defecto data/raw/diagnostico_2026.xlsx)
Requiere DATABASE_URL y haber aplicado db/011_p2_insumos.sql. Se puede repetir: reemplaza la carga anterior.
"""
import json
import os
import sys
from pathlib import Path

import openpyxl
import psycopg

RAW = Path(__file__).resolve().parent.parent / "data" / "raw" / "diagnostico_2026.xlsx"
DB = os.environ.get("DATABASE_URL", "postgresql://confia:confia@localhost:5432/confia")
HOJAS = {
    "CONSOLIDADO DE INSUMOS": "CI",
    "TEMATICAS POR CICLO": "TC",
    "AGENDAMIENTO POR CICLOS": "AC",
    "MATRIZ PARA EJE TEMÁTICO 2026": "ME",
}


def texto(v):
    if v is None:
        return None
    if hasattr(v, "isoformat"):
        return v.isoformat()
    v = str(v).replace("\xa0", " ").strip()
    return v or None


def filas(ws):
    """Encabezados = la primera fila con datos. Cada fila siguiente se guarda como {encabezado: valor}."""
    encabezados, fila_enc = None, None
    for i, row in enumerate(ws.iter_rows(values_only=True), start=1):
        vals = [texto(v) for v in row]
        if not any(vals):
            continue
        if encabezados is None:
            encabezados = [v or f"col{j + 1}" for j, v in enumerate(vals)]
            fila_enc = i
            continue
        celdas = {encabezados[j] if j < len(encabezados) else f"col{j + 1}": v for j, v in enumerate(vals) if v}
        yield i, celdas
    return fila_enc


def main():
    ruta = Path(sys.argv[1]) if len(sys.argv) > 1 else RAW
    if not ruta.exists():
        sys.exit(f"No encuentro {ruta}. Descárgalo con scripts/descargar_insumos.sh o pásalo como argumento.")
    wb = openpyxl.load_workbook(ruta, data_only=True)
    faltan = [h for h in HOJAS if h not in wb.sheetnames]
    if faltan:
        sys.exit(f"Al archivo le faltan hojas: {faltan}")
    with psycopg.connect(DB) as db:
        db.execute("DELETE FROM academico.insumo_ehs")
        total = {}
        for nombre, codigo in HOJAS.items():
            n = 0
            for fila, celdas in filas(wb[nombre]):
                db.execute(
                    "INSERT INTO academico.insumo_ehs (hoja, fila, celdas, archivo) VALUES (%s, %s, %s, %s)",
                    (codigo, fila, json.dumps(celdas, ensure_ascii=False), ruta.name),
                )
                n += 1
            total[codigo] = n
        sin_fila = db.execute(
            """SELECT f.hoja, f.fila FROM academico.insumo_familia f
               LEFT JOIN academico.insumo_ehs i USING (hoja, fila) WHERE i.fila IS NULL"""
        ).fetchall()
    print("Filas cargadas:", total)
    if sin_fila:
        print("⚠ Correspondencias que apuntan a filas vacías o inexistentes:", sin_fila)


if __name__ == "__main__":
    main()
