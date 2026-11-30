// Set VITE_BACKEND_URL in Vercel (or frontend/.env.local) to your backend address.
// Falls back to the local backend when the variable is not set.
export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://127.0.0.1:8000";
export const ENABLE_AUDIO = true;

let activeBaseUrl = BACKEND_URL;

export function normalizeBaseUrl(url) {
  if (typeof url !== "string") return BACKEND_URL;
  const trimmed = url.trim().replace(/\/+$/, "");
  return trimmed || BACKEND_URL;
}

export function getBackendUrl() {
  return activeBaseUrl;
}

export function setBackendUrl(nextUrl) {
  activeBaseUrl = normalizeBaseUrl(nextUrl);
  return activeBaseUrl;
}

/**
 * Checks GET {base}/health.
 * Accepts any 2xx HTTP response as ok.
 */
export async function checkHealth(baseUrl = activeBaseUrl) {
  const base = normalizeBaseUrl(baseUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(`${base}/health`, {
      method: "GET",
      signal: controller.signal,
    });
    return { ok: response.ok, status: response.status };
  } catch {
    return { ok: false, status: null };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Sends POST {base}/api/ask as multipart/form-data with field "text"
 * (and "audio" only when ENABLE_AUDIO is true and audioBlob is provided).
 * Logs raw JSON to the browser console for backend comparison.
 */
export async function askBusAssistant({ text, audioBlob = null, baseUrl = activeBaseUrl }) {
  const base = normalizeBaseUrl(baseUrl);
  const formData = new FormData();
  formData.append("text", text);

  if (ENABLE_AUDIO && audioBlob) {
    const ext = audioBlob.type?.includes("mp4")
      ? "mp4"
      : audioBlob.type?.includes("ogg")
      ? "ogg"
      : "webm";
    formData.append("audio", audioBlob, `query.${ext}`);
  }

  const response = await fetch(`${base}/api/ask`, {
    method: "POST",
    body: formData,
  });

  let rawJson = null;
  try {
    rawJson = await response.json();
    console.log("[149AI /api/ask]", rawJson);
  } catch {
    rawJson = null;
  }

  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}`);
    error.rawJson = rawJson;
    throw error;
  }

  return rawJson;
}

/**
 * POST {base}/api/tts (multipart "text"). The backend speaks the text with Gnani Timbre
 * (gTTS fallback). Resolves with reply_audio_base64 (null if no audio could be made).
 */
export async function synthesizeSpeech(text, baseUrl = activeBaseUrl) {
  const base = normalizeBaseUrl(baseUrl);
  const formData = new FormData();
  formData.append("text", text);

  const response = await fetch(`${base}/api/tts`, {
    method: "POST",
    body: formData,
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json();
}

/**
 * POST {base}/api/transcribe (multipart "audio", 16 kHz mono WAV).
 * Gnani Prisma converts the speech to Tamil text. Resolves with { transcript }.
 */
export async function transcribeAudio(audioBlob, baseUrl = activeBaseUrl) {
  const base = normalizeBaseUrl(baseUrl);
  const formData = new FormData();
  formData.append("audio", audioBlob, "question.wav");

  const response = await fetch(`${base}/api/transcribe`, {
    method: "POST",
    body: formData,
  });
  if (!response.ok) {
    let detail = "";
    try {
      detail = (await response.json())?.detail ?? "";
    } catch {
      detail = "";
    }
    throw new Error(detail || `HTTP ${response.status}`);
  }
  return response.json();
}
