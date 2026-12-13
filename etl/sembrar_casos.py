"""Siembra casos de práctica REALES a partir de lo que escribió la ciudadanía en las encuestas (tarea 3.3).

Toma razones de "no resuelto" y observaciones de staging.encuesta_canal_respuesta (solo de personas que
autorizaron el uso de sus datos y de atenciones con problema: no resuelto o trato 1–3), escoge un texto por
entidad, le quita números largos, correos y teléfonos, y se lo pasa al ai-service (/caso/desde-encuesta), que
lo convierte en un caso o lo descarta. Los casos quedan **en_revision** (origen 'encuesta_ciudadana'):
la Secretaría los revisa y publica en /secretaria/casos. Nada se publica solo.

Uso:  python etl/sembrar_casos.py                 (hasta 15 casos de entidades distintas)
      python etl/sembrar_casos.py --n 10
      python etl/sembrar_casos.py --ver           (solo muestra los textos escogidos; no llama a la IA)
      python etl/sembrar_casos.py --rehacer       (borra los casos sembrados que siguen en revisión y vuelve a sembrar)
Variables: DATABASE_URL, AI_SERVICE_URL (http://localhost:8000).
"""
import json
import os
import re
import sys
import urllib.error
import urllib.request

DB = os.environ.get("DATABASE_URL", "postgresql://confia:confia@localhost:5432/confia")
AI = os.environ.get("AI_SERVICE_URL", "http://localhost:8000")
MIN_LARGO = 60
INTENTOS_POR_ENTIDAD = 3

# ---------- funciones puras (con pruebas en etl/tests) ----------

_CORREO = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
_NUMERO = re.compile(r"#?\s?\d[\d\s.\-]{4,}\d")  # radicados, órdenes, documentos, teléfonos


def limpiar_texto(texto: str) -> str:
    """Quita correos y números largos antes de mandar el texto a la IA (los nombres los quita la IA)."""
    t = _CORREO.sub("[correo]", texto or "")
    t = _NUMERO.sub("[número]", t)
    return re.sub(r"\s+", " ", t).strip()


def pistas_poblacion(fila: dict) -> str | None:
    """Rango de edad, discapacidad y etnia de la encuesta, solo si aportan (enfoque diferencial)."""
    partes = []
    if fila.get("rango_edad") in ("60 años o más", "17 años o menos"):
        partes.append(f"edad: {fila['rango_edad']}")
    d = (fila.get("discapacidad") or "").strip()
    if d and d.lower() != "ninguna" and len(d) > 4:  # hay códigos sueltos tipo "a c": no se entienden
        partes.append(f"discapacidad: {d}")
    e = (fila.get("etnia") or "").strip()
    if e and e.lower() not in ("ninguno", "ninguna"):
        partes.append(f"etnia: {e}")
    return ", ".join(partes) or None


def puntaje(fila: dict) -> float:
    """Prefiere textos con contexto (ni muy cortos ni eternos), razones escritas y trato bajo."""
    largo = len(fila["texto"])
    p = min(largo, 400) / 400 - max(0, largo - 700) / 1000
    if fila.get("razon_texto"):
        p += 0.3
    if fila.get("trato") is not None and fila["trato"] <= 2:
        p += 0.2
    if pistas_poblacion(fila):
        p += 0.15
    return p


def por_entidad(filas: list[dict], excluir: set[int]) -> dict[int, list[dict]]:
    """Agrupa por entidad (sin las excluidas) y ordena cada grupo del mejor texto al peor."""
    grupos: dict[int, list[dict]] = {}
    for f in filas:
        if f["entidad_id"] in excluir or len(f["texto"]) < MIN_LARGO:
            continue
        grupos.setdefault(f["entidad_id"], []).append(f)
    for g in grupos.values():
        g.sort(key=puntaje, reverse=True)
    # entidades con mejores textos primero
    return dict(sorted(grupos.items(), key=lambda kv: -puntaje(kv[1][0])))


# ---------- base de datos e IA ----------

CANDIDATOS = """
SELECT r.id, a.entidad_id, e.nombre AS entidad, r.canal, r.tramite, r.trato, r.rango_edad, r.discapacidad, r.etnia,
       nullif(r.razon_no_resuelto, 'Otra razón') AS razon, nullif(r.razon_texto, '') AS razon_texto,
       coalesce(nullif(r.razon_texto, ''), r.observaciones) AS texto
FROM staging.encuesta_canal_respuesta r
JOIN core.entidad_alias a ON a.alias = r.entidad_nombre
JOIN core.entidad e ON e.id = a.entidad_id AND e.activa
WHERE r.autoriza AND (r.resuelto = false OR r.trato <= 3)
  AND coalesce(nullif(r.razon_texto, ''), r.observaciones) IS NOT NULL
"""


