import { ArrowLeft } from "lucide-react";

export type ScreenMode = "phone" | "kiosk";

interface TopBarControlsProps {
  mode: ScreenMode;
  onModeChange: (mode: ScreenMode) => void;
  leftActionLabel: string;
  leftActionAriaLabel: string;
  onLeftAction: () => void;
}

export function TopBarControls({
  mode,
  onModeChange,
  leftActionLabel,
  leftActionAriaLabel,
  onLeftAction,
}: TopBarControlsProps) {
  const pillClass = mode === "phone" ? "phone-glass-panel" : "glass-panel";

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-4">
      <button
        type="button"
        onClick={onLeftAction}
        aria-label={leftActionAriaLabel}
        className={`pointer-events-auto ${pillClass} inline-flex min-h-[48px] items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-lg font-normal text-[#f8f5ff] transition duration-150 hover:bg-[#311b5e]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f8f5ff] active:scale-[0.97]`}
      >
        <ArrowLeft className="h-4 w-4 text-[#c4b5fd]" aria-hidden="true" />
        <span>{leftActionLabel}</span>
      </button>

      <nav
        aria-label="Experience mode"
        className={`pointer-events-auto ${pillClass} inline-flex items-center gap-1 rounded-full p-1`}
      >
        <button
          type="button"
          onClick={() => onModeChange("phone")}
          aria-pressed={mode === "phone"}
          className={`min-h-[48px] whitespace-nowrap rounded-full px-4 text-lg font-normal transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f8f5ff] sm:px-5 ${
            mode === "phone"
              ? "bg-[#6d28d9] text-[#f8f5ff] shadow-[0_4px_16px_rgba(109,40,217,0.45)]"
              : "text-[#c4b5fd] hover:text-[#f8f5ff]"
          }`}
        >
          Phone
        </button>
        <button
          type="button"
          onClick={() => onModeChange("kiosk")}
          aria-pressed={mode === "kiosk"}
          className={`min-h-[48px] whitespace-nowrap rounded-full px-4 text-lg font-normal transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f8f5ff] sm:px-5 ${
            mode === "kiosk"
              ? "bg-[#6d28d9] text-[#f8f5ff] shadow-[0_4px_16px_rgba(109,40,217,0.45)]"
              : "text-[#c4b5fd] hover:text-[#f8f5ff]"
          }`}
        >
          Kiosk
        </button>
      </nav>
    </header>
  );
}
