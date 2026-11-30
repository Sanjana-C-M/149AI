# 149AI — Chennai Route 40H Voice Bus Assistant

A prototype voice-first bus guidance web app for Chennai MTC Route **40H (To Anna Square)** featuring a **Home** screen, an interactive **Phone** dialer/assistant, and a **Kiosk Simulation** bus stop view sharing a single `CallFlow` state machine.

## Running Locally

```bash
npm install
npm run dev
```

The app runs on `http://localhost:3000`.

## Configuring the Backend URL

All HTTP requests go strictly through `src/api.js`. No other file in the application calls `fetch`.

1. **In `src/api.js`**: Update the default constant:
   ```js
   export const BACKEND_URL = "http://127.0.0.1:8000";
   ```
2. **At runtime (in-memory Settings sheet)**: Click the gear icon in the top-left of the Phone or Kiosk screen, enter the FastAPI backend base URL (for example, an ngrok or local tunnel URL), and click **Apply & Check**. The change stays in memory only (no `localStorage`).

## Voice Recording (`ENABLE_AUDIO`)

Real-time voice input (`MediaRecorder` audio capture + `SpeechRecognition` `ta-IN` live transcript) is enabled (`ENABLE_AUDIO = true` in `src/api.js`) once connected by dialing **149** on the button phone or touching the glowing Kiosk button. To hide the microphone button and disable audio uploads:

1. Open `src/api.js`.
2. Change:
   ```js
   export const ENABLE_AUDIO = true;
   ```
   to:
   ```js
   export const ENABLE_AUDIO = false;
   ```

## Backend Assumptions & Field Reference

- **Health Check (`GET {base}/health`)**: Any `2xx` HTTP response marks the backend indicator green; network errors or non-2xx responses mark it red.
- **Ask Request (`POST {base}/api/ask`)**: Sent as `multipart/form-data` with:
  - `text`: Selected stop name string from `STOPS`.
  - `audio`: Optional `query.webm` Blob (included **only** when `ENABLE_AUDIO` is `true` and the user recorded audio).
- **Raw Console Logging**: Every JSON response from `/api/ask` is logged to the browser console via `console.log("[149AI /api/ask]", rawJson)`.
- **Response Fields Read Defensively**:
  - `extracted.stop` — Displayed stop name; falls back to the stop name sent if missing.
  - `reply_ta` — Primary Tamil reply text; falls back to `reply` or `message` if missing.
  - `reply` / `message` — Fallback reply text fields when `reply_ta` is absent.
  - `status` — Expected values: `"ok"`, `"needs_followup"`, or `"no_service"`. Any other value is treated as an error (displaying reply text if provided, or `"சேவை கிடைக்கவில்லை / Service unavailable"`).
  - `is_scheduled` — Boolean; shown only when present.
  - `source` — String; shown only when present.
  - `feed_start_date` — String; shown only when present.
  - `feed_end_date` — String; shown only when present.
  - `timetable_current` — Boolean; if explicitly `false`, displays a yellow warning with feed dates; if `true`, shows `"Current"`; if absent, hidden.
  - `reply_audio_base64` — Base64 audio string; played when present and non-empty. Otherwise the **Replay** button speaks the reply using `window.speechSynthesis` with `lang = "ta-IN"`.
- **No Frontend Time Estimation**: The frontend never invents, calculates, or estimates bus arrival times.
