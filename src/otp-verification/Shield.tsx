import { useId } from 'react'
import { darken, lighten } from './lib/color'

/**
 * Glossy, "inflated" 3D shield (Apple-style icon rendering, pure SVG).
 * Three colour skins are stacked (idle / success / failure) and cross-faded by GSAP;
 * glyphs (lock, check, cross) are separate parts so they can be drawn and swapped.
 * GSAP addresses every part through data-part attributes.
 */
const SHIELD =
  'M60 7C71 14.5 86.5 19.6 103.6 20.6C107.2 20.8 110 23.8 110 27.4V58.5C110 88.6 91.5 110.7 63.4 122.6C61.2 123.5 58.8 123.5 56.6 122.6C28.5 110.7 10 88.6 10 58.5V27.4C10 23.8 12.8 20.8 16.4 20.6C33.5 19.6 49 14.5 60 7Z'

interface SkinProps {
  id: string
  part: string
  base: string
  initial: number
}

function Skin({ id, part, base, initial }: SkinProps) {
  const top = lighten(base, 0.42)
  const mid = base
  const low = darken(base, 0.28)
  return (
    <g data-part={part} style={{ opacity: initial }}>
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="0.55" stopColor={mid} />
          <stop offset="1" stopColor={low} />
        </linearGradient>
        <radialGradient id={`${id}-vol`} cx="0.72" cy="0.78" r="0.75">
          <stop offset="0" stopColor={darken(base, 0.35)} stopOpacity="0.55" />
          <stop offset="1" stopColor={darken(base, 0.35)} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-bounce`} cx="0.5" cy="1.02" r="0.5">
          <stop offset="0" stopColor={lighten(base, 0.55)} stopOpacity="0.75" />
          <stop offset="1" stopColor={lighten(base, 0.55)} stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={SHIELD} fill={`url(#${id}-body)`} />
      <path d={SHIELD} fill={`url(#${id}-vol)`} />
      <path d={SHIELD} fill={`url(#${id}-bounce)`} />
    </g>
  )
}

export function Shield({ accent, size = 96 }: { accent: string; size?: number }) {
  const uid = useId().replace(/[:«»]/g, '')
  return (
    <svg
      data-part="shield-svg"
      width={size}
      height={(size * 132) / 120}
      viewBox="0 0 120 132"
      style={{ overflow: 'visible', display: 'block' }}
      aria-hidden
    >
      <defs>
        <clipPath id={`${uid}-clip`}>
          <path d={SHIELD} />
        </clipPath>
        <linearGradient id={`${uid}-gloss`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="0.35" stopColor="#fff" stopOpacity="0.15" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id={`${uid}-sheen`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <filter id={`${uid}-glyph`} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="2.2" stdDeviation="1.6" floodColor="#000" floodOpacity="0.22" />
        </filter>
      </defs>

      <Skin id={`${uid}-idle`} part="skin-idle" base={accent} initial={1} />
      <Skin id={`${uid}-ok`} part="skin-ok" base="#22C55E" initial={0} />
      <Skin id={`${uid}-err`} part="skin-err" base="#EF4444" initial={0} />

      <g clipPath={`url(#${uid}-clip)`}>
        {/* soft top gloss, like a moulded plastic icon */}
        <ellipse cx="50" cy="30" rx="46" ry="26" fill={`url(#${uid}-gloss)`} opacity="0.55" />
        {/* the "verifying" light sweep */}
        <g transform="rotate(18 60 66)">
          <rect data-part="sheen" x="-60" y="-30" width="46" height="200" fill={`url(#${uid}-sheen)`} opacity="0" />
        </g>
      </g>
      {/* rim light */}
      <path d={SHIELD} fill="none" stroke={`url(#${uid}-rim)`} strokeWidth="1.6" />

      <g filter={`url(#${uid}-glyph)`}>
        {/* lock */}
        <g data-part="glyph-lock" style={{ transformOrigin: '60px 66px' }}>
          <path
            d="M48.5 62V55.5C48.5 49.2 53.6 44 60 44C66.4 44 71.5 49.2 71.5 55.5V62"
            fill="none"
            stroke="#fff"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <rect x="42" y="59" width="36" height="28" rx="8" fill="#fff" />
          <circle data-part="keyhole" cx="60" cy="71" r="3.6" fill={darken(accent, 0.1)} />
          <rect x="58.4" y="71" width="3.2" height="7" rx="1.6" fill={darken(accent, 0.1)} />
        </g>
        {/* check — drawn with stroke-dashoffset on a pathLength of 1 */}
        <path
          data-part="glyph-check"
          d="M41.5 67.5L54.5 80L79.5 52.5"
          pathLength={1}
          fill="none"
          stroke="#fff"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="1 1"
          strokeDashoffset="1"
        />
        {/* cross */}
        <g data-part="glyph-cross">
          <path
            data-part="cross-a"
            d="M47 53L73 79"
            pathLength={1}
            fill="none"
            stroke="#fff"
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray="1 1"
            strokeDashoffset="1"
          />
          <path
            data-part="cross-b"
            d="M73 53L47 79"
            pathLength={1}
            fill="none"
            stroke="#fff"
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray="1 1"
            strokeDashoffset="1"
          />
        </g>
      </g>
    </svg>
  )
}
