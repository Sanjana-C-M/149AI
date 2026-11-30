import { STOPS } from "../data/stops";

export type CallFlowStatus = "idle" | "selecting" | "sending" | "reply" | "error";

export type BackendStatus = "ok" | "needs_followup" | "no_service" | "error";

export interface ParsedBackendResponse {
  status: BackendStatus;
  stop: string;
  replyText: string;
  isScheduled?: boolean;
  source?: string;
  feedStartDate?: string;
  feedEndDate?: string;
  timetableCurrent?: boolean;
  replyAudioBase64?: string;
  // Demo answers (fixed text, not from the backend): English line and a flag.
  replyTextEn?: string;
  isDemo?: boolean;
}

export const SERVICE_CODE = "149";
export const SERVICE_UNAVAILABLE_TEXT = "சேவை கிடைக்கவில்லை / Service unavailable";
export const TAMIL_GREETING_TEXT =
  "வணக்கம்! 149AI சென்னை பேருந்து உதவி மையம். 40H பேருந்து வருகை நேரத்தைக் கேளுங்கள் அல்லது நிறுத்த எண்ணை அழுத்தவும்.";

/**
 * Appends a single digit (0-9) for pre-call 3-digit service dialing (e.g. "149").
 */
export function appendServiceDialDigit(
  currentDigits: string,
  digit: string
): string {
  if (!/^\d$/.test(digit)) {
    return currentDigits;
  }
  if (currentDigits.length >= 3) {
    return digit;
  }
  return `${currentDigits}${digit}`;
}

export function isServiceDialCode(digits: string): boolean {
  return digits === SERVICE_CODE;
}

/**
 * Appends a single digit (0-9) to the stop number buffer (1..36).
 * Leading zeros are ignored when empty; max 2 digits since stops are 1..36.
 * If already 2 digits, starts fresh with the new digit (unless 0).
 */
export function appendStopDigit(currentDigits: string, digit: string): string {
  if (!/^\d$/.test(digit)) {
    return currentDigits;
  }

  if (currentDigits.length === 0) {
    return digit === "0" ? "" : digit;
  }

  if (currentDigits.length >= 2) {
    return digit === "0" ? "" : digit;
  }

  return `${currentDigits}${digit}`;
}

/**
 * Removes the last entered digit (* key or Backspace).
 */
export function deleteLastDigit(currentDigits: string): string {
  if (currentDigits.length <= 1) {
    return "";
  }
  return currentDigits.slice(0, -1);
}

/**
 * Resolves a numeric string ("1".."36") into a 1-based stop number and stop name.
 */
export function getMatchedStop(digits: string): {
  stopNumber: number | null;
  stopName: string | null;
  isOutOfRange: boolean;
} {
  if (!digits) {
    return { stopNumber: null, stopName: null, isOutOfRange: false };
  }

  const parsed = Number.parseInt(digits, 10);
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > STOPS.length) {
    return { stopNumber: parsed, stopName: null, isOutOfRange: true };
  }

  return {
    stopNumber: parsed,
    stopName: STOPS[parsed - 1],
    isOutOfRange: false,
  };
}

function asOptionalNonEmptyString(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  return undefined;
}

function asOptionalBoolean(value: unknown): boolean | undefined {
  if (typeof value === "boolean") {
    return value;
  }
  return undefined;
}

/**
 * Defensively parses any JSON payload returned by POST /api/ask.
 * Never invents or estimates bus times.
 */
export function parseAskResponse(
  raw: unknown,
  sentQueryText: string
): ParsedBackendResponse {
  if (!raw || typeof raw !== "object") {
    return {
      status: "error",
      stop: sentQueryText,
      replyText: SERVICE_UNAVAILABLE_TEXT,
    };
  }

  const data = raw as Record<string, unknown>;
  const extracted =
    data.extracted && typeof data.extracted === "object"
      ? (data.extracted as Record<string, unknown>)
      : undefined;

  const stop =
    asOptionalNonEmptyString(extracted?.stop) ?? sentQueryText;

  const replyText =
    asOptionalNonEmptyString(data.reply_ta) ??
    asOptionalNonEmptyString(data.reply) ??
    asOptionalNonEmptyString(data.message) ??
    "";

  const rawStatus = data.status;
  let status: BackendStatus = "error";
  if (
    rawStatus === "ok" ||
    rawStatus === "needs_followup" ||
    rawStatus === "no_service"
  ) {
    status = rawStatus;
  }

  const isScheduled = asOptionalBoolean(data.is_scheduled);
  const source = asOptionalNonEmptyString(data.source);
  const feedStartDate = asOptionalNonEmptyString(data.feed_start_date);
  const feedEndDate = asOptionalNonEmptyString(data.feed_end_date);
  const timetableCurrent = asOptionalBoolean(data.timetable_current);
  const replyAudioBase64 = asOptionalNonEmptyString(data.reply_audio_base64);

  return {
    status,
    stop,
    replyText:
      replyText || (status === "error" ? SERVICE_UNAVAILABLE_TEXT : ""),
    isScheduled,
    source,
    feedStartDate,
    feedEndDate,
    timetableCurrent,
    replyAudioBase64,
  };
}

/**
 * Formats feed validity date range when one or both feed dates exist.
 */
export function formatFeedDateRange(
  start?: string,
  end?: string
): string | null {
  if (start && end) {
    return `${start} – ${end}`;
  }
  if (start) {
    return `From ${start}`;
  }
  if (end) {
    return `Until ${end}`;
  }
  return null;
}
