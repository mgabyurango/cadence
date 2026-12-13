"""Dos perfiles de funcionario para la demo (datos SIMULADOS, marcados con fuente 'simulado' y referencia 'demo:'):

- Daniela (daniela@demo.confia) EMPIEZA: aprobó solo el primer curso de Fundamentos (F-TEC-01).
- Camilo (camilo@demo.confia) va AVANZADO:
  - Certificado en 2025 con la regla anterior.
  - Fundamentos 2026 completo, con evaluación integradora y diploma.
  - Diagnóstico hecho y ruta Cultivando aceptada, con 8 de 12 UA.
  - QR con calificaciones de la ciudadanía y sus Puntos de Confianza.
  - Racha semanal (meta de 3 días, con una semana de pausa), compi del cuidado con actividades
    y una pendiente por confirmar.
- Liga de la semana de su entidad: práctica simulada de las personas simuladas del piloto,
  de octubre de 2026 a enero de 2027 (la app solo cuenta lo que ya pasó).

El diagnóstico y la ruta de Camilo salieron del motor real de P2 (POST /api/academico/diagnostico con las respuestas del
caso «Andrés» de lib/academico/diagnostico_confianza_v2.json) y se guardaron en etl/datos/perfil_avanzado_diagnostico.json.
Así la ruta es la que daría la app, sin depender de Node aquí.

Se corre DESPUÉS de etl/simular_piloto.py y etl/simular_academico.py. Es determinista y se puede repetir.
Si un usuario no existe (crear-usuario.mjs), se lo salta.

Uso:  python etl/perfiles_demo.py      (DATABASE_URL o postgresql://confia:confia@localhost:5432/confia)
"""
import json
import os
import random
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path

import psycopg
from psycopg.types.json import Jsonb

DB = os.environ.get("DATABASE_URL", "postgresql://confia:confia@localhost:5432/confia")
BOGOTA = timezone(timedelta(hours=-5))
R = random.Random(31)
FUNDAMENTOS = ["F-TEC-01", "F-TEC-02", "F-TEC-03", "F-TEC-04", "F-EST-01", "F-EST-02", "F-EST-03", "F-SOC-01", "F-SOC-02"]
# Cursos de la ruta de Camilo que ya aprobó (4 × 2 UA = 8 de 12). Le faltan los objetivos TEC-02 y TEC-06.
CULTIVANDO_HECHOS = [("C-TEC-03-1", date(2026, 8, 19)), ("C-TEC-04-1", date(2026, 9, 16)),
                     ("C-TEC-05-1", date(2026, 10, 21)), ("C-TEC-01-1", date(2026, 11, 18))]
DIAGNOSTICO = json.loads((Path(__file__).parent / "datos" / "perfil_avanzado_diagnostico.json").read_text())
COMENTARIOS = [
    "Me explicó paso a paso y sin afán.", "Muy amable, me resolvió todo en una sola llamada.",
    "Me dijo exactamente qué documentos llevar.", "Atento y claro, gracias.", "Se notó que sabía del tema.",
]


def ts(d: date, hora: int = 10, minuto: int = 0) -> datetime:
    return datetime.combine(d, time(hora, minuto), BOGOTA)


def persona(cur, correo):
    cur.execute("""SELECT p.id, v.entidad_id FROM core.persona p
                   LEFT JOIN core.vinculacion v ON v.persona_id = p.id AND v.hasta IS NULL
                   WHERE p.correo = %s LIMIT 1""", (correo,))
    return cur.fetchone()


def borrar_academico(cur, pid):
    cur.execute("DELETE FROM academico.ua_consumo WHERE persona_id = %s", (pid,))
    cur.execute("DELETE FROM academico.diploma WHERE persona_id = %s", (pid,))
    cur.execute("DELETE FROM academico.ruta WHERE persona_id = %s", (pid,))
    cur.execute("DELETE FROM academico.resultado_familia WHERE intento_id IN "
                "(SELECT id FROM academico.diagnostico_intento WHERE persona_id = %s)", (pid,))
    for t in ["diagnostico_intento", "actividad_aprobada", "evaluacion_integradora"]:
        cur.execute(f"DELETE FROM academico.{t} WHERE persona_id = %s", (pid,))


def aprobar(cur, pid, curso, dia, puntaje=0.9):
    cur.execute("INSERT INTO academico.actividad_aprobada (persona_id, curso_id, puntaje, fuente, aprobado_en) "
                "VALUES (%s, %s, %s, 'simulado', %s)", (pid, curso, None if curso.startswith("F-SOC") else puntaje, ts(dia)))


