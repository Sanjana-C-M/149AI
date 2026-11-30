import test from "node:test";
import assert from "node:assert/strict";
import {
  appendServiceDialDigit,
  isServiceDialCode,
  appendStopDigit,
  deleteLastDigit,
  getMatchedStop,
  parseAskResponse,
  formatFeedDateRange,
  SERVICE_UNAVAILABLE_TEXT,
  TAMIL_GREETING_TEXT,
} from "./callFlowLogic";
import { STOPS, DEFAULT_BUS_QUESTIONS } from "../data/stops";

test("STOPS has exact 36 Chennai Route 40H stops in order", () => {
  assert.equal(STOPS.length, 36);
  assert.equal(STOPS[0], "Pattabiram Terminal");
  assert.equal(STOPS[11], "Padi Lucas TVS");
  assert.equal(STOPS[35], "Anna Square");
});

test("DEFAULT_BUS_QUESTIONS provides default bus arrival questions", () => {
  assert.ok(DEFAULT_BUS_QUESTIONS.length >= 3);
  for (const q of DEFAULT_BUS_QUESTIONS) {
    assert.ok(q.shortLabel.length > 0);
    assert.ok(q.questionEn.length > 0);
    assert.ok(q.answerTa.length > 0);
    assert.ok(q.answerEn.length > 0);
  }
});

test("appendServiceDialDigit builds 149 and validates service code", () => {
  let dial = "";
  dial = appendServiceDialDigit(dial, "1");
  dial = appendServiceDialDigit(dial, "4");
  dial = appendServiceDialDigit(dial, "9");
  assert.equal(dial, "149");
  assert.equal(isServiceDialCode(dial), true);
  assert.equal(isServiceDialCode("148"), false);
  // 4th digit starts fresh
  assert.equal(appendServiceDialDigit(dial, "2"), "2");
  assert.ok(TAMIL_GREETING_TEXT.includes("149AI"));
});

test("appendStopDigit builds 1 then 2 into 12 and rolls over on 3rd digit", () => {
  let digits = "";
  digits = appendStopDigit(digits, "1");
  assert.equal(digits, "1");
  digits = appendStopDigit(digits, "2");
  assert.equal(digits, "12");
  digits = appendStopDigit(digits, "3");
  assert.equal(digits, "3");
});

test("appendStopDigit ignores leading zero and non-digits", () => {
  assert.equal(appendStopDigit("", "0"), "");
  assert.equal(appendStopDigit("", "*"), "");
  assert.equal(appendStopDigit("2", "0"), "20");
});

test("deleteLastDigit removes trailing digit", () => {
  assert.equal(deleteLastDigit("12"), "1");
  assert.equal(deleteLastDigit("1"), "");
  assert.equal(deleteLastDigit(""), "");
});

test("getMatchedStop resolves 1..36 and flags out-of-range numbers", () => {
  assert.deepEqual(getMatchedStop(""), {
    stopNumber: null,
    stopName: null,
    isOutOfRange: false,
  });
  assert.deepEqual(getMatchedStop("12"), {
    stopNumber: 12,
    stopName: "Padi Lucas TVS",
    isOutOfRange: false,
  });
  assert.deepEqual(getMatchedStop("36"), {
    stopNumber: 36,
    stopName: "Anna Square",
    isOutOfRange: false,
  });
  assert.deepEqual(getMatchedStop("37"), {
    stopNumber: 37,
    stopName: null,
    isOutOfRange: true,
  });
});

test("parseAskResponse prefers reply_ta and extracted.stop, falling back safely", () => {
  const parsed = parseAskResponse(
    {
      status: "ok",
      extracted: { stop: "Anna Square" },
      reply_ta: "அடுத்த 40H பேருந்து 10:15க்கு வரும்.",
      reply: "Next 40H bus at 10:15.",
      is_scheduled: true,
      source: "MTC GTFS",
      feed_start_date: "2026-01-01",
      feed_end_date: "2026-06-30",
      timetable_current: false,
      reply_audio_base64: "SGVsbG8=",
    },
    "Anna Square"
  );

  assert.equal(parsed.status, "ok");
  assert.equal(parsed.stop, "Anna Square");
  assert.equal(parsed.replyText, "அடுத்த 40H பேருந்து 10:15க்கு வரும்.");
  assert.equal(parsed.isScheduled, true);
  assert.equal(parsed.source, "MTC GTFS");
  assert.equal(parsed.feedStartDate, "2026-01-01");
  assert.equal(parsed.feedEndDate, "2026-06-30");
  assert.equal(parsed.timetableCurrent, false);
  assert.equal(parsed.replyAudioBase64, "SGVsbG8=");
});

test("parseAskResponse handles missing optional fields and fallback reply/message", () => {
  const fromMessage = parseAskResponse(
    {
      status: "needs_followup",
      message: "எந்த நிறுத்தம் வேண்டும்?",
      reply_audio_base64: "   ",
    },
    "Thirumangalam"
  );

  assert.equal(fromMessage.status, "needs_followup");
  assert.equal(fromMessage.stop, "Thirumangalam");
  assert.equal(fromMessage.replyText, "எந்த நிறுத்தம் வேண்டும்?");
  assert.equal(fromMessage.isScheduled, undefined);
  assert.equal(fromMessage.source, undefined);
  assert.equal(fromMessage.timetableCurrent, undefined);
  assert.equal(fromMessage.replyAudioBase64, undefined);
});

test("parseAskResponse treats unknown status as error and keeps reply if present", () => {
  const unknownWithReply = parseAskResponse(
    {
      status: "internal_timeout",
      reply: "Backend timeout occurred",
    },
    "Lic"
  );
  assert.equal(unknownWithReply.status, "error");
  assert.equal(unknownWithReply.replyText, "Backend timeout occurred");

  const emptyPayload = parseAskResponse(null, "Lic");
  assert.equal(emptyPayload.status, "error");
  assert.equal(emptyPayload.replyText, SERVICE_UNAVAILABLE_TEXT);
});

test("formatFeedDateRange handles partial or full ranges", () => {
  assert.equal(
    formatFeedDateRange("2026-01-01", "2026-06-30"),
    "2026-01-01 – 2026-06-30"
  );
  assert.equal(formatFeedDateRange("2026-01-01", undefined), "From 2026-01-01");
  assert.equal(formatFeedDateRange(undefined, "2026-06-30"), "Until 2026-06-30");
  assert.equal(formatFeedDateRange(undefined, undefined), null);
});
