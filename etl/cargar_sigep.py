"""Trae de SIGEP II (vía Croma) las entidades de Bogotá y SOLO el conteo de servidores y contratistas.

Uso:
    python etl/cargar_sigep.py                 # carga lo que alcance hoy (piloto primero)
    python etl/cargar_sigep.py --plan          # muestra el emparejamiento y qué consultaría, sin gastar conteos
    python etl/cargar_sigep.py --forzar        # vuelve a contar aunque el conteo tenga menos de 7 días

Requiere CROMA_API_KEY (en el entorno o en el .env de la raíz del repo) y DATABASE_URL.

Reglas que respeta:
- Croma permite 100 llamadas cada 24 horas por endpoint. El script lleva la cuenta en
  data/cache/croma_llamadas.json y se detiene antes del límite (deja margen). Si Croma responde 429, para.
- Minimización (Ley 1581): de las personas solo se guarda el total. Se pide 1 resultado por página y la
  respuesta se descarta sin escribirla en ningún lado. El catálogo de entidades (dato público) se guarda
  en caché 7 días para no gastar llamadas.
- Cada entidad necesita 2 llamadas (servidores y contratistas). Con el tope diario alcanzan ~47 entidades por
  día: el piloto va primero y luego las de más planta. Lo que falte se completa al día siguiente.
- Croma cuenta hasta 1.000 personas por consulta. Si una entidad tiene más, se guarda 1.000 y se marca
  planta_sigep_minimo = true.

Hallazgo (12 dic 2026): el directorio de personas de SIGEP en Croma está muy incompleto (p. ej. 2 personas
en la Secretaría General, 0 en Hacienda). Por eso un conteo por debajo de MINIMO_CREIBLE no se guarda: la
planta de referencia sigue siendo la nómina de atención que carga el enlace. Lo que sí queda de SIGEP es el
código oficial y el NIT de cada entidad, y su nombre como alias.
"""
from __future__ import annotations

import argparse
import difflib
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
CACHE = RAIZ / "data" / "cache"
USO = CACHE / "croma_llamadas.json"
CATALOGO = CACHE / "sigep_entidades_bogota.json"
API = "https://api.croma.run"
LIMITE_DIA = 100
MARGEN = 5            # no llegar justo al límite
VIGENCIA = timedelta(days=7)
MINIMO_CREIBLE = 20   # una entidad del Distrito con menos personas en SIGEP indica directorio incompleto
DEPARTAMENTO = "BOGOTÁ. D.C."

# Emparejamientos que la similitud de nombres no resuelve (nombre en Confía -> nombre en SIGEP).
# Se completa a mano con lo que muestre `--plan`.
MANUAL: dict[str, str] = {}


# ---------------------------------------------------------------- utilidades

def leer_env() -> None:
    """Carga el .env de la raíz si existe (sin pisar variables ya definidas)."""
    ruta = RAIZ / ".env"
    if not ruta.exists():
        return
    for linea in ruta.read_text(encoding="utf-8").splitlines():
        linea = linea.strip()
        if not linea or linea.startswith("#") or "=" not in linea:
            continue
        k, v = linea.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def clave(nombre: str) -> str:
    """Igual que en cargar_encuestas.py: sin tildes, minúsculas, sin puntuación."""
    s = unicodedata.normalize("NFKD", nombre or "").encode("ascii", "ignore").decode().lower()
    return " ".join(re.sub(r"[^a-z0-9]+", " ", s).split())


VACIAS = {"de", "del", "la", "las", "los", "el", "y", "para", "e", "s", "a", "sa", "esp", "ese", "bogota", "d", "c", "dc",
          "distrital", "distrito", "alcaldia", "mayor"}


def tokens(nombre: str) -> set[str]:
    """Palabras significativas, sin la sigla final (" - IDU") y en singular simple (transportes -> transporte)."""
    sin_sigla = re.sub(r"( - [A-Za-zÁÉÍÓÚÑ.]{2,})+$", "", nombre or "")
    return {re.sub(r"(?<=[aeiou])s$", "", t) for t in clave(sin_sigla).split() if t not in VACIAS}


def sigla_de(nombre: str) -> str | None:
    m = re.search(r" - ([A-Za-zÁÉÍÓÚÑ]{2,})(?: - |$)", nombre or "")
    return clave(m.group(1)) if m else None


