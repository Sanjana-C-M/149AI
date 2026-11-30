import { useEffect, useState } from "react";
import { ArrowDown } from "lucide-react";

interface HomeScreenProps {
  onStart: () => void;
  isLaunching?: boolean;
}

const ABOUT_CARDS = [
  {
    id: "dial-149",
    title: "Dial 149 Feature Phone",
    description:
      "Works like a classic button phone. Dial 149 to activate Tamil voice guidance or enter any stop number from 1 to 36.",
  },
  {
    id: "bus-kiosk",
    title: "One-Touch Bus Stop Kiosk",
    description:
      "Mounted right inside the shelter. Tap the glowing red kiosk button and ask in Tamil or English using your voice.",
  },
  {
    id: "route-40h",
    title: "Built for Chennai Riders",
    description:
      "Covers Route 40H from Pattabiram Terminal to Anna Square with clear spoken and on-screen scheduled bus answers.",
  },
] as const;

const HOME_ROADS = [
  { id: "road-1", y0: 312.7, angle: -6.32 },
  { id: "road-2", y0: 220, angle: 18.43 },
  { id: "road-3", y0: 684.3, angle: -5.1 },
] as const;

const TAGLINE = "Because catching a bus shouldn’t require a smartphone";

export function HomeScreen({ onStart, isLaunching = false }: HomeScreenProps) {
  const [typedAi, setTypedAi] = useState("AI");
  const [isBusHovered, setIsBusHovered] = useState(false);
  const [activeRoadIndex, setActiveRoadIndex] = useState(0);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setTypedAi("AI");
      return;
    }

    const frames = [
      { text: "", delay: 380 },
      { text: "A", delay: 300 },
      { text: "AI", delay: 1700 },
      { text: "A", delay: 220 },
    ];

    let index = 0;
    let timerId: number | undefined;

    const step = () => {
      const frame = frames[index % frames.length];
      setTypedAi(frame.text);
      index += 1;
      timerId = window.setTimeout(step, frame.delay);
    };

    timerId = window.setTimeout(step, 900);
    return () => {
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  const currentRoad = HOME_ROADS[activeRoadIndex];

  return (
    <main className="relative z-10 w-full overflow-hidden">
      {/* First Viewport: Hero with 3 Crossed Roads & Sequential Interactive Small Bus */}
      <section className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden px-6 py-12">
        {/* Crossed Roads + One-Road-At-A-Time Moving Small Bus */}
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 z-10 h-full w-full"
          aria-label="Crossed roads with moving bus"
        >
          {/* Road 2: Diagonal Top-Left to Bottom-Right */}
          <g>
            <line x1="-120" y1="180" x2="1560" y2="740" stroke="#7c3aed" strokeOpacity="0.34" strokeWidth="54" />
            <line x1="-120" y1="180" x2="1560" y2="740" stroke="#130a29" strokeWidth="46" />
            <line
              x1="-120"
              y1="180"
              x2="1560"
              y2="740"
              stroke="#c4b5fd"
              strokeOpacity="0.35"
              strokeWidth="2.5"
              strokeDasharray="24 22"
            />
          </g>

          {/* Road 3: Lower Cross Road below Start */}
          <g>
            <line x1="-120" y1="695" x2="1560" y2="545" stroke="#7c3aed" strokeOpacity="0.34" strokeWidth="54" />
            <line x1="-120" y1="695" x2="1560" y2="545" stroke="#130a29" strokeWidth="46" />
            <line
              x1="-120"
              y1="695"
              x2="1560"
              y2="545"
              stroke="#c4b5fd"
              strokeOpacity="0.35"
              strokeWidth="2.5"
              strokeDasharray="24 22"
            />
          </g>

          {/* Road 1: Upper Cross Road above 149AI */}
          <g>
            <line x1="-120" y1="326" x2="1560" y2="140" stroke="#8b5cf6" strokeOpacity="0.4" strokeWidth="58" />
            <line x1="-120" y1="326" x2="1560" y2="140" stroke="#170d33" strokeWidth="50" />
            <line
              x1="-120"
              y1="326"
              x2="1560"
              y2="140"
              stroke="#ddd6fe"
              strokeOpacity="0.45"
              strokeWidth="2.5"
              strokeDasharray="26 22"
            />
          </g>

          {/* Small Bus moving along Road 1 -> Road 2 -> Road 3, one at a time */}
          <g
            key={currentRoad.id}
            transform={`translate(0, ${currentRoad.y0}) rotate(${currentRoad.angle})`}
          >
            <g
              className={`home-road-bus-pass ${isBusHovered ? "is-paused" : ""}`}
              onAnimationEnd={() => {
                setIsBusHovered(false);
                setActiveRoadIndex((prev) => (prev + 1) % HOME_ROADS.length);
              }}
            >
              <g
                role="button"
                tabIndex={0}
                aria-label="Interactive route bus — hover to animate"
                onMouseEnter={() => setIsBusHovered(true)}
                onMouseLeave={() => setIsBusHovered(false)}
                onFocus={() => setIsBusHovered(true)}
                onBlur={() => setIsBusHovered(false)}
                onClick={() => setIsBusHovered((prev) => !prev)}
                className={`cursor-pointer outline-none ${isBusHovered ? "home-bus-hovered" : ""}`}
              >
                {/* Generous invisible hover hit box */}
                <rect x="-24" y="-44" width="144" height="64" fill="transparent" />

                {/* Hover visual effects ONLY (no text): exhaust puffs & glowing halo */}
                {isBusHovered && (
                  <g>
                    <ellipse cx="44" cy="-14" rx="58" ry="24" fill="#a78bfa" opacity="0.18" />
                    <circle cx="-8" cy="-8" r="5" fill="#c4b5fd" className="home-exhaust-puff-1" />
                    <circle cx="-16" cy="-12" r="4" fill="#a78bfa" className="home-exhaust-puff-2" />
                  </g>
                )}

                {/* Ground contact shadow */}
                <ellipse cx="44" cy="2" rx="46" ry="3.5" fill="#04020a" opacity="0.65" />

                {/* Headlight Beam */}
                <polygon
                  points="88,-16 150,-26 150,0 88,-8"
                  fill="#fef08a"
                  opacity={isBusHovered ? 0.62 : 0.28}
                />

                {/* Sleek Small Bus Chassis sitting on y=0 */}
                <rect
                  x="0"
                  y="-32"
                  width="88"
                  height="30"
                  rx="7"
                  fill={isBusHovered ? "#7c3aed" : "#5b21b6"}
                  stroke={isBusHovered ? "#fde68a" : "#ddd6fe"}
                  strokeWidth={isBusHovered ? "2.2" : "1.5"}
                />
                {/* Windows */}
                <rect x="8" y="-26" width="15" height="10" rx="2" fill="#e9d5ff" opacity="0.86" />
                <rect x="27" y="-26" width="15" height="10" rx="2" fill="#e9d5ff" opacity="0.86" />
                <rect x="46" y="-26" width="15" height="10" rx="2" fill="#e9d5ff" opacity="0.86" />
                <rect x="65" y="-27" width="17" height="13" rx="2.5" fill="#fef3c7" opacity="0.92" />
                {/* Accent Stripe */}
                <rect x="5" y="-11" width="78" height="3" fill={isBusHovered ? "#fde68a" : "#a78bfa"} />
                {/* Headlight */}
                <circle cx="87" cy="-11" r="2.8" fill="#fef08a" />
                {/* Wheels */}
                <circle cx="20" cy="-1" r="6" fill="#090514" stroke="#e2e8f0" strokeWidth="2" />
                <circle cx="68" cy="-1" r="6" fill="#090514" stroke="#e2e8f0" strokeWidth="2" />
              </g>
            </g>
          </g>
        </svg>

        {/* Center Hero Content */}
        <div className="pointer-events-none relative z-20 flex max-w-xl flex-col items-center text-center">
          {/* App Name in Anchor Jack font + retro computer typed loop on "AI" */}
          <h1
            aria-label="149AI"
            className="font-app-name inline-flex items-baseline justify-center text-6xl tracking-wider text-[#f8f5ff] drop-shadow-[0_0_26px_rgba(167,139,250,0.55)] sm:text-8xl"
          >
            <span>149</span>
            <span className="inline-flex min-w-[2.1ch] items-baseline text-left text-[#c4b5fd]">
              <span>{typedAi}</span>
              <span
                aria-hidden="true"
                className="retro-cursor-blink ml-0.5 inline-block text-[#a78bfa]"
              >
                _
              </span>
            </span>
          </h1>

          {/* Moving Italic Tagline */}
          <div
            aria-label={TAGLINE}
            className="mt-4 w-full max-w-xs overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)] sm:max-w-md"
          >
            <div className="tagline-marquee-track text-xl italic tracking-wide text-[#e9d5ff] sm:text-2xl">
              <span className="pr-12">{TAGLINE}</span>
              <span aria-hidden="true" className="pr-12">
                {TAGLINE}
              </span>
            </div>
          </div>

          {/* Small Start Button */}
          <button
            type="button"
            disabled={isLaunching}
            onClick={onStart}
            className="pointer-events-auto mt-6 inline-flex min-h-[38px] items-center justify-center rounded-full border border-[#c4b5fd]/40 bg-[#6d28d9]/80 px-5 py-1 text-lg tracking-wider text-[#f8f5ff] shadow-[0_8px_22px_rgba(109,40,217,0.45)] backdrop-blur-md transition duration-200 hover:bg-[#7c3aed]/90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f8f5ff] active:scale-[0.97] disabled:opacity-60"
          >
            Start
          </button>
        </div>

        {/* Scroll cue to About section */}
        <a
          href="#about"
          className="relative z-20 mt-14 inline-flex items-center gap-1.5 rounded-full border border-[#c4b5fd]/25 bg-[#1b1033]/75 px-4 py-1 text-base text-[#c4b5fd] transition hover:border-[#a78bfa]/60 hover:text-[#f8f5ff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f8f5ff] sm:absolute sm:bottom-6 sm:mt-0"
        >
          <span>About</span>
          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </section>

      {/* Scroll-down About Section in Calm Beige Card Layout (no icons) */}
      <section
        id="about"
        aria-labelledby="about-heading"
        className="relative z-20 mx-auto w-full max-w-5xl px-6 pb-20 pt-8"
      >
        <div className="mb-8 text-center">
          <h2
            id="about-heading"
            className="text-3xl tracking-wider text-[#f8f5ff] sm:text-4xl"
          >
            About{" "}
            <span className="font-app-name text-2xl text-[#c4b5fd] sm:text-3xl">
              149AI
            </span>
          </h2>
          <p className="mt-2 text-lg text-[#b8add9] sm:text-xl">
            Voice-first bus guidance for everyday commuters in Chennai.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {ABOUT_CARDS.map((card) => (
            <article
              key={card.id}
              className="flex flex-col gap-3 rounded-3xl border border-[#fff8ee]/75 bg-gradient-to-br from-[#f6efe2] to-[#e9dbc3] p-6 shadow-[0_18px_40px_rgba(6,3,18,0.45)]"
            >
              <h3 className="text-2xl leading-tight text-[#1c1033]">
                {card.title}
              </h3>
              <p className="text-lg leading-snug text-[#422a6d]">
                {card.description}
              </p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
