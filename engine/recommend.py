"""Детерминированные правила. Одна порция в заказе — один ID."""
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from engine.normalization import ingredient_terms, normalize, normalize_term

Stage = Literal["start", "main", "dessert"]


class Preferences(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    stage: Stage = "start"
    cart: list[str] = Field(default_factory=list)
    budget: int | None = Field(default=None, ge=0)
    adult: bool = False
    enabled: bool = True
    allergies: list[str] = Field(default_factory=list)
    exclude: list[str] = Field(default_factory=list)
    likes: list[str] = Field(default_factory=list)
    dislikes: list[str] = Field(default_factory=list)
    hidden: list[str] = Field(default_factory=list)
    limit: int = Field(default=5, ge=1, le=5)


DEFAULT_RULES = {
    "limit": 5,
    "stages": {
        "start": ["starter", "drink", "wine"],
        "main": ["side", "drink", "wine"],
        "dessert": ["dessert", "drink"],
    },
}
STAGE_REASON = {
    "start": "Подойдёт для начала заказа",
    "main": "Можно добавить к основному блюду",
    "dessert": "Подойдёт к завершению заказа",
}


def recommend(menu: list[dict], profile: Preferences, rules: dict) -> dict:
    by_id = {dish["id"]: dish for dish in menu}
    if not set(profile.cart) <= by_id.keys():
        raise ValueError("В заказе неизвестная позиция")
    total = sum(by_id[item]["price"] for item in profile.cart)
    remaining = None if profile.budget is None else profile.budget - total
    if not profile.enabled:
        return {"remaining": remaining, "status": "off", "items": []}

    restricted = normalize(profile.allergies + profile.exclude)
    disliked = normalize(profile.dislikes)
    liked = normalize(profile.likes)
    omitted = set(profile.cart + profile.hidden)
    items = []
    for dish in menu:
        if dish["id"] in omitted or not dish["available"]:
            continue
        if dish["category"] not in rules["stages"][profile.stage]:
            continue
        if (dish["alcohol"] or dish["category"] == "wine") and not profile.adult:
            continue
        if restricted and not dish["confirmed"]:
            continue
        facts = ingredient_terms(dish["ingredients"] + dish["allergens"])
        facts.update(normalize(dish["tags"] + [dish["category"], dish["id"]]))
        if restricted & facts or disliked & facts:
            continue
        if remaining is not None and dish["price"] > remaining:
            continue

        pair = next((key for key in dish["pairs"] if key in profile.cart), None)
        taste = next((tag for tag in dish["tags"] if normalize_term(tag) in liked), None)
        reasons = []
        if pair:
            reasons.append(f'Сочетается с блюдом «{by_id[pair]["name"]}»')
        if taste:
            reasons.append(f"Ваш вкус — {taste}")
        if not reasons:
            reasons.append(STAGE_REASON[profile.stage])
        if remaining is not None:
            reasons.append(f'После добавления останется {remaining - dish["price"]} ₽')
        items.append({"id": dish["id"], "reasons": reasons,
                      "score": 2 * bool(pair) + bool(taste)})

    items.sort(key=lambda item: -item["score"])
    return {"remaining": remaining, "status": "ok" if items else "empty",
            "items": items[:min(profile.limit, rules["limit"])]}
