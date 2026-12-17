from contextlib import asynccontextmanager

import httpx
import pytest

from server.app import create_app
from server.cart import MAX_CART_IDS
from server.db import initialize

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend():
    return "asyncio"


@asynccontextmanager
async def open_client(db_path):
    app = create_app(db_path)
    async with app.router.lifespan_context(app):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            yield client


@pytest.fixture
async def client(tmp_path, monkeypatch):
    monkeypatch.setenv("MENUMATE_ADMIN_TOKEN", "test-token")
    async with open_client(tmp_path / "test.sqlite3") as test:
        yield test


async def test_menu_and_rules(client):
    menu = (await client.get("/api/menu")).json()
    assert any(item["id"] == "fish" and item["price"] == 890 for item in menu)
    assert all("photo" in item for item in menu)
    assert (await client.get("/api/rules")).json()["limit"] == 5


async def test_access_to_public_files_only(client):
    for url in ("/server/app.py", "/data/menu.json", "/CONTEXT.md", "/data/local/menumate.sqlite3"):
        assert (await client.get(url)).status_code == 404


async def test_stop_list_and_restart(client, tmp_path):
    url = "/api/admin/menu/mors"
    data = {"available": False}
    args = {"stage": "main", "cart": ["fish"], "likes": ["кислое"], "budget": 1500}
    before = (await client.post("/api/recommend", json=args)).json()
    assert before["items"][0]["id"] == "mors"
    assert (await client.patch(url, json=data)).status_code == 403
    headers = {"Authorization": "Bearer test-token"}
    assert (await client.patch(url, json=data, headers=headers)).status_code == 200
    after = (await client.post("/api/recommend", json=args)).json()
    assert all(item["id"] != "mors" for item in after["items"])
    db = tmp_path / "test.sqlite3"
    initialize(db, refresh=True)
    async with open_client(db) as restarted:
        dishes = (await restarted.get("/api/menu")).json()
        assert len(dishes) == len({dish["id"] for dish in dishes})
        assert not next(item for item in dishes if item["id"] == "mors")["available"]


async def test_admin_disabled_by_default(client, monkeypatch):
    monkeypatch.delenv("MENUMATE_ADMIN_TOKEN")
    result = await client.patch("/api/admin/menu/mors", json={"available": False},
                                headers={"Authorization": "Bearer test-token"})
    assert result.status_code == 403


async def test_request_validation(client):
    for bad in [{"limit": 6}, {"adult": "false"}, {"budget": -5}, {"stage": "missing"}]:
        assert (await client.post("/api/recommend", json=bad)).status_code == 422
    assert (await client.post("/api/recommend", json={"cart":["missing"]})).status_code == 400


ADMIN = {"Authorization": "Bearer test-token"}
FISH = {"dishId": "fish", "qty": 1, "omit": []}
MORS = {"dishId": "mors", "qty": 1, "omit": []}
EMPTY = {"lines": [], "myTotal": 0, "total": 0}


async def join(client, table="7"):
    response = await client.post("/api/join", json={"table": table})
    assert response.status_code == 200
    return response.json()


async def test_table_sessions_and_ownership(client, tmp_path):
    path = tmp_path / "test.sqlite3"
    first = await join(client)
    assert first["tableId"] == "7"
    assert (await client.get("/api/cart")).json() == EMPTY
    fish = (await client.post("/api/cart", json=FISH)).json()
    line = fish["lines"][0]
    assert line == {**FISH, "id": line["id"], "guestId": first["guestId"], "unitPrice": 890}
    url = f"/api/cart/{line['id']}"
    async with open_client(path) as other:
        second = await join(other)
        assert second["guestId"] != first["guestId"]
        assert second["restaurantId"] == first["restaurantId"]
        assert (await other.delete(url)).status_code == 403
        shared = (await other.post("/api/cart", json=MORS)).json()
        assert shared["myTotal"] == 150 and shared["total"] == 1040
        assert (await client.get("/api/cart")).json() == {**shared, "myTotal": 890}
        for guest, expected in [(client, 610), (other, 1350)]:
            profile = {"budget": 1500, "cart": ["missing"], "likes": ["кислое"]}
            assert (await guest.post("/api/recommend", json=profile)).json()["remaining"] == expected
        await join(other, "8")
        assert (await other.get("/api/cart")).json() == EMPTY
        assert (await other.delete(url)).status_code == 404
        assert await join(other) == second
    async with open_client(path) as restarted:
        restarted.cookies.update(client.cookies)
        assert await join(restarted) == first
        assert (await restarted.get("/api/cart")).json()["myTotal"] == 890
        removed = (await restarted.delete(url)).json()
        assert removed == {"lines": shared["lines"][1:], "myTotal": 0, "total": 150}
        assert (await restarted.delete(url)).status_code == 404


