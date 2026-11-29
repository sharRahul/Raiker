from __future__ import annotations

import struct
from pathlib import Path

import pytest

from raiker.models.gguf import read_gguf_metadata


def _string(value: str) -> bytes:
    encoded = value.encode()
    return struct.pack("<Q", len(encoded)) + encoded


def _gguf(name: str = "Tiny Model") -> bytes:
    metadata = _string("general.name") + struct.pack("<I", 8) + _string(name)
    metadata += _string("general.architecture") + struct.pack("<I", 8) + _string("llama")
    return b"GGUF" + struct.pack("<IQQ", 3, 0, 2) + metadata


def test_reads_only_bounded_gguf_header_metadata(tmp_path: Path) -> None:
    model = tmp_path / "tiny.Q4_K_M.gguf"
    model.write_bytes(_gguf() + b"x" * 1024)
    result = read_gguf_metadata(model, max_header_bytes=512)
    assert result.name == "Tiny Model"
    assert result.architecture == "llama"
    assert result.quantization == "Q4_K_M"
    assert result.tensor_count == 0


def test_rejects_non_gguf_and_headers_over_limit(tmp_path: Path) -> None:
    invalid = tmp_path / "bad.gguf"
    invalid.write_bytes(b"nope")
    with pytest.raises(ValueError, match="invalid_gguf_magic"):
        read_gguf_metadata(invalid)
    large = tmp_path / "large.gguf"
    large.write_bytes(_gguf("x" * 400))
    with pytest.raises(ValueError, match="gguf_header_too_large"):
        read_gguf_metadata(large, max_header_bytes=64)


def test_a_large_modern_vocabulary_fits_the_default_header_limit(tmp_path: Path) -> None:
    """E2E-2 (2026-11-29) — Qwen3.5 9B was downloaded, then left out of the library.

    Its ~250k-token vocabulary and merges make a header of about 10 MB, over the
    old 8 MiB default, so the scan skipped the file and no slot could serve it.
    """
    tokens = [f"token-{i:06d}-piece-of-text" for i in range(250_000)]
    vocab = struct.pack("<IQ", 8, len(tokens)) + b"".join(_string(token) for token in tokens)
    header = _gguf("Qwen3.5-9B")
    header = header[:4] + struct.pack("<IQQ", 3, 0, 3) + header[24:]
    header += _string("tokenizer.ggml.tokens") + struct.pack("<I", 9) + vocab
    assert len(header) > 8_388_608
    model = tmp_path / "Qwen3.5-9B-Q4_K_M.gguf"
    model.write_bytes(header)
    assert read_gguf_metadata(model).name == "Qwen3.5-9B"
