import { useState, useEffect, useCallback } from "react";
import { getBackendUrl, askBusAssistant } from "./api.js";
import { type DefaultBusQuestion } from "./data/stops";
import {
  type CallFlowStatus,
  type ParsedBackendResponse,
  SERVICE_UNAVAILABLE_TEXT,
  TAMIL_GREETING_TEXT,
  appendServiceDialDigit,
  isServiceDialCode,
  appendStopDigit,
  deleteLastDigit,
  getMatchedStop,
  parseAskResponse,
} from "./utils/callFlowLogic";
import { stopPlayback, playReplyAudio, speakTamil } from "./utils/audioPlayer";
import { findDemoAnswer } from "./utils/demoAnswers";
import { HomeScreen } from "./components/HomeScreen";
import { PhoneScreen } from "./components/PhoneScreen";
import { KioskScreen } from "./components/KioskScreen";
import { TopBarControls, type ScreenMode } from "./components/TopBarControls";
import { BusTransitionOverlay } from "./components/BusTransitionOverlay";

export default function App() {
  const [started, setStarted] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("autostart") === "1";
    }
    return false;
  });
  const [mode, setMode] = useState<ScreenMode>("phone");
  const [kioskZoomed, setKioskZoomed] = useState(false);
  const [isBusLaunching, setIsBusLaunching] = useState(false);

  // Connected state: Phone starts in standby until 149 is dialed + Call pressed
  const [isConnected, setIsConnected] = useState(false);
  const [digits, setDigits] = useState("");
  const [flowState, setFlowState] = useState<CallFlowStatus>("idle");
  const [response, setResponse] = useState<ParsedBackendResponse | null>(null);
  const [selectionHint, setSelectionHint] = useState<string | null>(null);

  const backendUrl = getBackendUrl();

  const handleStartWithBus = useCallback(() => {
    if (isBusLaunching) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      setStarted(true);
      return;
    }

    setIsBusLaunching(true);
    window.setTimeout(() => {
      setStarted(true);
    }, 360);
    window.setTimeout(() => {
      setIsBusLaunching(false);
    }, 1090);
  }, [isBusLaunching]);

  const connectAndGreet = useCallback(() => {
    setIsConnected(true);
    setDigits("");
    setResponse(null);
    setSelectionHint(null);
    setFlowState("idle");
    void speakTamil(TAMIL_GREETING_TEXT);
  }, []);

  const handleDigit = useCallback(
    (digit: string) => {
      stopPlayback();
      setSelectionHint(null);
      setResponse(null);

      if (!isConnected) {
        setDigits((prev) => appendServiceDialDigit(prev, digit));
        return;
      }

      setDigits((prev) => {
        const next = appendStopDigit(prev, digit);
        setFlowState(next ? "selecting" : "idle");
        return next;
      });
    },
    [isConnected]
  );

  const handleDeleteDigit = useCallback(() => {
    stopPlayback();
    setSelectionHint(null);
    setResponse(null);
    setDigits((prev) => {
      const next = deleteLastDigit(prev);
      if (isConnected) {
        setFlowState(next ? "selecting" : "idle");
      }
      return next;
    });
  }, [isConnected]);

  const handleClear = useCallback(() => {
    stopPlayback();
    setDigits("");
    setResponse(null);
    setSelectionHint(null);
    setFlowState("idle");
  }, []);

  const handleSelectStop = useCallback(
    (stopNumber: number) => {
      if (!isConnected) return;
      stopPlayback();
      setSelectionHint(null);
      setResponse(null);
      setDigits(String(stopNumber));
      setFlowState("selecting");
    },
    [isConnected]
  );

  const handleEnd = useCallback(() => {
    stopPlayback();
    setDigits("");
    setResponse(null);
    setSelectionHint(null);
    setFlowState("idle");
    if (mode === "phone") {
      setIsConnected(false);
    }
  }, [mode]);

  const sendQueryToBackend = useCallback(
    async (queryText: string, audioBlob?: Blob | null) => {
      stopPlayback();
      setSelectionHint(null);
      setFlowState("sending");

      try {
        const rawJson = await askBusAssistant({
          text: queryText,
          audioBlob,
          baseUrl: backendUrl,
        });
        const parsed = parseAskResponse(rawJson, queryText);
        setResponse(parsed);
        setFlowState(parsed.status === "error" ? "error" : "reply");

        if (parsed.replyAudioBase64 || parsed.replyText) {
          void playReplyAudio(parsed.replyAudioBase64, parsed.replyText);
        }
      } catch {
        setResponse({
          status: "error",
          stop: queryText,
          replyText: SERVICE_UNAVAILABLE_TEXT,
        });
        setFlowState("error");
        void speakTamil("சேவை கிடைக்கவில்லை");
      }
    },
    [backendUrl]
  );

  const handleCall = useCallback(
    async (audioBlob?: Blob | null) => {
      if (!isConnected) {
        if (isServiceDialCode(digits)) {
          connectAndGreet();
        } else {
          setSelectionHint("Dial 149 to activate 149AI.");
        }
        return;
      }

      const matched = getMatchedStop(digits);
      if (!matched.stopName) {
        setSelectionHint("Select stop 1–36, tap a question, or speak.");
        return;
      }

      await sendQueryToBackend(matched.stopName, audioBlob);
    },
    [isConnected, digits, connectAndGreet, sendQueryToBackend]
  );

  // Demo questions: answered from demoQuestions.json (no AI, no backend). Spoken in Gnani Tamil.
  const answerDemoQuestion = useCallback((item: DefaultBusQuestion) => {
    stopPlayback();
    setSelectionHint(null);
    setFlowState("reply");
    setResponse({
      status: "ok",
      stop: item.questionEn,
      replyText: item.answerTa,
      replyTextEn: item.answerEn,
      isDemo: true,
    });
    void speakTamil(item.answerTa);
  }, []);

  const handleAskQuestion = useCallback(
    async (question: DefaultBusQuestion) => {
      setDigits("");
      answerDemoQuestion(question);
    },
    [answerDemoQuestion]
  );

  // Browser speech gives the transcript. A demo question is answered locally;
  // anything else (for example a stop name) goes to the backend for the bus time.
  const handleAskVoice = useCallback(
    async (transcript: string, audioBlob: Blob | null) => {
      const spoken = transcript.trim();
      const demo = findDemoAnswer(spoken);
      if (demo) {
        answerDemoQuestion(demo);
        return;
      }
      const matched = getMatchedStop(digits);
      const queryText = spoken || matched.stopName || "40H bus arrival guidance";
      await sendQueryToBackend(queryText, spoken ? null : audioBlob);
    },
    [digits, sendQueryToBackend, answerDemoQuestion]
  );

  const handleKioskZoomIn = useCallback(() => {
    setKioskZoomed(true);
    if (!isConnected) {
      connectAndGreet();
    }
  }, [isConnected, connectAndGreet]);

  // Desktop keyboard support: 0-9 for input, Enter to call, Escape to go back
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!started) return;

      const target = event.target as HTMLElement | null;
      const isTypingInInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if (event.key === "Escape") {
        if (mode === "kiosk" && kioskZoomed) {
          setKioskZoomed(false);
          return;
        }
        if (flowState !== "idle" || digits) {
          handleClear();
          return;
        }
        if (isConnected && mode === "phone") {
          handleEnd();
          return;
        }
        setStarted(false);
        return;
      }

      if (isTypingInInput || mode !== "phone") return;

      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        handleDigit(event.key);
        return;
      }

      if (event.key === "Backspace" || event.key === "*") {
        event.preventDefault();
        handleDeleteDigit();
        return;
      }

      if (event.key === "#") {
        event.preventDefault();
        handleClear();
        return;
      }

      if (event.key === "Enter" && target?.tagName !== "BUTTON") {
        event.preventDefault();
        void handleCall(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    started,
    mode,
    kioskZoomed,
    isConnected,
    flowState,
    digits,
    handleDigit,
    handleDeleteDigit,
    handleClear,
    handleEnd,
    handleCall,
  ]);

  const isPhoneView = started && mode === "phone";

  return (
    <div
      className={`relative min-h-[100dvh] w-full overflow-x-hidden transition-colors duration-500 ${
        isPhoneView ? "beige-calm-bg" : "purple-ambient-bg"
      }`}
    >
      {/* Slow moving calm beige gradient aura behind the cell phone */}
      {isPhoneView && (
        <div
          aria-hidden="true"
          data-testid="phone-beige-backdrop"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          <div className="beige-orb-1 absolute -left-24 -top-24 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(255,250,240,0.85)_0%,transparent_70%)]" />
          <div className="beige-orb-2 absolute -bottom-24 -right-24 h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,rgba(214,195,165,0.68)_0%,transparent_72%)]" />
        </div>
      )}

      {/* Page 1: Home */}
      {!started && (
        <div className="screen-fade-in">
          <HomeScreen onStart={handleStartWithBus} isLaunching={isBusLaunching} />
        </div>
      )}

      {/* Bus coming out of the screen animation on Start */}
      {isBusLaunching && <BusTransitionOverlay />}

      {/* Page 2: Phone and Kiosk with top-right toggle */}
      {started && (
        <>
          <TopBarControls
            mode={mode}
            onModeChange={(nextMode) => setMode(nextMode)}
            leftActionLabel={mode === "kiosk" && kioskZoomed ? "Bus Stop" : "Home"}
            leftActionAriaLabel={
              mode === "kiosk" && kioskZoomed
                ? "Return to bus stop scene"
                : "Return to home screen"
            }
            onLeftAction={() => {
              stopPlayback();
              if (mode === "kiosk" && kioskZoomed) {
                setKioskZoomed(false);
              } else {
                setKioskZoomed(false);
                setStarted(false);
              }
            }}
          />

          {mode === "phone" ? (
            <PhoneScreen
              isConnected={isConnected}
              digits={digits}
              flowState={flowState}
              response={response}
              selectionHint={selectionHint}
              onDigit={handleDigit}
              onDeleteDigit={handleDeleteDigit}
              onClear={handleClear}
              onSelectStop={handleSelectStop}
              onAskQuestion={handleAskQuestion}
              onAskVoice={handleAskVoice}
              onCall={handleCall}
              onEnd={handleEnd}
            />
          ) : (
            <KioskScreen
              isZoomed={kioskZoomed}
              onZoomIn={handleKioskZoomIn}
              onZoomOut={() => setKioskZoomed(false)}
              flowState={flowState}
              response={response}
              onAskQuestion={handleAskQuestion}
              onAskVoice={handleAskVoice}
            />
          )}
        </>
      )}
    </div>
  );
}
