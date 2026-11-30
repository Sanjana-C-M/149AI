"""TTS tests. The real gnani-vachana client runs; only its HTTP call (and gTTS) are mocked."""
import base64
from unittest.mock import MagicMock, patch

from app import tts

TAMIL = "அண்ணா சதுக்கம் நிறுத்தத்திற்கு அடுத்த 40H பஸ் 5 நிமிடத்தில் வரும்."


def _ok(content=b"RIFFxxxxWAVEdata"):
    r = MagicMock()
    r.status_code = 200
    r.content = content
    return r


def test_gnani_is_primary_with_nalini_tamil(monkeypatch):
    monkeypatch.setenv("GNANI_API_KEY", "k")
    with patch("gnani.tts.client.requests.post", return_value=_ok()) as post:
        out = tts.synthesize_reply(TAMIL)
    assert out["reply_audio_source"] == "gnani"
    assert out["reply_audio_format"] == "wav"
    assert base64.b64decode(out["reply_audio_base64"]).startswith(b"RIFF")
    body = post.call_args.kwargs["json"]
    assert body["text"] == TAMIL
    assert "Nalini" in str(body) and "timbre-v2.5" in str(body) and "ta-IN" in str(body)
    assert post.call_args.kwargs["timeout"] == 15


def test_voice_and_model_come_from_env(monkeypatch):
    monkeypatch.setenv("GNANI_API_KEY", "k")
    monkeypatch.setenv("GNANI_TTS_VOICE", "Kaveri")
    with patch("gnani.tts.client.requests.post", return_value=_ok()) as post:
        tts.synthesize_reply(TAMIL)
    assert "Kaveri" in str(post.call_args.kwargs["json"])


def test_falls_back_to_gtts_when_gnani_fails(monkeypatch):
    monkeypatch.setenv("GNANI_API_KEY", "k")
    bad = MagicMock(status_code=500, text="boom")
    with patch("gnani.tts.client.requests.post", return_value=bad), patch(
        "app.tts._gtts_synthesize", return_value=(b"ID3mp3", "mp3")
    ):
        out = tts.synthesize_reply(TAMIL)
    assert out["reply_audio_source"] == "gtts"
    assert out["reply_audio_format"] == "mp3"


def test_falls_back_to_gtts_when_key_missing():
    with patch("app.tts._gtts_synthesize", return_value=(b"ID3mp3", "mp3")):
        assert tts.synthesize_reply(TAMIL)["reply_audio_source"] == "gtts"


def test_returns_null_audio_when_everything_fails():
    with patch("app.tts._gtts_synthesize", side_effect=RuntimeError("offline")):
        out = tts.synthesize_reply(TAMIL)
    assert out == {"reply_audio_base64": None, "reply_audio_format": None, "reply_audio_source": None}
