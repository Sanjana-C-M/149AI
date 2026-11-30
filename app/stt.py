"""
Speech-to-text via Gnani Prisma (gnani-vachana GnaniSTTClient).

Accepts only 16 kHz mono PCM-16 WAV files.
Uses Python's built-in wave module for validation — no external tools required.
Language is always ta-IN.
"""
from __future__ import annotations

import io
import wave

from app.gnani_config import get_gnani_stt_client, get_gnani_stt_model

REQUIRED_SAMPLE_RATE = 16000
REQUIRED_CHANNELS = 1
REQUIRED_SAMPLE_WIDTH = 2  # bytes = 16-bit PCM
LANGUAGE_CODE = "ta-IN"
MAX_DURATION_SECONDS = 30  # Gnani limit per request; also stops huge uploads
_WAV_ERROR = (
    "Audio must be a 16 kHz mono WAV file (RIFF/WAVE, PCM 16-bit, 1 channel, 16000 Hz). "
    "Please record or convert the file before uploading."
)


def _validate_wav(data: bytes) -> None:
    """Raise ValueError if data is not a valid 16 kHz mono PCM-16 WAV."""
    try:
        with wave.open(io.BytesIO(data)) as wf:
            ch = wf.getnchannels()
            sw = wf.getsampwidth()
            sr = wf.getframerate()
            comp = wf.getcomptype()
            frames = wf.getnframes()
    except Exception as exc:  # wave.Error, EOFError, anything odd in a malformed upload
        raise ValueError(f"{_WAV_ERROR} (could not read the file as WAV: {exc})") from exc

    errors: list[str] = []
    if comp != "NONE":
        errors.append(f"compression must be NONE (PCM), got {comp!r}")
    if ch != REQUIRED_CHANNELS:
        errors.append(f"must be mono (1 channel), got {ch}")
    if sw != REQUIRED_SAMPLE_WIDTH:
        errors.append(f"must be 16-bit PCM (sample width 2 bytes), got {sw}")
    if sr != REQUIRED_SAMPLE_RATE:
        errors.append(f"must be 16000 Hz, got {sr}")
    if errors:
        raise ValueError(f"{_WAV_ERROR} Issues: {'; '.join(errors)}.")
    if frames == 0:
        raise ValueError("The WAV file contains no audio.")
    if frames / sr > MAX_DURATION_SECONDS:
        raise ValueError(f"Audio is longer than {MAX_DURATION_SECONDS} seconds.")


def transcribe(audio_data: bytes) -> str:
    """
    Validate and transcribe a WAV file using Gnani STT (Tamil, ta-IN).

    Parameters
    ----------
    audio_data : bytes
        Raw WAV file bytes (must be 16 kHz mono PCM-16).

    Returns
    -------
    str
        The transcription text.

    Raises
    ------
    ValueError
        If the audio does not meet format requirements.
    RuntimeError
        If the Gnani call fails for ANY reason (bad key, HTTP error, timeout, no network)
        or returns no transcript. Gnani and `requests` exceptions never escape this
        function, so the endpoint can always answer with a Tamil retry message.
    EnvironmentError
        If GNANI_API_KEY is not set.
    """
    _validate_wav(audio_data)

    client = get_gnani_stt_client()  # raises EnvironmentError when the key is missing
    model = get_gnani_stt_model()
    kwargs: dict = {}
    if model:
        kwargs["model"] = model
        if model == "prisma-v3.0":  # recognition hints are only accepted by this model
            from app.match40h import stt_keywords

            kwargs["keywords"] = stt_keywords()

    try:
        result = client.transcribe_bytes(
            audio_data,
            filename="audio.wav",
            language_code=LANGUAGE_CODE,
            **kwargs,
        )
    except Exception as exc:  # GnaniSTTError subclasses, requests timeouts/connection errors
        raise RuntimeError(f"Gnani STT request failed ({type(exc).__name__}): {exc}") from exc

    text = ((result or {}).get("transcript") or "").strip()
    if not text:
        raise RuntimeError(
            "Gnani STT returned no transcript for the provided audio. "
            "The audio may be silent, too short, or unintelligible."
        )
    return text
