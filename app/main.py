from __future__ import annotations

import logging
import os
from datetime import datetime
from typing import Any, Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.gnani_config import (
    gnani_key_configured,
    get_gnani_stt_model,
    get_gnani_tts_model,
    get_gnani_tts_voice,
)
from app.logic40h import feed_status, load_stops, next_departures, resolve_now
from app.match40h import match_stop_detail
from app.respond40h import (
    format_no_service_reply,
    format_ok_reply,
    format_unknown_stop_reply,
)
from app.tts import synthesize_reply

logger = logging.getLogger(__name__)

_AUDIO_FAIL_REPLY_TA = (
    "மன்னிக்கவும், ஒலிப்பதிவை புரிந்துகொள்ள முடியவில்லை. "
    "மீண்டும் முயற்சிக்கவும் அல்லது நிறுத்தத்தின் பெயரை தட்டச்சு செய்யவும்."
)

_DEFAULT_CORS_ORIGINS = (
    "http://localhost:5173,http://127.0.0.1:5173,"
    "http://localhost:3000,http://127.0.0.1:3000"  # AI Studio / Vite dev server port
)
# Extra frontend origins can be added without code changes: CORS_ORIGINS=http://localhost:3000,...
_CORS_ORIGINS = [
    o.strip()
    for o in os.environ.get("CORS_ORIGINS", _DEFAULT_CORS_ORIGINS).split(",")
    if o.strip()
]

app = FastAPI(title="40H Voice Bus Assistant")
app.add_middleware(
    CORSMiddleware,
    allow_origins=_CORS_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


def get_now() -> datetime:
    """Return the current Asia/Kolkata datetime (overridable in tests)."""
    return resolve_now(None)


def match_stop(text: str) -> str | None:
    """Return the 40H stop named in `text` (English or Tamil), or None if not certain.

    Matching lives in app/match40h.py: whole-name matching only, so a partial word like
    "Anna" or "Padi" never returns a time for a stop the rider did not name.
    """
    result = match_stop_detail(text)
    logger.info("stop match: %r -> %s (%s, %.0f)", text, result.app_name, result.reason, result.score)
    return result.app_name


def _audio_fail_response(now: datetime, reason: str) -> dict[str, Any]:
    """Return a needs_followup response for audio validation or transcription failures."""
    logger.warning("Audio path failed: %s", reason)
    status_info = feed_status(now=now)
    audio_fields = synthesize_reply(_AUDIO_FAIL_REPLY_TA)
    return {
        "transcript": None,
        "extracted": {"stop": None},
        "status": "needs_followup",
        "reply_ta": _AUDIO_FAIL_REPLY_TA,
        "departures": [],
        "is_scheduled": status_info["is_scheduled"],
        "source": status_info["source"],
        "feed_start_date": status_info["feed_start_date"],
        "feed_end_date": status_info["feed_end_date"],
        "timetable_current": status_info["timetable_current"],
        **audio_fields,
    }


def _build_response(
    transcript: str,
    matched_stop: str | None,
    now: datetime,
    reply_ta_override: str | None = None,
) -> dict[str, Any]:
    """Build the full response dict for a resolved (or unresolved) stop."""
    if matched_stop is None:
        status_info = feed_status(now=now)
        reply_ta = reply_ta_override or format_unknown_stop_reply()
        audio_fields = synthesize_reply(reply_ta)
        return {
            "transcript": transcript,
            "extracted": {"stop": None},
            "status": "needs_followup",
            "reply_ta": reply_ta,
            "departures": [],
            "is_scheduled": status_info["is_scheduled"],
            "source": status_info["source"],
            "feed_start_date": status_info["feed_start_date"],
            "feed_end_date": status_info["feed_end_date"],
            "timetable_current": status_info["timetable_current"],
            **audio_fields,
        }

    dep_result = next_departures(matched_stop, now=now)
    departures = dep_result["departures"]

    if departures:
        first = departures[0]
        status_val = "ok"
        reply_ta = format_ok_reply(stop=dep_result["app_name"], minutes=first["minutes_until"])
    else:
        status_val = "no_service"
        reply_ta = format_no_service_reply(stop=dep_result["app_name"])

    audio_fields = synthesize_reply(reply_ta)
    return {
        "transcript": transcript,
        "extracted": {"stop": dep_result["app_name"]},
        "status": status_val,
        "reply_ta": reply_ta,
        "departures": departures,
        "is_scheduled": dep_result["is_scheduled"],
        "source": dep_result["source"],
        "feed_start_date": dep_result["feed_start_date"],
        "feed_end_date": dep_result["feed_end_date"],
        "timetable_current": dep_result["timetable_current"],
        **audio_fields,
    }


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/speech-status")
def speech_status() -> dict[str, Any]:
    """Setup check: is a Gnani key configured, and which models/voice will be used?

    Never returns the key. Does not call Gnani.
    """
    return {
        "gnani_key_configured": gnani_key_configured(),
        "stt_language": "ta-IN",
        "stt_model": get_gnani_stt_model() or "default",
        "tts_model": get_gnani_tts_model(),
        "tts_voice": get_gnani_tts_voice(),
        "tts_fallback": "gtts",
    }


_MAX_TTS_CHARS = 600


@app.post("/api/tts")
def tts(text: Optional[str] = Form(default=None)) -> dict[str, Any]:
    """Speak a Tamil text with Gnani Timbre (gTTS fallback). The frontend uses this for every spoken line.

    Returns the same audio fields as /api/ask. Audio fields are null if both providers fail.
    """
    clean = (text or "").strip()
    if not clean:
        raise HTTPException(status_code=400, detail="text is required")
    if len(clean) > _MAX_TTS_CHARS:
        raise HTTPException(status_code=413, detail=f"text is longer than {_MAX_TTS_CHARS} characters")
    return {"text": clean, **synthesize_reply(clean)}


@app.post("/api/ask")
def ask(
    text: Optional[str] = Form(default=None),
    audio: Optional[UploadFile] = File(default=None),
) -> dict[str, Any]:
    now = get_now()

    # --- Audio path ---
    if audio is not None and (text is None or not text.strip()):
        from app.stt import transcribe

        try:
            audio_bytes = audio.file.read()
            transcript = transcribe(audio_bytes)
        except Exception as exc:  # bad WAV, missing key, Gnani/network error: never a 500
            return _audio_fail_response(now, f"{type(exc).__name__}: {exc}")
        matched_stop = match_stop(transcript)
        return _build_response(transcript, matched_stop, now)

    # --- Text path ---
    if text is None or not text.strip():
        status_info = feed_status(now=now)
        reply_ta = format_unknown_stop_reply()
        audio_fields = synthesize_reply(reply_ta)
        return {
            "transcript": text or "",
            "extracted": {"stop": None},
            "status": "needs_followup",
            "reply_ta": reply_ta,
            "departures": [],
            "is_scheduled": status_info["is_scheduled"],
            "source": status_info["source"],
            "feed_start_date": status_info["feed_start_date"],
            "feed_end_date": status_info["feed_end_date"],
            "timetable_current": status_info["timetable_current"],
            **audio_fields,
        }

    matched_stop = match_stop(text)
    return _build_response(text, matched_stop, now)
