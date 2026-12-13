"""Genera datos SIMULADOS de entrenamiento para poder mostrar los tableros.

No existen datos reales de asistencia por persona en este repositorio (el Power BI de la
Secretaría no es público). Este script crea, de forma determinista (semilla fija):

- Personas que atienden a la ciudadanía en las entidades reales del catálogo
  (correo `sim-<n>@demo.confia`, vinculación con fuente 'simulado').
- Sesiones 2025 y 2026 de los cursos del Plan 2026 (facilitador termina en '(simulado)').
- Asistencias, certificaciones (≥ 3 sesiones válidas en el año), feedback de sesión,
  recordación a 3 meses, actividad en Confía y calificaciones del QR ciudadano
  en 5 entidades piloto desde el 1 de octubre de 2026.
- Historia para Daniela (daniela@demo.confia): certificada en 2025, 2 sesiones en 2026.
- Próximas sesiones de enero de 2027 con enlace de inscripción de ejemplo (Bookings) e
  inscripciones, y parejas de compis del cuidado con sus actividades (para el boletín).
  Usan su propia semilla, así que no cambian el resto de los datos.

Todo lo simulado se borra y se vuelve a crear en cada corrida.  En pantalla se muestra
la etiqueta "datos simulados".

Uso:  python etl/simular_piloto.py            (DATABASE_URL o postgresql://confia:confia@localhost:5432/confia)
      python etl/simular_piloto.py --borrar   (solo borra lo simulado)
"""
import hashlib
import math
import os
import random
import secrets
import sys
from datetime import date, datetime, time, timedelta, timezone

import psycopg

DB = os.environ.get("DATABASE_URL", "postgresql://confia:confia@localhost:5432/confia")
HOY = date(2026, 12, 12)
INICIO_PILOTO = date(2026, 10, 1)
BOGOTA = timezone(timedelta(hours=-5))
R = random.Random(2026)

PILOTO = [
    "Secretaría General Alcaldía Mayor de Bogotá",
    "Secretaría Distrital de Hacienda - SDH",
    "Secretaría Distrital de Planeación - SDP",
    "Secretaría Distrital de Integración Social - SDIS",
    "Secretaría de Educación del Distrito - SED",
]

NOMBRES = ("Ana Laura Camila Daniela Diana Valentina Paola Natalia Carolina Juliana Sandra Luz Marta "
           "Gloria Adriana Lorena Yuliana Catalina Mónica Paula Andrea Sofía Mariana Ángela Patricia "
           "Juan Carlos Andrés Felipe Jorge Luis Miguel David Santiago Sebastián Óscar Javier Diego "
           "Fernando Camilo Julián Mauricio Ricardo Nicolás Esteban Alejandro Hernán Wilson Edwin").split()
APELLIDOS = ("Rodríguez Gómez González Martínez García López Hernández Sánchez Ramírez Pérez Díaz "
             "Moreno Rojas Vargas Torres Castro Romero Suárez Ortiz Rubio Cárdenas Pineda Cancino "
             "Peña Quintero Urango Mejía Ospina Restrepo Jiménez Ríos Parra Salazar Arango Bermúdez "
             "Cifuentes Guerrero Beltrán Forero Garzón Acosta Velásquez Medina Cortés Niño Barrera").split()