def pedir_caso(fila: dict) -> dict:
    cuerpo = {
        "texto": limpiar_texto(fila["texto"]),
        "canal": fila["canal"],
        "entidad": fila["entidad"],
        "tramite": fila.get("tramite"),
        "razon": fila.get("razon"),
        "poblacion": pistas_poblacion(fila),
    }
    req = urllib.request.Request(f"{AI}/caso/desde-encuesta", data=json.dumps(cuerpo).encode(),
                                 headers={"Content-Type": "application/json",
                                          **({"x-confia-token": os.environ["AI_TOKEN"]} if os.environ.get("AI_TOKEN") else {})},
                                 method="POST")
    with urllib.request.urlopen(req, timeout=180) as res:
        return json.load(res)


def guardar(cur, entidad_id: int, caso: dict) -> int:
    cur.execute(
        """INSERT INTO core.caso (origen, entidad_id, canal, poblacion, eje, titulo, situacion, referencia_manual,
                                  datos_personales_detectados, estado)
           VALUES ('encuesta_ciudadana', %s, %s, %s, %s, %s, %s, %s, %s, 'en_revision') RETURNING id""",
        (entidad_id, caso["canal"], caso.get("poblacion"), caso["eje"], caso["titulo"], caso["situacion"],
         caso["referencia_manual"], caso["datos_personales_detectados"]),
    )
    cid = cur.fetchone()["id"]
    for o in caso["opciones"]:
        cur.execute("INSERT INTO core.caso_opcion (caso_id, texto, es_mejor, explicacion) VALUES (%s, %s, %s, %s)",
                    (cid, o["texto"], o["es_mejor"], o["explicacion"]))
    cur.execute("""INSERT INTO core.caso_habilidad (caso_id, habilidad_id)
                   SELECT %s, h.id FROM core.habilidad h WHERE h.nombre = ANY(%s) ON CONFLICT DO NOTHING""",
                (cid, caso.get("habilidades") or []))
    return cid


def borrar_en_revision(cur) -> int:
    sembrados = "SELECT id FROM core.caso WHERE origen = 'encuesta_ciudadana' AND estado = 'en_revision'"
    cur.execute(f"DELETE FROM core.caso_habilidad WHERE caso_id IN ({sembrados})")
    cur.execute(f"DELETE FROM core.caso_opcion WHERE caso_id IN ({sembrados})")
    cur.execute("DELETE FROM core.caso WHERE origen = 'encuesta_ciudadana' AND estado = 'en_revision'")
    return cur.rowcount


def main():
    import psycopg
    from psycopg.rows import dict_row

    args = sys.argv[1:]
    n = int(args[args.index("--n") + 1]) if "--n" in args else 15
    with psycopg.connect(DB, row_factory=dict_row) as con, con.cursor() as cur:
        if "--rehacer" in args:
            print(f"Borrados {borrar_en_revision(cur)} casos sembrados que seguían en revisión.")
            con.commit()
        cur.execute("SELECT DISTINCT entidad_id FROM core.caso WHERE origen = 'encuesta_ciudadana' AND entidad_id IS NOT NULL")
        ya = {r["entidad_id"] for r in cur.fetchall()}
        cur.execute(CANDIDATOS)
        grupos = por_entidad(cur.fetchall(), ya)
        print(f"{sum(len(g) for g in grupos.values())} textos en {len(grupos)} entidades sin casos sembrados (ya tienen: {len(ya)}).")

        if "--ver" in args:
            for g in list(grupos.values())[:n]:
                f = g[0]
                print(f"\n[{f['entidad']} · {f['canal']}] {limpiar_texto(f['texto'])[:300]}")
            return

        creados = 0
        for entidad_id, g in grupos.items():
            if creados >= n:
                break
            for f in g[:INTENTOS_POR_ENTIDAD]:
                try:
                    r = pedir_caso(f)
                except (urllib.error.URLError, TimeoutError) as e:
                    sys.exit(f"No hay respuesta del ai-service en {AI} ({e}). ¿Está corriendo y con el código nuevo?")
                if not r.get("util") or not r.get("caso"):
                    print(f"  descartado ({f['entidad']}): {r.get('motivo_descarte')}")
                    continue
                cid = guardar(cur, entidad_id, r["caso"])
                con.commit()
                creados += 1
                aviso = " · ⚠ traía datos personales (revisar)" if r["caso"]["datos_personales_detectados"] else ""
                print(f"  caso #{cid} · {f['entidad']} · {r['caso']['titulo']}{aviso}")
                break
        print(f"\n{creados} casos en revisión. Revísalos y publícalos en /secretaria/casos.")


if __name__ == "__main__":
    main()