async def test_cart_validation(client):
    assert (await client.get("/api/cart")).status_code == 401
    assert (await client.post("/api/cart", json=FISH)).status_code == 401
    assert (await client.delete("/api/cart/1")).status_code == 401
    assert (await client.post("/api/join", json={"table": " "})).status_code == 422
    await join(client)
    for bad in [{"qty": value} for value in (0, -1, True, 1.5, "1", 2**63)] + [
        {"omit": ["лимон"]}, {"omit": ["лук", "лук"]}, {"omit": "лук"},
        {"unitPrice": 1}, {"guestId": 2},
    ]:
        assert (await client.post("/api/cart", json={**FISH, **bad})).status_code == 422
    assert (await client.post("/api/cart", json={**FISH, "dishId": "missing"})).status_code == 404
    assert (await client.get("/api/cart")).json() == EMPTY
    order = (await client.post("/api/cart", json={**FISH, "qty": 2, "omit": ["лук"]})).json()
    assert order["myTotal"] == order["total"] == 1780
    assert order["lines"][0]["omit"] == ["лук"]
    assert (await client.post("/api/cart", json={**MORS, "qty": MAX_CART_IDS})).status_code == 422
    assert (await client.delete(f"/api/cart/{2**63}")).status_code == 422
    assert (await client.post("/api/recommend", json={"budget": 2000})).json()["remaining"] == 220


async def test_table_seven_and_stale_suggestion(client):
    await join(client)
    fish = (await client.post("/api/cart", json=FISH)).json()
    args = {"stage": "main", "likes": ["кислое"], "budget": 1500}
    before = (await client.post("/api/recommend", json=args)).json()
    assert before["remaining"] == 610 and before["items"][0]["id"] == "mors"
    for budget, expected in [(990, ["water"]), (989, [])]:
        result = (await client.post("/api/recommend", json={**args, "budget": budget})).json()
        assert [item["id"] for item in result["items"]] == expected
    url = "/api/admin/menu/mors"
    assert (await client.patch(url, headers=ADMIN, json={"available": False})).status_code == 200
    after = (await client.post("/api/recommend", json=args)).json()
    assert all(item["id"] != "mors" for item in after["items"])
    assert (await client.post("/api/cart", json=MORS)).status_code == 409
    assert (await client.get("/api/cart")).json() == fish
    assert (await client.patch(url, headers=ADMIN, json={"available": True})).status_code == 200
    assert (await client.post("/api/cart", json=MORS)).json()["myTotal"] == 1040
    assert (await client.post("/api/recommend", json=args)).json()["remaining"] == 460


async def test_restaurant_limit(client, tmp_path, monkeypatch):
    url = "/api/admin/rules"
    original = (await client.get("/api/rules")).json()
    assert (await join(client))["limit"] == 5
    await client.post("/api/cart", json=FISH)
    for headers in [{}, {"Authorization": "Bearer wrong"}]:
        assert (await client.patch(url, headers=headers, json={"limit": 3})).status_code == 403
    for bad in [{}, {"limit": 4}, {"limit": "3"}, {"limit": 3.0}, {"limit": 3, "stages": {}}]:
        assert (await client.patch(url, headers=ADMIN, json=bad)).status_code == 422
    assert (await client.get("/api/rules")).json() == original
    for limit in [3, 5]:
        expected = {**original, "limit": limit}
        assert (await client.patch(url, headers=ADMIN, json={"limit": limit})).json() == expected
        for personal in [2, 5]:
            args = {"stage": "main", "limit": personal}
            result = (await client.post("/api/recommend", json=args)).json()
            assert len(result["items"]) == min(limit, personal)
        async with open_client(tmp_path / "test.sqlite3") as restarted:
            assert (await restarted.get("/api/rules")).json() == expected
            assert (await join(restarted))["limit"] == limit
    monkeypatch.delenv("MENUMATE_ADMIN_TOKEN")
    assert (await client.patch(url, headers=ADMIN, json={"limit": 3})).status_code == 403
