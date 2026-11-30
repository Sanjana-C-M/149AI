"""Shared fixtures. Tests must run offline and without a Gnani key."""
from __future__ import annotations

import io
import struct
import wave

import pytest


@pytest.fixture(autouse=True)
def _no_real_network_tts(request, monkeypatch):
    """API tests must never reach Gnani or gTTS. Tests in test_tts.py exercise app.tts itself."""
    if request.module.__name__.endswith("test_tts"):
        return
    monkeypatch.setattr(
        "app.main.synthesize_reply",
        lambda text: {
            "reply_audio_base64": "U1RVQg==",
            "reply_audio_format": "wav",
            "reply_audio_source": "stub",
        },
    )


@pytest.fixture(autouse=True)
def _clean_gnani_env(monkeypatch):
    for name in ("GNANI_API_KEY", "GNANI_STT_MODEL", "GNANI_TTS_VOICE", "GNANI_TTS_MODEL", "GNANI_TIMEOUT_SECONDS"):
        monkeypatch.delenv(name, raising=False)


def make_wav(sample_rate: int = 16000, channels: int = 1, seconds: float = 0.5, width: int = 2) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(channels)
        w.setsampwidth(width)
        w.setframerate(sample_rate)
        frames = int(sample_rate * seconds)
        w.writeframes(b"".join(struct.pack("<h", (i % 200) * 50) * channels for i in range(frames)) if width == 2 else b"\x80" * frames * channels)
    return buf.getvalue()


@pytest.fixture
def wav_bytes() -> bytes:
    return make_wav()
