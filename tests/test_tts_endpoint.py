"""POST /api/tts: Gnani (or gTTS) speech for any Tamil text the frontend needs to say."""
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_tts_requires_text() -> None:
    response = client.post("/api/tts", data={"text": "   "})
    assert response.status_code == 400


def test_tts_rejects_very_long_text() -> None:
    response = client.post("/api/tts", data={"text": "அ" * 601})
    assert response.status_code == 413


def test_tts_returns_audio_fields_from_synthesize_reply() -> None:
    fake = {
        "reply_audio_base64": "UklGRgAAAABXQVZF",
        "reply_audio_format": "wav",
        "reply_audio_source": "gnani",
    }
    with patch("app.main.synthesize_reply", return_value=fake) as synth:
        response = client.post("/api/tts", data={"text": "வணக்கம்"})
    assert response.status_code == 200
    data = response.json()
    assert data["text"] == "வணக்கம்"
    assert data["reply_audio_source"] == "gnani"
    assert data["reply_audio_base64"] == fake["reply_audio_base64"]
    synth.assert_called_once_with("வணக்கம்")


def test_tts_returns_null_audio_when_both_providers_fail() -> None:
    nothing = {"reply_audio_base64": None, "reply_audio_format": None, "reply_audio_source": None}
    with patch("app.main.synthesize_reply", return_value=nothing):
        data = client.post("/api/tts", data={"text": "வணக்கம்"}).json()
    assert data["reply_audio_base64"] is None
    assert data["text"] == "வணக்கம்"


def test_cors_allows_ai_studio_dev_port() -> None:
    response = client.get("/health", headers={"Origin": "http://localhost:3000"})
    assert response.headers.get("access-control-allow-origin") == "http://localhost:3000"
