"""Siembra la Liga Confía con casos de práctica hechos a partir de comentarios ciudadanos reales.

Toma las razones de "no resuelto" y las observaciones de staging.encuesta_canal_respuesta (solo de
ciudadanos insatisfechos: no resuelto, no recomendaría o alguna nota de 1 a 3), las anonimiza, las agrupa
por entidad y canal, y las pasa por el ai-service (POST /lucero/caso-encuesta). Cada caso queda en
core.caso con origen 'encuesta_ciudadana' y estado 'en_revision': alguien de la Secretaría lo revisa y lo
publica en /secretaria/casos. Nada se publica solo.

Uso:
  python etl/sembrar_casos.py                 # 12 casos, uno por entidad (las de más quejas primero)
  python etl/sembrar_casos.py --n 15
  python etl/sembrar_casos.py --ver           # sin IA ni escritura: muestra qué se mandaría, ya anonimizado
  python etl/sembrar_casos.py --entidad 7     # solo esa entidad (aunque ya tenga caso sembrado)
  python etl/sembrar_casos.py --borrar        # borra los casos sembrados que siguen en revisión

Requiere DATABASE_URL y el ai-service corriendo (AI_URL, por defecto http://localhost:8000).
Se puede repetir: salta las entidades que ya tienen un caso sembrado (salvo si se rechazó).
Para revisar, deja en data/processed/casos_sembrados.md cada caso junto a los comentarios que lo originaron.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import unicodedata
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
REPORTE = RAIZ / "data" / "processed" / "casos_sembrados.md"
DB = os.environ.get("DATABASE_URL", "postgresql://confia:confia@localhost:5432/confia")
AI_URL = os.environ.get("AI_URL", "http://localhost:8000").rstrip("/")

MIN_CARACTERES = 25      # comentarios más cortos casi nunca cuentan una situación
MAX_CARACTERES = 400     # se recortan para no mandar testamentos al modelo

# ---------------------------------------------------------------- anonimización
# Primer filtro, antes de que el texto salga de la base. El modelo y la revisión humana son el segundo y el tercero.
_CORREO = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
_ENLACE = re.compile(r"(https?://|www\.)\S+", re.I)
# 4 o más dígitos, aunque vengan separados por espacios, puntos o guiones: documentos, radicados, teléfonos, placas
_NUMERO = re.compile(r"\d(?:[\s.\-/]?\d){3,}")
_MAYUS = r"[A-ZÁÉÍÓÚÑ][a-záéíóúñü]+"
# Un nombre propio después de un tratamiento o de un verbo que presenta a alguien.
# Solo las abreviaturas llevan punto: "la llamada. Después…" no debe borrar "Después".
_ABREVIATURAS = r"sr|sra|srta|dr|dra|ing|lic"
_TRATAMIENTOS = (
    r"señor(?:a|ita)?|don|doña|doctor(?:a)?|ingenier[oa]|licenciad[oa]|"
    r"funcionari[oa]|asesor(?:a)?|orientador(?:a)?|agente|compañer[oa]|"
    r"me atendi[oó]|atendid[oa] por|mi nombre es|me llamo|se llama"
)
_NOMBRE_TRAS_TRATAMIENTO = re.compile(
    rf"(?i:\b(?:(?:{_ABREVIATURAS})\b\.?|(?:{_TRATAMIENTOS})\b)\s+)((?:{_MAYUS})(?:\s+(?:{_MAYUS})){{0,3}})"
)
# Nombres de pila frecuentes en Colombia, para los que aparecen sueltos ("excelente atención de Andrea Gómez")
NOMBRES_FRECUENTES = {
    "adriana", "alejandra", "alejandro", "alexander", "alexandra", "alba", "alvaro", "ana", "andrea", "andres",
    "angela", "angelica", "antonio", "beatriz", "camila", "camilo", "carlos", "carmen", "carolina", "catalina",
    "cesar", "claudia", "cristian", "cristina", "daniel", "daniela", "david", "diana", "diego", "eduardo",
    "edwin", "elizabeth", "esperanza", "fabian", "fernando", "francisco", "gabriel", "gabriela", "german",
    "gloria", "guillermo", "gustavo", "hector", "hernan", "isabel", "ivan", "jaime", "javier", "jennifer",
    "jessica", "jhon", "john", "jorge", "jose", "juan", "juliana", "julian", "julio", "karen", "katherine",
    "laura", "leidy", "lina", "liliana", "lorena", "lucia", "luis", "luisa", "luz", "manuel", "marcela",
    "margarita", "maria", "mario", "martha", "marta", "mauricio", "miguel", "milena", "monica", "nancy",
    "natalia", "nelson", "nicolas", "oscar", "pablo", "paola", "patricia", "paula", "pedro", "rafael",
    "ricardo", "roberto", "rocio", "rosa", "ruth", "sandra", "santiago", "sebastian", "sergio", "sofia",
    "sonia", "stella", "tatiana", "valentina", "vanessa", "victor", "viviana", "wilson", "william", "yaneth",
    "yolanda", "yuly",
}
# Los que también son palabras comunes: en minúscula no se tocan ("en julio", "la luz", "con esperanza")
AMBIGUOS = {"cesar", "esperanza", "gloria", "julio", "luz", "rocio", "rosa", "victor"}
_PALABRA = re.compile(r"[A-Za-zÁÉÍÓÚÑáéíóúñü]+")
_APELLIDOS = re.compile(rf"(?:\s+{_MAYUS}){{1,3}}")

# Textos que no cuentan nada
_VACIOS = {
    "ninguna", "ninguno", "ninguna observacion", "sin observaciones", "sin observacion", "no", "na", "n a",
    "nada", "ok", "gracias", "muchas gracias", "no aplica", "otra", "otro", "otras", "ninguna gracias",
}


def sin_tildes(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def normalizar(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", sin_tildes(s.lower())).strip()


def _en_mayusculas(t: str) -> bool:
    letras = [c for c in t if c.isalpha()]
    return len(letras) >= 10 and sum(c.isupper() for c in letras) / len(letras) > 0.8


def anonimizar(texto: str) -> tuple[str, bool]:
    """Borra correos, enlaces, números largos y nombres propios. Devuelve (texto, ¿borró algo?)."""
    t = _CORREO.sub("[correo]", texto)
    t = _ENLACE.sub("[enlace]", t)
    t = _NUMERO.sub("[número]", t)
    if _en_mayusculas(t):
        # EN MAYÚSCULAS no se distingue un nombre propio: se pasa a minúscula y se buscan los nombres frecuentes
        t = t.lower()
        t = t[:1].upper() + t[1:]
    t = _NOMBRE_TRAS_TRATAMIENTO.sub(lambda m: m.group(0)[: m.start(1) - m.start(0)] + "[nombre]", t)

    # Nombres frecuentes sueltos, con los apellidos que vengan detrás
    partes, i = [], 0
    for m in _PALABRA.finditer(t):
        if m.start() < i:
            continue
        palabra, clave = m.group(0), normalizar(m.group(0))
        if clave in NOMBRES_FRECUENTES and (palabra[0].isupper() or clave not in AMBIGUOS):
            fin = m.end()
            ap = _APELLIDOS.match(t, fin)
            if ap:
                fin = ap.end()
            partes += [t[i : m.start()], "[nombre]"]
            i = fin
    t = "".join(partes) + t[i:]
    t = re.sub(r"\[nombre\](?:\s+\[nombre\])+", "[nombre]", t)
    borro = any(x in t for x in ("[correo]", "[enlace]", "[número]", "[nombre]")) and not any(
        x in texto for x in ("[correo]", "[enlace]", "[número]", "[nombre]"))
    return t, borro


def tiene_datos_personales(texto: str) -> bool:
    """Revisión del caso que devuelve el modelo: si quedó algo con pinta de dato personal, se marca para revisar."""
    return bool(_CORREO.search(texto) or _NUMERO.search(texto) or re.search(r"\[(nombre|número|correo|enlace)\]", texto)) or (
        anonimizar(texto)[1]
    )


# ---------------------------------------------------------------- selección
@dataclass
class Respuesta:
    id: int
    entidad_id: int
    entidad: str
    canal: str
    tramite: str | None
    resuelto: bool | None
    razon: str | None          # opción cerrada de "¿por qué no fue resuelta?"
    razon_texto: str | None    # "¿cuál razón?" (texto libre)
    observaciones: str | None


@dataclass
class Grupo:
    entidad_id: int
    entidad: str
    canal: str
    respuestas: list[Respuesta]
    comentarios: list[str]
    tramites: list[str]
    anonimizado: bool          # el filtro local borró algo
    disponibles: int           # comentarios útiles de la entidad en ese canal
    caso: dict | None = None
    error: str | None = None
    extra: dict = field(default_factory=dict)


def util(texto: str | None) -> str | None:
    """El texto limpio si cuenta algo; None si está vacío o es relleno."""
    if not texto:
        return None
    t = re.sub(r"\s+", " ", str(texto)).strip(" .,-")
    if len(t) < MIN_CARACTERES or normalizar(t) in _VACIOS:
        return None
    return t


def comentario(r: Respuesta) -> str | None:
    """Une la razón de no resuelto y la observación en un solo comentario, o None si no hay texto libre útil."""
    libre = [x for x in (util(r.razon_texto), util(r.observaciones)) if x]
    if not libre:
        return None
    partes = []
    if r.resuelto is False:
        razon = (r.razon or "").strip()
        partes.append(f"No le resolvieron ({razon})." if razon and normalizar(razon) not in _VACIOS else "No le resolvieron.")
    # Si la observación repite la razón, va una vez (la versión más completa)
    vistos: list[str] = []
    for x in libre:
        if vistos and normalizar(vistos[0]) in normalizar(x):
            vistos[0] = x
        elif not vistos or normalizar(x) not in normalizar(vistos[0]):
            vistos.append(x)
    partes += vistos
    texto = " ".join(partes)
    return texto if len(texto) <= MAX_CARACTERES else texto[: MAX_CARACTERES - 1].rsplit(" ", 1)[0] + "…"


def agrupar(respuestas: list[Respuesta], por_grupo: int = 6, minimo: int = 2) -> list[Grupo]:
    """Un grupo por entidad, en el canal con más comentarios. Entidades con más comentarios primero."""
    por_canal: dict[tuple[int, str], list[tuple[Respuesta, str]]] = {}
    for r in respuestas:
        c = comentario(r)
        if c:
            por_canal.setdefault((r.entidad_id, r.canal), []).append((r, c))

    mejor: dict[int, tuple[str, list[tuple[Respuesta, str]]]] = {}
    for (ent, canal), xs in por_canal.items():
        if ent not in mejor or len(xs) > len(mejor[ent][1]):
            mejor[ent] = (canal, xs)

    grupos = []
    for ent, (canal, xs) in mejor.items():
        # Primero los no resueltos, luego los más largos (cuentan más). Sin comentarios repetidos.
        xs = sorted(xs, key=lambda x: (x[0].resuelto is not False, -len(x[1]), x[0].id))
        elegidos, vistos = [], set()
        for r, c in xs:
            n = normalizar(c)
            if n in vistos:
                continue
            vistos.add(n)
            elegidos.append((r, c))
            if len(elegidos) == por_grupo:
                break
        if len(elegidos) < minimo:
            continue
        unicos = len({normalizar(c) for _, c in xs})
        anon = [anonimizar(c) for _, c in elegidos]
        tramites = list(dict.fromkeys(r.tramite.strip() for r, _ in elegidos if r.tramite and r.tramite.strip()))
        grupos.append(Grupo(
            entidad_id=ent, entidad=elegidos[0][0].entidad, canal=canal,
            respuestas=[r for r, _ in elegidos], comentarios=[t for t, _ in anon],
            tramites=[anonimizar(t)[0] for t in tramites[:5]], anonimizado=any(b for _, b in anon),
            disponibles=unicos,
        ))
    return sorted(grupos, key=lambda g: (-g.disponibles, g.entidad))


# ---------------------------------------------------------------- base de datos
SQL_CANDIDATAS = """
SELECT r.id, e.id, e.nombre, r.canal, r.tramite, r.resuelto, r.razon_no_resuelto, r.razon_texto, r.observaciones
FROM staging.encuesta_canal_respuesta r
JOIN core.entidad_alias a ON a.alias = r.entidad_nombre
JOIN core.entidad e ON e.id = a.entidad_id AND e.activa
WHERE (nullif(trim(r.razon_texto), '') IS NOT NULL OR nullif(trim(r.observaciones), '') IS NOT NULL)
  AND (r.resuelto IS FALSE OR r.recomendaria IS FALSE
       OR least(r.trato, r.claridad, r.facilidad, r.pertinencia, r.tiempo_atencion) <= 3)
