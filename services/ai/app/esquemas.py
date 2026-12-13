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


# ---------- Caso desde una encuesta ciudadana (sembrar casos reales) ----------
class SolicitudCasoEncuesta(BaseModel):
    texto: str = Field(description="Lo que escribió la persona en la encuesta (razón o observación), ya sin números largos")
    canal: Canal
    entidad: Optional[str] = None
    tramite: Optional[str] = None
    razon: Optional[str] = Field(default=None, description="Categoría de 'no resuelto' que marcó, si la hay")
    poblacion: Optional[str] = Field(default=None, description="Pistas de la encuesta: rango de edad, discapacidad, etnia")


class CasoDesdeEncuesta(BaseModel):
    util: bool = Field(description="false si el texto no describe una situación de atención que un servidor del Distrito pueda practicar")
    motivo_descarte: Optional[str] = Field(description="Por qué no sirve, si util = false")
    caso: Optional[CasoGenerado] = Field(description="Solo cuando util = true")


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


# ---------- Newsletter (boletín para todas las entidades) ----------
class SolicitudNewsletter(BaseModel):
    semana_iso: str
    metricas: dict = Field(description="Hechos calculados por la plataforma: próximas sesiones, entidades, personas y compis candidatos, totales")


class Reconocimiento(BaseModel):
    ref: str = Field(description="El campo 'ref' exacto del candidato en los datos (ej. 'entidad:12', 'persona:3', 'pareja:7')")
    motivo: str = Field(description="1-2 frases: qué hicieron y por qué importa para la ciudadanía. Una cifra como máximo. Sin nombres")


class Newsletter(BaseModel):
    asunto: str = Field(description="Asunto del correo, cálido, máximo 70 caracteres")
    titulo: str = Field(description="Titular del boletín, corto")
    introduccion: str = Field(description="2-3 frases de Lucero, en primera persona, sobre lo que pasó en el periodo")
    invitacion: str = Field(description="1-2 frases que invitan a inscribirse a las próximas sesiones. Sin fechas, horas ni enlaces: la plataforma los agrega")
    reconocimientos_entidades: list[Reconocimiento] = Field(description="Hasta 3 entidades de 'entidades_candidatas'")
    reconocimientos_personas: list[Reconocimiento] = Field(description="Hasta 3 personas de 'personas_candidatas'")
    reconocimientos_compis: list[Reconocimiento] = Field(description="Hasta 3 parejas de 'compis_candidatos'")
    tip_lucero: str = Field(description="Un consejo de autocuidado concreto y corto, en primera persona")
    cierre: str = Field(description="1-2 frases de cierre")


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


# ---------- Agente EHS: clasificación de cursos (P2) ----------
class FamiliaCatalogo(BaseModel):
    id: str
    nombre: str


class SolicitudClasificacion(BaseModel):
    nombre: str
    descripcion: str
    familias: list[FamiliaCatalogo] = Field(description="Taxonomía vigente: las 19 familias con su código")
    cursos_existentes: list[str] = Field(default_factory=list, description="Nombres de cursos ya en el catálogo, para señalar posibles duplicados")


class ClasificacionCurso(BaseModel):
    familia_principal: str = Field(description="Código de la familia principal, exactamente uno de los códigos dados")
    secundarias: list[str] = Field(description="Códigos de familias secundarias (0 a 3), distintos de la principal")
    justificacion: str = Field(description="Por qué esa clasificación, en 2-3 frases, citando el texto del curso")
    ejes_modelo: list[Literal["Hacer", "Contener", "Solucionar", "Reaccionar"]] = Field(description="Ejes del Modelo de Servicio que aplican; vacío si ninguno es claro")
    objetivos_observables: list[str] = Field(description="2 a 4 objetivos en verbos observables")
    criterio_aprobacion: str = Field(description="Cómo se aprobaría, sin inventar porcentajes oficiales")
    posibles_duplicados: list[str] = Field(description="Nombres de cursos existentes que cubren lo mismo, copiados tal cual; vacío si no hay")
    dudas: list[str] = Field(description="Lo que falta para validar: fuentes, población, duración, etc.")