# Comentarios SIMULADOS del feedback de sesión (qué mejorar / qué aplicaré). Salen de un generador aparte
# (RC) para no mover el resto de la simulación. Cada tema tiene variantes para que la IA tenga qué agrupar.
RC = random.Random(2027)
MEJORAR = {
    "teorica": ["Muy teórica, faltó practicar con casos reales.", "Más casos prácticos y menos diapositivas.",
                "Quisiera ensayar situaciones difíciles, no solo escuchar.", "Faltó un role play de un ciudadano molesto."],
    "larga": ["Demasiado larga para un día de atención.", "Dos horas es mucho; mejor dos sesiones cortas.",
              "Al final ya nadie estaba poniendo atención por lo larga."],
    "horario": ["El horario choca con la hora pico del punto de atención.", "Que no sea a las 8 a. m., es cuando más gente llega.",
                "Nos toca dejar la ventanilla sola para asistir."],
    "teams": ["Se cortaba el audio en Teams.", "Casi todos con la cámara apagada, poca interacción.",
              "Faltó tiempo para responder las preguntas del chat."],
    "moodle": ["Los videos son muy largos; mejor cápsulas cortas.", "En Moodle no hay a quién preguntarle las dudas.",
               "La plataforma se cae y se pierde el avance."],
    "salon": ["El salón era pequeño y hacía calor.", "Arrancó tarde y tuvimos que salir antes para volver al punto."],
    "poblaciones": ["Más ejemplos de atención a personas con discapacidad.", "Faltó cómo atender a migrantes venezolanos.",
                    "Me gustaría ver casos con personas mayores y lenguaje claro."],
    "material": ["Sería útil un material corto para tener en el puesto.", "Compartir las diapositivas después de la sesión."],
    "confia": ["El flyer para llevar sirvió, pero el QR no abrió en mi celular.", "Lucero ayuda, pero quisiera casos de mi propia entidad.",
               "Me gustaría que el recordatorio llegara por WhatsApp y no por correo."],
}
APLICARE = [
    "Voy a confirmar que la persona entendió antes de cerrar la atención.", "Explicar los trámites en pasos cortos.",
    "Respirar y validar la emoción antes de responder a alguien molesto.", "Quitar las siglas de mis respuestas escritas.",
    "Revisar la oferta distrital antes de decir que no es con nosotros.", "Hablar de frente y despacio con personas mayores.",
    "Usar el protocolo de lenguaje claro en los correos.", "Preguntar el nombre y usarlo durante la atención.",
    "Tomar pausas cortas cuando la fila está muy pesada.", "Ofrecer el canal virtual a quien no puede volver al punto.",
]


def comentarios(s, sat, confia):
    """(que_aplicare, que_mejorar) simulados según la modalidad, la satisfacción y si ya había piloto."""
    temas = ["poblaciones", "material", "horario"]
    if sat <= 3:
        temas += ["teorica", "teorica", "larga"]
    temas += {"virtual_sincronica": ["teams", "teams"], "virtual_asincronica": ["moodle", "moodle", "larga"],
              "presencial": ["salon", "teorica"]}[s["modalidad"]]
    if confia:
        temas += ["confia"]
    mejorar = RC.choice(MEJORAR[RC.choice(temas)]) if RC.random() < (0.6 if sat <= 3 else 0.35) else None
    aplicare = RC.choice(APLICARE) if RC.random() < 0.45 else None
    return aplicare, mejorar


APRENDIZAJES = [
    "Ahora explico el trámite en pasos cortos y confirmo que la persona entendió.",
    "Uso el protocolo de persona mayor: hablo de frente y despacio.",
    "Cuando alguien llega molesto, primero valido la emoción y después explico.",
    "Cambié las respuestas escritas para que no tengan siglas.",
    "Reviso la oferta distrital antes de decir que no es con nosotros.",
]


def ts(d: date, hora: int = 9, minuto: int = 0) -> datetime:
    return datetime.combine(d, time(hora, minuto), BOGOTA)


def semana_iso(d: date) -> str:
    y, w, _ = d.isocalendar()
    return f"{y}-W{w:02d}"


def borrar(cur):
    cur.execute("CREATE TEMP TABLE sim_p ON COMMIT DROP AS SELECT id FROM core.persona WHERE correo LIKE 'sim-%@demo.confia'")
    cur.execute("CREATE TEMP TABLE sim_s ON COMMIT DROP AS SELECT id FROM core.sesion WHERE facilitador LIKE '%(simulado)'")
    demo = "(SELECT id FROM sim_p UNION SELECT id FROM core.persona WHERE correo LIKE '%@demo.confia')"
    for tabla in ["calificacion_ciudadana", "actividad", "certificacion", "qr_servidor"]:
        cur.execute(f"DELETE FROM core.{tabla} WHERE persona_id IN {demo}")
    for tabla in ["recordacion_respuesta", "feedback_sesion", "asistencia", "inscripcion"]:
        cur.execute(f"DELETE FROM core.{tabla} WHERE sesion_id IN (SELECT id FROM sim_s) OR persona_id IN (SELECT id FROM sim_p)")
    cur.execute("DELETE FROM core.compi_actividad WHERE pareja_id IN (SELECT id FROM core.compi_pareja "
                "WHERE persona_a IN (SELECT id FROM sim_p) OR persona_b IN (SELECT id FROM sim_p))")
    cur.execute("DELETE FROM core.compi_pareja WHERE persona_a IN (SELECT id FROM sim_p) OR persona_b IN (SELECT id FROM sim_p)")
    # mensaje_saliente: informes enviados (o en cola) a los enlaces simulados
    for tabla in ["rol_usuario", "vinculacion", "evento_luces", "practica_intento", "ruta_item", "mensaje_saliente"]:
        cur.execute(f"DELETE FROM core.{tabla} WHERE persona_id IN (SELECT id FROM sim_p)")
    cur.execute("DELETE FROM core.persona WHERE id IN (SELECT id FROM sim_p)")
    cur.execute("DELETE FROM core.sesion WHERE id IN (SELECT id FROM sim_s)")


