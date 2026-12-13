from fastapi import FastAPI, HTTPException

from . import prompts
from .cliente import MODELO, PROVEEDOR, RespuestaRechazada, estructurado
from .esquemas import (
    AnalisisFeedback,
    Newsletter,
    ResumenCalificacion,
    SolicitudCaso,
    SolicitudFeedbackSesion,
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
    return estructurado(prompts.LUCERO_CASO, mensajes, TurnoLucero)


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
