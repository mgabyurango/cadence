"""Carga las encuestas ciudadanas actuales (xlsx, hoja `Reporte`) a staging.encuesta_canal_respuesta
y crea el catálogo de entidades, alias y puntos de atención que aparecen en ellas.

Uso:  python etl/cargar_encuestas.py            (lee data/raw/encuesta_*.xlsx)
Requiere DATABASE_URL (por defecto postgresql://confia:confia@localhost:5432/confia).
Se puede correr varias veces: deduplica por `inicio_grabado`.
"""
import os
import sys
from pathlib import Path

import pandas as pd
import psycopg

RAW = Path(__file__).resolve().parent.parent / "data" / "raw"
DB = os.environ.get("DATABASE_URL", "postgresql://confia:confia@localhost:5432/confia")

ARCHIVOS = {
    "presencial": "encuesta_presencial.xlsx",
    "telefonico": "encuesta_telefonico.xlsx",
    "virtual": "encuesta_virtual.xlsx",
}

# prefijo del encabezado original -> columna destino
COLUMNAS = {
    "Inicio de grabado": "inicio_grabado",
    "Fecha de diligenciamiento": "fecha",
    "Nombre subcanal": "subcanal",
    "Nombre punto": "punto_nombre",
    "Nombre sector": "sector",
    "Nombre entidad": "entidad_nombre",
    "Nombre trámite": "tramite",
    "Nivel de satisfacción con el trato": "trato",
    "¿Cómo califica la Claridad": "claridad",
    "Facilidad para acceder": "facilidad",
    "Pertinencia de la respuesta": "pertinencia",
    "Tiempo invertido en la atención": "tiempo_atencion",
    "¿La consulta, trámite o servicio requerido fue resuelto?": "resuelto",
    "¿Usted recomendaría": "recomendaria",
    "¿Por qué no fue resuelta": "razon_no_resuelto",
    "¿Cúal razón?": "razon_texto",
    "Observaciones": "observaciones",
    "Sexo": "sexo",
    "Rango de edad": "rango_edad",
    "De acuerdo con su cultura": "etnia",
    "¿Usted presenta alguna": "discapacidad",
    "Localidad de residencia": "localidad",
    "¿Autoriza?": "autoriza",
}
DESTINO = list(dict.fromkeys(COLUMNAS.values()))
NUMERICAS = ["trato", "claridad", "facilidad", "pertinencia", "tiempo_atencion"]
BOOLEANAS = ["resuelto", "recomendaria", "autoriza"]


def limpiar(v):
    if pd.isna(v):
        return None
    v = str(v).replace("\xa0", " ").strip()
    return v or None


def leer(canal: str, archivo: Path) -> pd.DataFrame:
    df = pd.read_excel(archivo, sheet_name="Reporte")
    ren = {}
    for col in df.columns:
        for prefijo, destino in COLUMNAS.items():
            if str(col).startswith(prefijo) and destino not in ren.values():
                ren[col] = destino
                break
    df = df.rename(columns=ren)
    for c in DESTINO:
        if c not in df.columns:
            df[c] = None
    df = df[DESTINO].copy()
    df = df[df["inicio_grabado"].notna()]
    for c in DESTINO:
        if c not in NUMERICAS:
            df[c] = df[c].map(limpiar)
    for c in NUMERICAS:
        df[c] = pd.to_numeric(df[c], errors="coerce").astype("Int64")
    for c in BOOLEANAS:
        df[c] = df[c].map({"Sí": True, "No": False})
    df["inicio_grabado"] = pd.to_datetime(df["inicio_grabado"], utc=True)
    df["fecha"] = pd.to_datetime(df["fecha"]).dt.date
    df["canal"] = canal
    df["archivo_origen"] = archivo.name
    return df


def a_python(v):
    if v is None or v is pd.NA or (isinstance(v, float) and pd.isna(v)):
        return None
    if hasattr(v, "item"):
        return v.item()
    return v


def main() -> int:
    frames = []
    for canal, nombre in ARCHIVOS.items():
        ruta = RAW / nombre
        if not ruta.exists():
            print(f"falta {ruta}; corre scripts/descargar_insumos.sh", file=sys.stderr)
            return 1
        df = leer(canal, ruta)
        print(f"{canal:<11} {len(df):>6} respuestas · {df['entidad_nombre'].nunique()} entidades")
        frames.append(df)
    todo = pd.concat(frames, ignore_index=True)
    cols = ["canal", *DESTINO, "archivo_origen"]

    with psycopg.connect(DB) as conn, conn.cursor() as cur:
        filas = [tuple(a_python(v) for v in fila) for fila in todo[cols].itertuples(index=False)]
        cur.executemany(
            f"""INSERT INTO staging.encuesta_canal_respuesta ({", ".join(cols)})
                VALUES ({", ".join(["%s"] * len(cols))})
                ON CONFLICT (inicio_grabado) DO NOTHING""",
            filas,
        )

        # Catálogo de entidades: una por nombre distinto en las encuestas (los nombres vienen truncados;
        # al cruzar con SIGEP se agrega otro alias a la misma entidad).
        entidades = todo.dropna(subset=["entidad_nombre"]).groupby("entidad_nombre")["sector"].first()
        for nombre, sector in entidades.items():
            cur.execute("SELECT entidad_id FROM core.entidad_alias WHERE alias = %s", (nombre,))
            if cur.fetchone():
                continue
            cur.execute(
                "INSERT INTO core.entidad (nombre, sector) VALUES (%s, %s) RETURNING id", (nombre, sector)
            )
            (eid,) = cur.fetchone()
            cur.execute(
                "INSERT INTO core.entidad_alias (alias, entidad_id, fuente) VALUES (%s, %s, 'encuestas')",
                (nombre, eid),
            )

        # Puntos de atención presenciales (los SuperCADE atienden varias entidades: entidad_id NULL)
        puntos = todo[todo["punto_nombre"].notna()].groupby("punto_nombre")["subcanal"].first()
        for punto, subcanal in puntos.items():
            cur.execute(
                """INSERT INTO core.punto_atencion (nombre, subcanal, canal)
                   SELECT %s, %s, 'presencial'
                   WHERE NOT EXISTS (SELECT 1 FROM core.punto_atencion WHERE nombre = %s)""",
                (punto, subcanal, punto),
            )
        conn.commit()

        cur.execute("SELECT canal, count(*) FROM staging.encuesta_canal_respuesta GROUP BY 1 ORDER BY 1")
        print("en la base:", dict(cur.fetchall()))
        cur.execute("SELECT count(*) FROM core.entidad")
        print("entidades:", cur.fetchone()[0])
    return 0


if __name__ == "__main__":
    sys.exit(main())
