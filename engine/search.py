"""Поиск по тексту через локальную Ollama. Модель выбирает только из меню."""
import json
import os

import httpx
from pydantic import BaseModel, ConfigDict, Field


class SearchQuery(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    query: str = Field(min_length=1, max_length=180)
    adult: bool = False


class Matches(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    ids: list[str]


async def search_menu(request: SearchQuery, menu: list[dict]):
    endpoint = os.getenv("MENUMATE_OLLAMA_URL", "").strip().rstrip("/")
    model = os.getenv("MENUMATE_QWEN_MODEL", "").strip()
    if not endpoint or not model:
        return None
    catalog = {d["id"]: [d["name"], d["price"], d["category"], d["ingredients"], d["tags"]]
               for d in menu if d["available"] and
               (request.adult or not (d["alcohol"] or d["category"] == "wine"))}
    payload = {
        "model": model, "stream": False, "format": Matches.model_json_schema(),
        "options": {"num_ctx": 4096, "temperature": 0, "num_predict": 128},
        "messages": [
            {"role": "system", "content": (
                "Найди позиции меню по запросу гостя. Учитывай цену в рублях, ингредиенты, "
                "тип блюда и вкус. Верни JSON с полем ids, список подходящих ключей меню "
                "по убыванию релевантности. Если ничего нет, верни пустой список. "
                "Меню: " + json.dumps(catalog, ensure_ascii=False))},
            {"role": "user", "content": request.query},
        ],
    }
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(90, connect=3), trust_env=False) as client:
            response = await client.post(endpoint + "/api/chat", json=payload)
            response.raise_for_status()
        body = response.json()
        if body["done"] is not True:
            return None
        match = Matches.model_validate_json(body["message"]["content"])
        return list(dict.fromkeys(key for key in match.ids if key in catalog))
    except (httpx.HTTPError, httpx.InvalidURL, ValueError, KeyError, TypeError):
        return None
