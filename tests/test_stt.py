"""STT wrapper tests. The real gnani-vachana client runs; only its HTTP call is mocked."""
from unittest.mock import MagicMock, patch

import pytest

from app import stt
from tests.conftest import make_wav


def _resp(status=200, payload=None, text=""):
    r = MagicMock()
    r.status_code = status
    r.json.return_value = payload if payload is not None else {}
    r.text = text
    return r


def test_wav_validation_accepts_16k_mono(wav_bytes):
    stt._validate_wav(wav_bytes)


@pytest.mark.parametrize(
    "kwargs,fragment",
    [
        ({"sample_rate": 44100}, "16000"),
        ({"channels": 2}, "mono"),
        ({"width": 1}, "16-bit"),
    ],
)
def test_wav_validation_rejects_wrong_format(kwargs, fragment):
    with pytest.raises(ValueError, match=fragment):
        stt._validate_wav(make_wav(**kwargs))


def test_wav_validation_rejects_garbage_and_empty():
    with pytest.raises(ValueError):
        stt._validate_wav(b"definitely not a wav")
    with pytest.raises(ValueError):
        stt._validate_wav(b"")
    with pytest.raises(ValueError, match="no audio"):
        stt._validate_wav(make_wav(seconds=0))


def test_wav_validation_rejects_too_long():
    with pytest.raises(ValueError, match="longer than"):
        stt._validate_wav(make_wav(seconds=31))


def test_missing_key_raises_environment_error(wav_bytes):
    with pytest.raises(EnvironmentError, match="GNANI_API_KEY"):
        stt.transcribe(wav_bytes)


def test_placeholder_key_counts_as_missing(wav_bytes, monkeypatch):
    monkeypatch.setenv("GNANI_API_KEY", "your_gnani_key_here")
    with pytest.raises(EnvironmentError):
        stt.transcribe(wav_bytes)


def test_invalid_audio_is_rejected_before_any_key_check():
    with pytest.raises(ValueError):
        stt.transcribe(b"junk")  # no key set, but format error comes first


def test_success_sends_tamil_wav_and_returns_transcript(wav_bytes, monkeypatch):
    monkeypatch.setenv("GNANI_API_KEY", "test-key")
    with patch("gnani.stt.client.requests.post", return_value=_resp(payload={"success": True, "transcript": "  அண்ணா சதுக்கம்  "})) as post:
        assert stt.transcribe(wav_bytes) == "அண்ணா சதுக்கம்"
    kwargs = post.call_args.kwargs
    assert kwargs["data"]["language_code"] == "ta-IN"
    assert "audio_file" in kwargs["files"]
    assert "model" not in kwargs["data"]  # default model unless GNANI_STT_MODEL is set
    assert kwargs["timeout"] == 15
    assert "test-key" in str(kwargs["headers"])  # key goes to Gnani only


def test_prisma_v3_sends_tamil_stop_hints(wav_bytes, monkeypatch):
    monkeypatch.setenv("GNANI_API_KEY", "test-key")
    monkeypatch.setenv("GNANI_STT_MODEL", "prisma-v3.0")
    with patch("gnani.stt.client.requests.post", return_value=_resp(payload={"transcript": "மெரினா பீச்"})) as post:
        assert stt.transcribe(wav_bytes) == "மெரினா பீச்"
    data = post.call_args.kwargs["data"]
    assert data["model"] == "prisma-v3.0"
    assert "அண்ணா சதுக்கம்" in str(data)


def test_timeout_setting_is_used(wav_bytes, monkeypatch):
    monkeypatch.setenv("GNANI_API_KEY", "k")
    monkeypatch.setenv("GNANI_TIMEOUT_SECONDS", "7")
    with patch("gnani.stt.client.requests.post", return_value=_resp(payload={"transcript": "x"})) as post:
        stt.transcribe(wav_bytes)
    assert post.call_args.kwargs["timeout"] == 7


@pytest.mark.parametrize("status", [400, 401, 429, 500])
def test_gnani_http_error_becomes_runtime_error(wav_bytes, monkeypatch, status):
    monkeypatch.setenv("GNANI_API_KEY", "k")
    with patch("gnani.stt.client.requests.post", return_value=_resp(status=status, text="nope")):
        with pytest.raises(RuntimeError, match="Gnani STT request failed"):
            stt.transcribe(wav_bytes)


def test_network_failure_becomes_runtime_error(wav_bytes, monkeypatch):
    import requests

    monkeypatch.setenv("GNANI_API_KEY", "k")
    for exc in (requests.ConnectionError("down"), requests.Timeout("slow")):
        with patch("gnani.stt.client.requests.post", side_effect=exc):
            with pytest.raises(RuntimeError):
                stt.transcribe(wav_bytes)


@pytest.mark.parametrize("payload", [{"transcript": ""}, {"transcript": "   "}, {}, {"transcript": None}])
def test_empty_transcript_becomes_runtime_error(wav_bytes, monkeypatch, payload):
    monkeypatch.setenv("GNANI_API_KEY", "k")
    with patch("gnani.stt.client.requests.post", return_value=_resp(payload=payload)):
        with pytest.raises(RuntimeError, match="no transcript"):
            stt.transcribe(wav_bytes)