ORDER BY r.id
"""

SQL_YA_SEMBRADAS = """
SELECT DISTINCT entidad_id FROM core.caso
WHERE origen = 'encuesta_ciudadana' AND entidad_id IS NOT NULL AND estado <> 'rechazado'
"""


def guardar(cur, g: Grupo) -> int:
    caso = g.caso
    texto = " ".join([caso["titulo"], caso["situacion"]] + [o["texto"] + " " + o["explicacion"] for o in caso["opciones"]])
    # Si los comentarios originales traían datos (aunque ya se borraron), la revisión debe confirmarlo a mano
    datos_personales = bool(caso.get("datos_personales_detectados")) or g.anonimizado or tiene_datos_personales(texto)
    cur.execute(
        """INSERT INTO core.caso (autor_id, origen, entidad_id, canal, poblacion, eje, titulo, situacion,
                                  referencia_manual, datos_personales_detectados, estado)
           VALUES (NULL, 'encuesta_ciudadana', %s, %s, %s, %s, %s, %s, %s, %s, 'en_revision') RETURNING id""",
        (g.entidad_id, g.canal, caso.get("poblacion"), caso["eje"], caso["titulo"], caso["situacion"],
         caso.get("referencia_manual"), datos_personales),
    )
    caso_id = cur.fetchone()[0]
    for o in caso["opciones"]:
        cur.execute(
            "INSERT INTO core.caso_opcion (caso_id, texto, es_mejor, explicacion) VALUES (%s, %s, %s, %s)",
            (caso_id, o["texto"], o["es_mejor"], o["explicacion"]),
        )
    # Solo habilidades del catálogo; las que el modelo invente se ignoran (igual que en la web)
    cur.execute(
        """INSERT INTO core.caso_habilidad (caso_id, habilidad_id)
           SELECT %s, h.id FROM core.habilidad h WHERE h.nombre = ANY(%s) ON CONFLICT DO NOTHING""",
        (caso_id, caso.get("habilidades") or []),
    )
    g.extra = {"caso_id": caso_id, "datos_personales": datos_personales}
    return caso_id


def borrar(conn) -> int:
    with conn.cursor() as cur:
        cur.execute("SELECT id FROM core.caso WHERE origen = 'encuesta_ciudadana' AND estado = 'en_revision' AND entidad_id IS NOT NULL")
        ids = [r[0] for r in cur.fetchall()]
        if ids:
            cur.execute("DELETE FROM core.caso_habilidad WHERE caso_id = ANY(%s)", (ids,))
            cur.execute("DELETE FROM core.caso_opcion WHERE caso_id = ANY(%s)", (ids,))
            cur.execute("DELETE FROM core.caso WHERE id = ANY(%s)", (ids,))
    conn.commit()
    return len(ids)


# ---------------------------------------------------------------- ai-service
def pedir_caso(g: Grupo, timeout: int = 240) -> Grupo:
    cuerpo = json.dumps({"entidad": g.entidad, "canal": g.canal, "comentarios": g.comentarios, "tramites": g.tramites}).encode()
    req = urllib.request.Request(f"{AI_URL}/lucero/caso-encuesta", data=cuerpo, headers={"content-type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as res:
            g.caso = json.load(res)
    except urllib.error.HTTPError as e:
        detalle = e.read().decode(errors="replace")[:300]
        g.error = f"HTTP {e.code}: {detalle}"
    except (urllib.error.URLError, TimeoutError) as e:
        g.error = f"ai-service no responde en {AI_URL} ({e})"
    return g


# ---------------------------------------------------------------- reporte
def reporte(grupos: list[Grupo]) -> str:
    out = ["# Casos sembrados desde encuestas ciudadanas", "",
           "Revisa cada caso contra sus comentarios antes de publicarlo en /secretaria/casos: que no tenga nombres, "
           "documentos ni radicados, que sea fiel a lo que contó la ciudadanía y que la mejor opción lo sea de verdad.", ""]
    for g in grupos:
        c = g.caso or {}
        cid = g.extra.get("caso_id")
        out += [f"## {'Caso ' + str(cid) if cid else 'Sin guardar'} · {g.entidad} · {g.canal}", ""]
        if g.error:
            out += [f"**Error:** {g.error}", ""]
        if g.anonimizado:
            out += ["⚠️ Revisar datos personales: el filtro local borró nombres o números de los comentarios.", ""]
        elif g.extra.get("datos_personales"):
            out += ["⚠️ Revisar datos personales: el caso generado tiene algo con pinta de dato personal.", ""]
        out += [f"Respuestas de origen (staging.encuesta_canal_respuesta.id): {', '.join(str(r.id) for r in g.respuestas)}", "",
                "**Comentarios enviados (anonimizados)**", ""] + [f"- {x}" for x in g.comentarios] + [""]
        if c:
            out += [f"**{c['titulo']}** · eje {c['eje']} · {', '.join(c.get('habilidades') or [])}"
                    + (f" · {c['poblacion']}" if c.get("poblacion") else ""), "", c["situacion"], ""]
            out += [f"{i}. {'✅' if o['es_mejor'] else '◻️'} {o['texto']} — _{o['explicacion']}_" for i, o in enumerate(c["opciones"], 1)]
            out += ["", f"Referencia: {c.get('referencia_manual') or '—'}", ""]
    return "\n".join(out)


# ---------------------------------------------------------------- main
def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--n", type=int, default=12, help="casos a generar, uno por entidad (por defecto 12)")
    ap.add_argument("--comentarios", type=int, default=6, help="comentarios por caso (por defecto 6)")
    ap.add_argument("--minimo", type=int, default=2, help="comentarios útiles mínimos para usar una entidad")
    ap.add_argument("--entidad", type=int, action="append", help="solo estas entidades (id); se puede repetir")
    ap.add_argument("--paralelo", type=int, default=3, help="llamadas simultáneas al ai-service")
    ap.add_argument("--ver", action="store_true", help="no llama a la IA ni escribe: muestra lo que mandaría")
    ap.add_argument("--borrar", action="store_true", help="borra los casos sembrados que siguen en revisión")
    args = ap.parse_args(argv)

    import psycopg

    with psycopg.connect(DB) as conn:
        if args.borrar:
            print(f"Borrados {borrar(conn)} casos sembrados en revisión.")
            return 0

        with conn.cursor() as cur:
            cur.execute(SQL_CANDIDATAS)
            respuestas = [Respuesta(*fila) for fila in cur.fetchall()]
            cur.execute(SQL_YA_SEMBRADAS)
            ya = {r[0] for r in cur.fetchall()}
        if not respuestas:
            print("No hay comentarios ciudadanos en staging. Corre antes etl/cargar_encuestas.py.", file=sys.stderr)
            return 1

        grupos = agrupar(respuestas, args.comentarios, args.minimo)
        if args.entidad:
            grupos = [g for g in grupos if g.entidad_id in set(args.entidad)]
        else:
            saltadas = [g for g in grupos if g.entidad_id in ya]
            grupos = [g for g in grupos if g.entidad_id not in ya]
            if saltadas:
                print(f"Se saltan {len(saltadas)} entidades que ya tienen caso sembrado (--entidad ID para forzar).")
        print(f"{len(respuestas)} respuestas insatisfechas con texto → {len(grupos)} entidades con material.")

        if not grupos:
            print("Nada que sembrar.")
            return 0

        if args.ver:
            for g in grupos[: args.n]:
                marca = "  ⚠️ anonimizado" if g.anonimizado else ""
                print(f"\n# {g.entidad} (id {g.entidad_id}) · {g.canal} · {g.disponibles} comentarios útiles{marca}")
                for c in g.comentarios:
                    print(f"  - {c}")
            return 0

        try:
            urllib.request.urlopen(f"{AI_URL}/salud", timeout=10).close()
        except (urllib.error.URLError, TimeoutError) as e:
            print(f"El ai-service no responde en {AI_URL} ({e}). Arráncalo (README, paso 3) o fija AI_URL.", file=sys.stderr)
            return 1

        hechos: list[Grupo] = []
        fallidos: list[Grupo] = []
        pendientes = list(grupos)
        with ThreadPoolExecutor(max_workers=max(1, args.paralelo)) as pool:
            while pendientes and len(hechos) < args.n:
                lote, pendientes = pendientes[: args.n - len(hechos)], pendientes[args.n - len(hechos):]
                for g in pool.map(pedir_caso, lote):
                    if g.caso is None:
                        print(f"  ✗ {g.entidad}: {g.error}", file=sys.stderr)
                        fallidos.append(g)
                        continue
                    with conn.cursor() as cur:
                        caso_id = guardar(cur, g)
                    conn.commit()
                    hechos.append(g)
                    alerta = "  ⚠️ revisar datos personales" if g.extra["datos_personales"] else ""
                    print(f"  ✓ caso {caso_id} · {g.entidad} · {g.canal} · «{g.caso['titulo']}»{alerta}")

    if hechos:
        REPORTE.parent.mkdir(parents=True, exist_ok=True)
        REPORTE.write_text(reporte(hechos + fallidos), encoding="utf-8")
        print(f"\n{len(hechos)} casos en revisión de {len({g.entidad_id for g in hechos})} entidades. "
              f"Revísalos con {REPORTE.relative_to(RAIZ)} y publícalos en /secretaria/casos.")
    if len(hechos) < args.n:
        print(f"Faltaron {args.n - len(hechos)} casos para llegar a {args.n}.", file=sys.stderr)
    return 0 if hechos else 1


if __name__ == "__main__":
    sys.exit(main())
