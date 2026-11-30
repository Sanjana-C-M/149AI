import { useState, useRef, useEffect } from "react";
import {
  Bus,
  Phone,
  PhoneOff,
  Volume2,
  AlertTriangle,
  Mic,
  Square,
  ArrowLeft,
  Delete,
  List,
} from "lucide-react";
import {
  STOPS,
  DEFAULT_BUS_QUESTIONS,
  type DefaultBusQuestion,
} from "../data/stops";
import { ENABLE_AUDIO } from "../api.js";
import {
  type CallFlowStatus,
  type ParsedBackendResponse,
  SERVICE_UNAVAILABLE_TEXT,
  TAMIL_GREETING_TEXT,
  formatFeedDateRange,
  getMatchedStop,
} from "../utils/callFlowLogic";
import { playReplyAudio, speakTamil } from "../utils/audioPlayer";
import { startVoiceSession, type ActiveVoiceSession } from "../utils/voiceInput";

interface CallFlowProps {
  mode: "phone" | "kiosk";
  isConnected: boolean;
  digits: string;
  flowState: CallFlowStatus;
  response: ParsedBackendResponse | null;
  selectionHint: string | null;
  onDigit: (digit: string) => void;
  onDeleteDigit: () => void;
  onClear: () => void;
  onSelectStop: (stopNumber: number) => void;
  onAskQuestion: (question: DefaultBusQuestion) => void;
  onAskVoice: (transcript: string, audioBlob: Blob | null) => void;
  onCall: (audioBlob?: Blob | null) => void;
  onEnd: () => void;
  onBackToScene?: () => void;
}

const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"] as const;

