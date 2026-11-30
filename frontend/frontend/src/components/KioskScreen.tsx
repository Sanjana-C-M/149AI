import { AnimatedBusStopScene } from "./AnimatedBusStopScene";
import { KioskButtonPanel } from "./KioskButtonPanel";
import { type DefaultBusQuestion } from "../data/stops";
import { type CallFlowStatus, type ParsedBackendResponse } from "../utils/callFlowLogic";

interface KioskScreenProps {
  isZoomed: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  flowState: CallFlowStatus;
  response: ParsedBackendResponse | null;
  onAskQuestion: (question: DefaultBusQuestion) => void;
  onAskVoice: (transcript: string, audioBlob: Blob | null) => void;
}

export function KioskScreen({
  isZoomed,
  onZoomIn,
  onZoomOut,
  flowState,
  response,
  onAskQuestion,
  onAskVoice,
}: KioskScreenProps) {
  return (
    <main className="screen-fade-in relative min-h-[100dvh] w-full overflow-hidden bg-[#090514]">
      {/* Animated front-view bus stop zooming slowly into right-middle kiosk (65.7% 54%) */}
      <div
        aria-hidden={isZoomed}
        className={`fixed inset-0 origin-[65.7%_54%] transition-all duration-[1300ms] ease-in-out ${
          isZoomed
            ? "invisible pointer-events-none scale-[3.2] opacity-0"
            : "visible scale-100 opacity-100"
        }`}
      >
        <AnimatedBusStopScene onTouchKiosk={onZoomIn} />
      </div>

      {/* Slowly Zoomed Standalone Red Kiosk Button + Small Output Screen + Default Questions */}
      {isZoomed && (
        <div className="screen-fade-in relative z-30 flex min-h-[100dvh] w-full items-center justify-center px-3 pb-4 pt-24 sm:px-4 sm:py-20">
          <KioskButtonPanel
            flowState={flowState}
            response={response}
            onAskQuestion={onAskQuestion}
            onAskVoice={onAskVoice}
            onBackToScene={onZoomOut}
          />
        </div>
      )}
    </main>
  );
}
