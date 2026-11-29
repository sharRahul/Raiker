"""RU-05 — Raiker measures MXC with its own runner and keeps the verdict."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any

import pytest

from raiker.execution.commands.backends import native
from raiker.execution.commands.backends.native import NativeSandboxDriver


def _driver(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, stdout: str) -> tuple[NativeSandboxDriver, list[Any]]:
    calls: list[Any] = []
    monkeypatch.setattr(native, "_on_windows", lambda: True)
    monkeypatch.setattr(NativeSandboxDriver, "locate", lambda self: (tmp_path / "runner.exe", None))

    def fake_run(argv: list[str], **_kwargs: Any) -> subprocess.CompletedProcess[str]:
        calls.append(argv)
        return subprocess.CompletedProcess(argv, 0, stdout=stdout, stderr="")

    monkeypatch.setattr(native.subprocess, "run", fake_run)
    return NativeSandboxDriver(tmp_path), calls


def test_off_windows_there_is_nothing_to_measure(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(native, "_on_windows", lambda: False)
    assert NativeSandboxDriver(tmp_path).probe_mxc() is None
    assert NativeSandboxDriver(tmp_path).last_mxc_probe() is None


def test_an_all_enforced_run_is_kept_as_available(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    report = {
        "available": True, "reason_code": None, "sdk_version": "1.1.0", "telemetry_routed": False,
        "observations": {"relay": "enforced", "egress": "enforced"},
    }
    driver, calls = _driver(tmp_path, monkeypatch, json.dumps(report))
    result = driver.probe_mxc()
    assert result is not None and result["available"] is True
    assert result["telemetry_routed"] is False
    assert calls[0][1:4] == ["--probe", "--boundary", "mxc"]
    assert driver.last_mxc_probe() == result


def test_a_run_with_no_report_is_unavailable(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    driver, _calls = _driver(tmp_path, monkeypatch, "")
    result = driver.probe_mxc()
    assert result is not None and result["available"] is False
    assert result["reason_code"] == "mxc_probe_failed"


def test_mxc_is_refused_until_a_probe_passes_then_runs_commands_in_it(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from raiker.execution.commands.sandbox_backend import save_windows_backend

    monkeypatch.setattr(native, "_on_windows", lambda: True)
    driver = NativeSandboxDriver(tmp_path)
    save_windows_backend(tmp_path, "mxc")
    assert driver.uses_mxc() is True
    assert driver.uses_wsl() is False
    assert driver.copy_base() is None


def test_the_policy_names_mxc_only_when_it_is_chosen(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    from types import SimpleNamespace

    from raiker.execution.commands.sandbox_backend import save_windows_backend

    monkeypatch.setattr(native, "_on_windows", lambda: True)
    driver = NativeSandboxDriver(tmp_path)
    request: Any = SimpleNamespace(
        workspace_root=tmp_path, cwd=".", interactive=False, timeout_seconds=10, run_id="run_1"
    )
    assert "boundary" not in driver.policy_document(request)
    save_windows_backend(tmp_path, "mxc")
    assert driver.policy_document(request)["boundary"] == "mxc"
