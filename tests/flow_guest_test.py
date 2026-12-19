import httpx
import pytest
from server.app import create_app

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def guest(tmp_path):
    app = create_app(tmp_path / "demo.sqlite3")
    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                    base_url="http://test") as client:
            (await client.post("/api/join", json={"table": "7"})).raise_for_status()
            yield client


async def test_preview_does_not_change_cart(guest):
    profile = {"budget": 1500, "likes": ["кислое"], "limit": 3}
    preview = (await guest.post("/api/recommend?preview=fish", json=profile)).json()
    assert preview["items"][0]["id"] == "mors"
    assert preview["remaining"] == 610
    assert "460" in preview["items"][0]["reasons"][-1]
    assert (await guest.get("/api/cart")).json()["myTotal"] == 0
    await guest.post("/api/cart", json={"dishId": "fish", "qty": 1, "omit": ["лук"]})
    again = (await guest.post("/api/recommend?preview=fish", json=profile)).json()
    assert again["remaining"] == 610
    assert (await guest.get("/api/cart")).json()["lines"][0]["omit"] == ["лук"]


async def test_preview_respects_restrictions(guest):
    response = await guest.post("/api/recommend?preview=fish",
                                json={"allergies": ["клюква"], "hidden": ["rice"]})
    ids = {i["id"] for i in response.json()["items"]}
    assert "veg" in ids
    assert not ids.intersection({"wine", "fish", "mors", "rice"})
    reverse = await guest.post("/api/recommend?preview=mors", json={})
    assert reverse.json()["items"][0]["id"] == "fish"
    assert (await guest.post("/api/recommend?preview=missing", json={})).status_code == 404


async def test_search_unconfigured(guest, monkeypatch):
    monkeypatch.delenv("MENUMATE_OLLAMA_URL", raising=False)
    assert (await guest.post("/api/search", json={"query":"морс"})).status_code == 503


async def test_invalid_model_results_are_dropped(monkeypatch):
    from engine.search import SearchQuery, search_menu
    monkeypatch.setenv("MENUMATE_OLLAMA_URL", "http://local.test")
    monkeypatch.setenv("MENUMATE_QWEN_MODEL", "test")

    async def reply(*args, **kwargs):
        return httpx.Response(200, request=httpx.Request("POST", "http://local.test/api/chat"),
            json={"done":True,"message":{"content":'{"ids":["fake","wine","mors","mors","tea"]}'}})

    monkeypatch.setattr(httpx.AsyncClient, "post", reply)
    base = dict(name="test", category="drink", price=100, ingredients=[], tags=[],
                alcohol=False, available=True)
    menu = [dict(base, id="mors"), dict(base, id="wine", alcohol=True),
            dict(base, id="tea", available=False)]
    assert await search_menu(SearchQuery(query="напиток"), menu) == ["mors"]
