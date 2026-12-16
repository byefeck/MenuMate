from contextlib import asynccontextmanager

import httpx
import pytest

from server.app import create_app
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
