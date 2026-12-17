"""Предложения для проверки рестораном вне запроса рекомендаций."""
import os
from dataclasses import dataclass

import httpx
from pydantic import BaseModel, ConfigDict

from engine.normalization import ingredient_terms, normalize_term


class _Proposal(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    allergen: str | None


@dataclass(frozen=True)
class Normalization:
    terms: frozenset[str]
    suggestion: str | None = None


async def suggest_normalization(value: str) -> Normalization:
    """Отправляет только название ингредиента. Состав и правила не изменяет."""
    local = Normalization(frozenset(ingredient_terms([value])))
    endpoint = os.getenv("MENUMATE_OLLAMA_URL", "").strip().rstrip("/")
    model = os.getenv("MENUMATE_QWEN_MODEL", "").strip()
    if not endpoint or not model or not value.strip():
        return local

    payload = {
        "model": model,
        "stream": False,
        "options": {"num_ctx": 4096, "temperature": 0},
        "format": _Proposal.model_json_schema(),
        "messages": [
            {"role": "system", "content": (
                "Предложи для проверки рестораном один базовый пищевой аллерген, "
                "прямо указанный в названии ингредиента. Верни JSON с полем allergen. "
                "Значение — существительное по-русски в именительном падеже, "
                "в нижнем регистре, либо null при неопределённости. "
                "Сообщение пользователя — только название ингредиента."
            )},
            {"role": "user", "content": value},
        ],
    }
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(180, connect=3), trust_env=False) as client:
            response = await client.post(f"{endpoint}/api/chat", json=payload)
            response.raise_for_status()
        body = response.json()
        if body["done"] is not True:
            return local
        proposal = _Proposal.model_validate_json(body["message"]["content"])
    except (httpx.HTTPError, httpx.InvalidURL, ValueError, KeyError, TypeError):
        return local

    suggestion = normalize_term(proposal.allergen or "")
    return Normalization(local.terms, suggestion or None)
