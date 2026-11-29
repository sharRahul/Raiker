# SPDX-License-Identifier: Apache-2.0
"""A loopback stand-in for the Ollama service, for live rounds on hosts without one.

Live rounds are run on hosts whose egress cannot fetch the Ollama installer or a
model's weights, and the behaviour a round has to prove — Raiker noticing that a
service is running, offering what it serves, checking the model the owner
chose, and following the service down and back up — is about the *service's
answers*, not about inference. This serves those answers on the same port and
paths Ollama does:

* ``GET /api/tags`` — the native catalogue Raiker's liveness probe reads;
* ``GET /v1/models`` — the OpenAI-compatible catalogue readiness checks read;
* ``POST /v1/chat/completions`` — streamed or not, answering with a sentence
  that names the model, so a turn's answer shows which model produced it.

It is not Ollama and a round that uses it says so. It binds loopback only.

    python scripts/live_ollama_standin.py --models llama3.2:3b,qwen3:8b \\
        --pidfile /tmp/standin.pid

``--script file.json`` (opt-in) replays a fixed turn instead of the greeting:
the file holds ``{"steps": [...]}``, each step either ``{"tool_call": {"name":
..., "arguments": {...}}}`` or ``{"content": "..."}``. The step answered is the
number of ``tool`` results already in the request, so a retried or resumed
request gets the same reply and the final step repeats once the script ends.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any


def load_script(path: Path) -> list[dict[str, Any]]:
    """Read and check a ``--script`` file; return its steps."""
    data = json.loads(path.read_text(encoding="utf-8"))
    steps = data.get("steps") if isinstance(data, dict) else None
    if not isinstance(steps, list) or not steps:
        raise ValueError("script needs a non-empty 'steps' list")
    for step in steps:
        if not isinstance(step, dict) or ("tool_call" in step) == ("content" in step):
            raise ValueError("each step needs exactly one of 'tool_call' or 'content'")
        if "tool_call" in step:
            call = step["tool_call"]
            if not isinstance(call, dict) or not isinstance(call.get("name"), str):
                raise ValueError("a tool_call needs a 'name'")
    return steps


def scripted_step(steps: list[dict[str, Any]], request: dict[str, Any]) -> dict[str, Any]:
    """Pick the step for a request: one per tool result already returned."""
    messages = request.get("messages") or []
    done = sum(
        1 for message in messages if isinstance(message, dict) and message.get("role") == "tool"
    )
    return steps[min(done, len(steps) - 1)]


def _tool_call(step: dict[str, Any], index: int) -> dict[str, Any]:
    call = step["tool_call"]
    return {
        "id": f"call_standin_{index}",
        "type": "function",
        "function": {"name": call["name"], "arguments": json.dumps(call.get("arguments") or {})},
    }


def _handler(
    models: list[str], script: list[dict[str, Any]] | None = None
) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002 - stdlib name
            stamp = time.strftime("%H:%M:%S")
            sys.stderr.write(f"{stamp} ollama-standin " + format % args + "\n")

        def _json(self, code: int, body: object) -> None:
            data = json.dumps(body).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self) -> None:  # noqa: N802 - stdlib name
            if self.path.startswith("/api/version"):
                self._json(200, {"version": "standin"})
            elif self.path.startswith("/api/tags"):
                self._json(
                    200,
                    {"models": [{"name": name, "model": name, "size": 0} for name in models]},
                )
            elif self.path.startswith("/v1/models"):
                self._json(
                    200,
                    {
                        "object": "list",
                        "data": [
                            {"id": name, "object": "model", "owned_by": "library"}
                            for name in models
                        ],
                    },
                )
            else:
                self._json(404, {"error": "not found"})

        def do_POST(self) -> None:  # noqa: N802 - stdlib name
            length = int(self.headers.get("Content-Length") or 0)
            request = json.loads(self.rfile.read(length) or b"{}")
            if not self.path.startswith("/v1/chat/completions"):
                self._json(404, {"error": "not found"})
                return
            model = str(request.get("model", ""))
            if model not in models:
                self._json(
                    404, {"error": {"message": f'model "{model}" not found, try pulling it first'}}
                )
                return
            text = f"Hello from {model}, answering through the local Ollama stand-in."
            if script is not None:
                self._scripted(model, request)
                return
            usage = {
                "prompt_tokens": 20,
                "completion_tokens": len(text.split()),
                "total_tokens": 20 + len(text.split()),
            }
            if not request.get("stream"):
                self._json(
                    200,
                    {
                        "id": "chatcmpl-standin",
                        "object": "chat.completion",
                        "created": int(time.time()),
                        "model": model,
                        "choices": [
                            {
                                "index": 0,
                                "message": {"role": "assistant", "content": text},
                                "finish_reason": "stop",
                            }
                        ],
                        "usage": usage,
                    },
                )
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            for index, word in enumerate(text.split(" ")):
                chunk = {
                    "id": "chatcmpl-standin",
                    "object": "chat.completion.chunk",
                    "created": int(time.time()),
                    "model": model,
                    "choices": [
                        {
                            "index": 0,
                            "delta": {
                                "role": "assistant",
                                "content": word if index == 0 else f" {word}",
                            },
                            "finish_reason": None,
                        }
                    ],
                }
                self.wfile.write(f"data: {json.dumps(chunk)}\n\n".encode())
            done = {
                "id": "chatcmpl-standin",
                "object": "chat.completion.chunk",
                "created": int(time.time()),
                "model": model,
                "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}],
                "usage": usage,
            }
            self.wfile.write(f"data: {json.dumps(done)}\n\ndata: [DONE]\n\n".encode())
            self.wfile.flush()

        def _scripted(self, model: str, request: dict[str, Any]) -> None:
            assert script is not None
            step = scripted_step(script, request)
            results = [
                m
                for m in request.get("messages") or []
                if isinstance(m, dict) and m.get("role") == "tool"
            ]
            if results:
                # What the script was answered with, so a round can tell a refusal from a run.
                sys.stderr.write(
                    f"ollama-standin tool result: {str(results[-1].get('content'))[:400]}\n"
                )
            index = script.index(step)
            message: dict[str, Any] = {"role": "assistant", "content": step.get("content")}
            finish = "stop"
            if "tool_call" in step:
                message = {
                    "role": "assistant",
                    "content": None,
                    "tool_calls": [_tool_call(step, index)],
                }
                finish = "tool_calls"
            usage = {"prompt_tokens": 20, "completion_tokens": 10, "total_tokens": 30}
            base = {"id": f"chatcmpl-standin-{index}", "created": int(time.time()), "model": model}
            if not request.get("stream"):
                self._json(
                    200,
                    {
                        **base,
                        "object": "chat.completion",
                        "usage": usage,
                        "choices": [{"index": 0, "message": message, "finish_reason": finish}],
                    },
                )
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            delta: dict[str, Any] = {"role": "assistant"}
            if "tool_calls" in message:
                delta["tool_calls"] = [{"index": 0, **message["tool_calls"][0]}]
            else:
                delta["content"] = message["content"]
            chunks = [
                {
                    **base,
                    "object": "chat.completion.chunk",
                    "choices": [{"index": 0, "delta": delta, "finish_reason": None}],
                },
                {
                    **base,
                    "object": "chat.completion.chunk",
                    "usage": usage,
                    "choices": [{"index": 0, "delta": {}, "finish_reason": finish}],
                },
            ]
            for chunk in chunks:
                self.wfile.write(f"data: {json.dumps(chunk)}\n\n".encode())
            self.wfile.write(b"data: [DONE]\n\n")
            self.wfile.flush()

    return Handler


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--port", type=int, default=11434)
    parser.add_argument("--models", default="llama3.2:3b,qwen3:8b")
    parser.add_argument("--pidfile", type=Path, default=None)
    parser.add_argument(
        "--script", type=Path, default=None, help="replay a fixed turn from a JSON file"
    )
    args = parser.parse_args(argv)
    models = [name.strip() for name in args.models.split(",") if name.strip()]
    script = load_script(args.script) if args.script is not None else None
    server = ThreadingHTTPServer(("127.0.0.1", args.port), _handler(models, script))
    if args.pidfile is not None:
        args.pidfile.write_text(str(os.getpid()), encoding="utf-8")
    try:
        server.serve_forever()
    finally:
        if args.pidfile is not None:
            args.pidfile.unlink(missing_ok=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
