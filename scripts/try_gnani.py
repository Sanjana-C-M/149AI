"""
Quick live check of your Gnani key. Run from the project root (venv active):

    python scripts/try_gnani.py status             # is the key picked up from .env?
    python scripts/try_gnani.py tts                # speak a Tamil sentence -> samples/tts_test.wav
    python scripts/try_gnani.py stt my_voice.wav   # transcribe a 16 kHz mono WAV and show the stop it maps to

Each command prints what happened and exits non-zero on failure. Nothing here is used by
the server; it only helps you confirm the real Gnani calls work.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.gnani_config import (  # noqa: E402
    gnani_key_configured,
    get_gnani_stt_model,
    get_gnani_tts_model,
    get_gnani_tts_voice,
)
from app.match40h import match_stop_detail  # noqa: E402

SAMPLE_TEXT = "அண்ணா சதுக்கம் நிறுத்தத்திற்கு அடுத்த 40H பஸ் 5 நிமிடத்தில் வரும்."


def status() -> int:
    ok = gnani_key_configured()
    print(f"GNANI_API_KEY set : {ok}")
    print(f"STT language/model: ta-IN / {get_gnani_stt_model() or 'default'}")
    print(f"TTS model/voice   : {get_gnani_tts_model()} / {get_gnani_tts_voice()}")
    if not ok:
        print("-> Put your key in .env as GNANI_API_KEY=... and run again.")
    return 0 if ok else 1


def tts() -> int:
    from app.tts import _gnani_synthesize

    try:
        audio, fmt = _gnani_synthesize(SAMPLE_TEXT)
    except Exception as exc:
        print(f"Gnani TTS FAILED: {type(exc).__name__}: {exc}")
        return 1
    out = Path("samples") / f"tts_test.{fmt}"
    out.parent.mkdir(exist_ok=True)
    out.write_bytes(audio)
    print(f"Gnani TTS OK: {len(audio)} bytes -> {out}  (play it and listen to the voice)")
    return 0


def stt(path: str) -> int:
    from app.stt import transcribe

    try:
        text = transcribe(Path(path).read_bytes())
    except Exception as exc:
        print(f"Gnani STT FAILED: {type(exc).__name__}: {exc}")
        return 1
    result = match_stop_detail(text)
    print(f"Transcript : {text}")
    print(f"Matched    : {result.app_name}  (reason={result.reason}, score={result.score:.0f}, alias={result.matched_alias})")
    return 0


if __name__ == "__main__":
    args = sys.argv[1:]
    if args[:1] == ["status"]:
        sys.exit(status())
    if args[:1] == ["tts"]:
        sys.exit(tts())
    if len(args) == 2 and args[0] == "stt":
        sys.exit(stt(args[1]))
    print(__doc__)
    sys.exit(2)
