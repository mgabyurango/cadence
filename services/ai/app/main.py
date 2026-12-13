import hmac
import os

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

from . import prompts
from .cliente import MODELO, PROVEEDOR, RespuestaRechazada, estructurado
from .esquemas import (
    ClasificacionCurso,
    SolicitudClasificacion,
    AnalisisFeedback,
    CasoDesdeEncuesta,
    InformeEntidad,
    Newsletter,
    ResumenCalificacion,
    SolicitudCaso,
    SolicitudCasoEncuesta,
    SolicitudFeedbackSesion,
    SolicitudInforme,
    SolicitudNewsletter,
    SolicitudResumen,
    TurnoLucero,
)

app = FastAPI(title="Confía · ai-service", version="0.1.0")


@app.middleware("http")
async def _token(request: Request, siguiente):
    """En un despliegue público (Vercel) se pone AI_TOKEN y solo la web, que lo conoce, puede usar la IA.
    Sin AI_TOKEN (local, Docker) no se pide nada. /salud siempre responde."""
    esperado = os.environ.get("AI_TOKEN")
    if esperado and request.url.path != "/salud":
        if not hmac.compare_digest(request.headers.get("x-confia-token", ""), esperado):
            return JSONResponse({"detail": "No autorizado"}, status_code=401)
    return await siguiente(request)


@app.exception_handler(RespuestaRechazada)
async def _rechazo(_, __):
    raise HTTPException(422, "Lucero no pudo procesar este mensaje. Intenta contarlo de otra forma.")


@app.get("/salud")
def salud():
    return {"ok": True, "modelo": MODELO, "proveedor": PROVEEDOR}


@app.post("/lucero/caso", response_model=TurnoLucero)
def lucero_caso(sol: SolicitudCaso):
    """Un turno de la conversación con Lucero. Devuelve una pregunta de seguimiento o el caso final."""
    contexto = []
    if sol.entidad:
        contexto.append(f"Entidad del servidor: {sol.entidad}.")
    if sol.canal:
        contexto.append(f"Canal donde atiende: {sol.canal}.")
    mensajes = [
        {"role": "user" if m.rol == "servidor" else "assistant", "content": m.texto} for m in sol.mensajes
    ]
    if contexto and mensajes:
        mensajes[0]["content"] = " ".join(contexto) + "\n\n" + mensajes[0]["content"]
    # La salida estructurada no admite turnos de assistant como último mensaje: la conversación termina en user.
    if not mensajes or mensajes[-1]["role"] != "user":
        raise HTTPException(400, "El último mensaje debe ser del servidor.")
    respuestas_servidor = sum(1 for m in mensajes if m["role"] == "user")
    if respuestas_servidor >= MAX_RESPUESTAS:
        mensajes[-1]["content"] += "\n\n[Nota para Lucero: ya hay suficiente información. Arma el caso ahora (listo = true).]"

    turno = estructurado(prompts.LUCERO_CASO, mensajes, TurnoLucero)
    problema = _problema_caso(turno)
    if problema:
        # Un reintento con la corrección explícita; si vuelve a fallar, el servidor recibe un error claro.
        mensajes[-1]["content"] += f"\n\n[Nota para Lucero: el caso anterior era inválido ({problema}). Corrígelo.]"
        turno = estructurado(prompts.LUCERO_CASO, mensajes, TurnoLucero)
        problema = _problema_caso(turno)
        if problema:
            raise HTTPException(502, f"Lucero armó un caso inválido: {problema}")
    if not turno.listo:
        turno.caso = None
    return turno


MAX_RESPUESTAS = 5


def _problema_caso(turno: TurnoLucero) -> str | None:
    """Reglas que el esquema JSON no puede garantizar por sí solo."""
    if not turno.listo:
        return None
    if turno.caso is None:
        return "listo = true pero sin caso"
    return _problema_opciones(turno.caso)


def _problema_opciones(caso) -> str | None:
    if len(caso.opciones) != 3:
        return f"tiene {len(caso.opciones)} opciones y deben ser 3"
    mejores = sum(o.es_mejor for o in caso.opciones)
    if mejores != 1:
        return f"tiene {mejores} opciones marcadas como mejores y debe ser 1"
    return None


