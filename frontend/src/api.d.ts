export const BACKEND_URL: string;
export const ENABLE_AUDIO: boolean;

export function normalizeBaseUrl(url: string): string;
export function getBackendUrl(): string;
export function setBackendUrl(nextUrl: string): string;

export function checkHealth(
  baseUrl?: string
): Promise<{ ok: boolean; status: number | null }>;

export function askBusAssistant(params: {
  text: string;
  audioBlob?: Blob | null;
  baseUrl?: string;
}): Promise<unknown>;

export function synthesizeSpeech(
  text: string,
  baseUrl?: string
): Promise<{
  text: string;
  reply_audio_base64: string | null;
  reply_audio_format: string | null;
  reply_audio_source: string | null;
}>;