def daniela(cur, pid):
    borrar_academico(cur, pid)
    cur.execute("DELETE FROM core.evento_luces WHERE persona_id = %s", (pid,))   # empieza de cero (también lo de pruebas a mano)
    cur.execute("DELETE FROM core.practica_intento WHERE persona_id = %s", (pid,))
    for t in ["leccion_progreso", "repaso_clave"]:
        cur.execute(f"SELECT to_regclass('academico.{t}') IS NOT NULL")
        if cur.fetchone()[0]:
            cur.execute(f"DELETE FROM academico.{t} WHERE persona_id = %s", (pid,))
    aprobar(cur, pid, "F-TEC-01", date(2026, 12, 4), 0.85)


def sesiones(cur, anio, k, antes):
    """Las k primeras sesiones presenciales simuladas del año, de cursos distintos."""
    cur.execute("""SELECT DISTINCT ON (curso_id) id, inicio FROM core.sesion
                   WHERE facilitador LIKE '%%(simulado)' AND modalidad = 'presencial'
                     AND extract(year FROM inicio AT TIME ZONE 'America/Bogota') = %s AND inicio < %s
                   ORDER BY curso_id, inicio""", (anio, ts(antes)))
    return sorted(cur.fetchall(), key=lambda s: s[1])[:k]


