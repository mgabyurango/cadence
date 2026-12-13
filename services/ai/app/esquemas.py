from typing import Literal, Optional

from pydantic import BaseModel, Field

Canal = Literal["presencial", "telefonico", "virtual", "territorial"]
Eje = Literal["tecnica", "socioemocional", "estrategica"]


class Mensaje(BaseModel):
    rol: Literal["servidor", "lucero"]
    texto: str


# ---------- Lucero: de relato a caso ----------
class OpcionCaso(BaseModel):
    texto: str
    es_mejor: bool
    explicacion: str = Field(description="Por qué es o no la mejor respuesta, en 1-2 frases, citando el principio o protocolo")


class CasoGenerado(BaseModel):
    titulo: str = Field(description="Frase corta en voz del ciudadano o de la situación")
    canal: Canal
    poblacion: Optional[str] = Field(description="Grupo poblacional si aplica (persona mayor, persona sorda, migrante…)")
    eje: Eje
    habilidades: list[str] = Field(description="Habilidades del catálogo que entrena el caso")
    situacion: str = Field(description="Escenario en segunda persona, 2 a 4 frases, sin datos personales")
    opciones: list[OpcionCaso] = Field(description="Exactamente 3 opciones; solo una con es_mejor = true")
    referencia_manual: str = Field(description="Capítulo o protocolo del Manual de Servicio a la Ciudadanía v3")
    datos_personales_detectados: bool = Field(description="true si el relato original traía nombres, documentos, direcciones o teléfonos")


class TurnoLucero(BaseModel):
    listo: bool = Field(description="true cuando ya hay información suficiente para armar el caso")
    respuesta_a_servidor: str = Field(description="Lo que Lucero le dice al servidor: una pregunta de seguimiento, o el agradecimiento final")
    caso: Optional[CasoGenerado] = Field(description="Solo cuando listo = true")


class SolicitudCaso(BaseModel):
    mensajes: list[Mensaje]
    entidad: Optional[str] = None
    canal: Optional[Canal] = None


# ---------- Calificación ciudadana ----------
class SolicitudResumen(BaseModel):
    comentario: str
    canal: Optional[Canal] = None


class ResumenCalificacion(BaseModel):
    resumen: str
    sentimiento: Literal["positivo", "neutral", "negativo"]
    menciona_trato: Optional[bool]
    menciona_claridad: Optional[bool]
    menciona_tiempo: Optional[bool]
    menciona_resolucion: Optional[bool]
    fortalezas: list[str]
    oportunidades: list[str]


# ---------- Feedback de sesiones ----------
class SolicitudFeedbackSesion(BaseModel):
    curso: str
    comentarios: list[str]


class Tema(BaseModel):
    tema: str
    frecuencia: int
    ejemplo: str


class Accion(BaseModel):
    accion: str
    prioridad: Literal["alta", "media", "baja"]
    justificacion: str


class AnalisisFeedback(BaseModel):
    temas: list[Tema]
    acciones_sugeridas: list[Accion]


# ---------- Newsletter ----------
class SolicitudNewsletter(BaseModel):
    semana_iso: str
    metricas: dict = Field(description="Salida de las vistas de analytics: casos publicados, autores, ligas, sesiones…")


class Newsletter(BaseModel):
    titulo: str
    cuerpo_markdown: str
    texto_whatsapp: str = Field(description="Versión corta, máximo 700 caracteres, con emojis moderados")
