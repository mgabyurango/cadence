"""Pruebas sin red ni base de etl/sembrar_casos.py: anonimización, armado de comentarios y agrupación."""
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import sembrar_casos as sc  # noqa: E402


# ---------- anonimización ----------
@pytest.mark.parametrize(
    "texto, esperado",
    [
        ("Me atendió la funcionaria Paola Andrea Rodríguez y fue grosera", "Me atendió la funcionaria [nombre] y fue grosera"),
        ("Excelente atención de Andrea Gómez, pero no resolvieron", "Excelente atención de [nombre], pero no resolvieron"),
        ("El Sr. Pérez dijo que fuera a Hacienda", "El Sr. [nombre] dijo que fuera a Hacienda"),
        ("Mi cédula es 1.020.345.678", "Mi cédula es [número]"),
        ("Llamar al 310 555 1234", "Llamar al [número]"),
        ("Radicado 2026ER123456", "Radicado [número]ER[número]"),
        ("Escribí a juan.perez@mail.com", "Escribí a [correo]"),
        ("Revisé www.sede.gov.co/tramites y nada", "Revisé [enlace] y nada"),
        ("LA SEÑORA MARIA ME DIJO QUE VOLVIERA", "La señora [nombre] me dijo que volviera"),
    ],
)
def test_anonimizar_borra_datos_personales(texto, esperado):
    assert sc.anonimizar(texto) == (esperado, True)


@pytest.mark.parametrize(
    "texto",
    [
        "Llevo sentado media hora en el módulo 10 y nadie me atiende",
        "Contesté una llamada. Después me colgaron",       # el punto no convierte "Después" en nombre
        "Me dijeron que volviera en julio y no había luz",  # nombres ambiguos en minúscula se respetan
        "Me remitieron a la Secretaría Distrital de Hacienda sin orientarme",
    ],
)
def test_anonimizar_respeta_texto_sin_datos(texto):
    assert sc.anonimizar(texto) == (texto, False)


def test_tiene_datos_personales_revisa_el_caso_generado():
    assert sc.tiene_datos_personales("El ciudadano dejó su número 3105551234")
    assert sc.tiene_datos_personales("Te atiende la funcionaria [nombre]")
    assert not sc.tiene_datos_personales("Estás en tu módulo y llega una persona mayor con su recibo del predial.")


# ---------- comentarios ----------
def _r(id, entidad_id=1, canal="presencial", resuelto=False, razon="Falta de información", razon_texto=None, obs=None, tramite="Predial"):
    return sc.Respuesta(id, entidad_id, f"Entidad {entidad_id}", canal, tramite, resuelto, razon, razon_texto, obs)


def test_comentario_une_razon_y_observacion():
    r = _r(1, razon_texto="No me dijeron qué documentos traer", obs="Tuve que volver tres veces al punto")
    assert sc.comentario(r) == "No le resolvieron (Falta de información). No me dijeron qué documentos traer Tuve que volver tres veces al punto"


def test_comentario_descarta_relleno_y_textos_cortos():
    assert sc.comentario(_r(1, obs="Ninguna")) is None
    assert sc.comentario(_r(2, obs="muy mal")) is None
    assert sc.comentario(_r(3, razon_texto=None, obs=None)) is None


def test_comentario_no_repite_la_misma_frase():
    r = _r(1, razon="Otra", razon_texto="Me remitieron a otra entidad", obs="Me remitieron a otra entidad y no hicieron nada")
    assert sc.comentario(r) == "No le resolvieron. Me remitieron a otra entidad y no hicieron nada"


def test_comentario_recorta_los_muy_largos():
    c = sc.comentario(_r(1, resuelto=True, obs="palabra " * 200))
    assert len(c) <= sc.MAX_CARACTERES and c.endswith("…")


# ---------- agrupación ----------
def test_agrupar_un_grupo_por_entidad_en_su_canal_con_mas_quejas():
    texto = "El tiempo de espera fue demasiado largo, {} minutos de fila"
    respuestas = (
        [_r(i, entidad_id=1, canal="telefonico", obs=texto.format(i)) for i in range(1, 4)]
        + [_r(10, entidad_id=1, canal="presencial", obs=texto.format(10))]
        + [_r(i, entidad_id=2, canal="virtual", obs=texto.format(i)) for i in range(20, 26)]
        + [_r(30, entidad_id=3, obs=texto.format(30))]  # una sola queja: no alcanza el mínimo
    )
    grupos = sc.agrupar(respuestas, por_grupo=4, minimo=2)
    assert [(g.entidad_id, g.canal, len(g.comentarios), g.disponibles) for g in grupos] == [
        (2, "virtual", 4, 6),
        (1, "telefonico", 3, 3),
    ]


def test_agrupar_prefiere_no_resueltos_y_quita_repetidos():
    respuestas = [
        _r(1, resuelto=True, razon=None, obs="La atención fue lenta y el turno se demoró mucho"),
        _r(2, obs="No sabían nada del trámite que yo necesitaba hacer"),
        _r(3, obs="No sabían nada del trámite que yo necesitaba hacer"),
    ]
    [g] = sc.agrupar(respuestas, por_grupo=6, minimo=1)
    assert [r.id for r in g.respuestas] == [2, 1]


def test_agrupar_anonimiza_lo_que_se_manda_y_lo_marca():
    respuestas = [
        _r(1, obs="La funcionaria Sandra me dijo que llamara al 6013770200"),
        _r(2, obs="Nadie me supo explicar cómo pagar el impuesto"),
    ]
    [g] = sc.agrupar(respuestas, minimo=1)
    assert g.anonimizado
    assert "Sandra" not in " ".join(g.comentarios) and "6013770200" not in " ".join(g.comentarios)
    assert g.tramites == ["Predial"]
