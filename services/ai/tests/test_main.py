"""Tests del ai-service sin llamar al modelo: `estructurado` se reemplaza por un doble."""
import pytest
from fastapi.testclient import TestClient

from app import main, prompts
from app.cliente import RespuestaRechazada
from app.esquemas import CasoGenerado, InformeEntidad, Newsletter, OpcionCaso, TurnoLucero

cliente = TestClient(main.app)

INFORME = InformeEntidad(
    asunto="SED: ¡superaron la meta!",
    titular="La SED ya cumple la meta.",
    saludo="Querido equipo:",
    dato_destacado={"cifra": "46", "texto": "personas certificadas"},
    logros=[{"titulo": "Meta cumplida", "detalle": "Certificaron a 46 personas."}],
    oportunidades=[{"titulo": "A un paso", "detalle": "37 tienen 2 sesiones.", "accion": "Invitarlas."}],
    proximo_paso="Inviten a las 37 personas.",
    cierre="Gracias.",
    texto_whatsapp="🎉",
)


@pytest.fixture
def llamadas(monkeypatch):
    """Registra cada llamada al modelo y devuelve lo que el test ponga en `respuestas`."""
    registro = {"llamadas": [], "respuestas": []}

    def falso(system, mensajes, formato, effort="medium"):
        registro["llamadas"].append({"system": system, "mensajes": mensajes, "formato": formato})
        r = registro["respuestas"].pop(0)
        if isinstance(r, Exception):
            raise r
        return r

    monkeypatch.setattr(main, "estructurado", falso)
    return registro


def test_salud():
    r = cliente.get("/salud")
    assert r.status_code == 200 and r.json()["ok"] is True


# ---------- Informe por entidad ----------
def test_informe_envia_los_hechos_al_modelo(llamadas):
    llamadas["respuestas"].append(INFORME)
    r = cliente.post("/entidad/informe", json={"entidad": "SED", "anio": 2026, "metricas": {"certificadas": 46, "meta_10_por_ciento": 39}})
    assert r.status_code == 200
    assert r.json()["titular"] == "La SED ya cumple la meta."
    llamada = llamadas["llamadas"][0]
    assert llamada["system"] == prompts.INFORME_ENTIDAD
    assert llamada["formato"] is InformeEntidad
    texto = llamada["mensajes"][0]["content"]
    assert "Entidad: SED" in texto and '"certificadas": 46' in texto


def test_informe_valida_la_solicitud():
    assert cliente.post("/entidad/informe", json={"entidad": "SED"}).status_code == 422


def test_informe_rechazado_devuelve_422(llamadas):
    llamadas["respuestas"].append(RespuestaRechazada())
    r = cliente.post("/entidad/informe", json={"entidad": "SED", "anio": 2026, "metricas": {}})
    assert r.status_code == 422


def test_prompt_del_informe_tiene_las_reglas_clave():
    p = prompts.INFORME_ENTIDAD
    assert "SOLO los hechos" in p
    assert "Nunca menciones personas por nombre" in p
    assert "menos de 30" in p


# ---------- Lucero ----------
def _caso(n_opciones=3, mejores=1):
    return CasoGenerado(
        titulo="No entiendo el predial",
        canal="presencial",
        poblacion=None,
        eje="tecnica",
        habilidades=["Lenguaje claro"],
        situacion="Una persona mayor llega confundida.",
        opciones=[OpcionCaso(texto=f"Opción {i}", es_mejor=i < mejores, explicacion="porque sí") for i in range(n_opciones)],
        referencia_manual="Cap. 3",
        datos_personales_detectados=False,
    )


def test_problema_caso_reglas():
    assert main._problema_caso(TurnoLucero(listo=False, respuesta_a_servidor="¿Y luego?", caso=None)) is None
    assert main._problema_caso(TurnoLucero(listo=True, respuesta_a_servidor="ok", caso=None)) == "listo = true pero sin caso"
    assert "2 opciones" in main._problema_caso(TurnoLucero(listo=True, respuesta_a_servidor="ok", caso=_caso(n_opciones=2)))
    assert "2 opciones marcadas" in main._problema_caso(TurnoLucero(listo=True, respuesta_a_servidor="ok", caso=_caso(mejores=2)))
    assert main._problema_caso(TurnoLucero(listo=True, respuesta_a_servidor="ok", caso=_caso())) is None


def test_lucero_exige_que_el_ultimo_mensaje_sea_del_servidor():
    r = cliente.post("/lucero/caso", json={"mensajes": [{"rol": "lucero", "texto": "Hola"}]})
    assert r.status_code == 400


def test_lucero_reintenta_una_vez_si_el_caso_es_invalido(llamadas):
    malo = TurnoLucero(listo=True, respuesta_a_servidor="ok", caso=_caso(mejores=0))
    bueno = TurnoLucero(listo=True, respuesta_a_servidor="¡Gracias!", caso=_caso())
    llamadas["respuestas"] += [malo, bueno]
    r = cliente.post("/lucero/caso", json={"mensajes": [{"rol": "servidor", "texto": "Me pasó algo"}]})
    assert r.status_code == 200 and r.json()["caso"]["titulo"] == "No entiendo el predial"
    assert len(llamadas["llamadas"]) == 2
    assert "Corrígelo" in llamadas["llamadas"][1]["mensajes"][-1]["content"]


