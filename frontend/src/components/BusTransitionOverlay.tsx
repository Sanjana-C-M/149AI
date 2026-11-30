export function BusTransitionOverlay() {
  return (
    <div
      role="presentation"
      data-testid="bus-launch-overlay"
      className="bus-overlay-backdrop pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#090514]/50 backdrop-blur-[3px]"
    >
      {/* Subtle depth tunnel haze */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(254,240,138,0.18)_0%,rgba(124,58,237,0.2)_35%,transparent_70%)]"
      />

      {/* Realistic shaded front-view city coach approaching smoothly out of the screen */}
      <div className="bus-pop-out-screen relative flex items-center justify-center">
        <svg
          viewBox="0 0 320 270"
          className="h-72 w-80 drop-shadow-[0_28px_52px_rgba(0,0,0,0.68)] sm:h-88 sm:w-96"
          aria-hidden="true"
        >
          <defs>
            {/* Realistic coach metallic shell gradients */}
            <linearGradient id="coachRoofGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6b51a3" />
              <stop offset="55%" stopColor="#432874" />
              <stop offset="100%" stopColor="#261447" />
            </linearGradient>
            <linearGradient id="coachBodyGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1f113a" />
              <stop offset="14%" stopColor="#3c226d" />
              <stop offset="50%" stopColor="#52318e" />
              <stop offset="86%" stopColor="#3c226d" />
              <stop offset="100%" stopColor="#1f113a" />
            </linearGradient>
            <linearGradient id="coachLowerFascia" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#372262" />
              <stop offset="50%" stopColor="#211240" />
              <stop offset="100%" stopColor="#130926" />
            </linearGradient>
            {/* Tinted laminated windshield with sky reflection */}
            <linearGradient id="windshieldGlass" x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0%" stopColor="#312e59" stopOpacity="0.96" />
              <stop offset="38%" stopColor="#1a1736" stopOpacity="0.98" />
              <stop offset="75%" stopColor="#0e0c21" stopOpacity="1" />
              <stop offset="100%" stopColor="#1e1b3a" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="glassGlare" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f5f3ff" stopOpacity="0.28" />
              <stop offset="60%" stopColor="#c4b5fd" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="chromeBar" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#64748b" />
              <stop offset="30%" stopColor="#e2e8f0" />
              <stop offset="50%" stopColor="#ffffff" />
              <stop offset="70%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#64748b" />
            </linearGradient>
            <radialGradient id="projectorBeam" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="28%" stopColor="#fef9c3" stopOpacity="0.9" />
              <stop offset="60%" stopColor="#fde047" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="roadGroundShadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#030108" stopOpacity="0.88" />
              <stop offset="75%" stopColor="#030108" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#030108" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Ground Contact Shadow */}
          <ellipse cx="160" cy="244" rx="124" ry="18" fill="url(#roadGroundShadow)" />

          {/* Heavy-Duty Rubber Tires (recessed slightly inward like real front axle) */}
          <g>
            <rect x="64" y="206" width="32" height="36" rx="7" fill="#0b0b10" stroke="#1e293b" strokeWidth="1.5" />
            <line x1="70" y1="212" x2="70" y2="238" stroke="#1e293b" strokeWidth="1.5" />
            <line x1="78" y1="212" x2="78" y2="238" stroke="#1e293b" strokeWidth="1.5" />
            <line x1="86" y1="212" x2="86" y2="238" stroke="#1e293b" strokeWidth="1.5" />

            <rect x="224" y="206" width="32" height="36" rx="7" fill="#0b0b10" stroke="#1e293b" strokeWidth="1.5" />
            <line x1="234" y1="212" x2="234" y2="238" stroke="#1e293b" strokeWidth="1.5" />
            <line x1="242" y1="212" x2="242" y2="238" stroke="#1e293b" strokeWidth="1.5" />
            <line x1="250" y1="212" x2="250" y2="238" stroke="#1e293b" strokeWidth="1.5" />
          </g>

          {/* Realistic Extended Side Mirrors with Tubular Arms */}
          <g>
            <path d="M58 84 Q34 80 30 98" fill="none" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
            <path d="M58 120 Q36 122 32 114" fill="none" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
            <rect x="20" y="92" width="16" height="44" rx="5" fill="#1e1b2e" stroke="#475569" strokeWidth="1.5" />
            <rect x="23" y="96" width="10" height="36" rx="3" fill="#0f172a" />

            <path d="M262 84 Q286 80 290 98" fill="none" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
            <path d="M262 120 Q284 122 288 114" fill="none" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
            <rect x="284" y="92" width="16" height="44" rx="5" fill="#1e1b2e" stroke="#475569" strokeWidth="1.5" />
            <rect x="287" y="96" width="10" height="36" rx="3" fill="#0f172a" />
          </g>

          {/* Roof AC Pod & Clearance Marker Lights */}
          <path d="M96 18 Q160 10 224 18 L216 28 L104 28 Z" fill="#2e1b52" stroke="#4c1d95" strokeWidth="1" />
          <circle cx="88" cy="31" r="2.2" fill="#f59e0b" />
          <circle cx="232" cy="31" r="2.2" fill="#f59e0b" />

          {/* Main Sculpted Bus Front Shell */}
          <path
            d="M72 26 Q160 18 248 26 Q262 28 264 48 L266 198 Q266 216 248 218 L72 218 Q54 216 54 198 L56 48 Q58 28 72 26 Z"
            fill="url(#coachBodyGrad)"
            stroke="#9f7aea"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />

          {/* Curved Roof Crown */}
          <path
            d="M70 28 Q160 20 250 28 L254 58 Q160 54 66 58 Z"
            fill="url(#coachRoofGrad)"
          />

          {/* Recessed Visor Strip (no text) */}
          <rect x="96" y="34" width="128" height="20" rx="4" fill="#07050f" stroke="#334155" strokeWidth="1.2" />
          <rect x="104" y="40" width="112" height="8" rx="2" fill="#1e1b4b" opacity="0.7" />

          {/* Deep Recessed Panoramic Windshield with Gasket */}
          <path
            d="M66 60 Q160 56 254 60 L256 144 Q160 148 64 144 Z"
            fill="#07060d"
          />
          <path
            d="M70 63 Q160 59 250 63 L252 140 Q160 144 68 140 Z"
            fill="url(#windshieldGlass)"
          />
          {/* Subtle Driver & Cabin Interior Silhouette behind Glass */}
          <rect x="84" y="108" width="152" height="30" rx="4" fill="#05040a" opacity="0.7" />
          <circle cx="204" cy="100" r="10" fill="#1e1b33" opacity="0.75" />
          <path d="M188 136 Q204 112 220 136 Z" fill="#1e1b33" opacity="0.75" />
          {/* Diagonal Windshield Reflection Sheen */}
          <polygon points="82,63 136,62 96,140 69,140" fill="url(#glassGlare)" />
          <polygon points="154,62 178,62 142,141 122,141" fill="url(#glassGlare)" opacity="0.55" />
          {/* Center Split & Realistic Twin Wiper Arms */}
          <line x1="160" y1="62" x2="160" y2="142" stroke="#0f172a" strokeWidth="2.2" />
          <line x1="110" y1="142" x2="144" y2="112" stroke="#1e293b" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="210" y1="142" x2="176" y2="112" stroke="#1e293b" strokeWidth="2.8" strokeLinecap="round" />

          {/* Lower Front Fascia + Metallic Trim */}
          <path
            d="M56 148 Q160 152 264 148 L265 206 Q264 218 248 219 L72 219 Q56 218 55 206 Z"
            fill="url(#coachLowerFascia)"
          />
          <rect x="78" y="154" width="164" height="3.5" rx="1.5" fill="url(#chromeBar)" opacity="0.88" />

          {/* Multi-Slatted Radiator Intake Grille */}
          <rect x="112" y="166" width="96" height="26" rx="5" fill="#080512" stroke="#475569" strokeWidth="1" />
          <line x1="118" y1="173" x2="202" y2="173" stroke="#334155" strokeWidth="2" />
          <line x1="118" y1="179" x2="202" y2="179" stroke="#334155" strokeWidth="2" />
          <line x1="118" y1="185" x2="202" y2="185" stroke="#334155" strokeWidth="2" />

          {/* Twin Recessed Projector Headlight Clusters + Warm Volumetric Halos */}
          <g>
            {/* Left cluster */}
            <path d="M64 166 L102 170 L98 188 L64 186 Z" fill="#090714" stroke="#64748b" strokeWidth="1" />
            <circle cx="80" cy="177" r="32" fill="url(#projectorBeam)" />
            <circle cx="76" cy="177" r="6.5" fill="#ffffff" />
            <circle cx="90" cy="178" r="4.5" fill="#fef08a" />
            {/* Right cluster */}
            <path d="M256 166 L218 170 L222 188 L256 186 Z" fill="#090714" stroke="#64748b" strokeWidth="1" />
            <circle cx="240" cy="177" r="32" fill="url(#projectorBeam)" />
            <circle cx="244" cy="177" r="6.5" fill="#ffffff" />
            <circle cx="230" cy="178" r="4.5" fill="#fef08a" />
          </g>

          {/* Heavy Front Bumper + Blank Trim Plate + Fog Lamps (no text) */}
          <rect x="52" y="196" width="216" height="22" rx="7" fill="#130c24" stroke="#475569" strokeOpacity="0.65" strokeWidth="1.2" />
          <circle cx="74" cy="207" r="4" fill="#fef08a" opacity="0.8" />
          <circle cx="246" cy="207" r="4" fill="#fef08a" opacity="0.8" />
          <rect x="132" y="201" width="56" height="12" rx="2" fill="#334155" stroke="#64748b" strokeWidth="0.8" />
        </svg>
      </div>
    </div>
  );
}
