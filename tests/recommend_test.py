import pytest

from engine.recommend import DEFAULT_RULES, Preferences, recommend
from server.db import connect, initialize, read_menu


@pytest.fixture
def menu(tmp_path):
    path = tmp_path / "demo.sqlite3"
    initialize(path)
    with connect(path) as db:
        return read_menu(db)


def result(menu, rules=DEFAULT_RULES, **changes):
    values = dict(stage="main", cart=["fish"], budget=1500, likes=["кислое"])
    return recommend(menu, Preferences(**(values | changes)), rules)


def ids(menu, **changes):
    return [i["id"] for i in result(menu, **changes)["items"]]


def test_budget(menu):
    assert result(menu)["remaining"] == 610
    assert ids(menu)[0] == "mors"
    assert result(menu, cart=["fish","mors"])["remaining"] == 460
    assert ids(menu, budget=990) == ["water"]
    assert result(menu, budget=989)["status"] == "empty"


def test_restrictions(menu):
    assert "mors" not in ids(menu, exclude=["клюква"])
    assert "mors" not in ids(menu, hidden=["mors"])
    assert ids(menu, stage="dessert", allergies=[" Арахис "],
               hidden=["water","tea","mors"]) == ["sorbet"]


def test_age_and_opt_out(menu):
    assert "wine" not in ids(menu)
    assert "wine" in ids(menu, adult=True)
    assert result(menu, enabled=False) == {"remaining":610, "status":"off", "items":[]}


def test_limits_and_stages(menu):
    assert "salad" in ids(menu, stage="start", cart=[])
    assert len(ids(menu)) == 5
    assert len(ids(menu, limit=3)) == 3
    assert len(ids(menu, rules={**DEFAULT_RULES, "limit":3})) == 3
    assert ids(menu, rules={"limit":5,"stages":{"main":["side"]}}) == ["rice","veg"]


@pytest.mark.parametrize("ingredient", ["арахисовая паста", " АРАХИСОВЫЙ   соус "])
@pytest.mark.parametrize("field", ["allergies", "exclude"])
def test_peanut_in_ingredients_without_explicit_label(menu, ingredient, field):
    # Меняем только тестовую копию. Отдельной метки «арахис» нет.
    cake = next(dish for dish in menu if dish["id"] == "cake")
    cake.update(ingredients=[ingredient], allergens=[], removable=[ingredient])
    assert "cake" in ids(menu, stage="dessert")
    assert "cake" not in ids(menu, stage="dessert", **{field: [" Арахис "]})
    assert "cake" not in ids(menu, stage="dessert", exclude=[ingredient])
    assert cake["allergens"] == []


def test_unconfirmed_composition(menu):
    desserts = dict(stage="dessert", hidden=["water", "tea", "mors"])
    assert ids(menu, **desserts) == ["sorbet", "cake", "special"]
    for field in ("allergies", "exclude"):
        assert ids(menu, **desserts, **{field: ["рыба"]}) == ["sorbet", "cake"]


def test_stop_list_and_hidden_are_independent(menu):
    mors = next(dish for dish in menu if dish["id"] == "mors")
    assert ids(menu)[0] == "mors"
    mors["available"] = False
    assert "mors" not in ids(menu, adult=True)
    mors["available"] = True
    assert "mors" not in ids(menu, hidden=["mors"])
    assert ids(menu)[0] == "mors"


@pytest.mark.parametrize(("category", "alcohol"), [("wine", False), ("drink", True)])
def test_age_checks_both_flags(menu, category, alcohol):
    wine = next(dish for dish in menu if dish["id"] == "wine")
    wine.update(category=category, alcohol=alcohol)
    assert "wine" not in ids(menu)
    assert "wine" in ids(menu, adult=True)
    assert "wine" not in ids(menu, adult=True, allergies=["сульфиты"])


def test_portions_and_budget(menu):
    assert result(menu, cart=["fish", "fish"]) == {
        "remaining": -280, "status": "empty", "items": [],
    }
    assert result(menu, budget=None)["remaining"] is None
    assert result(menu, cart=["fish", "mors"], enabled=False) == {
        "remaining": 460, "status": "off", "items": [],
    }


@pytest.mark.parametrize(("guest", "restaurant"), [(1, 5), (5, 3), (3, 5), (5, 5)])
def test_effective_limit(menu, guest, restaurant):
    rules = {**DEFAULT_RULES, "limit": restaurant}
    expected = ["mors", "rice", "veg", "water", "tea"]
    assert ids(menu, rules=rules, limit=guest) == expected[:min(guest, restaurant)]
