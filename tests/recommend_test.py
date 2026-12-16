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