def camilo(cur, pid, entidad):
    borrar_academico(cur, pid)
    for t in ["calificacion_ciudadana", "qr_servidor", "certificacion"]:
        cur.execute(f"DELETE FROM core.{t} WHERE persona_id = %s", (pid,))
    cur.execute("DELETE FROM core.evento_luces WHERE persona_id = %s", (pid,))
    cur.execute("DELETE FROM core.asistencia WHERE persona_id = %s", (pid,))

    # Trayectoria con la regla anterior: 3 sesiones y certificado en 2025; 4 sesiones en 2026
    s25, s26 = sesiones(cur, 2025, 3, date(2025, 10, 1)), sesiones(cur, 2026, 4, date(2026, 7, 1))
    for sid, inicio in s25 + s26:
        cur.execute("INSERT INTO core.asistencia (sesion_id, persona_id, fuente, minutos, valida, en) "
                    "VALUES (%s, %s, 'qr_presencial', 120, true, %s)", (sid, pid, inicio + timedelta(minutes=5)))
    if len(s25) == 3:
        fecha = s25[-1][1].astimezone(BOGOTA).date() + timedelta(days=6)
        cur.execute("INSERT INTO core.certificacion (persona_id, anio, entidad_id, fecha, sesiones, codigo_verificacion, pin_reclamado_en) "
                    "VALUES (%s, 2025, %s, %s, 3, 'SIMCAM2025', %s)", (pid, entidad, fecha, ts(fecha, 18)))

    # Fundamentos 2026 completo: 9 cursos, integradora y diploma (db/012 registra la certificación 2026)
    for i, curso in enumerate(FUNDAMENTOS):
        aprobar(cur, pid, curso, date(2026, 4, 1) + timedelta(days=9 * i), round(R.uniform(0.82, 0.97), 2))
    cur.execute("INSERT INTO academico.evaluacion_integradora (persona_id, intento, puntaje, errores_criticos, fuente, en) "
                "VALUES (%s, 1, 0.92, 0, 'simulado', %s)", (pid, ts(date(2026, 7, 20), 15)))
    cur.execute("INSERT INTO academico.diploma (persona_id, programa, numero, codigo, emitido_en) "
                "VALUES (%s, 'fundamentos', 1, 'FUN-2026-SIMCAM01', %s)", (pid, ts(date(2026, 7, 22), 16)))

    cur.execute("INSERT INTO core.evento_luces (persona_id, motivo, luces, referencia, semana_iso, en) "
                "VALUES (%s, 'diploma_fundamental', 300, 'fundamentos', '2026-W30', %s)", (pid, ts(date(2026, 7, 22), 16)))

    # Diagnóstico y ruta Cultivando (del motor real, ver arriba)
    it = DIAGNOSTICO["intento"]
    cur.execute("""INSERT INTO academico.diagnostico_intento (persona_id, version_id, estado, contexto, respuestas, creado_en, actualizado_en, enviado_en)
                   VALUES (%s, %s, 'enviado', %s, %s, %s, %s, %s) RETURNING id""",
                (pid, it["version_id"], Jsonb(it["contexto"]), Jsonb(it["respuestas"]),
                 ts(date(2026, 7, 27), 9), ts(date(2026, 7, 28), 11), ts(date(2026, 7, 28), 11)))
    intento = cur.fetchone()[0]
    for f in DIAGNOSTICO["resultado_familia"]:
        cur.execute("""INSERT INTO academico.resultado_familia (intento_id, familia_id, k, r, c, s, p, nivel, incierta, discrepancia, fuentes)
                       VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
                    (intento, f["familia_id"], f["k"], f["r"], f["c"], f["s"], f["p"], f["nivel"], f["incierta"], f["discrepancia"], f["fuentes"]))
    ru = DIAGNOSTICO["ruta"]
    cur.execute("""INSERT INTO academico.ruta (persona_id, intento_id, version_reglas, estado, estado_oferta, motivacion,
                                               inspiracion_requerida, snapshot, eleccion, creada_en, aceptada_en)
                   VALUES (%s, %s, %s, 'aceptada', %s, %s, %s, %s, %s, %s, %s)""",
                (pid, intento, ru["version_reglas"], ru["estado_oferta"], ru["motivacion"], ru["inspiracion_requerida"],
                 Jsonb(ru["snapshot"]), Jsonb(ru["eleccion"]) if ru["eleccion"] is not None else None,
                 ts(date(2026, 7, 28), 11), ts(date(2026, 7, 29), 9)))
    for curso, dia in CULTIVANDO_HECHOS:
        aprobar(cur, pid, curso, dia, round(R.uniform(0.82, 0.95), 2))

    # QR y calificaciones de la ciudadanía (oct–dic), con sus Puntos de Confianza (5 por calificación, como en la app)
    cur.execute("INSERT INTO core.qr_servidor (persona_id, token) VALUES (%s, 'demo-camilo-qr')", (pid,))
    dia = date(2026, 10, 1)
    n = 0
    while dia <= date(2026, 12, 11):
        if dia.weekday() < 5 and R.random() < 0.45:
            trato = R.choice([5, 5, 5, 4, 4, 3])
            resuelto = R.random() < 0.85
            comentario = R.choice(COMENTARIOS) if trato >= 4 and R.random() < 0.3 else None
            en = ts(dia, R.randint(8, 16), R.randint(0, 59))
            cur.execute("""INSERT INTO core.calificacion_ciudadana (persona_id, entidad_id, canal, trato, claridad, tiempo, resuelto,
                                                                   recomendaria, comentario, servidor_certificado, en)
                           VALUES (%s, %s, 'telefonico', %s, %s, %s, %s, %s, %s, true, %s)""",
                        (pid, entidad, trato, max(1, trato - R.choice([0, 0, 1])), max(1, trato - R.choice([0, 1])),
                         resuelto, resuelto and trato >= 4, comentario, en))
            n += 1
            cur.execute("INSERT INTO core.evento_luces (persona_id, motivo, luces, referencia, semana_iso, en) "
                        "VALUES (%s, 'calificacion_recibida', 5, %s, to_char(%s::timestamptz, 'IYYY-\"W\"IW'), %s)",
                        (pid, f"demo:calificacion:{n}", en, en))
        dia += timedelta(days=1)
    # Lecciones terminadas y un caso publicado
    for i, curso in enumerate(FUNDAMENTOS + [c for c, _ in CULTIVANDO_HECHOS]):
        en = ts(date(2026, 4, 1) + timedelta(days=17 * i), 12)
        cur.execute("INSERT INTO core.evento_luces (persona_id, motivo, luces, referencia, semana_iso, en) "
                    "VALUES (%s, 'leccion', 20, %s, to_char(%s::timestamptz, 'IYYY-\"W\"IW'), %s)", (pid, f"demo:leccion:{curso}", en, en))
    en = ts(date(2026, 11, 6), 17)
    cur.execute("INSERT INTO core.evento_luces (persona_id, motivo, luces, referencia, semana_iso, en) "
                "VALUES (%s, 'caso_publicado', 100, 'demo:caso', to_char(%s::timestamptz, 'IYYY-\"W\"IW'), %s)", (pid, en, en))
    return n


# ---------- Racha, liga y compi (db/014) ----------
INICIO_PRACTICA = date(2026, 9, 28)      # lunes de la semana 40
FIN_PRACTICA = date(2027, 1, 31)
PAUSA_CAMILO = (date(2026, 11, 2), date(2026, 11, 8))   # vacaciones


def limpiar_comunidad(cur, pid):
    cur.execute("DELETE FROM core.compi_actividad WHERE pareja_id IN "
                "(SELECT id FROM core.compi_pareja WHERE persona_a = %s OR persona_b = %s)", (pid, pid))
    cur.execute("DELETE FROM core.compi_pareja WHERE persona_a = %s OR persona_b = %s", (pid, pid))
    cur.execute("DELETE FROM core.racha_pausa WHERE persona_id = %s", (pid,))
    cur.execute("DELETE FROM core.racha_ajuste WHERE persona_id = %s", (pid,))
    cur.execute("DELETE FROM core.practica_intento WHERE persona_id = %s AND contexto = 'practica'", (pid,))


def insertar_practica(cur, filas):
    """filas: [(persona_id, caso_id, en)] en una sola consulta (sirve también contra Neon)."""
    if not filas:
        return
    cur.execute("""INSERT INTO core.practica_intento (persona_id, caso_id, opcion_id, acierto, puntaje, contexto, en)
                   SELECT f.p, f.c, o.id, o.es_mejor, CASE WHEN o.es_mejor THEN 3 ELSE 1 END, 'practica', f.en
                   FROM unnest(%s::uuid[], %s::bigint[], %s::timestamptz[], %s::int[]) AS f(p, c, en, k)
                   CROSS JOIN LATERAL (SELECT id, es_mejor FROM core.caso_opcion WHERE caso_id = f.c
                                       ORDER BY es_mejor DESC, id LIMIT 1 OFFSET f.k) o""",
                ([f[0] for f in filas], [f[1] for f in filas], [f[2] for f in filas], [f[3] for f in filas]))


def semanas():
    lunes = INICIO_PRACTICA
    while lunes <= FIN_PRACTICA:
        yield lunes
        lunes += timedelta(days=7)


def comunidad(cur, daniela_pid, camilo_pid, entidad):
    cur.execute("SELECT to_regclass('core.racha_ajuste') IS NOT NULL")
    if not cur.fetchone()[0]:
        return "falta db/014: sin racha, liga ni compi"
    for pid in [x for x in (daniela_pid, camilo_pid) if x]:
        limpiar_comunidad(cur, pid)
    cur.execute("SELECT id FROM core.caso c WHERE estado = 'publicado' AND "
                "(SELECT count(*) FROM core.caso_opcion o WHERE o.caso_id = c.id) >= 2 ORDER BY id")
    casos = [r[0] for r in cur.fetchall()]
    if not casos:
        return "no hay casos publicados: sin práctica simulada"
    hechos = []
    rr = random.Random(77)

    # Liga: práctica simulada de las personas simuladas de la entidad
    if entidad:
        cur.execute("""DELETE FROM core.practica_intento WHERE contexto = 'practica' AND persona_id IN
                       (SELECT p.id FROM core.persona p JOIN core.vinculacion v ON v.persona_id = p.id AND v.hasta IS NULL
                        WHERE v.entidad_id = %s AND p.correo LIKE 'sim-%%@demo.confia')""", (entidad,))
        cur.execute("""SELECT p.id FROM core.persona p JOIN core.vinculacion v ON v.persona_id = p.id AND v.hasta IS NULL
                       WHERE v.entidad_id = %s AND v.atiende_ciudadania AND p.correo LIKE 'sim-%%@demo.confia' ORDER BY p.id""", (entidad,))
        gente = [r[0] for r in cur.fetchall()]
        filas = []
        for lunes in semanas():
            for pid in rr.sample(gente, min(len(gente), rr.randint(52, 84))):
                for d in rr.sample(range(5), rr.randint(1, 3)):
                    filas.append((pid, rr.choice(casos), ts(lunes + timedelta(days=d), rr.randint(7, 17), rr.randint(0, 59)), rr.randint(0, 1)))
        insertar_practica(cur, filas)
        hechos.append(f"liga: {len(filas)} prácticas simuladas de {len(gente)} personas")

    if camilo_pid:
        cur.execute("INSERT INTO core.racha_ajuste (persona_id, meta_dias) VALUES (%s, 3)", (camilo_pid,))
        cur.execute("INSERT INTO core.racha_pausa (persona_id, desde, hasta) VALUES (%s, %s, %s)", (camilo_pid, *PAUSA_CAMILO))
        filas = []
        for lunes in semanas():
            if PAUSA_CAMILO[0] <= lunes <= PAUSA_CAMILO[1]:
                continue
            for d in sorted(rr.sample(range(5), rr.choice([3, 3, 4]))):
                filas.append((camilo_pid, rr.choice(casos), ts(lunes + timedelta(days=d), 7, rr.randint(30, 59)), rr.choice([0, 0, 1])))
        insertar_practica(cur, filas)

        # Compi: alguien simulado de su entidad, sin pareja, mejor del mismo canal (telefónico)
        cur.execute("""SELECT p.id FROM core.persona p JOIN core.vinculacion v ON v.persona_id = p.id AND v.hasta IS NULL
                       WHERE v.entidad_id = %s AND v.atiende_ciudadania AND p.correo LIKE 'sim-%%@demo.confia'
                         AND NOT EXISTS (SELECT 1 FROM core.compi_pareja cp WHERE (cp.persona_a = p.id OR cp.persona_b = p.id) AND cp.hasta IS NULL)
                       ORDER BY (v.canal = 'telefonico') DESC, md5(p.id::text) LIMIT 1""", (entidad,))
        otra = cur.fetchone()
        if otra:
            a, b = sorted([str(camilo_pid), str(otra[0])])
            cur.execute("INSERT INTO core.compi_pareja (persona_a, persona_b, desde) VALUES (%s, %s, %s) RETURNING id",
                        (a, b, date(2026, 10, 14)))
            pareja = cur.fetchone()[0]
            hechas = [(date(2026, 10, 22), "sesion_juntos", "Miércoles de Servicio: lenguaje claro"),
                      (date(2026, 11, 12), "almuerzo_de_casos", "El caso del ciudadano que llamó tres veces"),
                      (date(2026, 11, 26), "caso_compartido", "Le pasé el caso del paz y salvo"),
                      (date(2026, 12, 3), "reto_semanal", "Respuestas sin siglas toda la semana")]
            for dia, tipo, nota in hechas:
                cur.execute("INSERT INTO core.compi_actividad (pareja_id, tipo, confirmado_a, confirmado_b, fecha, propuesta_por, nota) "
                            "VALUES (%s, %s, true, true, %s, %s, %s)", (pareja, tipo, dia, camilo_pid, nota))
                for persona in (camilo_pid, otra[0]):
                    en = ts(dia, 16)
                    cur.execute("INSERT INTO core.evento_luces (persona_id, motivo, luces, referencia, semana_iso, en) "
                                "VALUES (%s, 'learning_pal', 25, %s, to_char(%s::timestamptz, 'IYYY-\"W\"IW'), %s) "
                                "ON CONFLICT DO NOTHING", (persona, f"compi:{dia.isocalendar()[0]}-W{dia.isocalendar()[1]:02d}", en, en))
            # Pendiente: la registró su compi y le falta confirmar a Camilo
            cur.execute("""INSERT INTO core.compi_actividad (pareja_id, tipo, confirmado_a, confirmado_b, fecha, propuesta_por, nota)
                           VALUES (%s, 'almuerzo_de_casos', %s, %s, (now() AT TIME ZONE 'America/Bogota')::date - 1, %s,
                                   'Repasamos cómo orientar cuando no es nuestra competencia')""",
                        (pareja, a == str(otra[0]), b == str(otra[0]), otra[0]))
        hechos.append("Camilo: racha de 3 días por semana, compi con 4 actividades y 1 por confirmar")
    return " · ".join(hechos)


def main():
    with psycopg.connect(DB) as con, con.cursor() as cur:
        cur.execute("SELECT to_regclass('academico.diploma') IS NOT NULL")
        if not cur.fetchone()[0]:
            print("Perfiles demo: falta el sistema académico (db/009 y db/012); se omiten.")
            return
        hechos = []
        d = persona(cur, "daniela@demo.confia")
        if d:
            daniela(cur, d[0])
            hechos.append("Daniela empieza (1 de 9 cursos de Fundamentos)")
        c = persona(cur, "camilo@demo.confia")
        if c:
            n = camilo(cur, c[0], c[1])
            hechos.append(f"Camilo avanzado (Fundamentos 2026, ruta Cultivando 8/12 UA, {n} calificaciones)")
        hechos.append(comunidad(cur, d[0] if d else None, c[0] if c else None, (c or d or (None, None))[1]))
        cur.execute("REFRESH MATERIALIZED VIEW analytics.mv_entidad_avance")
        con.commit()
        print("Perfiles demo (simulado): " + (" · ".join(hechos) if hechos else "no hay usuarios demo"))


if __name__ == "__main__":
    main()
