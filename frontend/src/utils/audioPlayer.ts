import { synthesizeSpeech } from "../api.js";

// If the backend cannot make speech (Gnani and gTTS both down), speak with the
// browser's Tamil voice instead. Set to false to stay silent in that case.
export const BROWSER_TTS_FALLBACK = true;

let activeAudio: HTMLAudioElement | null = null;
let speakRequest = 0;

export function stopPlayback(): void {
  speakRequest += 1; // cancels any speech that is still being fetched
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore audio stop errors
    }
    activeAudio = null;
  }

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore synthesis cancel errors
    }
  }
}

// Base64 WAV starts with "UklGR" (RIFF). Anything else is treated as MP3.
function audioSrcFromBase64(b64: string): string {
  if (b64.startsWith("data:")) return b64;
  const mime = b64.startsWith("UklGR") ? "audio/wav" : "audio/mpeg";
  return `data:${mime};base64,${b64}`;
}

async function playBase64(b64: string): Promise<boolean> {
  const audio = new Audio(audioSrcFromBase64(b64.trim()));
  activeAudio = audio;
  try {
    await audio.play();
    return true;
  } catch {
    return false; // browser blocked or could not decode the audio
  }
}

function speakInBrowser(text: string): void {
  if (!text || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ta-IN";
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore speechSynthesis errors in restricted environments
  }
}

/**
 * Speaks Tamil text with Gnani Timbre, through the backend (/api/tts).
 * Used for the greeting, demo answers, backend replies and error messages.
 */
export async function speakTamil(text: string): Promise<void> {
  if (!text || text.trim().length === 0) return;
  stopPlayback();
  const request = speakRequest;

  try {
    const data = await synthesizeSpeech(text);
    if (request !== speakRequest) return; // a newer request took over
    const b64 = data?.reply_audio_base64;
    if (b64 && (await playBase64(b64))) return;
  } catch {
    // backend unreachable: fall through to the browser fallback
  }

  if (request === speakRequest && BROWSER_TTS_FALLBACK) {
    speakInBrowser(text);
  }
}

/**
 * Plays the reply audio when the backend sent it (Gnani WAV or gTTS MP3),
 * otherwise speaks the reply text through speakTamil.
 */
export async function playReplyAudio(
  replyAudioBase64?: string,
  fallbackText?: string
): Promise<void> {
  stopPlayback();
  if (replyAudioBase64 && replyAudioBase64.trim().length > 0) {
    if (await playBase64(replyAudioBase64)) return;
  }
  if (fallbackText) {
    await speakTamil(fallbackText);
  }
}
