"""Сценарии каркаса. В /api/recommend гость пока передаёт личную корзину."""

import httpx
import pytest

from server.app import create_app

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client(tmp_path, monkeypatch):
    monkeypatch.setenv("MENUMATE_ADMIN_TOKEN", "flow-test-token")
    app = create_app(tmp_path / "flow.sqlite3")
    async with app.router.lifespan_context(app):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as guest:
            yield guest


async def menu(client):
    response = await client.get("/api/menu")
    assert response.status_code == 200
    return {dish["id"]: dish for dish in response.json()}


async def suggestions(client, **changes):
    profile = dict(stage="main", cart=["fish"], budget=1500, likes=["кислое"], limit=5)
    response = await client.post("/api/recommend", json=profile | changes)
    assert response.status_code == 200
    return response.json()


def ids(result):
    return [item["id"] for item in result["items"]]


async def test_fish_then_mors(client):
    dishes = await menu(client)
    assert dishes["fish"]["available"] and dishes["fish"]["price"] == 890
    assert dishes["mors"]["available"] and dishes["mors"]["price"] == 150
    start = await suggestions(client, stage="start", cart=[])
    assert start["remaining"] == 1500

    main = await suggestions(client, adult=False, limit=3)
    assert main["status"] == "ok"
    assert main["remaining"] == 610
    assert len(main["items"]) == 3
    assert ids(main)[0] == "mors"
    assert main["items"][0]["reasons"]

    cart = ["fish", ids(main)[0]]
    assert sum(dishes[item]["price"] for item in cart) == 1040
    after = await suggestions(client, cart=cart)
    assert after["remaining"] == 460
    assert "mors" not in ids(after)


@pytest.mark.parametrize("budget, remaining, status, expected", [
    (990, 100, "ok", ["water"]),
    (989, 99, "empty", []),
])
async def test_budget_boundary(client, budget, remaining, status, expected):
    result = await suggestions(client, budget=budget)
    assert result["remaining"] == remaining
    assert result["status"] == status
    assert ids(result) == expected


async def test_opt_out_keeps_budget(client):
    before = await suggestions(client, enabled=False)
    assert before == {"status": "off", "remaining": 610, "items": []}
    after = await suggestions(client, enabled=False, cart=["fish", "mors"])
    assert after == {"status": "off", "remaining": 460, "items": []}


async def test_peanut_allergy_and_unconfirmed_dessert(client):
    # Иначе напитки вытесняют десерт дня за пределы пяти советов.
    desserts = dict(stage="dessert", hidden=["water", "tea", "mors"])
    before = await suggestions(client, **desserts)
    assert {"cake", "special", "sorbet"} <= set(ids(before))
    after = await suggestions(client, **desserts, allergies=["арахис"])
    assert after["status"] == "ok"
    assert "sorbet" in ids(after)
    assert "cake" not in ids(after)
    assert "special" not in ids(after)


async def test_wine_requires_explicit_confirmation(client):
    for profile in ({}, {"adult": False}):
        result = await suggestions(client, **profile)
        assert result["status"] == "ok"
        assert "wine" not in ids(result)
    assert "wine" in ids(await suggestions(client, adult=True))


async def test_mors_stop_list_and_return(client):
    url = "/api/admin/menu/mors"
    headers = {"Authorization": "Bearer flow-test-token"}
    assert ids(await suggestions(client))[0] == "mors"
    denied = await client.patch(url, json={"available": False})
    assert denied.status_code == 403
    assert (await menu(client))["mors"]["available"] is True

    try:
        stopped = await client.patch(url, headers=headers, json={"available": False})
        assert stopped.status_code == 200
        assert (await menu(client))["mors"]["available"] is False
        result = await suggestions(client)
        assert result["status"] == "ok"
        assert result["remaining"] == 610
        assert result["items"] and "mors" not in ids(result)
    finally:
        restored = await client.patch(url, headers=headers, json={"available": True})
        assert restored.status_code == 200
    assert (await menu(client))["mors"]["available"] is True
    assert ids(await suggestions(client))[0] == "mors"
