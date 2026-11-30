"""
Text-to-speech for 40H Tamil replies.

Primary : Gnani Timbre (GnaniTTSClient) → WAV, voice Nalini, language ta-IN.
Fallback : gTTS (lang "ta")            → MP3, no network mock needed in tests.
Both fail: returns null audio fields;  the text reply is always returned.

No pydub, ffmpeg, or faster-whisper is used.
"""
from __future__ import annotations

import base64
import io
import logging
from typing import Any

logger = logging.getLogger(__name__)

_LANGUAGE = "ta-IN"


def _gnani_synthesize(text: str) -> tuple[bytes, str]:
    """
    Call Gnani Timbre TTS.
    Returns (audio_bytes, "wav").
    Raises on any failure.
    """
    from gnani.tts import AudioConfig, GnaniTTSClient

    from app.gnani_config import (
        get_gnani_tts_client,
        get_gnani_tts_model,
        get_gnani_tts_voice,
    )

    client: GnaniTTSClient = get_gnani_tts_client()
    voice = get_gnani_tts_voice()
    model = get_gnani_tts_model()
    audio_cfg = AudioConfig(
        sample_rate=48000,
        encoding="linear_pcm",
        num_channels=1,
        sample_width=2,
        container="wav",
    )
    audio_bytes: bytes = client.synthesize(
        text,
        voice=voice,
        model=model,
        language=_LANGUAGE,
        audio_config=audio_cfg,
    )
    return audio_bytes, "wav"


def _gtts_synthesize(text: str) -> tuple[bytes, str]:
    """
    Fallback: gTTS synthesis.
    Returns (audio_bytes, "mp3").
    Raises on any failure.
    gTTS writes MP3 directly; no ffmpeg conversion needed.
    """
    from gtts import gTTS

    tts = gTTS(text=text, lang="ta", timeout=10)
    buf = io.BytesIO()
    tts.write_to_fp(buf)
    return buf.getvalue(), "mp3"


def synthesize_reply(text: str) -> dict[str, Any]:
    """
    Synthesize a Tamil reply string to audio.

    Returns a dict with:
        reply_audio_base64 : str | None   (base64-encoded audio, or None)
        reply_audio_format : str | None   ("wav", "mp3", or None)
        reply_audio_source : str | None   ("gnani", "gtts", or None)
    The text reply is never blocked; audio fields are None on total failure.
    """
    # --- Primary: Gnani Timbre ---
    try:
        audio_bytes, fmt = _gnani_synthesize(text)
        return {
            "reply_audio_base64": base64.b64encode(audio_bytes).decode(),
            "reply_audio_format": fmt,
            "reply_audio_source": "gnani",
        }
    except Exception as exc:
        logger.warning("Gnani TTS failed (%s: %s); trying gTTS fallback.", type(exc).__name__, exc)

    # --- Fallback: gTTS ---
    try:
        audio_bytes, fmt = _gtts_synthesize(text)
        return {
            "reply_audio_base64": base64.b64encode(audio_bytes).decode(),
            "reply_audio_format": fmt,
            "reply_audio_source": "gtts",
        }
    except Exception as exc:
        logger.error("gTTS fallback also failed (%s: %s). Returning null audio.", type(exc).__name__, exc)

    return {
        "reply_audio_base64": None,
        "reply_audio_format": None,
        "reply_audio_source": None,
    }
