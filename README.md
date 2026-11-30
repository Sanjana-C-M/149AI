# 149AI

Voice-first bus arrival guidance for Chennai riders. Ask in Tamil, get the next scheduled bus time.

Status: prototype, using MTC GTFS scheduled timetables (no live tracking).

Source: https://github.com/ungalsoththu/ChennaiGTFS

> **Scheduled times only.** Every reply is the *timetable* time for route 40H
> (Pattabiram → Anna Square), not a live bus position. The Tamil reply says so, and every
> API response carries `is_scheduled: true`, `source`, and the feed validity dates.

## How it works

```
rider speaks Tamil ──► 16 kHz mono WAV ──► POST /api/ask ──► Gnani STT (ta-IN)
                                                                  │ transcript
                                          stop matcher (English + Tamil)
                                                                  │ stop
                                          GTFS timetable ──► next departures
                                                                  │ Tamil reply
                                          Gnani TTS (Nalini) ──► audio (gTTS fallback)
```

* **Speech to text:** Gnani Prisma via `gnani-vachana`, language `ta-IN`.
* **Text to speech:** Gnani Timbre `timbre-v2.5`, voice `Nalini`. If Gnani fails, gTTS (Tamil)
  is used. If both fail the text reply is still returned, with `null` audio fields.
* **Stop matching** (`app/match40h.py`): a stop matches only when its *whole* name (or a listed
  alias) is in what the rider said. A partial word such as "Anna", "Padi", "Madras" or
  "College" is ambiguous, so the rider is asked again instead of being given a time for the
  wrong stop. Tamil script is supported. Aliases are in `data/40h/stop_aliases.csv`.
* **Failures never crash the request.** A bad key, a Gnani error, a timeout, no network, silent or
  invalid audio all return HTTP 200 with `status: "needs_followup"`, no departure, and a Tamil
  "please try again" message.

## Setup

Python 3.11+.

```
python -m venv .venv
.venv\Scripts\activate          # Windows   (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env          # macOS/Linux: cp .env.example .env
```

Open `.env` and replace `your_gnani_key_here` with your Gnani API key. `.env` is git-ignored.

| Variable | Default | Meaning |
|---|---|---|
| `GNANI_API_KEY` | (required) | Gnani key for STT and TTS |
| `GNANI_TTS_VOICE` | `Nalini` | TTS voice |
| `GNANI_TTS_MODEL` | `timbre-v2.5` | TTS model |
| `GNANI_STT_MODEL` | *(Gnani default)* | Set `prisma-v3.0` to also send Tamil stop names as recognition hints (only if your key has that model) |
| `GNANI_TIMEOUT_SECONDS` | `15` | Network timeout per Gnani call |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated frontend origins allowed to call the API |

Check that the key is picked up, then confirm the live Gnani calls work:

```
python scripts/try_gnani.py status
python scripts/try_gnani.py tts                 # writes samples/tts_test.wav, listen to the voice
python scripts/try_gnani.py stt my_voice.wav    # a 16 kHz mono WAV of you saying a stop name
```

Run the API:

```
uvicorn app.main:app --reload --port 8000
```

Run the tests (offline, no key needed):

```
python -m pytest
```

## API

### `POST /api/ask`  (multipart form)

Send **either** `text` **or** `audio`. If both are sent, `text` wins.

* `text`: a stop name, English or Tamil.
* `audio`: a **16 kHz, mono, 16-bit PCM WAV**, up to 30 seconds. Other formats are rejected with the
  Tamil retry reply, so the frontend must record or convert to this format.

Response (always HTTP 200):

```json
{
  "transcript": "அண்ணா சதுக்கம்",
  "extracted": { "stop": "Anna Square" },
  "status": "ok",
  "reply_ta": "Anna Square நிறுத்தத்திற்கு அடுத்த 40H பஸ் 5 நிமிடத்தில் வரும். ...",
  "departures": [{ "time": "17:26", "minutes_until": 5, "trip_id": "102580" }],
  "is_scheduled": true,
  "source": "MTC GTFS scheduled, route 18683",
  "feed_start_date": "20240501",
  "feed_end_date": "20300501",
  "timetable_current": true,
  "reply_audio_base64": "...",
  "reply_audio_format": "wav",
  "reply_audio_source": "gnani"
}
```

* `status`: `ok` (time found), `no_service` (no more buses today), `needs_followup` (stop not
  understood, or audio/Gnani problem: ask again).
* `reply_audio_format` is `wav` (Gnani) or `mp3` (gTTS fallback). To play it, use
  `data:audio/wav;base64,...` or `data:audio/mpeg;base64,...` (the MIME type for `mp3` is `audio/mpeg`).
  It is `null` if all speech synthesis failed. Show `reply_ta` as text in that case.

### `POST /api/tts`  (multipart form)

Speaks any Tamil text (max 600 characters) with Gnani Timbre (voice `Nalini`, `ta-IN`), with the gTTS
fallback. The frontend uses it for the greeting, the demo answers and every spoken reply.

* `text`: the Tamil text to speak. Empty text returns HTTP 400; text over 600 characters returns HTTP 413.
* Response: `{"text": ..., "reply_audio_base64": ..., "reply_audio_format": "wav"|"mp3"|null,
  "reply_audio_source": "gnani"|"gtts"|null}`. Audio fields are `null` if both providers fail.

### Other endpoints

* `GET /health` returns `{"status": "ok"}`.
* `GET /api/speech-status` reports whether a Gnani key is configured and which models/voice are in
  use. It never returns the key and does not call Gnani.

## Data

* `data/mtc/`: MTC GTFS feed (route `18683`, "Pattabiram TO Anna Square", marketed as 40H).
* `data/40h/stops_40h.csv`: the 36 stops in order, mapped to GTFS stop ids.
* `data/40h/stop_aliases.csv`: spoken names per stop (English and Tamil).
  **The Tamil rows are drafts (`reviewed=no`).** Have a native Tamil speaker check them and set
  `reviewed` to `yes`. Voice matching quality depends on them. Add any spelling variants you hear
  the speech model produce; the tests check that no alias belongs to two stops.

## Known limits

* Timetable only. Always verify the feed's times against the MTC app before a public demo.
* One direction (to Anna Square) and one route (40H).
* The Tamil reply uses the English stop name inside the Tamil sentence, to match the app screens.
  Check how Nalini pronounces it. If it sounds wrong, use the Tamil aliases in the reply text instead.
