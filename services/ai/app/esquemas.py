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


class SolicitudCasoEncuesta(BaseModel):
    """Comentarios ciudadanos ya anonimizados de una entidad y un canal (etl/sembrar_casos.py)."""
    entidad: str
    canal: Canal
    comentarios: list[str] = Field(min_length=1, max_length=10)
    tramites: list[str] = Field(default_factory=list, max_length=10)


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


# ---------- Informe motivacional por entidad ----------
class SolicitudInforme(BaseModel):
    entidad: str
    anio: int
    metricas: dict = Field(description="Hechos calculados por la plataforma para esta entidad, con su comparación distrital")


class Logro(BaseModel):
    titulo: str = Field(description="Frase corta y celebratoria, máximo 8 palabras")
    detalle: str = Field(description="1-2 frases: qué lograron y por qué importa para la ciudadanía. Una cifra como máximo")


class Oportunidad(BaseModel):
    titulo: str = Field(description="Frase corta en positivo (lo que pueden ganar), máximo 8 palabras")
    detalle: str = Field(description="1-2 frases: el hallazgo y por qué vale la pena")
    accion: str = Field(description="Una acción concreta y pequeña para las próximas 2 semanas")


class DatoDestacado(BaseModel):
    cifra: str = Field(description="La cifra tal como aparece en los datos, ej. '37' o '8,8 %'")
    texto: str = Field(description="Qué significa en una frase corta")


class InformeEntidad(BaseModel):
    asunto: str = Field(description="Asunto del correo, cálido y específico, máximo 70 caracteres")
    titular: str = Field(description="Una frase que resume el momento de la entidad, en tono motivador")
    saludo: str = Field(description="1-2 frases dirigidas al equipo de la entidad")
    dato_destacado: DatoDestacado
    logros: list[Logro] = Field(description="2 o 3 logros reales según los datos")
    oportunidades: list[Oportunidad] = Field(description="2 o 3 oportunidades de mejora, con acción concreta")
    proximo_paso: str = Field(description="La acción más importante de todas, en una frase con verbo en imperativo amable")
    cierre: str = Field(description="1-2 frases de cierre que reconozcan el trabajo de quienes atienden a la ciudadanía")
    texto_whatsapp: str = Field(description="Versión corta para WhatsApp, máximo 600 caracteres, emojis moderados")