@app.post("/caso/desde-encuesta", response_model=CasoDesdeEncuesta)
def caso_desde_encuesta(sol: SolicitudCasoEncuesta):
    """Convierte lo que escribió una persona en la encuesta ciudadana en un caso de práctica (o lo descarta)."""
    partes = [f"Canal: {sol.canal}"]
    if sol.entidad:
        partes.append(f"Entidad: {sol.entidad}")
    if sol.tramite:
        partes.append(f"Trámite: {sol.tramite}")
    if sol.razon:
        partes.append(f"Razón que marcó: {sol.razon}")
    if sol.poblacion:
        partes.append(f"Datos de la persona: {sol.poblacion}")
    mensajes = [{"role": "user", "content": "\n".join(partes) + f"\n\nLo que escribió:\n{sol.texto}"}]
    r = estructurado(prompts.CASO_ENCUESTA, mensajes, CasoDesdeEncuesta)
    if not r.util:
        r.caso = None
        return r
    problema = "util = true pero sin caso" if r.caso is None else _problema_opciones(r.caso)
    if problema:
        mensajes[0]["content"] += f"\n\n[Nota: el caso anterior era inválido ({problema}). Corrígelo.]"
        r = estructurado(prompts.CASO_ENCUESTA, mensajes, CasoDesdeEncuesta)
        problema = None if not r.util else ("util = true pero sin caso" if r.caso is None else _problema_opciones(r.caso))
        if problema:
            raise HTTPException(502, f"Lucero armó un caso inválido: {problema}")
        if not r.util:
            r.caso = None
    return r


@app.post("/calificacion/resumen", response_model=ResumenCalificacion)
def resumen_calificacion(sol: SolicitudResumen):
    texto = sol.comentario if not sol.canal else f"Canal: {sol.canal}\n\n{sol.comentario}"
    return estructurado(prompts.RESUMEN_CALIFICACION, [{"role": "user", "content": texto}], ResumenCalificacion, effort="low")


@app.post("/feedback-sesion/analisis", response_model=AnalisisFeedback)
def analisis_feedback(sol: SolicitudFeedbackSesion):
    lista = "\n".join(f"- {c}" for c in sol.comentarios)
    texto = f"Sesión: {sol.curso}\nComentarios ({len(sol.comentarios)}):\n{lista}"
    return estructurado(prompts.FEEDBACK_SESION, [{"role": "user", "content": texto}], AnalisisFeedback)


@app.post("/newsletter/borrador", response_model=Newsletter)
def newsletter(sol: SolicitudNewsletter):
    import json

    texto = f"Semana {sol.semana_iso}. Datos:\n{json.dumps(sol.metricas, ensure_ascii=False, indent=2)}"
    return estructurado(prompts.NEWSLETTER, [{"role": "user", "content": texto}], Newsletter)


@app.post("/entidad/informe", response_model=InformeEntidad)
def informe_entidad(sol: SolicitudInforme):
    """Informe motivacional para una entidad: logros, oportunidades y un próximo paso."""
    import json

    texto = f"Entidad: {sol.entidad}\nAño: {sol.anio}\nHechos:\n{json.dumps(sol.metricas, ensure_ascii=False, indent=2)}"
    return estructurado(prompts.INFORME_ENTIDAD, [{"role": "user", "content": texto}], InformeEntidad)


@app.post("/agente/clasificar-curso", response_model=ClasificacionCurso)
def agente_clasificar(sol: SolicitudClasificacion):
    """Propuesta de clasificación para el equipo EHS. La valida una persona; el código descarta códigos inventados."""
    familias = "\n".join(f"- {f.id}: {f.nombre}" for f in sol.familias)
    existentes = "\n".join(f"- {n}" for n in sol.cursos_existentes) or "(ninguno)"
    texto = f"Curso nuevo: {sol.nombre}\n\nDescripción:\n{sol.descripcion}\n\nFamilias:\n{familias}\n\nCursos existentes:\n{existentes}"
    r = estructurado(prompts.AGENTE_CLASIFICAR, [{"role": "user", "content": texto}], ClasificacionCurso)
    validos = {f.id for f in sol.familias}
    if r.familia_principal not in validos:
        raise HTTPException(422, f"El agente propuso una familia que no existe ({r.familia_principal}). Intenta de nuevo o clasifícalo a mano.")
    r.secundarias = [f for f in r.secundarias if f in validos and f != r.familia_principal][:3]
    r.posibles_duplicados = [n for n in r.posibles_duplicados if n in sol.cursos_existentes]
    return r
