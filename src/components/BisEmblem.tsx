import { motion, useReducedMotion } from 'motion/react';

export function BisEmblem() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="relative flex items-center justify-center w-full py-6 lg:py-0">
      <motion.div
        initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: -220 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-[430px] aspect-square flex items-center justify-center"
      >
        {/* Subtle architectural grid lines */}
        <svg
          viewBox="0 0 420 420"
          className="w-full h-full text-white"
          role="img"
          aria-label="Official monochrome architectural emblem of the Bureau of Indian Standards and ISI Standard Mark"
        >
          {/* Outer hairline architectural rings */}
          <circle
            cx="210"
            cy="210"
            r="196"
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1"
          />
          <circle
            cx="210"
            cy="210"
            r="172"
            fill="none"
            stroke="rgba(255,255,255,0.09)"
            strokeWidth="1"
            strokeDasharray="3 6"
          />
          <circle
            cx="210"
            cy="210"
            r="142"
            fill="#0F0F0F"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.25"
          />

          {/* Crosshair precision registration marks */}
          <line x1="210" y1="6" x2="210" y2="28" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
          <line x1="210" y1="392" x2="210" y2="414" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
          <line x1="6" y1="210" x2="28" y2="210" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
          <line x1="392" y1="210" x2="414" y2="210" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />

          {/* Circular institutional arc text */}
          <defs>
            <path id="bisTopArc" d="M 55,210 A 155,155 0 1,1 365,210" />
            <path id="bisBottomArc" d="M 365,215 A 155,155 0 1,1 55,215" />
          </defs>
          <text
            fill="rgba(255,255,255,0.78)"
            fontSize="11.5"
            fontWeight="600"
            letterSpacing="3.8"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            <textPath href="#bisTopArc" startOffset="50%" textAnchor="middle">
              BUREAU OF INDIAN STANDARDS
            </textPath>
          </text>
          <text
            fill="rgba(255,255,255,0.48)"
            fontSize="10"
            fontWeight="500"
            letterSpacing="3.2"
            fontFamily="JetBrains Mono, monospace"
          >
            <textPath href="#bisBottomArc" startOffset="50%" textAnchor="middle">
              MANAK BHAWAN · STANDARD MARK
            </textPath>
          </text>

          {/* Official ISI Geometric Standard Mark inside rectangular seal */}
          <g transform="translate(132, 146)">
            {/* Outer ISI rectangle frame */}
            <rect
              x="0"
              y="0"
              width="156"
              height="120"
              rx="6"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="4.5"
            />
            {/* Top 'I' bar */}
            <rect x="20" y="18" width="116" height="12" fill="#FFFFFF" />
            {/* Center 'S' interlocking geometric curve */}
            <path
              d="M 122 40 H 46 C 32 40 24 47 24 57 C 24 67 32 73 46 73 H 110 C 124 73 132 79 132 89 C 132 99 124 105 110 105 H 34"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="12"
              strokeLinecap="square"
            />
            {/* Vertical pillars completing ISI mark geometry */}
            <rect x="72" y="18" width="12" height="22" fill="#FFFFFF" />
            <rect x="72" y="96" width="12" height="14" fill="#FFFFFF" />
          </g>

          {/* Subtle IS / CRS architectural callouts */}
          <text
            x="210"
            y="296"
            textAnchor="middle"
            fill="rgba(255,255,255,0.65)"
            fontSize="10.5"
            fontWeight="500"
            letterSpacing="2.4"
            fontFamily="JetBrains Mono, monospace"
          >
            IS / IEC CONFORMITY
          </text>
        </svg>
      </motion.div>
    </div>
  );
}
