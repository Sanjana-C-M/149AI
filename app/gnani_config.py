"""
Gnani API configuration.

Reads credentials and voice settings from environment variables, loading a local `.env`
file (next to `app/`) if present. Nothing raises at import time: errors are deferred to
get_gnani_stt_client() / get_gnani_tts_client() so the app can start without a key and
the typed-text flow keeps working.

Environment variables
---------------------
GNANI_API_KEY          required for speech (STT + TTS). The placeholder value from
                       .env.example ("your_gnani_key_here") counts as "not set".
GNANI_TTS_VOICE        default "Nalini"
GNANI_TTS_MODEL        default "timbre-v2.5"
GNANI_STT_MODEL        optional. Leave empty for Gnani's default model. Set to
                       "prisma-v3.0" to also send the Tamil stop names as recognition hints.
GNANI_TIMEOUT_SECONDS  per-request network timeout, default 15 (a kiosk must not hang).
"""
from __future__ import annotations

import os
from pathlib import Path
from typing import TYPE_CHECKING

try:  # python-dotenv is in requirements.txt, but never let a missing wheel break startup
    from dotenv import load_dotenv

    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
except ImportError:  # pragma: no cover
    pass

if TYPE_CHECKING:
    from gnani.stt import GnaniSTTClient
    from gnani.tts import GnaniTTSClient

_PLACEHOLDER_KEYS = {"", "your_gnani_key_here", "changeme", "xxx"}
DEFAULT_TIMEOUT_SECONDS = 15


def _require_api_key() -> str:
    key = os.environ.get("GNANI_API_KEY", "").strip()
    if key.lower() in _PLACEHOLDER_KEYS:
        raise EnvironmentError(
            "GNANI_API_KEY is not set. Put your key in the .env file "
            "(GNANI_API_KEY=...) or set it in the environment, then restart the server."
        )
    return key


def gnani_key_configured() -> bool:
    """True when a real-looking key is set. Never returns or logs the key itself."""
    return os.environ.get("GNANI_API_KEY", "").strip().lower() not in _PLACEHOLDER_KEYS


def get_gnani_tts_voice() -> str:
    return os.environ.get("GNANI_TTS_VOICE", "Nalini").strip() or "Nalini"


def get_gnani_tts_model() -> str:
    return os.environ.get("GNANI_TTS_MODEL", "timbre-v2.5").strip() or "timbre-v2.5"


def get_gnani_stt_model() -> str | None:
    """Optional STT model override; None means 'use Gnani's default'."""
    return os.environ.get("GNANI_STT_MODEL", "").strip() or None


def get_gnani_timeout() -> int:
    raw = os.environ.get("GNANI_TIMEOUT_SECONDS", "").strip()
    try:
        value = int(raw)
    except ValueError:
        return DEFAULT_TIMEOUT_SECONDS
    return value if value > 0 else DEFAULT_TIMEOUT_SECONDS


def get_gnani_stt_client() -> "GnaniSTTClient":
    from gnani.stt import GnaniSTTClient

    return GnaniSTTClient(api_key=_require_api_key(), timeout=get_gnani_timeout())


def get_gnani_tts_client() -> "GnaniTTSClient":
    from gnani.tts import GnaniTTSClient

    return GnaniTTSClient(api_key=_require_api_key(), timeout=get_gnani_timeout())
