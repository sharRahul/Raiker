from __future__ import annotations

import hashlib
import json
import time
from pathlib import Path
from typing import Any, cast
from unittest.mock import AsyncMock

import httpx
import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from raiker.api.app import create_app
from raiker.api.sessions import ApiSessionStore
from raiker.cli.principal_resolver import bootstrap_owner
from raiker.context.gatherer import ContextGatherer
from raiker.contracts.ids import utc_now
from raiker.models.contracts import ToolCallProposal
from raiker.models.tool_call_validation import default_tool_specs, validate_tool_call
from raiker.runtime.connector_ecosystem import (
    CONNECTOR_RESPONSE_MAX_BYTES,
    CONNECTOR_TEXT_MAX_CHARS,
    ConnectorCatalog,
    ConnectorInvoker,
    ConnectorVault,
    _connector_result,
    _read_bounded,
    compile_manifest,
    credential_status,
    mark_reauth_required,
)
from raiker.storage.sqlite import SQLiteStore


@pytest.fixture
def workspace(tmp_path: Path) -> Path:
    ws = tmp_path / "ws"
    ws.mkdir()
    bootstrap_owner("owner", "Owner", workspace_root=ws)
    return ws


@pytest.fixture
def client(workspace: Path) -> TestClient:
    return TestClient(create_app(workspace))


@pytest.fixture(autouse=True)
def vault_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("RAIKER_CONNECTOR_VAULT_KEY", Fernet.generate_key().decode())


def headers(client: TestClient) -> dict[str, str]:
    response = client.post("/api/auth/session", json={"as_principal": None})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['token']}"}


def manifest(method: str = "get") -> dict[str, object]:
    return {
        "openapi": "3.0.0",
        "servers": [{"url": "https://api.github.com"}],
        "paths": {
            "/repos/{owner}": {
                method: {
                    "operationId": f"{method}Repo",
                    "summary": "Repository operation",
                }
            }
        },
    }


def setup_connector(client: TestClient, auth: dict[str, str], method: str) -> None:
    assert client.post("/api/connector-store/github/install", headers=auth).status_code == 200
    # QUI-P04 — a new connection starts Read only; this owner allows changes.
    assert client.put("/api/connector-store/github/preset", json={"preset": "custom"}, headers=auth).status_code == 200
    assert client.put(
        "/api/connector-store/github/credentials",
        headers=auth,
        json={"values": {"access_token": "secret-token"}},
    ).status_code == 200
    assert client.post(
        "/api/connector-store/github/manifest", headers=auth, json={"manifest": manifest(method)}
    ).status_code == 200
    assert client.put(
        "/api/connector-store/github/enabled?enabled=true", headers=auth
    ).status_code == 200


def test_catalog_contains_every_named_integration() -> None:
    catalog = ConnectorCatalog().list()
    assert len(catalog) == 27
    ids = {item.connector_id for item in catalog}
    assert {"github", "google-drive", "booking", "uber", "ubereats", "olx-india"} <= ids
    assert {item.support_level for item in catalog} == {"experimental"}


def test_provider_unauthorized_marks_the_credential_for_reauthentication(workspace: Path) -> None:
    store = SQLiteStore(workspace)
    vault = ConnectorVault(store)
    vault.put("principal_owner", "github", {"access_token": "revoked-token"})

    mark_reauth_required(vault, "principal_owner", "github", {"access_token": "revoked-token"})

    metadata = vault.metadata("principal_owner", "github")
    assert metadata is not None
    assert credential_status(metadata["expires_at"]) == "reauth_required"


def test_model_exposes_separate_read_and_write_tools() -> None:
    names = {spec.name for spec in default_tool_specs()}
    assert {"connector_read", "connector_write"} <= names
    read = validate_tool_call(
        ToolCallProposal("call_read", "connector_read", {"connector_id": "github", "operation_id": "getRepo"})
    )
    write = validate_tool_call(
        ToolCallProposal("call_write", "connector_write", {"connector_id": "github", "operation_id": "postRepo"})
    )
    assert read.requires_approval is False
    assert write.requires_approval is True