def test_lucero_502_si_falla_dos_veces(llamadas):
    malo = TurnoLucero(listo=True, respuesta_a_servidor="ok", caso=_caso(n_opciones=2))
    llamadas["respuestas"] += [malo, malo]
    r = cliente.post("/lucero/caso", json={"mensajes": [{"rol": "servidor", "texto": "Me pasó algo"}]})
    assert r.status_code == 502


def test_lucero_quita_el_caso_si_no_esta_listo(llamadas):
    llamadas["respuestas"].append(TurnoLucero(listo=False, respuesta_a_servidor="¿Qué respondiste?", caso=_caso()))
    r = cliente.post("/lucero/caso", json={"mensajes": [{"rol": "servidor", "texto": "Me pasó algo"}]})
    assert r.json()["caso"] is None


def test_lucero_fuerza_el_cierre_tras_5_respuestas(llamadas):
    llamadas["respuestas"].append(TurnoLucero(listo=True, respuesta_a_servidor="Listo", caso=_caso()))
    mensajes = []
    for i in range(5):
        mensajes += [{"rol": "servidor", "texto": f"dato {i}"}, {"rol": "lucero", "texto": "¿y?"}]
    mensajes = mensajes[:-1]
    cliente.post("/lucero/caso", json={"mensajes": mensajes})
    assert "suficiente información" in llamadas["llamadas"][0]["mensajes"][-1]["content"]


# ---------- Boletín ----------
BOLETIN = Newsletter(
    asunto="Lo que viene en enero",
    titulo="¡Arrancamos el año!",
    introduccion="Estoy feliz.",
    invitacion="Inscríbete.",
    reconocimientos_entidades=[{"ref": "entidad:12", "motivo": "Certificaron a 40 personas."}],
    reconocimientos_personas=[],
    reconocimientos_compis=[{"ref": "pareja:7", "motivo": "Practicaron juntas."}],
    tip_lucero="Respira.",
    cierre="Gracias.",
)


def test_boletin_envia_los_hechos_al_modelo(llamadas):
    llamadas["respuestas"].append(BOLETIN)
    r = cliente.post("/newsletter/borrador", json={"semana_iso": "2026-W50", "metricas": {"proximas_sesiones": [{"curso": "Lenguaje claro"}]}})
    assert r.status_code == 200
    assert r.json()["reconocimientos_entidades"][0]["ref"] == "entidad:12"
    llamada = llamadas["llamadas"][0]
    assert llamada["system"] == prompts.NEWSLETTER and llamada["formato"] is Newsletter
    assert "2026-W50" in llamada["mensajes"][0]["content"] and "Lenguaje claro" in llamada["mensajes"][0]["content"]


def test_boletin_valida_la_solicitud():
    assert cliente.post("/newsletter/borrador", json={"semana_iso": "2026-W50"}).status_code == 422


# ---------- Caso desde encuestas ciudadanas (etl/sembrar_casos.py) ----------
ENCUESTA = {
    "entidad": "Secretaría Distrital de Hacienda",
    "canal": "telefonico",
    "comentarios": ["Me remitieron a otra entidad y no me orientaron", "Me colgaron sin darme el radicado"],
    "tramites": ["Impuesto predial"],
}


def test_caso_encuesta_arma_el_caso_con_los_comentarios(llamadas):
    llamadas["respuestas"].append(_caso())
    r = cliente.post("/lucero/caso-encuesta", json=ENCUESTA)
    assert r.status_code == 200
    # El canal viene de la encuesta aunque el modelo diga otro
    assert r.json()["canal"] == "telefonico"
    llamada = llamadas["llamadas"][0]
    assert llamada["system"] == prompts.LUCERO_CASO_ENCUESTA
    assert llamada["formato"] is CasoGenerado
    texto = llamada["mensajes"][0]["content"]
    assert "Entidad: Secretaría Distrital de Hacienda" in texto
    assert "Trámites mencionados: Impuesto predial" in texto
    assert "- Me colgaron sin darme el radicado" in texto


def test_caso_encuesta_reintenta_una_vez_si_el_caso_es_invalido(llamadas):
    llamadas["respuestas"] += [_caso(mejores=2), _caso()]
    r = cliente.post("/lucero/caso-encuesta", json=ENCUESTA)
    assert r.status_code == 200
    assert len(llamadas["llamadas"]) == 2
    assert "inválido" in llamadas["llamadas"][1]["mensajes"][0]["content"]


def test_caso_encuesta_502_si_sigue_invalido(llamadas):
    llamadas["respuestas"] += [_caso(n_opciones=2), _caso(n_opciones=4)]
    r = cliente.post("/lucero/caso-encuesta", json=ENCUESTA)
    assert r.status_code == 502


def test_caso_encuesta_exige_comentarios(llamadas):
    r = cliente.post("/lucero/caso-encuesta", json={**ENCUESTA, "comentarios": []})
    assert r.status_code == 422
    assert llamadas["llamadas"] == []
