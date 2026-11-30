from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

from raiker.models.huggingface import HubGatedError, HuggingFaceAccessError, HuggingFaceService

REVISION = "a" * 40


class FakeHub:
    def __init__(self, *, gated: bool = False) -> None:
        self.gated = gated
        self.download_calls: list[dict[str, object]] = []

    def search(self, query: str, *, limit: int, token: str | None) -> list[SimpleNamespace]:
        assert limit <= 50
        return [SimpleNamespace(id="owner/repo", downloads=12, likes=3, gated=self.gated)]

    def trending(self, *, limit: int, token: str | None) -> list[SimpleNamespace]:
        assert limit <= 50
        return [
            SimpleNamespace(id="owner/popular-gguf", downloads=9001, likes=42, gated=False),
            SimpleNamespace(id="owner/second-gguf", downloads=900, likes=4, gated=False),
        ]

    def model_info(
        self, repo_id: str, *, revision: str | None, token: str | None
    ) -> SimpleNamespace:
        assert repo_id == "owner/repo"
        if self.gated:
            raise HubGatedError(f"access denied for token {token}")
        return SimpleNamespace(
            id=repo_id,
            sha=REVISION,
            gated=self.gated,
            card_data={"license": "apache-2.0"},
            siblings=[
                SimpleNamespace(rfilename="README.md", size=100),
                SimpleNamespace(rfilename="model-Q8_0.gguf", size=800),
                SimpleNamespace(rfilename="model-Q4_K_M-00001-of-00002.gguf", size=200),
                SimpleNamespace(rfilename="model-Q4_K_M-00002-of-00002.gguf", size=300),
                SimpleNamespace(rfilename="broken-Q5_K_M-00001-of-00002.gguf", size=250),
            ],
        )

    def snapshot_download(self, **kwargs: object) -> Any:
        self.download_calls.append(kwargs)
        if kwargs.get("dry_run"):
            return [
                SimpleNamespace(
                    filename="model-Q4_K_M-00001-of-00002.gguf", file_size=200, is_cached=True
                ),
                SimpleNamespace(
                    filename="model-Q4_K_M-00002-of-00002.gguf", file_size=300, is_cached=False
                ),
            ]
        return str(kwargs["local_dir"])


def test_complete_gguf_is_preferred_and_revision_is_pinned(tmp_path: Path) -> None:
    service = HuggingFaceService(FakeHub(), cache_dir=tmp_path / "hf")

    variants = service.variants("owner/repo", revision="main")

    assert variants[0].format == "gguf"
    assert variants[0].complete is True
    assert variants[0].revision == REVISION
    assert variants[0].quantization == "Q4_K_M"
    assert variants[0].files == (
        "model-Q4_K_M-00001-of-00002.gguf",
        "model-Q4_K_M-00002-of-00002.gguf",
    )
    assert variants[-1].complete is False


def test_dry_run_reports_cache_reuse_and_uses_exact_files(tmp_path: Path) -> None:
    hub = FakeHub()
    service = HuggingFaceService(hub, cache_dir=tmp_path / "hf")
    variant = service.variants("owner/repo", revision=REVISION)[0]

    preview = service.dry_run("owner/repo", variant, token="hf_private")

    assert preview.total_bytes == 500
    assert preview.cached_bytes == 200
    assert preview.download_bytes == 300
    assert hub.download_calls[0]["revision"] == REVISION
    assert hub.download_calls[0]["allow_patterns"] == list(variant.files)
    assert hub.download_calls[0]["dry_run"] is True


def test_gated_repository_returns_stable_link_without_secret(tmp_path: Path) -> None:
    service = HuggingFaceService(FakeHub(gated=True), cache_dir=tmp_path / "hf")

    with pytest.raises(HuggingFaceAccessError) as raised:
        service.variants("owner/repo", token="hf_private")

    assert raised.value.code == "gated_access_required"
    assert raised.value.repository_url == "https://huggingface.co/owner/repo"
    assert "hf_private" not in repr(raised.value)


def test_download_refuses_unpinned_or_incomplete_selection(tmp_path: Path) -> None:
    service = HuggingFaceService(FakeHub(), cache_dir=tmp_path / "hf")
    variants = service.variants("owner/repo")

    with pytest.raises(ValueError, match="incomplete_hugging_face_variant"):
        service.dry_run("owner/repo", variants[-1])


def test_safetensors_snapshot_is_offered_for_safe_local_conversion(tmp_path: Path) -> None:
    hub = FakeHub()
    original = hub.model_info

    def model_info(repo_id: str, *, revision: str | None, token: str | None) -> SimpleNamespace:
        info = original(repo_id, revision=revision, token=token)
        info.siblings = [
            SimpleNamespace(rfilename="config.json", size=100),
            SimpleNamespace(rfilename="tokenizer.json", size=200),
            SimpleNamespace(rfilename="model-00001-of-00002.safetensors", size=300),
            SimpleNamespace(rfilename="model-00002-of-00002.safetensors", size=400),
            SimpleNamespace(rfilename="pytorch_model.bin", size=500),
        ]
        return info

    hub.model_info = model_info  # type: ignore[method-assign]

    variant = HuggingFaceService(hub, cache_dir=tmp_path / "hf").variants("owner/repo")[0]

    assert variant.format == "safetensors"
    assert variant.complete is True
    assert variant.files == (
        "config.json",
        "model-00001-of-00002.safetensors",
        "model-00002-of-00002.safetensors",
        "tokenizer.json",
    )


