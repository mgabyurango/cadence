"""Pruebas sin red ni base de etl/sembrar_casos.py: limpieza de datos personales y selección por entidad."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import sembrar_casos as sc  # noqa: E402


def test_limpiar_quita_numeros_largos_y_correos():
    t = sc.limpiar_texto("Cerraron la orden # 2001605354 sin respuesta, escribí a juan.perez@gmail.com y al 300 123 4567")
    assert "2001605354" not in t and "gmail" not in t and "4567" not in t
    assert "[número]" in t and "[correo]" in t


def test_limpiar_deja_cifras_cortas():
    assert sc.limpiar_texto("Llevo  28 horas\nesperando, 2 veces") == "Llevo 28 horas esperando, 2 veces"


def test_pistas_poblacion_solo_si_aportan():
    assert sc.pistas_poblacion({"rango_edad": "60 años o más", "discapacidad": "Ninguna", "etnia": "Ninguno"}) == "edad: 60 años o más"
    assert sc.pistas_poblacion({"rango_edad": "29 a 59 años", "discapacidad": "a c", "etnia": ""}) is None
    assert sc.pistas_poblacion({"discapacidad": "Cognitiva", "etnia": "Indígena"}) == "discapacidad: Cognitiva, etnia: Indígena"


def test_por_entidad_excluye_y_ordena():
    corto = {"entidad_id": 1, "texto": "muy corto"}
    bueno = {"entidad_id": 1, "texto": "x" * 300, "razon_texto": "x" * 300, "trato": 1}
    regular = {"entidad_id": 1, "texto": "y" * 100}
    otra = {"entidad_id": 2, "texto": "z" * 200}
    ya = {"entidad_id": 3, "texto": "w" * 300}
    g = sc.por_entidad([corto, regular, bueno, otra, ya], excluir={3})
    assert list(g) == [1, 2]
    assert g[1] == [bueno, regular]