export function CallFlow({
  mode,
  isConnected,
  digits,
  flowState,
  response,
  selectionHint,
  onDigit,
  onDeleteDigit,
  onClear,
  onSelectStop,
  onAskQuestion,
  onAskVoice,
  onCall,
  onEnd,
  onBackToScene,
}: CallFlowProps) {
  const matched = isConnected
    ? getMatchedStop(digits)
    : { stopNumber: null, stopName: null, isOutOfRange: false };

  const [showStopsList, setShowStopsList] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const voiceSessionRef = useRef<ActiveVoiceSession | null>(null);

  useEffect(() => {
    if (!isConnected) {
      setShowStopsList(false);
      setIsListening(false);
      setLiveTranscript("");
      setMicLevel(0);
      setMicError(null);
      voiceSessionRef.current?.cancel();
      voiceSessionRef.current = null;
    }
  }, [isConnected]);

  useEffect(() => {
    return () => {
      voiceSessionRef.current?.cancel();
    };
  }, []);

  const handleToggleVoice = async () => {
    if (!ENABLE_AUDIO || !isConnected || flowState === "sending") return;
    setMicError(null);

    if (isListening && voiceSessionRef.current) {
      setIsListening(false);
      setMicLevel(0);
      const session = voiceSessionRef.current;
      voiceSessionRef.current = null;
      const result = await session.stop();
      setLiveTranscript("");
      if (!result.transcript && !result.audioBlob) {
        setMicError("No voice captured — speak into your mic and tap Stop.");
        return;
      }
      onAskVoice(result.transcript, result.audioBlob);
      return;
    }

    try {
      setLiveTranscript("");
      setMicLevel(0);
      const session = await startVoiceSession({
        onTranscriptUpdate: (text) => setLiveTranscript(text),
        onLevelUpdate: (level) => setMicLevel(level),
      });
      voiceSessionRef.current = session;
      setIsListening(true);
    } catch (err) {
      setIsListening(false);
      setMicLevel(0);
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Mic unavailable — tap a question or dial 1–36.";
      setMicError(msg);
    }
  };

  const handleKeypadClick = (key: (typeof KEYPAD_KEYS)[number]) => {
    setMicError(null);
    if (key === "*") {
      onDeleteDigit();
    } else if (key === "#") {
      onClear();
    } else {
      onDigit(key);
    }
  };

  const showResultPanel = isConnected && (flowState === "reply" || flowState === "error");
  const isErrorResult =
    flowState === "error" || (response !== null && response.status === "error");

  const feedRange = response
    ? formatFeedDateRange(response.feedStartDate, response.feedEndDate)
    : null;

  const hasAnyMetadata =
    response !== null &&
    !isErrorResult &&
    (response.isScheduled !== undefined ||
      response.source !== undefined ||
      feedRange !== null ||
      response.timetableCurrent === true);

  return (
    <div
      className="flex h-full w-full flex-col gap-2.5"
      data-flow-state={flowState}
      data-connected={isConnected ? "true" : "false"}
    >
      {/* Very Small Integrated OLED Output Screen */}
      <div className="glass-subpanel flex flex-col overflow-hidden rounded-2xl">
        {/* Compact Status / Header Bar (hidden in standby so 'Standby · Dial 149' is omitted) */}
        {(isConnected || (mode === "kiosk" && onBackToScene)) && (
          <div className="flex items-center justify-between gap-2 border-b border-[#c4b5fd]/15 px-3 py-1.5 text-base text-[#b8add9]">
            <span className="truncate">
              {isConnected && (
                <>
                  <span className="font-app-name text-xs text-[#e9d5ff]">149AI</span>{" "}
                  <span>Voice Ready</span>
                </>
              )}
            </span>

            <div className="flex items-center gap-1">
              {isConnected && (
                <button
                  type="button"
                  onClick={() => setShowStopsList((prev) => !prev)}
                  aria-pressed={showStopsList}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-base transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a78bfa] ${
                    showStopsList
                      ? "bg-[#6d28d9] text-[#f8f5ff]"
                      : "text-[#c4b5fd] hover:bg-[#2e1b52]/70"
                  }`}
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Stops</span>
                </button>
              )}

              {mode === "kiosk" && onBackToScene && (
                <button
                  type="button"
                  onClick={() => {
                    voiceSessionRef.current?.cancel();
                    setIsListening(false);
                    setMicLevel(0);
                    onBackToScene();
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-base text-[#f8f5ff] transition hover:bg-[#4c1d95]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a78bfa]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Back</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Small Screen Output Area */}
        <div className={`custom-scrollbar overflow-y-auto px-3 py-2.5 ${response?.isDemo ? "h-[212px]" : "h-[142px]"}`}>
          {!isConnected ? (
            /* Pre-dial 149 Standby Screen */
            <div className="flex h-full flex-col justify-between">
              <div>
                <p className="text-base text-[#b8add9]">
                  Dial <strong className="text-[#f8f5ff]">149</strong> &amp; press{" "}
                  <strong className="text-[#10b981]">Call</strong>
                </p>
                <p
                  aria-label="Entered dial number"
                  className="mt-1 text-4xl tracking-widest tabular-nums text-[#c4b5fd]"
                >
                  {digits || "---"}
                </p>
              </div>
              {selectionHint && (
                <p role="alert" className="text-base text-[#fbbf24]">
                  {selectionHint}
                </p>
              )}
            </div>
          ) : isListening ? (
            /* Real-Time Browser Voice Input Readout + Live Audio Level Bars */
            <div role="status" aria-live="polite" className="flex h-full flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-base text-[#fca5a5]">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#ef4444]" />
                  <span>Listening (Tamil / English)...</span>
                </div>
                <div
                  aria-hidden="true"
                  data-testid="phone-mic-level"
                  className="flex h-4 items-end gap-0.5"
                >
                  {[0.25, 0.5, 0.75, 0.55, 0.35].map((weight, idx) => {
                    const pct = Math.max(20, Math.round((micLevel * weight + 0.15) * 100));
                    return (
                      <span
                        key={idx}
                        style={{ height: `${Math.min(100, pct)}%` }}
                        className="w-1 rounded-full bg-[#fca5a5] transition-all duration-75"
                      />
                    );
                  })}
                </div>
              </div>
              <p lang="ta" className="font-tamil text-base leading-snug text-[#f8f5ff]">
                {liveTranscript || "பேசுங்கள்... (Speak into your browser mic, then tap Stop & Send)"}
              </p>
            </div>
          ) : flowState === "sending" ? (
            /* Sending State */
            <div
              role="status"
              aria-live="polite"
              className="flex h-full flex-col items-center justify-center text-center"
            >
              <p className="text-base text-[#f8f5ff]">
                Asking 149AI{matched.stopName ? ` · ${matched.stopName}` : ""}...
              </p>
              <div className="bus-loading-track mt-3 flex items-center">
                <div className="h-[2px] w-full rounded-full bg-[#c4b5fd]/25" />
                <div className="bus-loading-mover absolute left-0 flex h-7 w-7 items-center justify-center rounded-full bg-[#7c3aed] text-[#f8f5ff]">
                  <Bus className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>
            </div>
          ) : showStopsList ? (
            /* Compact Stop List inside small screen */
            <ul aria-label="Route 40H stops" className="space-y-1">
              {STOPS.map((stopName, index) => {
                const stopNum = index + 1;
                const isSelected = matched.stopNumber === stopNum;
                return (
                  <li key={stopName}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectStop(stopNum);
                        setShowStopsList(false);
                      }}
                      aria-pressed={isSelected}
                      className={`flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs transition ${
                        isSelected
                          ? "bg-[#6d28d9] font-semibold text-[#f8f5ff]"
                          : "text-[#f8f5ff]/90 hover:bg-[#2e1b52]/70"
                      }`}
                    >
                      <span className="w-6 shrink-0 tabular-nums text-[#c4b5fd]">
                        {String(stopNum).padStart(2, "0")}
                      </span>
                      <span className="truncate">{stopName}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : showResultPanel ? (
            /* Tamil Answer + Voice Replay + Conditional Metadata */
            <div aria-live="polite" className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <p className="truncate text-[11px] font-medium text-[#b8add9]">
                  {response?.stop}
                </p>
                {!isErrorResult && response && (
                  <button
                    type="button"
                    onClick={() =>
                      playReplyAudio(response.replyAudioBase64, response.replyText)
                    }
                    aria-label="Replay Tamil voice reply"
                    className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg bg-[#6d28d9] px-2.5 text-[11px] font-semibold text-[#f8f5ff] transition hover:bg-[#7c3aed]"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Replay</span>
                  </button>
                )}
              </div>

              <p
                lang="ta"
                className={`font-tamil text-sm font-medium leading-relaxed ${
                  isErrorResult ? "text-[#fca5a5]" : "text-[#f8f5ff]"
                }`}
              >
                {response?.replyText || SERVICE_UNAVAILABLE_TEXT}
              </p>

            {!isErrorResult && response?.replyTextEn && (
              <p className="text-xs leading-relaxed text-[#e9e3ff]">{response.replyTextEn}</p>
            )}

              {!isErrorResult && response && (
                <>
                  {!response?.isDemo && (
                  <p className="text-[11px] text-[#b8add9]">
                    Scheduled time · not live
                  </p>
                  )}

                  {response.timetableCurrent === false && (
                    <div
                      role="alert"
                      className="flex items-start gap-1.5 rounded-lg border border-[#f59e0b]/50 bg-[#f59e0b]/15 px-2.5 py-1.5 text-[11px] text-[#fde68a]"
                    >
                      <AlertTriangle
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#fbbf24]"
                        aria-hidden="true"
                      />
                      <span>
                        Timetable may be outdated
                        {feedRange ? ` (${feedRange})` : ""}.
                      </span>
                    </div>
                  )}

                  {hasAnyMetadata && (
                    <dl className="grid grid-cols-1 gap-0.5 border-t border-[#c4b5fd]/15 pt-1.5 text-[11px] text-[#b8add9]">
                      {response.isScheduled !== undefined && (
                        <div className="flex justify-between gap-2">
                          <dt>Scheduled</dt>
                          <dd className="text-[#f8f5ff]">
                            {response.isScheduled ? "Yes" : "No"}
                          </dd>
                        </div>
                      )}
                      {response.source && (
                        <div className="flex justify-between gap-2">
                          <dt>Source</dt>
                          <dd className="text-[#f8f5ff]">{response.source}</dd>
                        </div>
                      )}
                      {feedRange && (
                        <div className="flex justify-between gap-2">
                          <dt>Feed</dt>
                          <dd className="tabular-nums text-[#f8f5ff]">{feedRange}</dd>
                        </div>
                      )}
                      {response.timetableCurrent === true && (
                        <div className="flex justify-between gap-2">
                          <dt>Timetable</dt>
                          <dd className="text-[#10b981]">Current</dd>
                        </div>
                      )}
                    </dl>
                  )}
                </>
              )}
            </div>
          ) : (
            /* Connected Greeting / Typed Stop Readout */
            <div className="flex h-full flex-col justify-between gap-1.5">
              {digits ? (
                <div className="flex items-baseline gap-2">
                  <span
                    aria-label="Entered stop number"
                    className="text-3xl tracking-wider tabular-nums text-[#c4b5fd]"
                  >
                    {digits.padStart(2, "0")}
                  </span>
                  <span className="truncate text-base text-[#f8f5ff]">
                    {matched.stopName ??
                      (matched.isOutOfRange
                        ? `Enter stop 1–${STOPS.length}`
                        : "Select stop")}
                  </span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#10b981]">
                      Tamil Greeting
                    </span>
                    <button
                      type="button"
                      onClick={() => speakTamil(TAMIL_GREETING_TEXT)}
                      aria-label="Hear Tamil greeting"
                      className="inline-flex min-h-[28px] items-center gap-1 rounded-md bg-[#2e1b52]/80 px-2 text-[11px] text-[#f8f5ff] hover:bg-[#4c1d95]"
                    >
                      <Volume2 className="h-3 w-3" aria-hidden="true" />
                      <span>Greet</span>
                    </button>
                  </div>
                  <p lang="ta" className="font-tamil text-xs leading-relaxed text-[#f8f5ff]">
                    {TAMIL_GREETING_TEXT}
                  </p>
                </div>
              )}

              {(selectionHint || micError) && (
                <p role="alert" className="text-[11px] font-medium text-[#fbbf24]">
                  {selectionHint || micError}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Default Bus-Coming Questions + Real-Time Voice Mic (active once connected) */}
      {isConnected && (
        <div className="space-y-2">
          <div
            role="group"
            aria-label="Default bus arrival questions"
            className="grid grid-cols-2 gap-1.5"
          >
            {DEFAULT_BUS_QUESTIONS.map((q) => (
              <button
                key={q.id}
                type="button"
                disabled={flowState === "sending"}
                onClick={() => {
                  setShowStopsList(false);
                  setMicError(null);
                  onAskQuestion(q);
                }}
                title={q.tamilLabel}
                className="min-h-[44px] rounded-xl border border-[#c4b5fd]/20 bg-[#231442]/75 px-2.5 py-1.5 text-left text-sm leading-tight text-[#f8f5ff] transition hover:border-[#a78bfa]/50 hover:bg-[#361e66] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a78bfa] disabled:opacity-60"
              >
                {q.shortLabel}
              </button>
            ))}
          </div>

          {ENABLE_AUDIO && (
            <button
              type="button"
              disabled={flowState === "sending"}
              onClick={handleToggleVoice}
              className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border px-4 text-lg transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f8f5ff] disabled:opacity-60 ${
                isListening
                  ? "border-[#ef4444] bg-[#dc2626] text-[#f8f5ff]"
                  : "border-[#c4b5fd]/30 bg-[#5b21b6]/75 text-[#f8f5ff] hover:bg-[#6d28d9]"
              }`}
            >
              {isListening ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Stop &amp; Send Voice</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  <span>Speak in Tamil / English</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Tactile Button Phone / Kiosk Box Keypad */}
      <div className="space-y-1.5">
        <div
          role="group"
          aria-label="Button phone keypad"
          className="grid grid-cols-3 gap-1.5"
        >
          {KEYPAD_KEYS.map((key) => {
            const keyLabel =
              key === "*"
                ? "Delete last digit"
                : key === "#"
                ? "Clear digits"
                : `Digit ${key}`;
            return (
              <button
                key={key}
                type="button"
                aria-label={keyLabel}
                onClick={() => handleKeypadClick(key)}
                className="glass-key flex min-h-[48px] items-center justify-center rounded-xl text-2xl tabular-nums text-[#f8f5ff] transition duration-100 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a78bfa]"
              >
                {key === "*" ? (
                  <span className="inline-flex items-center gap-1">
                    <span>*</span>
                    <Delete className="h-3.5 w-3.5 text-[#c4b5fd]" aria-hidden="true" />
                  </span>
                ) : (
                  key
                )}
              </button>
            );
          })}
        </div>

        {/* Call / Ask + End */}
        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => {
              if (isListening) {
                void handleToggleVoice();
              } else {
                onCall(null);
              }
            }}
            disabled={flowState === "sending"}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#10b981] px-4 text-xl text-[#052e22] shadow-[0_6px_18px_rgba(16,185,129,0.28)] transition hover:brightness-110 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f8f5ff] disabled:opacity-60"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            {isListening ? "Send" : isConnected && mode === "kiosk" ? "Ask" : "Call"}
          </button>

          <button
            type="button"
            onClick={() => {
              voiceSessionRef.current?.cancel();
              voiceSessionRef.current = null;
              setIsListening(false);
              setMicLevel(0);
              onEnd();
            }}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#dc2626] px-4 text-xl text-[#f8f5ff] shadow-[0_6px_18px_rgba(220,38,38,0.28)] transition hover:bg-[#ef4444] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f8f5ff]"
          >
            <PhoneOff className="h-4 w-4" aria-hidden="true" />
            End
          </button>
        </div>
      </div>
    </div>
  );
}
