# SPDX-License-Identifier: Apache-2.0
"""RU-08 / BUG-364 — first run's facts, computed once on the host.

Ported from the browser's ``healthFacts.test.ts`` when the rules moved to
``raiker/app/readiness_facts.py`` so Health, first run and ``raiker doctor``
print one list.
"""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

from raiker.app.readiness_facts import gather_sources, readiness_facts
from raiker.cli.main import doctor

NOW = datetime(2026, 11, 26, 12, tzinfo=UTC)
NONE: dict[str, object] = {}


def _facts(**sources: object) -> dict[str, dict[str, str]]:
    return {f["id"]: {k: str(v) for k, v in f.items()} for f in readiness_facts(sources, NOW)}


def test_lists_every_fact_unknown_when_nothing_was_read() -> None:
    facts = readiness_facts(NONE, NOW)
    assert [f["id"] for f in facts] == [
        "model",
        "disk-memory",
        "sandbox",
        "backups",
        "embedding",
        "voice",
        "updates",
        "always-on",
    ]
    for fact in facts:
        assert fact["state"] == "unknown"
        assert fact["href"].startswith("#/")


def test_sandbox_wsl_chosen_but_not_set_up_fails_and_set_up_passes() -> None:
    view = {
        "windows_backend": "wsl",
        "applies": True,
        "wsl_configured": False,
        "wsl_missing": ["python3"],
    }
    assert _facts(sandbox=view)["sandbox"]["state"] == "fail"
    assert "python3" in _facts(sandbox=view)["sandbox"]["detail"]
    assert _facts(sandbox={**view, "wsl_configured": True})["sandbox"]["state"] == "ok"
    assert _facts(sandbox={**view, "windows_backend": "account"})["sandbox"]["state"] == "fail"


def test_names_the_bubblewrap_package_on_linux() -> None:
    view = {
        "applies": False,
        "native_ready": False,
        "native_install_command": "sudo dnf install bubblewrap",
    }
    assert "sudo dnf install bubblewrap" in _facts(sandbox=view)["sandbox"]["detail"]
    assert _facts(sandbox={**view, "native_ready": True})["sandbox"]["state"] == "ok"


def test_backups_warn_when_missing_unverified_or_stale() -> None:
    def fact(created: str, verified: str | None) -> dict[str, str]:
        return _facts(backups={"backups": [{"created_at": created, "verified_at": verified}]})[
            "backups"
        ]

    assert _facts(backups={"backups": []})["backups"]["state"] == "warn"
    assert "not verified" in fact("2026-11-26T08:00:00Z", None)["detail"]
    assert fact("2026-11-10T08:00:00Z", "2026-11-10T08:01:00Z")["state"] == "warn"
    ok = fact("2026-11-25T08:00:00Z", "2026-11-25T08:01:00Z")
    assert (ok["state"], ok["detail"]) == ("ok", "Last verified backup yesterday.")


def test_embedding_uses_memorys_rule() -> None:
    lexical = {
        "retrieval": {"model": "raiker-local-hash-v1", "semantic": False},
        "embedding_providers": [{"model": "local-gguf"}],
        "unindexed_memories": 0,
        "unindexed_file_chunks": 0,
    }
    assert "local-gguf is available" in _facts(memory=lexical)["embedding"]["detail"]
    semantic = {
        **lexical,
        "retrieval": {"model": "nomic-embed-text", "semantic": True, "query_embeddable": True},
    }
    assert _facts(memory=semantic)["embedding"] == {
        **_facts(memory=semantic)["embedding"],
        "state": "ok",
        "detail": "nomic-embed-text · everything indexed.",
    }
    none = {**lexical, "retrieval": None, "embedding_providers": []}
    assert "words only" in _facts(memory=none)["embedding"]["detail"]


def test_model_fails_without_a_choice_and_names_the_one_that_answers() -> None:
    assert (
        "No provider" in _facts(models={"current_model": None, "profiles": []})["model"]["detail"]
    )
    assert (
        "No model is chosen"
        in _facts(models={"current_model": None, "profiles": [{}]})["model"]["detail"]
    )
    assert (
        _facts(models={"current_model": "qwen3:8b", "profiles": [{}]})["model"]["detail"]
        == "qwen3:8b answers."
    )


def test_disk_and_memory_takes_the_worst_with_the_remedy() -> None:
    def check(cid: str, state: str, detail: str, remedy: str = "") -> dict[str, str]:
        return {"id": cid, "label": cid, "state": state, "detail": detail, "remedy": remedy}

    fine = {"checks": [check("memory", "pass", "16 GB"), check("storage", "pass", "120 GB free")]}
    assert _facts(system=fine)["disk-memory"]["state"] == "ok"
    low = _facts(
        system={
            "checks": [
                check("memory", "pass", "16 GB"),
                check("storage", "warn", "4 GB free", "Free some space."),
            ]
        }
    )
    assert low["disk-memory"]["state"] == "warn"
    assert "Free some space." in low["disk-memory"]["detail"]
    assert (
        _facts(system={"checks": [check("cpu", "pass", "8")]})["disk-memory"]["state"] == "unknown"
    )


def test_voice_host_and_updates() -> None:
    assert _facts(voice={"listening": {"state": "off"}})["voice"]["state"] == "info"
    assert _facts(voice={"listening": {"state": "unavailable"}})["voice"]["state"] == "warn"
    assert (
        _facts(update={"state": "available", "message": "1.2 is out."})["updates"]["state"]
        == "warn"
    )
    assert (
        _facts(host={"paused": True, "service": {"supported": True, "registered": True}})[
            "always-on"
        ]["state"]
        == "warn"
    )
    assert (
        _facts(host={"paused": False, "service": {"supported": True, "registered": False}})[
            "always-on"
        ]["state"]
        == "info"
    )


def test_a_fresh_workspace_reads_every_local_source(tmp_path: Path) -> None:
    facts = {f["id"]: f for f in readiness_facts(gather_sources(tmp_path))}
    # No account yet, so voice (which needs an owner) is the only fact not read.
    assert {fid for fid, f in facts.items() if f["state"] == "unknown"} <= {"voice"}
    assert facts["model"]["state"] == "fail"
    assert facts["backups"]["detail"] == "No backup has been made."


def test_doctor_prints_the_first_run_facts(tmp_path: Path, capsys) -> None:  # type: ignore[no-untyped-def]
    doctor(["--workspace", str(tmp_path)])
    out = capsys.readouterr().out
    assert "This machine:" in out
    assert "Set up by first run:" in out
    assert "[FAIL] Model: " in out
    assert "Fix in Raiker: Models (#/models)" in out
    assert "Backups: No backup has been made." in out


def test_bubblewrap_without_raikers_runner_is_not_done() -> None:
    # Found live (RU-09, 2026-11-29): first run said Done while its Check said
    # the runner was missing. The fact now follows the view's `enforced`.
    view = {"applies": False, "native_ready": True, "enforced": False}
    fact = _facts(sandbox=view)["sandbox"]
    assert fact["state"] == "fail"
    assert "command runner is missing" in fact["detail"]
    assert _facts(sandbox={**view, "enforced": True})["sandbox"]["state"] == "ok"


def test_the_runner_check_speaks_words_not_reason_codes() -> None:
    from raiker.app.system_check import runner_problem, runner_remedy

    assert runner_problem("native_sandbox_artifact_missing") == "Raiker's command runner is not installed"
    assert "native_sandbox" not in runner_problem("native_sandbox_something_new")
    # A source checkout rebuilds it; it does not reinstall.
    assert "build_native_runner" in runner_remedy()
