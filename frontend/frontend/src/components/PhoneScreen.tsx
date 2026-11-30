import { CallFlow } from "./CallFlow";
import { type DefaultBusQuestion } from "../data/stops";
import { type CallFlowStatus, type ParsedBackendResponse } from "../utils/callFlowLogic";

interface PhoneScreenProps {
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
}

export function PhoneScreen(props: PhoneScreenProps) {
  return (
    <main className="screen-fade-in relative z-10 flex min-h-[100dvh] w-full items-center justify-center px-3 pb-4 pt-24 sm:px-4 sm:py-20">
      <section
        aria-label="149AI Phone Assistant"
        className="phone-glass-panel flex w-full max-w-[360px] flex-col rounded-[2rem] p-4 sm:p-5"
      >
        {/* Classic Button-Phone Top Earpiece (149AI app name only, 40H removed) */}
        <div className="mb-2.5 flex items-center justify-between px-1">
          <span className="font-app-name text-sm tracking-wide text-[#e9d5ff]">
            149AI
          </span>
          <span
            aria-hidden="true"
            className="h-1.5 w-14 rounded-full bg-[#c4b5fd]/30"
          />
          <span className="w-10" aria-hidden="true" />
        </div>

        <div className="flex flex-1 flex-col">
          <CallFlow mode="phone" {...props} />
        </div>
      </section>
    </main>
  );
}
