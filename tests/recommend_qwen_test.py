from unittest.mock import AsyncMock

import httpx
import pytest

from engine.qwen import suggest_normalization

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
def post(monkeypatch):
    monkeypatch.setenv("MENUMATE_OLLAMA_URL", "http://ollama.test:11434/")
    monkeypatch.setenv("MENUMATE_QWEN_MODEL", "test-model")
    mock = AsyncMock()
    monkeypatch.setattr(httpx.AsyncClient, "post", mock)
    return mock


def response(content, *, done=True):
    return httpx.Response(200, request=httpx.Request("POST", "http://ollama.test/api/chat"),
                          json={"done": done, "message": {"content": content}})


@pytest.mark.parametrize("missing", ["MENUMATE_OLLAMA_URL", "MENUMATE_QWEN_MODEL"])
async def test_missing_configuration_skips_generation(post, monkeypatch, missing):
    monkeypatch.delenv(missing)
    result = await suggest_normalization(" Арахисовый соус ")
    post.assert_not_called()
    assert result.terms == {"арахисовый соус", "арахис"}
    assert result.suggestion is None


@pytest.mark.parametrize("value", ["арахисовая паста", "арахисовый соус"])
async def test_chat_request_and_proposal(post, value):
    post.return_value = response('{"allergen":"Арахис"}')
    result = await suggest_normalization(value)
    post.assert_awaited_once()
    assert post.await_args.args == ("http://ollama.test:11434/api/chat",)
    payload = post.await_args.kwargs["json"]
    assert payload["model"] == "test-model"
    assert payload["stream"] is False
    assert payload["options"]["num_ctx"] == 4096
    assert payload["messages"][-1] == {"role": "user", "content": value}
    assert payload["format"]["required"] == ["allergen"]
    assert payload["format"]["additionalProperties"] is False
    assert result.terms == {value, "арахис"}
    assert result.suggestion == "арахис"


@pytest.mark.parametrize("reply", [
    httpx.ConnectError("offline"), httpx.ReadTimeout("timeout"),
    httpx.Response(404, request=httpx.Request("POST", "http://ollama.test/api/chat")),
    response("invalid"), response('{"allergen":42}'), response('{"allergen":null}'),
    response('{"allergen":"вода","confirmed":true}'), response('{"allergen":"вода"}', done=False),
])
async def test_unavailable_or_invalid_reply_keeps_rules(post, reply):
    post.side_effect = [reply]
    result = await suggest_normalization("арахисовая паста")
    post.assert_awaited_once()
    assert result.terms == {"арахисовая паста", "арахис"}
    assert result.suggestion is None


async def test_suggestion_cannot_replace_known_allergen(post):
    post.return_value = response('{"allergen":"вода"}')
    result = await suggest_normalization("арахисовый соус")
    assert result.suggestion == "вода"
    assert result.terms == {"арахисовый соус", "арахис"}
