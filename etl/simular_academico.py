"""Avance SIMULADO en el sistema académico v2 (Fundamentos de la Confianza) para las personas del piloto simulado.

Se corre DESPUÉS de etl/simular_piloto.py. Traduce lo que simuló P1 a las reglas de certificación v2:
- Certificado 2026 por 3 sesiones  →  diploma Fundamentos 2026 (9 cursos + evaluación integradora aprobados antes).
  El certificado de 3 sesiones se reemplaza por el del diploma (db/012 lo registra en core.certificacion).
- Certificados 2025 (regla anterior) se conservan como históricos: no se revocan. Para Cultivando se pide la nueva
  certificación, así que quien certificó en 2025 y en 2026 cuenta como recurrente.
- Sin certificado 2026: 1 sesión válida → 3 pasos de Fundamentos (en curso); 2 o más → 9 pasos (a un paso).

Todo queda con fuente 'simulado'. Determinista (semilla fija). Se puede repetir.

Uso:  python etl/simular_academico.py            (DATABASE_URL o postgresql://confia:confia@localhost:5432/confia)
      python etl/simular_academico.py --borrar   (solo borra el avance académico de las personas demo)
"""
import os
import random
import sys
from datetime import date, datetime, time, timedelta, timezone

import psycopg

DB = os.environ.get("DATABASE_URL", "postgresql://confia:confia@localhost:5432/confia")
ANIO = 2026
INICIO = date(2026, 3, 2)   # arranque del ciclo 1 del Plan 2026
HOY = date(2026, 12, 12)
BOGOTA = timezone(timedelta(hours=-5))
R = random.Random(2027)
FUNDAMENTOS = ["F-TEC-01", "F-TEC-02", "F-TEC-03", "F-TEC-04", "F-EST-01", "F-EST-02", "F-EST-03", "F-SOC-01", "F-SOC-02"]
DEMO = "(SELECT id FROM core.persona WHERE correo LIKE '%@demo.confia')"
DEMO_P = DEMO.replace("%", "%%")   # dentro de consultas con parámetros


def ts(d: date, hora: int = 10) -> datetime:
    return datetime.combine(d, time(hora, R.randint(0, 59)), BOGOTA)


def fechas_antes(fin: date, k: int) -> list[date]:
    """k fechas crecientes entre el arranque del ciclo y `fin` (F-TEC-01 siempre primero)."""
    fin = max(fin, INICIO + timedelta(days=k))
    dias = sorted(R.sample(range((fin - INICIO).days), k))
    return [INICIO + timedelta(days=d) for d in dias]


def borrar(cur):
    for t in ["ua_consumo", "diploma"]:
        cur.execute(f"DELETE FROM academico.{t} WHERE persona_id IN {DEMO}")
    cur.execute(f"DELETE FROM academico.ruta WHERE persona_id IN {DEMO}")
    cur.execute(f"DELETE FROM academico.resultado_familia WHERE intento_id IN (SELECT id FROM academico.diagnostico_intento WHERE persona_id IN {DEMO})")
    for t in ["diagnostico_intento", "actividad_aprobada", "evaluacion_integradora"]:
        cur.execute(f"DELETE FROM academico.{t} WHERE persona_id IN {DEMO}")


def main():
    with psycopg.connect(DB) as con, con.cursor() as cur:
        cur.execute("SELECT to_regclass('academico.diploma') IS NOT NULL, to_regprocedure('academico.nivel(integer)') IS NOT NULL")
        if cur.fetchone() != (True, True):
            sys.exit("Faltan db/009_p2_academico.sql y db/012_p2_certificacion_v2.sql")
        borrar(cur)
        if "--borrar" in sys.argv:
            con.commit()
            print("Borrado el avance académico de las personas demo.")
            return

        # Personas demo que atienden, con su certificado 2026 (si tiene) y sus sesiones válidas 2026
        cur.execute(
            f"""SELECT p.id, c.fecha,
                       (SELECT count(DISTINCT a.sesion_id) FROM core.asistencia a JOIN core.sesion s ON s.id = a.sesion_id
                        WHERE a.persona_id = p.id AND a.valida
                          AND extract(year FROM s.inicio AT TIME ZONE 'America/Bogota') = %s)::int AS n
                FROM core.persona p
                JOIN core.vinculacion v ON v.persona_id = p.id AND v.hasta IS NULL AND v.atiende_ciudadania
                LEFT JOIN core.certificacion c ON c.persona_id = p.id AND c.anio = %s
                WHERE p.id IN {DEMO_P} ORDER BY p.id""",
            (ANIO, ANIO),
        )
        gente = cur.fetchall()

        aprobaciones, integradoras, diplomas = [], [], []
        for pid, fecha_cert, n in gente:
            if fecha_cert:   # certificado: Fundamentos completo y diploma en la fecha del certificado
                fechas = fechas_antes(fecha_cert - timedelta(days=1), len(FUNDAMENTOS) + 1)
                for curso, d in zip(FUNDAMENTOS, fechas):
                    aprobaciones.append((pid, curso, None if curso.startswith("F-SOC") else round(R.uniform(0.8, 1), 2), d))
                integradoras.append((pid, round(R.uniform(0.82, 1), 2), fechas[-1]))
                diplomas.append((pid, fecha_cert))
            elif n > 0:      # en curso (1 sesión) o a un paso (2 o más)
                k = 3 if n == 1 else 9
                for curso, d in zip(FUNDAMENTOS[:k], fechas_antes(HOY - timedelta(days=3), k)):
                    aprobaciones.append((pid, curso, None if curso.startswith("F-SOC") else round(R.uniform(0.8, 1), 2), d))

        cur.executemany(
            "INSERT INTO academico.actividad_aprobada (persona_id, curso_id, puntaje, fuente, aprobado_en) VALUES (%s, %s, %s, 'simulado', %s)",
            [(p, c, s, ts(d)) for p, c, s, d in aprobaciones],
        )
        cur.executemany(
            "INSERT INTO academico.evaluacion_integradora (persona_id, intento, puntaje, errores_criticos, fuente, en) VALUES (%s, 1, %s, 0, 'simulado', %s)",
            [(p, s, ts(d, 15)) for p, s, d in integradoras],
        )
        # El certificado de 3 sesiones de 2026 se reemplaza por el del diploma (el trigger de db/012 lo vuelve a crear)
        cur.executemany("DELETE FROM core.certificacion WHERE persona_id = %s AND anio = %s", [(p, ANIO) for p, _ in diplomas])
        cur.executemany(
            "INSERT INTO academico.diploma (persona_id, programa, numero, codigo, emitido_en) VALUES (%s, 'fundamentos', 1, %s, %s)",
            [(p, f"FUN-{ANIO}-SIM{i:05d}", ts(d, 16)) for i, (p, d) in enumerate(diplomas, 1)],
        )
        cur.execute("REFRESH MATERIALIZED VIEW analytics.mv_entidad_avance")
        cur.execute("SELECT n, count(*) FROM academico.nivel(%s) WHERE persona_id IN " + DEMO_P + " GROUP BY 1 ORDER BY 1", (ANIO,))
        niveles = dict(cur.fetchall())
        con.commit()
        print(f"Simulado (académico v2): {len(diplomas):,} diplomas Fundamentos {ANIO} · {len(aprobaciones):,} aprobaciones · "
              f"niveles {ANIO}: en curso {niveles.get(1, 0):,}, a un paso {niveles.get(2, 0):,}, cumplen {niveles.get(3, 0):,}")


if __name__ == "__main__":
    main()