def copiar(cur, tabla, columnas, filas):
    with cur.copy(f"COPY core.{tabla} ({', '.join(columnas)}) FROM STDIN") as cp:
        for f in filas:
            cp.write_row(f)


def crear_sesiones(cur, cursos, entidades_grandes):
    """Sesiones 2025 (feb–nov) y 2026 (feb–10 dic). Devuelve lista de dicts."""
    sesiones = []
    for anio, fin in [(2025, date(2025, 11, 28)), (2026, date(2026, 12, 10))]:
        d = date(anio, 2, 2)
        while d <= fin:
            # más oferta en mar–may y ago–oct (como el Power BI)
            pico = 1.6 if d.month in (3, 4, 5, 8, 9, 10) else 1.0
            n = max(1, round(R.gauss(1.8 * pico, 0.6)))
            for _ in range(n):
                curso = R.choices(cursos, weights=[3 if c[2] == 1 else 2 if c[2] == 2 else 1 for c in cursos])[0]
                modalidad = R.choices(["presencial", "virtual_sincronica", "virtual_asincronica"], [45, 40, 15])[0]
                dia = d + timedelta(days=R.choice([0, 1, 2, 2, 3]))  # miércoles más frecuente
                if dia > fin:
                    continue
                sesiones.append({
                    "curso_id": curso[0], "modalidad": modalidad, "inicio": ts(dia, R.choice([8, 9, 10, 14])),
                    "dia": dia, "anio": anio,
                    "anfitriona": R.choice(entidades_grandes) if modalidad == "presencial" else None,
                    "cupo": R.choice([30, 35, 40, 60]) if modalidad == "presencial" else None,
                    "calidad": R.gauss(0, 0.35) + (0.25 if curso[2] == 3 else 0),
                })
            d += timedelta(days=7)
    with cur.copy("COPY core.sesion (curso_id, modalidad, inicio, duracion_min, entidad_anfitriona_id, facilitador, cupo) FROM STDIN") as cp:
        for s in sesiones:
            cp.write_row((s["curso_id"], s["modalidad"], s["inicio"], 120 if s["modalidad"] != "virtual_asincronica" else 240,
                          s["anfitriona"], R.choice(["Equipo SG", "Equipo SG", "DASCD", "Enlace entidad"]) + " (simulado)", s["cupo"]))
    cur.execute("SELECT id FROM core.sesion WHERE facilitador LIKE '%(simulado)' ORDER BY id")
    for s, (sid,) in zip(sesiones, cur.fetchall()):
        s["id"] = sid
    return sesiones


RB = random.Random(2028)  # semilla aparte: lo del boletín no altera el resto de la simulación
TIPOS_COMPI = ["sesion_juntos", "almuerzo_de_casos", "caso_compartido", "reto_semanal"]


def crear_proximas(cur, cursos, entidades_grandes, perfiles):
    """Oferta de enero de 2027 (después de vacaciones) con enlace de inscripción de ejemplo e inscripciones."""
    proximas = []
    for semana in range(3):
        lunes = date(2027, 1, 12) + timedelta(days=7 * semana)
        for curso in RB.sample(cursos, 3):
            modalidad = RB.choices(["presencial", "virtual_sincronica", "virtual_asincronica"], [45, 45, 10])[0]
            dia = lunes + timedelta(days=RB.choice([0, 1, 2, 2, 3]))
            proximas.append((curso[0], modalidad, ts(dia, RB.choice([8, 9, 10, 14])),
                             120 if modalidad != "virtual_asincronica" else 240,
                             RB.choice(entidades_grandes) if modalidad == "presencial" else None,
                             RB.choice(["Equipo SG", "DASCD"]) + " (simulado)",
                             RB.choice([30, 35, 40]) if modalidad == "presencial" else RB.choice([80, 100, None])))
    ids = []
    for f in proximas:
        cur.execute("INSERT INTO core.sesion (curso_id, modalidad, inicio, duracion_min, entidad_anfitriona_id, facilitador, cupo) "
                    "VALUES (%s, %s, %s, %s, %s, %s, %s) RETURNING id", f)
        sid = cur.fetchone()[0]
        cur.execute("UPDATE core.sesion SET inscripcion_url = %s WHERE id = %s", (f"https://bookings.demo.confia/sesion/{sid}", sid))
        ids.append((sid, f[6]))
    inscripciones = []
    for sid, cupo in ids:
        for p in RB.sample(perfiles, RB.randint(8, int((cupo or 60) * 0.8))):
            inscripciones.append((sid, p["id"], "bookings", ts(date(2026, 12, RB.randint(1, 12)), RB.randint(7, 18))))
    copiar(cur, "inscripcion", ["sesion_id", "persona_id", "fuente", "en"], inscripciones)
    return len(proximas), len(inscripciones)


