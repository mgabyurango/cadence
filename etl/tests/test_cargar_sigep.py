"""Pruebas sin red de etl/cargar_sigep.py: emparejamiento de nombres, presupuesto de llamadas y conteos."""
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import cargar_sigep as cs  # noqa: E402

# Nombres al estilo de SIGEP (mayúsculas, con "D.C.", artículos de más) — incluye entidades parecidas entre sí
SIGEP = [
    {"sigep_code": "1", "name": "SECRETARÍA DISTRITAL DE HACIENDA"},
    {"sigep_code": "2", "name": "SECRETARÍA GENERAL DE LA ALCALDÍA MAYOR DE BOGOTÁ D.C."},
    {"sigep_code": "3", "name": "CAJA DE LA VIVIENDA POPULAR"},
    {"sigep_code": "4", "name": "SUBRED INTEGRADA DE SERVICIOS DE SALUD NORTE E.S.E."},
    {"sigep_code": "5", "name": "SUBRED INTEGRADA DE SERVICIOS DE SALUD SUR E.S.E."},
    {"sigep_code": "6", "name": "SUBRED INTEGRADA DE SERVICIOS DE SALUD SUR OCCIDENTE E.S.E."},
    {"sigep_code": "7", "name": "SECRETARÍA DISTRITAL DE SALUD"},
    {"sigep_code": "8", "name": "INSTITUTO DE DESARROLLO URBANO - IDU"},
    {"sigep_code": "9", "name": "FONDO DE DESARROLLO LOCAL DE USME"},
    {"sigep_code": "10", "name": "FONDO DE DESARROLLO LOCAL DE BOSA"},
    {"sigep_code": "11", "name": "SECRETARÍA DISTRITAL DE MOVILIDAD"},
    {"sigep_code": "12", "name": "EMPRESA DE ACUEDUCTO Y ALCANTARILLADO DE BOGOTÁ - ESP"},
    {"sigep_code": "13", "name": "ORQUESTA FILARMÓNICA DE BOGOTÁ"},
    {"sigep_code": "14", "name": "INSTITUTO DISTRITAL DE LAS ARTES"},
    {"sigep_code": "15", "name": "TERMINAL DE TRANSPORTE S.A."},
    {"sigep_code": "16", "name": "MINISTERIO DE TRANSPORTE"},
    {"sigep_code": "17", "name": "ARTESANIAS DE COLOMBIA S.A."},
]

NUESTRAS = [
    {"id": 40, "nombre": "Secretaría Distrital de Hacienda - SDH"},
    {"id": 48, "nombre": "Secretaría General Alcaldía Mayor de Bogotá", "sigla": "SG"},
    {"id": 5, "nombre": "Caja de Vivienda Popular - CVP"},
    {"id": 53, "nombre": "Subred Integrada de Servicios de Salud Norte E.S.E."},
    {"id": 54, "nombre": "Subred Integrada de Servicios de Salud Sur E.S.E."},
    {"id": 55, "nombre": "Subred Integrada de Servicios de Salud Sur Occidente E.S.E."},
    {"id": 44, "nombre": "Secretaría Distrital de Salud - SDS"},
    {"id": 30, "nombre": "Instituto de Desarrollo Urbano - IDU"},
    {"id": 18, "nombre": "Fondo de Desarrollo Local de Usme"},
    {"id": 15, "nombre": "Fondo de Desarrollo Local de Bosa"},
    {"id": 42, "nombre": "Secretaría Distrital de Movilidad - SDM"},
    {"id": 11, "nombre": "Empresa de Acueducto y Alcantarillado de Bogotá ESP"},
    {"id": 33, "nombre": "Orquesta Filarmónica de Bogotá - OFB"},
    {"id": 27, "nombre": "Instituto Distrital de las Artes - IDARTES"},
    {"id": 56, "nombre": "Terminal de Transportes S.A."},
    {"id": 99, "nombre": "Canal Capital"},  # no está en la lista de SIGEP: no debe inventar pareja
]


def test_empareja_bien_incluso_entidades_parecidas():
    p = cs.emparejar(NUESTRAS, SIGEP, manual={})
    esperado = {40: "1", 48: "2", 5: "3", 53: "4", 54: "5", 55: "6", 44: "7", 30: "8", 18: "9", 15: "10",
                42: "11", 11: "12", 33: "13", 27: "14", 56: "15"}
    assert {k: v["sigep_code"] for k, v in p.items()} == esperado


def test_no_inventa_pareja_ni_repite_codigo():
    p = cs.emparejar(NUESTRAS, SIGEP, manual={})
    assert 99 not in p
    codigos = [v["sigep_code"] for v in p.values()]
    assert len(codigos) == len(set(codigos))


def test_respeta_codigo_guardado_y_manual():
    nuestras = [{"id": 1, "nombre": "Nombre raro", "sigep_code": "13"}, {"id": 2, "nombre": "Otro raro"}]
    p = cs.emparejar(nuestras, SIGEP, manual={"Otro raro": "Caja de la Vivienda Popular"})
    assert p[1]["sigep_code"] == "13" and p[2]["sigep_code"] == "3"


def test_presupuesto_por_endpoint_y_ventana_de_24_horas(tmp_path):
    reloj = [1_000_000.0]
    b = cs.Presupuesto(tmp_path / "uso.json", limite=3, ahora=lambda: reloj[0])
    for _ in range(3):
        b.gastar("/a")
    assert b.quedan("/a") == 0 and b.quedan("/b") == 3
    # persiste en disco
    assert cs.Presupuesto(tmp_path / "uso.json", limite=3, ahora=lambda: reloj[0]).quedan("/a") == 0
    reloj[0] += 24 * 3600 + 1
    assert b.quedan("/a") == 3


def test_croma_para_cuando_no_quedan_llamadas(tmp_path):
    llamadas = []
    c = cs.Croma("x", cs.Presupuesto(tmp_path / "u.json", limite=2),
                 enviar=lambda r, b: llamadas.append(b) or {"data": {"total": 5, "total_is_exact": True, "results": [{}]}})
    c.contar("1", "servidor_publico")
    c.contar("1", "contratista")
    with pytest.raises(cs.SinPresupuesto):
        c.contar("2", "servidor_publico")
    assert len(llamadas) == 2


def test_contar_pide_una_sola_persona_y_marca_tope(tmp_path):
    pedidos = []

    def falso(ruta, cuerpo):
        pedidos.append(cuerpo)
        return {"data": {"total": 1000, "total_is_exact": False, "as_of": "2026-12-11", "results": [{"name": "X"}]}}

    total, exacto, as_of = cs.Croma("x", cs.Presupuesto(tmp_path / "u.json"), enviar=falso).contar("40", "contratista")
    assert (total, exacto, as_of) == (1000, False, "2026-12-11")
    assert pedidos[0]["per_page"] == 1 and pedidos[0]["entity_code"] == "40" and pedidos[0]["employment_type"] == "contratista"


def test_sin_llave_explica_que_hacer(monkeypatch, capsys):
    monkeypatch.delenv("CROMA_API_KEY", raising=False)
    monkeypatch.setattr(cs, "leer_env", lambda: None)
    assert cs.main([]) == 1
    assert "CROMA_API_KEY" in capsys.readouterr().err


def test_conteos_demasiado_bajos_no_son_creibles():
    # caso real: la Secretaría General aparecía con 2 personas en el directorio de Croma
    assert not cs.conteo_creible(2, 0)
    assert not cs.conteo_creible(0, 0)
    assert cs.conteo_creible(850, 1000)
    assert cs.conteo_creible(15, 5)
