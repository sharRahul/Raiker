"""RU-07 — git follows a turn's attached project folder, and nothing wider."""

from __future__ import annotations

import os
from pathlib import Path

import pytest

from raiker.tools import git as git_tools
from raiker.tools.git import attached_project_repository
from raiker.tools.path_authority import AuthorityRoot, PathAuthority


def _authority(workspace: Path, *roots: tuple[Path, bool]) -> PathAuthority:
    return PathAuthority(
        workspace,
        tuple(AuthorityRoot(f"grant{i}", path, writable, path.name) for i, (path, writable) in enumerate(roots)),
    )


@pytest.fixture
def home(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    folder = tmp_path / "home"
    folder.mkdir()
    monkeypatch.setattr(git_tools.Path, "home", classmethod(lambda cls: folder))
    return folder


def _repo(path: Path) -> Path:
    (path / ".git").mkdir(parents=True)
    return path


def test_an_attached_git_folder_is_the_repository(tmp_path: Path, home: Path) -> None:
    workspace = tmp_path / "ws"
    workspace.mkdir()
    project = _repo(home / "Raiker Projects" / "demo")
    assert attached_project_repository(_authority(workspace, (project, True)), workspace) == project.resolve()


def test_no_authority_or_no_git_folder_answers_none(tmp_path: Path, home: Path) -> None:
    workspace = tmp_path / "ws"
    workspace.mkdir()
    plain = home / "Raiker Projects" / "plain"
    plain.mkdir(parents=True)
    assert attached_project_repository(None, workspace) is None
    assert attached_project_repository(_authority(workspace, (plain, True)), workspace) is None


@pytest.mark.parametrize("where", ["home", "hidden", "appdata"])
def test_folders_that_hold_more_than_a_project_are_refused(tmp_path: Path, home: Path, where: str) -> None:
    workspace = tmp_path / "ws"
    workspace.mkdir()
    folder = {"home": home, "hidden": home / ".ssh" / "repo", "appdata": home / "AppData" / "repo"}[where]
    _repo(folder)
    assert attached_project_repository(_authority(workspace, (folder, True)), workspace) is None


def test_a_read_only_root_or_one_inside_the_workspace_is_not_used(tmp_path: Path, home: Path) -> None:
    workspace = tmp_path / "ws"
    inside = _repo(workspace / "nested")
    outside = _repo(home / "Raiker Projects" / "ro")
    assert attached_project_repository(_authority(workspace, (inside, True)), workspace) is None
    assert attached_project_repository(_authority(workspace, (outside, False)), workspace) is None


@pytest.mark.skipif(os.name == "nt", reason="symlinks need extra rights on Windows")
def test_a_linked_git_folder_is_refused(tmp_path: Path, home: Path) -> None:
    workspace = tmp_path / "ws"
    workspace.mkdir()
    elsewhere = _repo(tmp_path / "elsewhere")
    project = home / "Raiker Projects" / "linked"
    project.mkdir(parents=True)
    (project / ".git").symlink_to(elsewhere / ".git")
    assert attached_project_repository(_authority(workspace, (project, True)), workspace) is None


def test_the_broker_prefers_a_picked_repository_then_the_project(tmp_path: Path, home: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    from raiker.tools import broker as broker_module

    workspace = tmp_path / "ws"
    picked = _repo(workspace / "picked")
    project = _repo(home / "Raiker Projects" / "demo")

    class Stub:
        workspace_root = workspace
        store = None
        owner_scope = None
        principal_id = "p"
        path_authority = _authority(workspace, (project, True))

    git_root = broker_module.ToolBroker.git_root
    monkeypatch.setattr(broker_module, "selected_repository_subpath", lambda store, owner: None)
    assert git_root(Stub()) == project.resolve()  # type: ignore[arg-type]
    monkeypatch.setattr(broker_module, "selected_repository_subpath", lambda store, owner: "picked")
    assert git_root(Stub()) == picked.resolve()  # type: ignore[arg-type]
    Stub.path_authority = None  # type: ignore[assignment]
    monkeypatch.setattr(broker_module, "selected_repository_subpath", lambda store, owner: None)
    assert git_root(Stub()) == workspace.resolve()  # type: ignore[arg-type]
