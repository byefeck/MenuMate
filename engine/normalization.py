"""Локальные правила для сравнения строк без изменения состава меню."""
from collections.abc import Iterable


def normalize_term(value: str) -> str:
    return " ".join(value.casefold().split())


def normalize(values: Iterable[str]) -> set[str]:
    return {normalize_term(value) for value in values}


def ingredient_terms(values: Iterable[str]) -> set[str]:
    terms = normalize(values)
    if terms.intersection({"арахисовая паста", "арахисовый соус"}):
        terms.add("арахис")
    return terms