def crear_compis(cur, perfiles, piloto_ids, historial):
    """Parejas de compis del cuidado en las entidades piloto (misma entidad) desde octubre de 2026."""
    por_entidad = {}
    for pf in perfiles:
        if pf["entidad"] in piloto_ids and 2026 in historial.get(pf["id"], {}):
            por_entidad.setdefault(pf["entidad"], []).append(pf["id"])
    parejas = []
    for gente in por_entidad.values():
        RB.shuffle(gente)
        for a, b in zip(gente[0:60:2], gente[1:60:2]):
            parejas.append((min(a, b), max(a, b), date(2026, 10, 1) + timedelta(days=RB.randint(0, 45))))
    copiar(cur, "compi_pareja", ["persona_a", "persona_b", "desde"], parejas)
    cur.execute("SELECT id, desde FROM core.compi_pareja WHERE persona_a IN (SELECT id FROM core.persona WHERE correo LIKE 'sim-%%@demo.confia')")
    actividades = []
    for pid, desde in cur.fetchall():
        dias = (date(2026, 12, 11) - desde).days
        for _ in range(int(RB.expovariate(1 / 2.5))):
            ambos = RB.random() < 0.8
            actividades.append((pid, RB.choice(TIPOS_COMPI), True, ambos, desde + timedelta(days=RB.randint(0, max(0, dias)))))
    copiar(cur, "compi_actividad", ["pareja_id", "tipo", "confirmado_a", "confirmado_b", "fecha"], actividades)
    return len(parejas), len(actividades)


