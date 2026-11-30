"""End-to-end tests of POST /api/ask with audio, through the real Gnani client (HTTP mocked)."""
from datetime import datetime
from unittest.mock import MagicMock, patch
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app.logic40h import next_departures
from app.main import app

IST = ZoneInfo("Asia/Kolkata")
NOW = datetime(2026, 11, 29, 8, 0, 0, tzinfo=IST)
client = TestClient(app)


def _stt_ok(transcript):
    r = MagicMock(status_code=200)
    r.json.return_value = {"success": True, "transcript": transcript}
    return r


def _post_audio(wav, **extra):
    with patch("app.main.get_now", return_value=NOW):
        return client.post("/api/ask", files={"audio": ("rec.wav", wav, "audio/wav")}, **extra)


def _assert_retry_response(data):
    assert data["status"] == "needs_followup"
    assert data["departures"] == []
    assert data["extracted"] == {"stop": None}
    assert data["transcript"] is None
    assert "மன்னிக்கவும்" in data["reply_ta"]
    assert data["is_scheduled"] is True


def test_tamil_speech_returns_departure(wav_bytes, monkeypatch):
    monkeypatch.setenv("GNANI_API_KEY", "k")
    expected = next_departures("Anna Square", now=NOW)
    with patch("gnani.stt.client.requests.post", return_value=_stt_ok("அண்ணா சதுக்கம்")):
        r = _post_audio(wav_bytes)
    assert r.status_code == 200
    d = r.json()
    assert d["transcript"] == "அண்ணா சதுக்கம்"
    assert d["extracted"] == {"stop": "Anna Square"}
    assert d["status"] == "ok"
    assert d["departures"] == expected["departures"]
    assert str(expected["departures"][0]["minutes_until"]) in d["reply_ta"]
    assert d["reply_audio_base64"]


def test_unrecognised_speech_asks_again_without_a_time(wav_bytes, monkeypatch):
    monkeypatch.setenv("GNANI_API_KEY", "k")
    with patch("gnani.stt.client.requests.post", return_value=_stt_ok("அண்ணா")):
        d = _post_audio(wav_bytes).json()
    assert d["status"] == "needs_followup"
    assert d["extracted"] == {"stop": None}
    assert d["departures"] == []
    assert d["transcript"] == "அண்ணா"


def test_missing_key_gives_tamil_retry_not_500(wav_bytes):
    r = _post_audio(wav_bytes)
    assert r.status_code == 200
    _assert_retry_response(r.json())


@pytest.mark.parametrize("status", [401, 429, 500])
def test_gnani_http_errors_give_tamil_retry(wav_bytes, monkeypatch, status):
    monkeypatch.setenv("GNANI_API_KEY", "k")
    with patch("gnani.stt.client.requests.post", return_value=MagicMock(status_code=status, text="x")):
        r = _post_audio(wav_bytes)
    assert r.status_code == 200
    _assert_retry_response(r.json())


def test_network_down_gives_tamil_retry(wav_bytes, monkeypatch):
    import requests

    monkeypatch.setenv("GNANI_API_KEY", "k")
    with patch("gnani.stt.client.requests.post", side_effect=requests.ConnectionError("down")):
        r = _post_audio(wav_bytes)
    assert r.status_code == 200
    _assert_retry_response(r.json())


def test_silent_audio_gives_tamil_retry(wav_bytes, monkeypatch):
    monkeypatch.setenv("GNANI_API_KEY", "k")
    with patch("gnani.stt.client.requests.post", return_value=_stt_ok("")):
        _assert_retry_response(_post_audio(wav_bytes).json())


@pytest.mark.parametrize("bad", [b"", b"not audio at all", b"RIFF" + b"\x00" * 40])
def test_invalid_upload_gives_tamil_retry_without_calling_gnani(bad):
    with patch("gnani.stt.client.requests.post") as post:
        r = _post_audio(bad)
    assert r.status_code == 200
    _assert_retry_response(r.json())
    post.assert_not_called()


def test_wrong_sample_rate_is_rejected_without_calling_gnani(monkeypatch):
    from tests.conftest import make_wav

    monkeypatch.setenv("GNANI_API_KEY", "k")
    with patch("gnani.stt.client.requests.post") as post:
        _assert_retry_response(_post_audio(make_wav(sample_rate=44100)).json())
    post.assert_not_called()


def test_text_wins_when_both_text_and_audio_are_sent(wav_bytes):
    with patch("app.main.get_now", return_value=NOW), patch("gnani.stt.client.requests.post") as post:
        r = client.post(
            "/api/ask",
            data={"text": "Marina Beach"},
            files={"audio": ("rec.wav", wav_bytes, "audio/wav")},
        )
    assert r.json()["extracted"] == {"stop": "Marina Beach"}
    post.assert_not_called()


def test_tamil_typed_text_works():
    with patch("app.main.get_now", return_value=NOW):
        d = client.post("/api/ask", data={"text": "மெரினா கடற்கரை"}).json()
    assert d["extracted"] == {"stop": "Marina Beach"}
    assert d["status"] == "ok"


@pytest.mark.parametrize("text", ["Anna", "Madras", "Padi", "College"])
def test_partial_names_never_return_a_time(text):
    with patch("app.main.get_now", return_value=NOW):
        d = client.post("/api/ask", data={"text": text}).json()
    assert d["status"] == "needs_followup"
    assert d["departures"] == []


def test_no_input_at_all_asks_which_stop():
    with patch("app.main.get_now", return_value=NOW):
        d = client.post("/api/ask").json()
    assert d["status"] == "needs_followup"


def test_speech_status_never_leaks_key(monkeypatch):
    assert client.get("/api/speech-status").json()["gnani_key_configured"] is False
    monkeypatch.setenv("GNANI_API_KEY", "super-secret-value")
    r = client.get("/api/speech-status")
    assert r.json()["gnani_key_configured"] is True
    assert "super-secret-value" not in r.text
    assert r.json()["tts_voice"] == "Nalini"


def test_cors_allows_configured_frontend_origin():
    r = client.options(
        "/api/ask",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"},
    )
    assert r.headers.get("access-control-allow-origin") == "http://localhost:5173"