# The Hub has millions of repositories, so there is no "browse everything" list
# and the panel is search-first. Opening it to an empty box still gives an owner
# who does not already know a repository id nowhere to start, which is what
# every local model browser solves with a most-downloaded list.
def test_trending_offers_a_starting_point_without_a_query(tmp_path: Path) -> None:
    service = HuggingFaceService(FakeHub(), cache_dir=tmp_path / "hf")

    items = service.trending()

    assert [item.repo_id for item in items] == [
        "owner/popular-gguf",
        "owner/second-gguf",
    ]
    assert items[0].downloads == 9001


def test_trending_reports_hub_failure_as_a_classified_error(tmp_path: Path) -> None:
    class BrokenHub(FakeHub):
        def trending(self, *, limit: int, token: str | None) -> list[SimpleNamespace]:
            raise RuntimeError("network down")

    service = HuggingFaceService(BrokenHub(), cache_dir=tmp_path / "hf")

    with pytest.raises(HuggingFaceAccessError) as caught:
        service.trending()
    assert caught.value.code == "hugging_face_unavailable"


class WritingHub(FakeHub):
    """A hub whose download writes real bytes, and whose metadata names their digests."""

    def __init__(self, written: bytes, *, published: bytes | None = None, digest: str = "lfs") -> None:
        super().__init__()
        self.written = written
        self.published = written if published is None else published
        self.digest = digest

    def model_info(
        self, repo_id: str, *, revision: str | None, token: str | None
    ) -> SimpleNamespace:
        import hashlib

        info = super().model_info(repo_id, revision=revision, token=token)
        meta: dict[str, object] = {}
        if self.digest == "lfs":
            meta["lfs"] = SimpleNamespace(sha256=hashlib.sha256(self.published).hexdigest(), size=800)
        elif self.digest == "blob":
            header = f"blob {len(self.published)}".encode() + b"\x00"
            meta["blob_id"] = hashlib.sha1(header + self.published, usedforsecurity=False).hexdigest()
        info.siblings = [
            SimpleNamespace(**{**vars(item), **meta}) if item.rfilename == "model-Q8_0.gguf" else item
            for item in info.siblings
        ]
        return info

    def snapshot_download(self, **kwargs: object) -> Any:
        if not kwargs.get("dry_run"):
            target = Path(str(kwargs["local_dir"])) / "model-Q8_0.gguf"
            target.write_bytes(self.written)
        return super().snapshot_download(**kwargs)


def _q8(service: HuggingFaceService) -> Any:
    return next(item for item in service.variants("owner/repo") if item.files == ("model-Q8_0.gguf",))


@pytest.mark.parametrize("digest", ["lfs", "blob"])
def test_download_accepts_a_file_whose_bytes_match_the_published_digest(
    tmp_path: Path, digest: str
) -> None:
    """MD-3 — the bytes written are the bytes the pinned revision publishes."""
    service = HuggingFaceService(WritingHub(b"GGUF weights", digest=digest), cache_dir=tmp_path / "hf")

    out = service.download("owner/repo", _q8(service), tmp_path / "models")

    assert (out / "model-Q8_0.gguf").read_bytes() == b"GGUF weights"


def test_download_removes_a_file_whose_bytes_do_not_match(tmp_path: Path) -> None:
    hub = WritingHub(b"tampered", published=b"GGUF weights")
    service = HuggingFaceService(hub, cache_dir=tmp_path / "hf")

    with pytest.raises(ValueError, match="hugging_face_download_hash_mismatch"):
        service.download("owner/repo", _q8(service), tmp_path / "models")
    assert not (tmp_path / "models" / "model-Q8_0.gguf").exists()


def test_download_refuses_a_file_the_hub_gives_no_digest_for(tmp_path: Path) -> None:
    service = HuggingFaceService(WritingHub(b"GGUF", digest="none"), cache_dir=tmp_path / "hf")

    with pytest.raises(ValueError, match="hugging_face_download_unverifiable"):
        service.download("owner/repo", _q8(service), tmp_path / "models")
    assert not (tmp_path / "models" / "model-Q8_0.gguf").exists()


# E2E-2 — a vision projector (`mmproj-*.gguf`) is loaded beside a model with
# `--mmproj`; on its own it cannot answer, so it must not read as a variant.
def test_vision_projectors_are_not_offered_as_models(tmp_path: Path) -> None:
    hub = FakeHub()
    original = hub.model_info

    def model_info(repo_id: str, *, revision: str | None, token: str | None) -> SimpleNamespace:
        info = original(repo_id, revision=revision, token=token)
        info.siblings = [
            SimpleNamespace(rfilename="Qwen3.5-9B-Q4_K_M.gguf", size=500),
            SimpleNamespace(rfilename="mmproj-F16.gguf", size=90),
            SimpleNamespace(rfilename="mmproj-BF16.gguf", size=90),
        ]
        return info

    hub.model_info = model_info  # type: ignore[method-assign]

    variants = HuggingFaceService(hub, cache_dir=tmp_path / "hf").variants("owner/repo")

    assert [variant.files for variant in variants] == [("Qwen3.5-9B-Q4_K_M.gguf",)]
