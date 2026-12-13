"""Cliente de Claude. En el hackathon usa la API de Anthropic; en producción, Microsoft Foundry (Azure).

AI_PROVIDER=anthropic (default): credenciales de `ant auth login` o ANTHROPIC_API_KEY.
AI_PROVIDER=foundry: ANTHROPIC_FOUNDRY_API_KEY y ANTHROPIC_FOUNDRY_RESOURCE.
"""
import os
from typing import TypeVar

import anthropic
from pydantic import BaseModel

MODELO = os.environ.get("CLAUDE_MODEL", "claude-opus-5-5")
PROVEEDOR = os.environ.get("AI_PROVIDER", "anthropic")

T = TypeVar("T", bound=BaseModel)


class RespuestaRechazada(Exception):
    """El modelo declinó la solicitud (stop_reason == 'refusal')."""


def _cliente():
    if PROVEEDOR == "foundry":
        return anthropic.AnthropicFoundry(
            api_key=os.environ["ANTHROPIC_FOUNDRY_API_KEY"],
            resource=os.environ["ANTHROPIC_FOUNDRY_RESOURCE"],
        )
    return anthropic.Anthropic()


cliente = _cliente()


def estructurado(system: str, mensajes: list[dict], formato: type[T], effort: str = "medium") -> T:
    """Una llamada con salida estructurada validada por Pydantic."""
    kwargs = dict(
        model=MODELO,
        max_tokens=16000,
        system=system,
        messages=mensajes,
        output_format=formato,
        output_config={"effort": effort},
    )
    if PROVEEDOR == "anthropic":
        # Si el modelo declina, la API reintenta con el modelo de respaldo recomendado.
        # En Foundry este parámetro no existe: allí solo manejamos el rechazo.
        respuesta = cliente.beta.messages.parse(
            **kwargs, betas=["server-side-fallback-2026-07-01"], fallbacks="default"
        )
    else:
        respuesta = cliente.messages.parse(**kwargs)
    if respuesta.stop_reason == "refusal":
        raise RespuestaRechazada()
    return respuesta.parsed_output
