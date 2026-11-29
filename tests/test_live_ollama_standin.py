from __future__ import annotations

import importlib.util
import json
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
from types import ModuleType

import httpx
import pytest

_PATH = Path(__file__).resolve().parents[1] / "scripts" / "live_ollama_standin.py"


def _module() -> ModuleType:
    spec = importlib.util.spec_from_file_location("live_ollama_standin", _PATH)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


STEPS = [
    {"tool_call": {"name": "run_command", "arguments": {"command": "echo hi"}}},
    {"content": "Done: ticked to 120."},
]


def _serve(module: ModuleType) -> tuple[ThreadingHTTPServer, str]:
    server = ThreadingHTTPServer(("127.0.0.1", 0), module._handler(["m"], STEPS))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f"http://127.0.0.1:{server.server_address[1]}"


def test_load_script_checks_shape(tmp_path: Path) -> None:
    module = _module()
    good = tmp_path / "s.json"
    good.write_text(json.dumps({"steps": STEPS}), encoding="utf-8")
    assert module.load_script(good) == STEPS
    bad = tmp_path / "b.json"
    bad.write_text(
        json.dumps({"steps": [{"content": "a", "tool_call": {"name": "x"}}]}), encoding="utf-8"
    )
    with pytest.raises(ValueError):
        module.load_script(bad)


def test_step_follows_tool_results_and_repeats_last() -> None:
    module = _module()
    assert module.scripted_step(STEPS, {"messages": [{"role": "user"}]}) is STEPS[0]
    one = {"messages": [{"role": "user"}, {"role": "assistant"}, {"role": "tool"}]}
    assert module.scripted_step(STEPS, one) is STEPS[1]
    many = {"messages": [{"role": "tool"}] * 5}
    assert module.scripted_step(STEPS, many) is STEPS[1]


def test_scripted_server_answers_tool_call_then_text() -> None:
    module = _module()
    server, base = _serve(module)
    try:
        first = httpx.post(
            f"{base}/v1/chat/completions",
            json={"model": "m", "messages": [{"role": "user", "content": "go"}]},
        )
        choice = first.json()["choices"][0]
        assert choice["finish_reason"] == "tool_calls"
        call = choice["message"]["tool_calls"][0]["function"]
        assert call["name"] == "run_command"
        assert json.loads(call["arguments"]) == {"command": "echo hi"}
        body = {
            "model": "m",
            "stream": True,
            "messages": [{"role": "user"}, {"role": "tool", "content": "ok"}],
        }
        stream = httpx.post(f"{base}/v1/chat/completions", json=body).text
        assert "Done: ticked to 120." in stream
        assert stream.rstrip().endswith("data: [DONE]")
    finally:
        server.shutdown()
