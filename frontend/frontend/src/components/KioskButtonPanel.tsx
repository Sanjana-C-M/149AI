import { useState, useRef, useEffect } from "react";
import { Mic, Square, ArrowLeft, Volume2, Bus, AlertTriangle } from "lucide-react";
import { DEFAULT_BUS_QUESTIONS, type DefaultBusQuestion } from "../data/stops";
import {
  type CallFlowStatus,
  type ParsedBackendResponse,
  SERVICE_UNAVAILABLE_TEXT,
  TAMIL_GREETING_TEXT,
  formatFeedDateRange,
} from "../utils/callFlowLogic";
import { playReplyAudio, speakTamil } from "../utils/audioPlayer";
import { startVoiceSession, type ActiveVoiceSession } from "../utils/voiceInput";

interface KioskButtonPanelProps {
  flowState: CallFlowStatus;
  response: ParsedBackendResponse | null;
  onAskQuestion: (question: DefaultBusQuestion) => void;
  onAskVoice: (transcript: string, audioBlob: Blob | null) => void;
  onBackToScene: () => void;
}

export function KioskButtonPanel({
  flowState,
  response,
  onAskQuestion,
  onAskVoice,
  onBackToScene,
}: KioskButtonPanelProps) {
  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const voiceSessionRef = useRef<ActiveVoiceSession | null>(null);

  useEffect(() => {
    return () => {
      voiceSessionRef.current?.cancel();
    };
  }, []);

  const handleToggleVoice = async () => {
    if (flowState === "sending") return;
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
          : "Mic unavailable — tap a default question below.";
      setMicError(msg);
    }
  };

  const showResultPanel = flowState === "reply" || flowState === "error";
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
    <section
      aria-label="Bus Stop Kiosk Panel"
      className="glass-panel flex w-full max-w-[360px] flex-col items-center gap-3.5 rounded-[2rem] p-5"
    >
      {/* Top Row: Kiosk Title + Back */}
      <div className="flex w-full items-center justify-between">
        <h2 className="flex items-baseline gap-1.5 text-lg tracking-wide text-[#c4b5fd]">
          <span className="font-app-name text-sm text-[#f8f5ff]">149AI</span>
          <span>Voice Kiosk</span>
        </h2>
        <button
          type="button"
          onClick={() => {
            voiceSessionRef.current?.cancel();
            setIsListening(false);
            setMicLevel(0);
            onBackToScene();
          }}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#c4b5fd]/25 bg-[#1b1033]/75 px-3.5 text-base text-[#f8f5ff] transition hover:bg-[#311b5e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a78bfa]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back</span>
        </button>
      </div>

      {/* ONLY the Red Kiosk Voice Button (No button phone) */}
      <div className="flex flex-col items-center py-1">
        <button
          type="button"
          disabled={flowState === "sending"}
          onClick={handleToggleVoice}
          aria-pressed={isListening}
          aria-label={isListening ? "Stop recording and send voice" : "Tap to speak with 149AI kiosk"}
          className={`kiosk-red-glow flex h-28 w-28 flex-col items-center justify-center gap-1 rounded-full border-2 text-[#fff5f5] transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f8f5ff] active:scale-95 disabled:opacity-60 ${
            isListening
              ? "border-[#fef2f2] bg-[#b91c1c] scale-105"
              : "border-[#fecaca]/80 bg-gradient-to-b from-[#ef4444] to-[#dc2626] hover:brightness-110"
          }`}
        >
          {isListening ? (
            <>
              <Square className="h-8 w-8 fill-current" aria-hidden="true" />
              <span className="text-lg leading-none">Stop</span>
            </>
          ) : (
            <>
              <Mic className="h-8 w-8" aria-hidden="true" />
              <span className="text-lg leading-none">Speak</span>
            </>
          )}
        </button>
        <p className="mt-2 text-base text-[#b8add9]">
          {isListening ? "Listening... Tap Stop to send" : "Tap red button to speak"}
        </p>
        {micError && (
          <p role="alert" className="mt-1 text-center text-sm text-[#fbbf24]">
            {micError}
          </p>
        )}
      </div>

      {/* Very Small Screen below the kiosk button to display the output */}
      <div className="glass-subpanel custom-scrollbar min-h-[152px] max-h-[188px] w-full overflow-y-auto rounded-2xl p-3">
        {isListening ? (
          <div role="status" aria-live="polite" className="flex min-h-[126px] flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#fca5a5]">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#ef4444]" />
                <span>Listening (Tamil / English)...</span>
              </div>
              <div
                aria-hidden="true"
                data-testid="kiosk-mic-level"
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
            <p lang="ta" className="font-tamil text-sm text-[#f8f5ff]">
              {liveTranscript || "பேசுங்கள்... (Speak into your browser microphone)"}
            </p>
          </div>
        ) : flowState === "sending" ? (
          <div
            role="status"
            aria-live="polite"
            className="flex min-h-[126px] flex-col items-center justify-center text-center"
          >
            <p className="text-xs font-medium text-[#f8f5ff]">Asking 149AI...</p>
            <div className="bus-loading-track mt-3 flex items-center">
              <div className="h-[2px] w-full rounded-full bg-[#c4b5fd]/25" />
              <div className="bus-loading-mover absolute left-0 flex h-7 w-7 items-center justify-center rounded-full bg-[#dc2626] text-[#fff5f5]">
                <Bus className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
          </div>
        ) : showResultPanel ? (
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
                  className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg bg-[#6d28d9] px-2.5 text-[11px] font-semibold text-[#f8f5ff] transition hover:bg-[#7c3aed]"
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
          <div className="flex min-h-[126px] flex-col justify-between gap-1.5">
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
      </div>

      {/* Same Default Questions */}
      <div
        role="group"
        aria-label="Default bus arrival questions"
        className="grid w-full grid-cols-2 gap-2"
      >
        {DEFAULT_BUS_QUESTIONS.map((q) => (
          <button
            key={q.id}
            type="button"
            disabled={flowState === "sending"}
            onClick={() => {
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
    </section>
  );
}
