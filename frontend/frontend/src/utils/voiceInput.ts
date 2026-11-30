import { stopPlayback } from "./audioPlayer";

export interface VoiceCaptureResult {
  transcript: string;
  audioBlob: Blob | null;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function pickSupportedRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return undefined;
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

function formatMicError(err: unknown): Error {
  const name = err instanceof Error ? err.name : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
    return new Error("Microphone blocked — allow mic access in your browser.");
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return new Error("No microphone detected in your browser.");
  }
  return new Error("Microphone unavailable — check browser audio permissions.");
}

export interface ActiveVoiceSession {
  stop: () => Promise<VoiceCaptureResult>;
  cancel: () => void;
}

export interface StartVoiceOptions {
  onTranscriptUpdate: (text: string) => void;
  onLevelUpdate?: (level: number) => void;
  lang?: string;
}

export async function startVoiceSession(
  onTranscriptUpdateOrOptions: ((text: string) => void) | StartVoiceOptions
): Promise<ActiveVoiceSession> {
  const options: StartVoiceOptions =
    typeof onTranscriptUpdateOrOptions === "function"
      ? { onTranscriptUpdate: onTranscriptUpdateOrOptions }
      : onTranscriptUpdateOrOptions;

  const { onTranscriptUpdate, onLevelUpdate, lang = "ta-IN" } = options;

  // Stop any Tamil TTS greeting/reply before capturing user voice
  stopPlayback();

  const RecognitionCtor = getSpeechRecognitionCtor();
  const hasMediaApi =
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== "undefined";

  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let mediaError: unknown = null;

  if (hasMediaApi) {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const mimeType = pickSupportedRecorderMimeType();
      recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
    } catch (err) {
      mediaError = err;
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
      recorder = null;
    }
  }

  // If MediaRecorder failed or isn't supported, allow SpeechRecognition fallback if available
  if (!recorder && !RecognitionCtor) {
    throw formatMicError(mediaError);
  }

  const chunks: BlobPart[] = [];
  if (recorder) {
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunks.push(event.data);
      }
    };
  }

  let isActive = true;
  let committedTranscript = "";
  let currentSessionTranscript = "";
  let recognition: SpeechRecognitionInstanceLike | null = null;
  let recognitionFailed = false;

  const updateCombinedTranscript = () => {
    const combined = [committedTranscript, currentSessionTranscript]
      .filter(Boolean)
      .join(" ")
      .trim();
    onTranscriptUpdate(combined);
    return combined;
  };

  if (RecognitionCtor) {
    const startRecognition = () => {
      if (!isActive || !RecognitionCtor) return;
      try {
        const instance = new RecognitionCtor();
        instance.lang = lang;
        instance.interimResults = true;
        instance.continuous = true;

        instance.onresult = (event) => {
          const parts: string[] = [];
          for (let i = 0; i < event.results.length; i += 1) {
            const text = event.results[i][0]?.transcript?.trim();
            if (text) parts.push(text);
          }
          currentSessionTranscript = parts.join(" ").trim();
          updateCombinedTranscript();
        };

        instance.onerror = (event) => {
          if (
            event?.error === "not-allowed" ||
            event?.error === "service-not-allowed"
          ) {
            recognitionFailed = true;
          }
        };

        instance.onend = () => {
          if (currentSessionTranscript) {
            committedTranscript = [committedTranscript, currentSessionTranscript]
              .filter(Boolean)
              .join(" ")
              .trim();
            currentSessionTranscript = "";
          }
          if (isActive && !recognitionFailed) {
            try {
              startRecognition();
            } catch {
              // ignore restart errors
            }
          }
        };

        recognition = instance;
        instance.start();
      } catch {
        recognition = null;
      }
    };

    startRecognition();
  }

  if (!recorder && recognitionFailed) {
    throw formatMicError(mediaError);
  }

  // Optional live browser audio meter via AudioContext
  let audioCtx: AudioContext | null = null;
  let levelTimer: number | null = null;
  if (stream && onLevelUpdate && typeof window !== "undefined") {
    try {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtxCtor) {
        audioCtx = new AudioCtxCtor();
        if (audioCtx.state === "suspended") {
          void audioCtx.resume().catch(() => undefined);
        }
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        levelTimer = window.setInterval(() => {
          if (!isActive) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) {
            sum += data[i];
          }
          const avg = data.length > 0 ? sum / data.length : 0;
          onLevelUpdate(Math.min(1, avg / 70));
        }, 90);
      }
    } catch {
      // Ignore AudioContext visualizer failures
    }
  }

  if (recorder) {
    recorder.start(100);
  }

  const cleanup = () => {
    isActive = false;
    if (levelTimer !== null && typeof window !== "undefined") {
      window.clearInterval(levelTimer);
      levelTimer = null;
    }
    onLevelUpdate?.(0);
    if (audioCtx) {
      audioCtx.close().catch(() => undefined);
      audioCtx = null;
    }
    try {
      recognition?.stop();
    } catch {
      // ignore
    }
    stream?.getTracks().forEach((track) => track.stop());
  };

  return {
    stop: () =>
      new Promise<VoiceCaptureResult>((resolve) => {
        isActive = false;
        try {
          recognition?.stop();
        } catch {
          // ignore
        }

        if (!recorder || recorder.state === "inactive") {
          const finalTranscript = [committedTranscript, currentSessionTranscript]
            .filter(Boolean)
            .join(" ")
            .trim();
          cleanup();
          resolve({ transcript: finalTranscript, audioBlob: null });
          return;
        }

        const recordedType = recorder.mimeType || "audio/webm";
        recorder.onstop = () => {
          // Small tick lets final recognition event settle if just spoken
          const settledTranscript = [committedTranscript, currentSessionTranscript]
            .filter(Boolean)
            .join(" ")
            .trim();
          cleanup();
          const blob = new Blob(chunks, { type: recordedType });
          resolve({
            transcript: settledTranscript,
            audioBlob: blob.size > 0 ? blob : null,
          });
        };
        recorder.stop();
      }),
    cancel: () => {
      isActive = false;
      try {
        if (recorder && recorder.state !== "inactive") {
          recorder.stop();
        }
      } catch {
        // ignore
      }
      cleanup();
    },
  };
}