# ---------------------------------------------------------------- presupuesto de llamadas

class Presupuesto:
    """Cuenta las llamadas de las últimas 24 horas por endpoint (persistido en disco)."""

    def __init__(self, ruta: Path = USO, limite: int = LIMITE_DIA - MARGEN, ahora=lambda: time.time()):
        self.ruta, self.limite, self.ahora = ruta, limite, ahora
        self.datos: dict[str, list[float]] = json.loads(ruta.read_text()) if ruta.exists() else {}

    def _vigentes(self, endpoint: str) -> list[float]:
        corte = self.ahora() - 24 * 3600
        return [t for t in self.datos.get(endpoint, []) if t > corte]

    def quedan(self, endpoint: str) -> int:
        return max(0, self.limite - len(self._vigentes(endpoint)))

    def gastar(self, endpoint: str) -> None:
        self.datos[endpoint] = self._vigentes(endpoint) + [self.ahora()]
        self.ruta.parent.mkdir(parents=True, exist_ok=True)
        self.ruta.write_text(json.dumps(self.datos))


class SinPresupuesto(Exception):
    pass


class Croma:
    def __init__(self, llave: str, presupuesto: Presupuesto, enviar=None):
        self.llave, self.presupuesto = llave, presupuesto
        self.enviar = enviar or self._enviar_http

    def _enviar_http(self, ruta: str, cuerpo: dict) -> dict:
        req = urllib.request.Request(
            API + ruta, data=json.dumps(cuerpo).encode(), method="POST",
            headers={"Authorization": f"Bearer {self.llave}", "Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 429:
                raise SinPresupuesto("Croma respondió 429 (límite diario). Intenta mañana.") from e
            detalle = e.read().decode(errors="ignore")[:300]
            raise RuntimeError(f"Croma {ruta} respondió {e.code}: {detalle}") from e

    def llamar(self, ruta: str, cuerpo: dict) -> dict:
        if self.presupuesto.quedan(ruta) <= 0:
            raise SinPresupuesto(f"Sin llamadas disponibles hoy para {ruta}.")
        self.presupuesto.gastar(ruta)  # se cuenta antes: un error también gasta
        return self.enviar(ruta, cuerpo)["data"]

    def entidades_bogota(self) -> tuple[list[dict], str]:
        """Catálogo de entidades de Bogotá (caché de 7 días). Devuelve (entidades, as_of)."""
        if CATALOGO.exists():
            c = json.loads(CATALOGO.read_text())
            if datetime.fromisoformat(c["guardado"]) > datetime.now(timezone.utc) - VIGENCIA:
                return c["entidades"], c["as_of"]
        entidades, pagina, as_of = [], 1, ""
        while True:
            d = self.llamar("/co/sigep/entities-search/v1",
                            {"query": "", "department": DEPARTAMENTO, "page": pagina, "per_page": 100})
            as_of = str(d.get("as_of") or "")
            for e in d["results"]:  # datos públicos de la entidad; nos quedamos con lo necesario
                entidades.append({k: e.get(k) for k in ("sigep_code", "name", "nit", "status", "sub_order",
                                                        "administrative_sector", "legal_nature")})
            if pagina >= int(d.get("total_pages") or 1):
                break
            pagina += 1
        CACHE.mkdir(parents=True, exist_ok=True)
        CATALOGO.write_text(json.dumps({"guardado": datetime.now(timezone.utc).isoformat(), "as_of": as_of,
                                        "entidades": entidades}, ensure_ascii=False))
        return entidades, as_of

    def contar(self, sigep_code: str, tipo: str) -> tuple[int, bool, str]:
        """Total de personas de un tipo en la entidad: (total, exacto, as_of). No guarda a nadie."""
        d = self.llamar("/co/sigep/servants-search/v1",
                        {"query": "", "entity_code": str(sigep_code), "employment_type": tipo, "page": 1, "per_page": 1})
        total, exacto, as_of = int(d.get("total") or 0), bool(d.get("total_is_exact", True)), str(d.get("as_of") or "")
        del d  # la página trae datos de una persona: no se usa ni se guarda
        return total, exacto, as_of


def conteo_creible(servidores: int, contratistas: int, minimo: int = MINIMO_CREIBLE) -> bool:
    """False si el total es tan bajo que solo puede ser un directorio incompleto (no la planta real)."""
    return servidores + contratistas >= minimo


# ---------------------------------------------------------------- emparejamiento

def emparejar(nuestras: list[dict], sigep: list[dict], manual: dict[str, str] = MANUAL) -> dict[int, dict]:
    """{entidad_id: entidad_sigep}. Primero alias ya guardados y manuales, luego sigla, luego nombre parecido."""
    por_clave = {clave(e["name"]): e for e in sigep if e.get("sigep_code")}
    por_codigo = {str(e["sigep_code"]): e for e in sigep if e.get("sigep_code")}
    usados: set[str] = set()
    resultado: dict[int, dict] = {}

    def tomar(eid: int, e: dict | None) -> bool:
        if e and str(e["sigep_code"]) not in usados:
            resultado[eid] = e
            usados.add(str(e["sigep_code"]))
            return True
        return False

    # 1. ya emparejadas antes (sigep_code guardado) o manuales
    for n in nuestras:
        if n.get("sigep_code") and tomar(n["id"], por_codigo.get(str(n["sigep_code"]))):
            continue
        if n["nombre"] in manual:
            tomar(n["id"], por_clave.get(clave(manual[n["nombre"]])))
    # 2. nombre igual sin tildes ni puntuación, o igual a alguno de sus alias
    for n in nuestras:
        if n["id"] in resultado:
            continue
        for nombre in [n["nombre"], *n.get("alias", [])]:
            if tomar(n["id"], por_clave.get(clave(nombre))):
                break
    # 3. similitud por palabras (sin las genéricas) + sigla como desempate
    for n in nuestras:
        if n["id"] in resultado:
            continue
        tn, sg = tokens(n["nombre"]), (n.get("sigla") and clave(n["sigla"])) or sigla_de(n["nombre"])
        mejor, puntaje = None, 0.0
        for e in sigep:
            if not e.get("sigep_code") or str(e["sigep_code"]) in usados:
                continue
            te = tokens(e["name"])
            if not tn or not te:
                continue
            jaccard = len(tn & te) / len(tn | te)
            texto = difflib.SequenceMatcher(None, " ".join(sorted(tn)), " ".join(sorted(te))).ratio()
            p = 0.6 * jaccard + 0.4 * texto + (0.25 if sg and sg in clave(e["name"]).split() else 0)
            if p > puntaje:
                mejor, puntaje = e, p
        if puntaje >= 0.72:
            tomar(n["id"], mejor)
    return resultado


# ---------------------------------------------------------------- programa

def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--plan", action="store_true", help="solo mostrar emparejamiento y plan; no cuenta personas")
    ap.add_argument("--forzar", action="store_true", help="contar aunque el conteo tenga menos de 7 días")
    args = ap.parse_args(argv)

    leer_env()
    llave = os.environ.get("CROMA_API_KEY")
    if not llave:
        print("Falta CROMA_API_KEY. Agrégala al .env de la raíz del repo:  CROMA_API_KEY=...", file=sys.stderr)
        return 1

    import psycopg  # aquí para que las pruebas de emparejamiento no necesiten la base

    db = os.environ.get("DATABASE_URL", "postgresql://confia:confia@localhost:5432/confia")
    croma = Croma(llave, Presupuesto())
    sigep, as_of_cat = croma.entidades_bogota()
    print(f"SIGEP: {len(sigep)} entidades en {DEPARTAMENTO} (copia de Croma: {as_of_cat or 's. f.'})")

    with psycopg.connect(db) as con, con.cursor() as cur:
        cur.execute("""
            SELECT e.id, e.nombre, e.sigla, e.sigep_code, e.planta_sigep_as_of,
                   array_remove(array_agg(a.alias), NULL),
                   EXISTS (SELECT 1 FROM core.calificacion_ciudadana q WHERE q.entidad_id = e.id) AS piloto,
                   (SELECT count(*) FROM core.vinculacion v WHERE v.entidad_id = e.id AND v.hasta IS NULL) AS planta
            FROM core.entidad e LEFT JOIN core.entidad_alias a ON a.entidad_id = e.id
            WHERE e.activa GROUP BY e.id ORDER BY e.id""")
        nuestras = [dict(id=r[0], nombre=r[1], sigla=r[2], sigep_code=r[3], as_of=r[4], alias=r[5], piloto=r[6], planta=r[7])
                    for r in cur.fetchall()]
        pares = emparejar(nuestras, sigep)

        sin = [n["nombre"] for n in nuestras if n["id"] not in pares]
        print(f"Emparejadas: {len(pares)} de {len(nuestras)}")
        for n in nuestras:
            if n["id"] in pares:
                print(f"  ✓ {n['nombre'][:60]:<60} ← {pares[n['id']]['name'][:60]} ({pares[n['id']]['sigep_code']})")
        for s in sin:
            print(f"  ✗ {s}  (agrégala a MANUAL en etl/cargar_sigep.py)")

        # Guardar el emparejamiento (dato público): código, NIT y el nombre de SIGEP como alias
        for eid, e in pares.items():
            cur.execute("UPDATE core.entidad SET sigep_code = %s, nit = coalesce(nit, %s) WHERE id = %s",
                        (str(e["sigep_code"]), e.get("nit"), eid))
            cur.execute("INSERT INTO core.entidad_alias (alias, entidad_id, fuente) VALUES (%s, %s, 'sigep') "
                        "ON CONFLICT (alias) DO NOTHING", (e["name"], eid))
        con.commit()

        hoy = date.today()
        pendientes = [n for n in nuestras if n["id"] in pares
                      and (args.forzar or not n["as_of"] or n["as_of"] < hoy - VIGENCIA)]
        pendientes.sort(key=lambda n: (not n["piloto"], -n["planta"]))
        ruta = "/co/sigep/servants-search/v1"
        alcanza = croma.presupuesto.quedan(ruta) // 2
        print(f"\nPor contar: {len(pendientes)} entidades · hoy alcanzan {alcanza} (2 llamadas cada una)")
        if args.plan:
            for n in pendientes[:alcanza]:
                print(f"  · {'[piloto] ' if n['piloto'] else ''}{n['nombre']}")
            return 0

        hechas = no_creibles = 0
        try:
            for n in pendientes:
                if croma.presupuesto.quedan(ruta) < 2:
                    break
                code = pares[n["id"]]["sigep_code"]
                serv, ex1, as_of = croma.contar(code, "servidor_publico")
                contr, ex2, _ = croma.contar(code, "contratista")
                fecha = date.fromisoformat(as_of[:10]) if re.match(r"\d{4}-\d{2}-\d{2}", as_of) else hoy
                if not conteo_creible(serv, contr):
                    no_creibles += 1
                    print(f"  {n['nombre'][:55]:<55} servidores {serv:>5} · contratistas {contr:>5}  ✗ no creíble, no se guarda")
                    # se anota la fecha (sin conteos) para no gastar llamadas en ella otra vez durante 7 días
                    cur.execute("""UPDATE core.entidad SET planta_sigep_servidores = NULL, planta_sigep_contratistas = NULL,
                                          planta_sigep_as_of = %s, planta_sigep_minimo = false WHERE id = %s""", (fecha, n["id"]))
                    con.commit()
                    continue
                cur.execute("""UPDATE core.entidad SET planta_sigep_servidores = %s, planta_sigep_contratistas = %s,
                                      planta_sigep_as_of = %s, planta_sigep_minimo = %s WHERE id = %s""",
                            (serv, contr, fecha, not (ex1 and ex2), n["id"]))
                con.commit()
                hechas += 1
                tope = "" if ex1 and ex2 else "  (mínimo: Croma cuenta hasta 1.000)"
                print(f"  {n['nombre'][:55]:<55} servidores {serv:>5} · contratistas {contr:>5}{tope}")
        except SinPresupuesto as e:
            print(f"\n{e}")
        faltan = len(pendientes) - hechas - no_creibles
        print(f"\nListo: {hechas} entidades actualizadas, {no_creibles} con conteo no creíble (no se guardó)."
              + (f" Faltan {faltan}: corre de nuevo mañana." if faltan else ""))
        if no_creibles:
            print(f"Menos de {MINIMO_CREIBLE} personas en SIGEP suele ser directorio incompleto; la planta de referencia "
                  "sigue siendo la nómina que carga el enlace.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