def main():
    with psycopg.connect(DB) as con, con.cursor() as cur:
        borrar(cur)
        if "--borrar" in sys.argv:
            con.commit()
            print("Datos simulados borrados.")
            return

        cur.execute("SELECT id, nombre, ciclo FROM core.curso ORDER BY id")
        cursos = cur.fetchall()
        cur.execute("""
            SELECT e.id, e.nombre, count(r.id)
            FROM core.entidad e
            LEFT JOIN core.entidad_alias a ON a.entidad_id = e.id
            LEFT JOIN staging.encuesta_canal_respuesta r ON r.entidad_nombre = a.alias
            WHERE e.activa AND coalesce(e.sector, '') NOT LIKE 'No identificado%'
            GROUP BY 1, 2 ORDER BY 1""")
        entidades = cur.fetchall()
        if not entidades or not cursos:
            sys.exit("Faltan entidades o cursos: corre el seed y etl/cargar_encuestas.py primero.")
        id_por_nombre = {n: i for i, n, _ in entidades}
        piloto_ids = {id_por_nombre[n] for n in PILOTO if n in id_por_nombre}
        grandes = [i for i, _, n in sorted(entidades, key=lambda e: -e[2])[:12]]

        sesiones = crear_sesiones(cur, cursos, grandes)
        por_anio = {a: [s for s in sesiones if s["anio"] == a] for a in (2025, 2026)}

        # ---------- personas y vinculaciones ----------
        personas, vinculaciones, perfiles = [], [], []
        n = 0
        for eid, nombre, respuestas in entidades:
            planta = int(min(900, max(25, 30 + math.sqrt(respuestas) * 13 + R.gauss(0, 15))))
            # qué tan juiciosa es la entidad: proporción de su planta que se entrena en 2026
            compromiso = min(0.7, max(0.03, R.betavariate(1.7, 5.5)))
            if eid in piloto_ids:
                compromiso = max(compromiso, 0.32)
            # mes en que la entidad arranca su plan de entrenamiento
            arranque = date(2026, R.choice([2, 3, 3, 4, 5, 6, 8]), 1)
            for _ in range(planta):
                n += 1
                pid = hashlib.md5(f"simulado:{n}".encode()).hexdigest()
                pid = f"{pid[:8]}-{pid[8:12]}-4{pid[13:16]}-a{pid[17:20]}-{pid[20:32]}"
                nombre_p = f"{R.choice(NOMBRES)} {R.choice(APELLIDOS)} {R.choice(APELLIDOS)}"
                inicio_atencion = HOY - timedelta(days=int(R.expovariate(1 / 1100)))
                canal = R.choices(["presencial", "telefonico", "virtual", "territorial"], [55, 20, 15, 10])[0]
                personas.append((pid, hashlib.sha256(f"simulado:{n}".encode()).digest(), nombre_p,
                                 f"sim-{n}@demo.confia", inicio_atencion))
                vinculaciones.append((pid, eid, "servidor_publico" if R.random() < 0.55 else "contratista",
                                      canal, True, min(inicio_atencion, date(2025, 1, 15)), "simulado"))
                perfiles.append({"id": pid, "entidad": eid, "canal": canal, "compromiso": compromiso,
                                 "arranque": arranque, "inicio": inicio_atencion,
                                 "habilidad": R.gauss(0, 1)})
        # Un enlace por entidad (quien recibe el informe). No atiende a la ciudadanía: no cuenta en la planta.
        enlaces = []
        for eid, nombre, _ in entidades:
            n += 1
            pid = hashlib.md5(f"simulado-enlace:{eid}".encode()).hexdigest()
            pid = f"{pid[:8]}-{pid[8:12]}-4{pid[13:16]}-a{pid[17:20]}-{pid[20:32]}"
            personas.append((pid, hashlib.sha256(f"simulado-enlace:{eid}".encode()).digest(),
                             f"{R.choice(NOMBRES)} {R.choice(APELLIDOS)} (enlace)", f"sim-enlace-{eid}@demo.confia", None))
            enlaces.append((pid, "enlace_entidad", eid))
            vinculaciones.append((pid, eid, "servidor_publico", "backoffice", False, date(2024, 1, 15), "simulado"))
        copiar(cur, "persona", ["id", "documento_hash", "nombre_mostrar", "correo", "fecha_inicio_atencion"], personas)
        copiar(cur, "rol_usuario", ["persona_id", "rol", "entidad_id"], enlaces)
        copiar(cur, "vinculacion", ["persona_id", "entidad_id", "tipo", "canal", "atiende_ciudadania", "desde", "fuente"], vinculaciones)

        # Daniela: persona demo real del login
        cur.execute("SELECT p.id, v.entidad_id FROM core.persona p JOIN core.vinculacion v ON v.persona_id = p.id AND v.hasta IS NULL "
                    "WHERE p.correo = 'daniela@demo.confia' LIMIT 1")
        daniela = cur.fetchone()

        # ---------- asistencias ----------
        asistencias, certificados, feedback, recordacion = [], [], [], []
        historial = {}  # persona -> {anio: [sesiones válidas]}

        def asistir(p, anio, k, desde):
            disponibles = [s for s in por_anio[anio] if s["dia"] >= desde]
            if not disponibles:
                return []
            k = min(k, len(disponibles))
            elegidas, cursos_vistos = [], set()
            for s in sorted(R.sample(disponibles, min(len(disponibles), k * 3)), key=lambda s: s["dia"]):
                if s["curso_id"] in cursos_vistos:
                    continue
                elegidas.append(s)
                cursos_vistos.add(s["curso_id"])
                if len(elegidas) == k:
                    break
            validas = []
            for s in elegidas:
                fuente = {"presencial": "qr_presencial", "virtual_sincronica": "teams", "virtual_asincronica": "moodle"}[s["modalidad"]]
                minutos = 120 if fuente == "qr_presencial" else (R.choice([25, 40, 95, 110, 118, 120]) if fuente == "teams" else None)
                valida = minutos is None or minutos >= 80
                asistencias.append((s["id"], p, fuente, minutos, valida, s["inicio"] + timedelta(minutes=5)))
                if valida:
                    validas.append(s)
            return validas

        def certificar(p, eid, anio, validas):
            if len(validas) < 3:
                return
            fecha = validas[2]["dia"] + timedelta(days=R.randint(1, 12))
            if fecha > HOY:
                return  # listo para certificarse: aún sin emitir
            certificados.append((p, anio, eid, fecha, len(validas), secrets.token_hex(6).upper(),
                                 ts(fecha, 18) if R.random() < 0.6 else None))

        for pf in perfiles:
            p, eid = pf["id"], pf["entidad"]
            h = historial.setdefault(p, {})
            # 2025: base de recurrencia
            if pf["inicio"] < date(2025, 6, 1) and R.random() < 0.22:
                k25 = R.choices([1, 2, 3, 4], [30, 25, 30, 15])[0]
                h[2025] = asistir(p, 2025, k25, date(2025, 2, 1))
                certificar(p, eid, 2025, h[2025])
            # 2026
            prob = pf["compromiso"] * (1.35 if 2025 in h else 1.0)
            if R.random() < min(0.95, prob):
                pesos = [34, 24, 22, 12, 8] if 2025 not in h else [22, 22, 28, 16, 12]
                k26 = R.choices([1, 2, 3, 4, 5], pesos)[0]
                desde = max(pf["arranque"], pf["inicio"]) if pf["inicio"].year == 2026 else pf["arranque"]
                h[2026] = asistir(p, 2026, k26, desde)
                certificar(p, eid, 2026, h[2026])

        if daniela:
            d_id, d_ent = daniela
            ses25 = sorted([s for s in por_anio[2025] if s["curso_id"] in (4, 7, 16)], key=lambda s: s["dia"])
            elegidas25 = []
            for s in ses25:
                if s["curso_id"] not in {e["curso_id"] for e in elegidas25}:
                    elegidas25.append(s)
            for s in elegidas25[:3]:
                asistencias.append((s["id"], d_id, "qr_presencial", 120, True, s["inicio"]))
            certificar(d_id, d_ent, 2025, elegidas25[:3])
            ses26 = [s for s in por_anio[2026] if s["curso_id"] in (5, 8) and s["dia"] < date(2026, 11, 1)]
            elegidas26 = []
            for s in sorted(ses26, key=lambda s: s["dia"]):
                if s["curso_id"] not in {e["curso_id"] for e in elegidas26}:
                    elegidas26.append(s)
            for s in elegidas26[:2]:
                fuente = {"presencial": "qr_presencial", "virtual_sincronica": "teams", "virtual_asincronica": "moodle"}[s["modalidad"]]
                asistencias.append((s["id"], d_id, fuente, None if fuente == "moodle" else 115, True, s["inicio"]))
            historial[d_id] = {2026: elegidas26[:2]}

        copiar(cur, "asistencia", ["sesion_id", "persona_id", "fuente", "minutos", "valida", "en"],
               list({(a[0], a[1]): a for a in asistencias}.values()))
        copiar(cur, "certificacion", ["persona_id", "anio", "entidad_id", "fecha", "sesiones", "codigo_verificacion", "pin_reclamado_en"],
               certificados)

        # ---------- feedback de sesión y recordación a 3 meses ----------
        sesion_por_id = {s["id"]: s for s in sesiones}
        for (sid, p, *_rest) in {(a[0], a[1]): a for a in asistencias}.values():
            s = sesion_por_id[sid]
            confia = s["dia"] >= INICIO_PILOTO  # con take-home flyer y QR desde el piloto
            if R.random() < (0.55 if confia else 0.3):
                base = 4.1 + s["calidad"] + (0.2 if confia else 0)
                sat = max(1, min(5, round(R.gauss(base, 0.7))))
                uti = max(1, min(5, round(R.gauss(base - 0.1, 0.8))))
                feedback.append((sid, p, sat, uti, *comentarios(s, sat, confia), s["inicio"] + timedelta(hours=3)))
            if s["dia"] <= HOY - timedelta(days=90) and s["anio"] == 2026 and R.random() < 0.35:
                identifica = R.random() < (0.58 + 0.08 * (s["curso_id"] % 3))
                recordacion.append((p, sid, R.choice(APRENDIZAJES) if identifica else "No recuerdo bien.", identifica,
                                    s["inicio"] + timedelta(days=90)))
        copiar(cur, "feedback_sesion", ["sesion_id", "persona_id", "satisfaccion", "utilidad", "que_aplicare", "que_mejorar", "en"], feedback)
        copiar(cur, "recordacion_respuesta", ["persona_id", "sesion_id", "aprendizaje_texto", "identifica_aprendizaje", "en"], recordacion)

        # ---------- piloto Confía: actividad y QR ciudadano ----------
        cert_fecha = {}
        for c in certificados:
            if c[1] == 2026:
                cert_fecha[c[0]] = c[3]
        actividad, calificaciones, qrs = [], [], []
        tipos = ["practica", "practica", "lucero_chat", "flashcard", "inscripcion", "feedback", "whatsapp_respuesta"]
        for pf in perfiles:
            if pf["entidad"] not in piloto_ids:
                continue
            p = pf["id"]
            entrenado = 2026 in historial.get(p, {})
            prob_mes = {10: 0.30, 11: 0.41, 12: 0.47}
            for mes, prob in prob_mes.items():
                if R.random() < prob * (1.3 if entrenado else 0.8):
                    for _ in range(R.randint(1, 9)):
                        dia = date(2026, mes, R.randint(1, 11 if mes == 12 else 28))
                        actividad.append((p, R.choice(tipos), R.choice(["pwa", "pwa", "whatsapp", "teams", "extension"]),
                                          ts(dia, R.randint(7, 19), R.randint(0, 59))))
            if pf["canal"] not in ("presencial", "telefonico") or R.random() > 0.7:
                continue
            qrs.append((p, secrets.token_urlsafe(12)))
            for _ in range(int(R.expovariate(1 / 9))):
                dia = INICIO_PILOTO + timedelta(days=R.randint(0, (HOY - INICIO_PILOTO).days))
                certificado = p in cert_fecha and cert_fecha[p] <= dia
                # mejor trato con certificado; además una tendencia leve de mejora en el piloto
                mejora = (0.6 if certificado else 0) + 0.3 * (dia - INICIO_PILOTO).days / 72 + 0.4 * pf["habilidad"]
                p_bajo = max(0.012, 0.045 - 0.015 * mejora) if pf["canal"] == "presencial" else max(0.04, 0.13 - 0.035 * mejora)
                trato = R.choices([1, 2, 3], [1, 1, 2])[0] if R.random() < p_bajo else R.choices([4, 5], [1, 4])[0]
                claridad = max(1, min(5, trato + R.choice([-1, 0, 0, 0, 1])))
                resuelto = R.random() < (0.9 if pf["canal"] == "presencial" else 0.78) + 0.02 * mejora
                calificaciones.append((p, pf["entidad"], pf["canal"], trato, claridad, max(1, min(5, trato + R.choice([-1, 0, 0]))),
                                       resuelto, resuelto and trato >= 4, certificado, ts(dia, R.randint(8, 16), R.randint(0, 59))))
        copiar(cur, "actividad", ["persona_id", "tipo", "canal", "en"], actividad)
        copiar(cur, "qr_servidor", ["persona_id", "token"], qrs)
        copiar(cur, "calificacion_ciudadana", ["persona_id", "entidad_id", "canal", "trato", "claridad", "tiempo", "resuelto",
                                               "recomendaria", "servidor_certificado", "en"], calificaciones)

        # ---------- boletín: próximas sesiones y compis (semilla aparte) ----------
        n_prox, n_insc = crear_proximas(cur, cursos, grandes, perfiles)
        n_parejas, n_act = crear_compis(cur, perfiles, piloto_ids, historial)

        cur.execute("REFRESH MATERIALIZED VIEW analytics.mv_entidad_avance")
        cur.execute("REFRESH MATERIALIZED VIEW analytics.mv_entidad_calificacion_mes")
        con.commit()

        listos = sum(1 for h in historial.values() if len(h.get(2026, [])) >= 3)
        print(f"Simulado: {len(personas):,} personas en {len(entidades)} entidades · {len(sesiones)} sesiones · "
              f"{len(asistencias):,} asistencias · {len(certificados):,} certificaciones · {listos:,} con ≥3 sesiones en 2026 · "
              f"{len(feedback):,} feedback · {len(recordacion):,} recordación · {len(actividad):,} actividad · "
              f"{len(calificaciones):,} calificaciones QR · {n_prox} sesiones de enero 2027 ({n_insc} inscripciones) · "
              f"{n_parejas} parejas de compis ({n_act} actividades)")


if __name__ == "__main__":
    main()
