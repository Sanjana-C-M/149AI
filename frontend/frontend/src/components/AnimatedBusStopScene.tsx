import { Mic } from "lucide-react";

interface AnimatedBusStopSceneProps {
  onTouchKiosk: () => void;
}

export function AnimatedBusStopScene({
  onTouchKiosk,
}: AnimatedBusStopSceneProps) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-b from-[#0b0618] via-[#1a0f33] to-[#120b24]">
      {/* Animated Sky Backdrop + Drifting Clouds + Streetlights */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#090514" />
            <stop offset="52%" stopColor="#1e113d" />
            <stop offset="100%" stopColor="#2e1856" />
          </linearGradient>
          <linearGradient id="shelterRoof" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#3b2667" />
            <stop offset="50%" stopColor="#6d48b8" />
            <stop offset="100%" stopColor="#3b2667" />
          </linearGradient>
          <linearGradient id="glassPane" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c4b5fd" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#4c1d95" stopOpacity="0.14" />
          </linearGradient>
          <radialGradient id="lampGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fde68a" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="shelterLight" cx="50%" cy="0%" r="80%">
            <stop offset="0%" stopColor="#e9d5ff" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Night/Dusk Sky */}
        <rect width="1440" height="900" fill="url(#skyGrad)" />

        {/* Subtle ambient stars */}
        <circle cx="180" cy="110" r="2" fill="#f3e8ff" opacity="0.65" />
        <circle cx="340" cy="70" r="1.5" fill="#c4b5fd" opacity="0.55" />
        <circle cx="560" cy="135" r="2" fill="#f3e8ff" opacity="0.5" />
        <circle cx="880" cy="90" r="1.8" fill="#ddd6fe" opacity="0.65" />
        <circle cx="1140" cy="120" r="2.2" fill="#f3e8ff" opacity="0.6" />
        <circle cx="1310" cy="75" r="1.5" fill="#c4b5fd" opacity="0.5" />

        {/* Soft Drifting Clouds */}
        <g className="scene-cloud-drift" opacity="0.22">
          <ellipse cx="300" cy="175" rx="140" ry="30" fill="#a78bfa" />
          <ellipse cx="380" cy="165" rx="95" ry="26" fill="#c4b5fd" />
          <ellipse cx="1050" cy="155" rx="165" ry="32" fill="#a78bfa" />
          <ellipse cx="1140" cy="145" rx="100" ry="25" fill="#c4b5fd" />
        </g>

        {/* Distant Chennai City Skyline */}
        <g fill="#120a24" opacity="0.88">
          <rect x="0" y="420" width="110" height="240" />
          <rect x="120" y="370" width="90" height="290" />
          <rect x="225" y="445" width="120" height="215" />
          <rect x="1085" y="400" width="105" height="260" />
          <rect x="1205" y="355" width="110" height="305" />
          <rect x="1325" y="430" width="115" height="230" />
        </g>

        {/* Swaying Left & Right Roadside Trees */}
        <g className="scene-tree-sway">
          <rect x="148" y="470" width="16" height="195" fill="#23123d" />
          <circle cx="156" cy="435" r="68" fill="#1e2a4a" opacity="0.92" />
          <circle cx="118" cy="455" r="46" fill="#29355c" opacity="0.88" />
          <circle cx="195" cy="460" r="48" fill="#263257" opacity="0.88" />
        </g>
        <g className="scene-tree-sway">
          <rect x="1256" y="465" width="18" height="200" fill="#23123d" />
          <circle cx="1265" cy="425" r="74" fill="#1e2a4a" opacity="0.92" />
          <circle cx="1220" cy="450" r="50" fill="#29355c" opacity="0.88" />
          <circle cx="1310" cy="452" r="50" fill="#263257" opacity="0.88" />
        </g>

        {/* Street Lamps */}
        <g>
          <rect x="276" y="340" width="8" height="325" fill="#4c3575" />
          <path d="M280 344 Q312 330 330 348" stroke="#6d48b8" strokeWidth="6" fill="none" />
          <circle cx="330" cy="354" r="54" fill="url(#lampGlow)" />
          <circle cx="330" cy="350" r="7" fill="#fef08a" />

          <rect x="1152" y="340" width="8" height="325" fill="#4c3575" />
          <path d="M1156 344 Q1124 330 1106 348" stroke="#6d48b8" strokeWidth="6" fill="none" />
          <circle cx="1106" cy="354" r="54" fill="url(#lampGlow)" />
          <circle cx="1106" cy="350" r="7" fill="#fef08a" />
        </g>

        {/* Sidewalk & Asphalt Road */}
        <rect x="0" y="645" width="1440" height="55" fill="#241545" />
        <rect x="0" y="698" width="1440" height="202" fill="#0d081a" />
        <line x1="0" y1="698" x2="1440" y2="698" stroke="#7c3aed" strokeOpacity="0.45" strokeWidth="3" />
        <line
          x1="0"
          y1="795"
          x2="1440"
          y2="795"
          stroke="#c4b5fd"
          strokeOpacity="0.28"
          strokeWidth="4"
          strokeDasharray="48 36"
        />

        {/* FRONT-VIEW BUS STOP SHELTER (centered) */}
        <g>
          {/* Shelter Concrete Base */}
          <rect x="360" y="635" width="720" height="22" rx="4" fill="#311f57" stroke="#c4b5fd" strokeOpacity="0.25" />

          {/* Shelter Roof Canopy (front view) */}
          <path
            d="M335 280 L1105 280 L1085 320 L355 320 Z"
            fill="url(#shelterRoof)"
            stroke="#e9d5ff"
            strokeOpacity="0.45"
            strokeWidth="2"
          />
          {/* Illuminated roof LED strip */}
          <rect x="390" y="316" width="660" height="6" rx="3" fill="#f3e8ff" opacity="0.85" />
          {/* Soft overhead shelter light wash */}
          <polygon points="390,322 1050,322 1030,635 410,635" fill="url(#shelterLight)" />

          {/* Front-view Glass Back Panels (Left, Center, Right bays) */}
          <rect x="392" y="324" width="206" height="310" fill="url(#glassPane)" stroke="#c4b5fd" strokeOpacity="0.28" strokeWidth="2" />
          <rect x="614" y="324" width="212" height="310" fill="url(#glassPane)" stroke="#c4b5fd" strokeOpacity="0.28" strokeWidth="2" />
          <rect x="842" y="324" width="206" height="310" fill="url(#glassPane)" stroke="#c4b5fd" strokeOpacity="0.28" strokeWidth="2" />

          {/* Vertical Stainless / Purple-Anodized Support Pillars */}
          <rect x="376" y="318" width="18" height="320" rx="4" fill="#5b3e96" stroke="#ddd6fe" strokeOpacity="0.4" />
          <rect x="598" y="318" width="16" height="320" rx="3" fill="#5b3e96" stroke="#ddd6fe" strokeOpacity="0.4" />
          <rect x="826" y="318" width="16" height="320" rx="3" fill="#5b3e96" stroke="#ddd6fe" strokeOpacity="0.4" />
          <rect x="1046" y="318" width="18" height="320" rx="4" fill="#5b3e96" stroke="#ddd6fe" strokeOpacity="0.4" />

          {/* Bus Stop Signboard Header */}
          <rect x="560" y="254" width="320" height="30" rx="8" fill="#1e103b" stroke="#c4b5fd" strokeOpacity="0.5" strokeWidth="2" />
          <text
            x="720"
            y="275"
            textAnchor="middle"
            fill="#f8f5ff"
            fontFamily="'VT323', monospace"
            fontSize="22"
            fontWeight="400"
            letterSpacing="2"
          >
            BUS SHELTER
          </text>

          {/* Passenger Bench (Left & Center Bays) */}
          <rect x="420" y="538" width="380" height="14" rx="5" fill="#7c5cc4" stroke="#e9d5ff" strokeOpacity="0.45" />
          <rect x="452" y="552" width="12" height="83" fill="#4c3575" />
          <rect x="600" y="552" width="12" height="83" fill="#4c3575" />
          <rect x="752" y="552" width="12" height="83" fill="#4c3575" />

          {/* Kiosk Mounting Frame in the Right-Middle Corner of the Bus Stop */}
          <rect
            x="890"
            y="412"
            width="112"
            height="148"
            rx="16"
            fill="#140b29"
            stroke="#c4b5fd"
            strokeOpacity="0.4"
            strokeWidth="2"
          />
        </g>

        {/* Animated Passing Route 40H Bus moving ON THE ROAD (foreground lane y=698..795) */}
        <g transform="translate(0, 686)">
          <g className="scene-bus-pass">
            {/* Road contact shadow */}
            <ellipse cx="120" cy="98" rx="116" ry="7" fill="#04020a" opacity="0.72" />
            {/* Bus body */}
            <rect x="0" y="0" width="246" height="84" rx="14" fill="#43287c" stroke="#c4b5fd" strokeOpacity="0.6" strokeWidth="2" />
            <rect x="16" y="16" width="44" height="28" rx="4" fill="#c4b5fd" opacity="0.72" />
            <rect x="70" y="16" width="44" height="28" rx="4" fill="#c4b5fd" opacity="0.72" />
            <rect x="124" y="16" width="44" height="28" rx="4" fill="#c4b5fd" opacity="0.72" />
            <rect x="182" y="14" width="48" height="34" rx="5" fill="#ede9fe" opacity="0.82" />
            {/* 40H Headsign badge */}
            <rect x="186" y="4" width="38" height="11" rx="3" fill="#1e103b" />
            <text x="205" y="12.5" textAnchor="middle" fill="#fde68a" fontSize="8" fontWeight="700">
              40H
            </text>
            {/* Accent stripe */}
            <rect x="10" y="54" width="226" height="7" fill="#8b5cf6" opacity="0.9" />
            {/* Wheels resting on asphalt */}
            <circle cx="52" cy="84" r="15" fill="#090514" stroke="#cbd5e1" strokeWidth="4" />
            <circle cx="52" cy="84" r="5" fill="#94a3b8" />
            <circle cx="192" cy="84" r="15" fill="#090514" stroke="#cbd5e1" strokeWidth="4" />
            <circle cx="192" cy="84" r="5" fill="#94a3b8" />
            {/* Headlight & beam along road */}
            <circle cx="244" cy="68" r="4" fill="#fef08a" />
            <polygon points="246,62 340,44 340,90 246,74" fill="#fef08a" opacity="0.28" />
          </g>
        </g>
      </svg>

      {/* Interactive Glowing Kiosk Button placed in the right-middle corner of the bus stop */}
      <div className="absolute left-[65.7%] top-[54%] z-20 -translate-x-1/2 -translate-y-1/2">
        <div className="group relative flex flex-col items-center">
          <button
            type="button"
            onClick={onTouchKiosk}
            aria-label="Press for bus info"
            className="kiosk-red-glow flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-full border-2 border-[#fecaca]/85 bg-gradient-to-b from-[#ef4444] to-[#b91c1c] text-[#fff5f5] transition duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f8f5ff] active:scale-95"
          >
            <Mic className="h-6 w-6" aria-hidden="true" />
            <span className="font-app-name text-[10px] tracking-wide">149AI</span>
          </button>

          <span className="pointer-events-none mt-2.5 whitespace-nowrap rounded-full border border-[#c4b5fd]/30 bg-[#090514]/85 px-3 py-0.5 text-sm text-[#f8f5ff] opacity-90 shadow-lg transition group-hover:opacity-100">
            Touch Kiosk
          </span>
        </div>
      </div>

      {/* Scene label */}
      <div className="fixed bottom-4 left-4 z-20 sm:bottom-6 sm:left-6">
        <span className="glass-panel inline-flex items-center rounded-full px-4 py-1.5 text-base text-[#f8f5ff]">
          Demo kiosk (simulation)
        </span>
      </div>
    </div>
  );
}
