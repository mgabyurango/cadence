from fastapi import FastAPI, HTTPException

from . import prompts
from .cliente import MODELO, PROVEEDOR, RespuestaRechazada, estructurado
from .esquemas import (
    AnalisisFeedback,
    CasoGenerado,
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


def _problema_opciones(caso: CasoGenerado) -> str | None:
    opciones = caso.opciones
    if len(opciones) != 3:
        return f"tiene {len(opciones)} opciones y deben ser 3"
    mejores = sum(o.es_mejor for o in opciones)
    if mejores != 1:
        return f"tiene {mejores} opciones marcadas como mejores y debe ser 1"
    return None


@app.post("/lucero/caso-encuesta", response_model=CasoGenerado)
def lucero_caso_encuesta(sol: SolicitudCasoEncuesta):
    """Un caso de práctica a partir de comentarios reales (anonimizados) de las encuestas ciudadanas."""
    lineas = [f"Entidad: {sol.entidad}", f"Canal: {sol.canal}"]
    if sol.tramites:
        lineas.append("Trámites mencionados: " + "; ".join(sol.tramites))
    lineas.append(f"Comentarios de la ciudadanía ({len(sol.comentarios)}):")
    lineas += [f"- {c}" for c in sol.comentarios]
    mensajes = [{"role": "user", "content": "\n".join(lineas)}]

    caso = estructurado(prompts.LUCERO_CASO_ENCUESTA, mensajes, CasoGenerado)
    problema = _problema_opciones(caso)
    if problema:
        mensajes[0]["content"] += f"\n\n[Nota para Lucero: el caso anterior era inválido ({problema}). Corrígelo.]"
        caso = estructurado(prompts.LUCERO_CASO_ENCUESTA, mensajes, CasoGenerado)
        problema = _problema_opciones(caso)
        if problema:
            raise HTTPException(502, f"Lucero armó un caso inválido: {problema}")
    caso.canal = sol.canal  # el canal viene de la encuesta, no se adivina
    return caso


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
