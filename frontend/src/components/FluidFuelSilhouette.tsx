import { useId } from 'react'

export interface FluidFuelSilhouetteProps {
  pct: number
}

export function FluidFuelSilhouette({ pct }: FluidFuelSilhouetteProps) {
  const id = useId()
  const height = Math.max(0, Math.min(100, pct))
  const surface = 203 - height * 1.76

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[220px]">
      <svg viewBox="0 0 230 230" className="size-full" aria-hidden="true">
        <defs>
          <clipPath id={`${id}-clip`}>
            <circle cx="115" cy="115" r="86" />
          </clipPath>
          <linearGradient id={`${id}-rim`} x1="0" x2="1" y1="0" y2="1" gradientUnits="objectBoundingBox">
            <stop stopColor="#daff76" />
            <stop offset=".42" stopColor="#a6ef49" />
            <stop offset="1" stopColor="#22b78f" />
          </linearGradient>
          <linearGradient id={`${id}-liquid`} x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox">
            <stop stopColor="#718d22" />
            <stop offset=".46" stopColor="#296a43" />
            <stop offset="1" stopColor="#123748" />
          </linearGradient>
          <radialGradient id={`${id}-glass`}>
            <stop stopColor="#1a2519" />
            <stop offset="1" stopColor="#111513" />
          </radialGradient>
          <pattern id={`${id}-grid`} width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M10 0H0V10" fill="none" stroke="#e5ffbc" strokeOpacity=".09" strokeWidth=".7" />
          </pattern>
        </defs>
        <circle cx="115" cy="115" r="108" fill="none" stroke="#414735" strokeDasharray="1 5" />
        <circle cx="115" cy="115" r="97" fill="none" stroke="#303630" strokeWidth="5" />
        <circle cx="115" cy="115" r="86" fill={`url(#${id}-glass)`} stroke="#394139" />
        <g clipPath={`url(#${id}-clip)`}>
          <rect x="27" y="27" width="176" height="176" fill={`url(#${id}-grid)`} />
          {height > 0 && (
            <g className="transition-transform duration-500" style={{ transform: `translateY(${surface}px)` }}>
              <path d="M18 4 C49 -21 78 -10 106 0 S167 19 214 -2 V230 H18Z" fill="#c0e755" fillOpacity=".2" />
              <path
                d="M17 13 C53 0 75 19 113 11 S171 -5 214 9 V230 H17Z"
                fill={`url(#${id}-liquid)`}
                stroke="#a3c945"
                strokeOpacity=".65"
              />
              <path
                d="M15 49 C54 32 85 61 124 45 S185 29 215 44 V230 H15Z"
                fill="#24b889"
                fillOpacity=".22"
                stroke="#5ee6a6"
                strokeOpacity=".22"
              />
              <path
                d="M10 81 C60 69 80 88 128 82 S183 60 219 79 V230 H10Z"
                fill="#387ac2"
                fillOpacity=".32"
                stroke="#62a4ff"
                strokeOpacity=".22"
              />
              <circle cx="61" cy="60" r="2" fill="#9fea9c" opacity=".55" />
              <circle cx="171" cy="46" r="2" fill="#9fea9c" opacity=".6" />
              <circle cx="151" cy="86" r="1.5" fill="#8fcbff" opacity=".65" />
              <circle cx="79" cy="98" r="1.5" fill="#8fcbff" opacity=".65" />
            </g>
          )}
        </g>
        <circle
          cx="115"
          cy="115"
          r="97"
          pathLength="100"
          fill="none"
          stroke={`url(#${id}-rim)`}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${height} 100`}
          transform="rotate(-90 115 115)"
          className="transition-all duration-500"
          style={{ filter: 'drop-shadow(0 0 5px #a9ee5270)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pt-2 text-center [text-shadow:0_2px_12px_#0a0a0c]">
        <div className="text-[48px] leading-none font-extrabold tracking-[-.08em]">
          {pct}
          <span className="ml-0.5 align-[5px] text-[25px] tracking-[-.05em]">%</span>
        </div>
        <div className="mt-1.5 text-xs font-bold tracking-[.19em] text-[#e2ffb8]">FUELED</div>
      </div>
    </div>
  )
}