def test_vault_is_fail_closed_and_ciphertext_is_not_plaintext(
    workspace: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    store = SQLiteStore(workspace)
    vault = ConnectorVault(store)
    vault.put("principal_owner", "github", {"access_token": "top-secret"})
    with store.connect() as connection:
        encrypted = bytes(
            connection.execute("SELECT encrypted_payload FROM connector_credentials").fetchone()[0]
        )
    assert b"top-secret" not in encrypted
    assert vault.get("principal_owner", "github") == {"access_token": "top-secret"}
    monkeypatch.delenv("RAIKER_CONNECTOR_VAULT_KEY")
    with pytest.raises(ValueError, match="connector_vault_key_unset"):
        vault.get("principal_owner", "github")


def test_invoker_rechecks_session_enablement_at_execution(workspace: Path) -> None:
    store = SQLiteStore(workspace)
    with pytest.raises(ValueError, match="connector_not_enabled"):
        ConnectorInvoker(store)._require_enabled("principal_owner", "github")
    with store.connect() as connection:
        connection.execute(
            """INSERT INTO connector_installations
               (principal_id, connector_id, enabled, auth_status, installed_at, updated_at)
               VALUES ('principal_owner', 'github', 1, 'connected', 'now', 'now')"""
        )
    ConnectorInvoker(store)._require_enabled("principal_owner", "github")


def test_manifest_compilation_is_bounded_and_under_200ms() -> None:
    started = time.perf_counter()
    compiled = compile_manifest(manifest("post"))
    elapsed_ms = (time.perf_counter() - started) * 1000
    assert compiled["operations"][0]["requires_confirmation"] is True
    assert elapsed_ms < 200


def test_manifest_compiles_bounded_operation_scoped_compensation() -> None:
    raw = manifest("post")
    paths = cast(dict[str, Any], raw["paths"])
    paths["/items/{id}"] = {
        "delete": {"operationId": "delete_item"}
    }
    operation = cast(dict[str, Any], next(iter(paths.values()))["post"])
    operation["x-raiker-compensation"] = {
        "operationId": "delete_item",
        "argumentMap": {"path.id": "response.id"},
        "deadlineSeconds": 600,
    }
    compiled = compile_manifest(raw)
    created = next(item for item in compiled["operations"] if item["method"] == "POST")
    assert created["compensation"] == {
        "operation_id": "delete_item",
        "argument_map": {"path.id": "response.id"},
        "deadline_seconds": 600,
    }


def test_enabled_connector_is_in_model_context_without_credentials(workspace: Path) -> None:
    store = SQLiteStore(workspace)
    with store.connect() as connection:
        connection.execute(
            """INSERT INTO connector_installations
               (principal_id, connector_id, enabled, auth_status, installed_at, updated_at)
               VALUES ('principal_owner', 'github', 1, 'connected', 'now', 'now')"""
        )
    bundle = ContextGatherer().gather(
        workspace_root=workspace,
        session_id="sess_context",
        turn_id="turn_context",
        prompt_text="Use my repository",
    )
    item = next(item for item in bundle.items if item.source.source_type == "connector_status")
    assert "github: enabled, invocation=idle" in item.content
    assert "token" not in item.content.lower()


def test_store_install_auth_enable_and_uninstall(client: TestClient) -> None:
    auth = headers(client)
    listing = client.get("/api/connector-store", headers=auth)
    assert listing.status_code == 200
    assert listing.json()["count"] == 27
    setup_connector(client, auth, "get")
    connected = next(
        item for item in client.get("/api/connector-store", headers=auth).json()["connectors"]
        if item["connector_id"] == "github"
    )
    assert connected["installed"] is True
    assert connected["enabled"] is True
    assert connected["auth_status"] == "connected"
    assert "secret-token" not in json.dumps(connected)
    assert client.delete("/api/connector-store/github", headers=auth).status_code == 200


def test_get_executes_but_write_waits_for_approval_then_executes_once(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    auth = headers(client)
    setup_connector(client, auth, "post")
    invoke = AsyncMock(
        return_value={
            "connector_id": "github",
            "operation_id": "postRepo",
            "method": "POST",
            "status_code": 200,
            "data": {"ok": True},
        }
    )
    monkeypatch.setattr(
        "raiker.runtime.connector_ecosystem.ConnectorInvoker.invoke", invoke
    )
    proposed = client.post(
        "/api/connector-store/github/actions",
        headers=auth,
        json={"operation_id": "postRepo", "arguments": {"path": {"owner": "acme"}}},
    )
    assert proposed.status_code == 200
    assert proposed.json()["status"] == "approval_required"
    assert proposed.json()["executes_action"] is False
    invoke.assert_not_awaited()
    approval_id = proposed.json()["approval_id"]
    approved = client.post(
        f"/api/approvals/{approval_id}/resolve",
        headers=auth,
        json={"approve": True, "reason": "confirmed"},
    )
    assert approved.status_code == 200
    assert approved.json()["executes_action"] is True
    invoke.assert_awaited_once()
    repeated = client.post(
        f"/api/approvals/{approval_id}/resolve",
        headers=auth,
        json={"approve": True, "reason": "again"},
    )
    assert repeated.status_code == 409
    invoke.assert_awaited_once()


def test_connector_write_approval_appears_in_owning_principals_inbox(
    client: TestClient, workspace: Path
) -> None:
    """A connector-store write has no chat session, but must remain reviewable."""
    auth = headers(client)
    setup_connector(client, auth, "post")
    proposed = client.post(
        "/api/connector-store/github/actions",
        headers=auth,
        json={"operation_id": "postRepo", "arguments": {"path": {"owner": "acme"}}},
    )

    assert proposed.status_code == 200
    inbox = client.get("/api/approvals?status_filter=pending", headers=auth)

    assert inbox.status_code == 200
    assert [item["approval_id"] for item in inbox.json()] == [proposed.json()["approval_id"]]
    detail = client.get(f"/api/approvals/{proposed.json()['approval_id']}", headers=auth)
    assert detail.status_code == 200

    with SQLiteStore(workspace).connect() as connection:
        connection.execute(
            """INSERT INTO principals
               (principal_id, principal_type, display_name, role_ids, domain_scopes,
                max_runtime_mode, created_at, is_active)
               VALUES (?, 'human', ?, '[]', '[]', 'development_preview', ?, 1)""",
            ("principal_other", "Other", utc_now()),
        )
    other_token, _ = ApiSessionStore(workspace).create_session("principal_other")
    other_auth = {"Authorization": f"Bearer {other_token}"}
    other_inbox = client.get("/api/approvals?status_filter=pending", headers=other_auth)

    assert other_inbox.status_code == 200
    assert other_inbox.json() == []
    assert client.get(f"/api/approvals/{proposed.json()['approval_id']}", headers=other_auth).status_code == 404


class TestOAuthRefreshIsSingleFlight:
    """GCR-33 — a rotating provider retires the refresh token it just accepted."""

    @staticmethod
    def _install_expired_credential(workspace: Path) -> SQLiteStore:
        store = SQLiteStore(workspace)
        document = json.dumps(
                        {
                            "openapi": "3.0.0",
                            "servers": [{"url": "https://api.github.com"}],
                            "paths": {},
                            "components": {
                                "securitySchemes": {
                                    "oauth": {
                                        "type": "oauth2",
                                        "flows": {
                                            "authorizationCode": {
                                                "tokenUrl": "https://api.github.com/token"
                                            }
                                        },
                                    }
                                }
                            },
                        }
        )
        with store.connect() as connection:
            connection.execute(
                """INSERT INTO connector_manifests
                   (connector_id, manifest_json, manifest_sha256, installed_by, installed_at)
                   VALUES ('github', ?, ?, 'principal_owner', ?)""",
                (
                    document,
                    hashlib.sha256(document.encode()).hexdigest(),
                    utc_now(),
                ),
            )
        ConnectorVault(store).put(
            "principal_owner",
            "github",
            {
                "access_token": "A0",
                "refresh_token": "R0",
                "client_id": "cid",
                "client_secret": "csecret",
            },
            "2000-01-01T00:00:00+00:00",
        )
        return store

    def test_two_expired_invocations_exchange_the_token_once(
        self, workspace: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """Both callers used to read R0 and both used to present it.

        The first exchange invalidates R0 and stores R1; the second then hands
        the provider a token it has already retired. With the lease, the second
        caller finds the credential valid again when its turn comes and makes no
        second exchange at all.
        """
        import asyncio

        store = self._install_expired_credential(workspace)
        presented: list[str] = []
        issued = iter(["R1", "R2"])

        class Response:
            status_code = 200

            def __init__(self, refresh: str) -> None:
                self._refresh = refresh

            def json(self) -> dict[str, Any]:
                return {
                    "access_token": f"access-for-{self._refresh}",
                    "refresh_token": self._refresh,
                    "expires_in": 3600,
                }

        class Client:
            async def __aenter__(self) -> Client:
                return self

            async def __aexit__(self, *exc: object) -> None:
                return None

            async def post(self, url: str, data: dict[str, str]) -> Response:
                presented.append(data["refresh_token"])
                # The provider is slow enough for the second caller to arrive
                # while the first exchange is still open — the whole window.
                await asyncio.sleep(0.05)
                return Response(next(issued))

        monkeypatch.setattr(
            "raiker.runtime.connector_ecosystem.httpx.AsyncClient",
            lambda **kwargs: Client(),
        )
        monkeypatch.setattr(
            "raiker.runtime.connector_ecosystem.connector_egress_allowlist",
            lambda: {"api.github.com"},
        )

        async def refresh() -> dict[str, str]:
            vault = ConnectorVault(store)
            credential = vault.get("principal_owner", "github")
            assert credential is not None
            return await ConnectorInvoker(store)._refresh_oauth(
                vault, "principal_owner", "github", credential
            )

        async def both() -> tuple[dict[str, str], dict[str, str]]:
            return await asyncio.gather(refresh(), refresh())  # type: ignore[return-value]

        first, second = asyncio.run(both())

        assert presented == ["R0"], "the retired token must never be presented again"
        # Both callers end up holding the same, current credential.
        assert first["refresh_token"] == "R1"
        assert second["refresh_token"] == "R1"
        assert ConnectorVault(store).get("principal_owner", "github") == first


class TestConnectorResponseSizeContract:
    """GCR-34 — a body over the cap is a size condition, not a value.

    The cap used to be a slice taken before parsing, so a valid JSON answer one
    byte over it was cut mid-token, failed to parse, and came back as a short
    string. Neither the caller nor the model could tell that apart from a
    connector that answers in plain text.
    """

    @staticmethod
    def _response(body: bytes, content_type: str = "application/json") -> httpx.Response:
        return httpx.Response(200, content=body, headers={"content-type": content_type})

    def test_json_within_the_cap_is_still_parsed(self) -> None:
        body = json.dumps({"items": [1, 2, 3]}).encode()
        assert _connector_result(self._response(body), body, len(body)) == {
            "items": [1, 2, 3]
        }

    def test_text_within_the_cap_is_still_carried_as_text(self) -> None:
        body = b"plain text answer"
        result = _connector_result(self._response(body, "text/plain"), body, len(body))
        assert result == "plain text answer"

    def test_oversized_json_is_named_rather_than_turned_into_a_string(self) -> None:
        body = b'{"items": [' + b"1," * 200_000 + b"1]}"
        head = body[:CONNECTOR_TEXT_MAX_CHARS]
        result = _connector_result(self._response(body), head, len(body))
        assert isinstance(result, dict)
        assert result["truncated"] is True
        assert result["reason_code"] == "response_too_large"
        assert result["byte_count"] == len(body)
        assert result["max_bytes"] == CONNECTOR_RESPONSE_MAX_BYTES
        assert result["content_type"] == "application/json"
        assert len(result["preview"]) <= CONNECTOR_TEXT_MAX_CHARS

    def test_the_reader_stops_accumulating_once_the_cap_is_passed(self) -> None:
        # The body is a megabyte; what is kept is a preview, and the reported
        # size is what the peer really sent.
        body = b"x" * 1_000_000
        response = httpx.Response(
            200,
            content=body,
            headers={"content-type": "application/octet-stream"},
        )
        kept, total = _read_bounded(response)
        assert total == 1_000_000
        assert len(kept) <= CONNECTOR_TEXT_MAX_CHARS

    def test_a_body_exactly_at_the_cap_is_still_a_value(self) -> None:
        payload = {"pad": "y" * (CONNECTOR_RESPONSE_MAX_BYTES - 11)}
        body = json.dumps(payload).encode()
        assert len(body) == CONNECTOR_RESPONSE_MAX_BYTES
        response = httpx.Response(200, content=body)
        kept, total = _read_bounded(response)
        assert total == CONNECTOR_RESPONSE_MAX_BYTES
        assert _connector_result(response, kept, total) == payload


# E2E-2 — GitHub was connected and permitted but had no activities until the
# owner wrote an OpenAPI file, and its host had to be typed into an environment
# variable. Raiker now ships read-only GitHub activities, and the credential the
# owner stores for the connection is consent to GitHub's one fixed host.
def _github_connected(client: TestClient, auth: dict[str, str]) -> None:
    assert client.post("/api/connector-store/github/install", headers=auth).status_code == 200
    assert client.put(
        "/api/connector-store/github/credentials",
        headers=auth,
        json={"values": {"access_token": "secret-token"}},
    ).status_code == 200
    assert client.put(
        "/api/connector-store/github/enabled?enabled=true", headers=auth
    ).status_code == 200


def test_github_offers_built_in_read_only_activities_without_an_import(
    client: TestClient,
) -> None:
    auth = headers(client)
    _github_connected(client, auth)
    github = next(
        item for item in client.get("/api/connector-store", headers=auth).json()["connectors"]
        if item["connector_id"] == "github"
    )
    ids = {operation["operation_id"] for operation in github["operations"]}
    assert {"getAuthenticatedUser", "listMyRepositories", "getIssue", "getPullRequest"} <= ids
    assert {operation["method"] for operation in github["operations"]} == {"GET"}
    assert not any(operation["requires_confirmation"] for operation in github["operations"])


def test_an_imported_manifest_replaces_the_built_in_one(client: TestClient) -> None:
    auth = headers(client)
    setup_connector(client, auth, "get")
    github = next(
        item for item in client.get("/api/connector-store", headers=auth).json()["connectors"]
        if item["connector_id"] == "github"
    )
    assert [operation["operation_id"] for operation in github["operations"]] == ["getRepo"]


def test_a_stored_credential_reaches_its_own_host_without_an_allowlist(
    workspace: Path, client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    import asyncio

    monkeypatch.delenv("RAIKER_CONNECTOR_EGRESS_ALLOWLIST", raising=False)
    auth = headers(client)
    _github_connected(client, auth)
    seen: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(f"{request.method} {request.url}")
        return httpx.Response(200, json={"login": "owner"})

    real = httpx.AsyncClient
    monkeypatch.setattr(
        "raiker.runtime.connector_ecosystem.httpx.AsyncClient",
        lambda **kwargs: real(transport=httpx.MockTransport(handler), **kwargs),
    )
    principal = client.get("/api/auth/me", headers=auth).json().get("principal_id", "principal_owner")
    result = asyncio.run(
        ConnectorInvoker(SQLiteStore(workspace)).invoke(
            principal, "github", "getAuthenticatedUser", {}
        )
    )
    assert seen == ["GET https://api.github.com/user"]
    assert result["data"] == {"login": "owner"}


def test_without_a_credential_the_allowlist_still_decides(
    workspace: Path, client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    import asyncio

    monkeypatch.delenv("RAIKER_CONNECTOR_EGRESS_ALLOWLIST", raising=False)
    auth = headers(client)
    _github_connected(client, auth)
    principal = client.get("/api/auth/me", headers=auth).json().get("principal_id", "principal_owner")
    # An account with no credential of its own: nothing the owner stored
    # consents to the host, so the empty allowlist refuses before any request.
    with pytest.raises(ValueError, match="connector_egress_denied"):
        asyncio.run(
            ConnectorInvoker(SQLiteStore(workspace)).invoke(
                principal, "github", "getAuthenticatedUser", {}, account_id="acct_unstored"
            )
        )
