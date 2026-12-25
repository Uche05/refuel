import { useId } from 'react'

export interface SparklineProps {
  values: number[]
  tone: string
  label: string
  zone?: boolean
}

export function Sparkline({ values, tone, label, zone = false }: SparklineProps) {
  const id = useId()
  const min = Math.min(...values) - 0.3
  const max = Math.max(...values) + 0.3
  const points = values.map((v, i) => [
    6 + (i * 288) / (values.length - 1),
    58 - ((v - min) / (max - min)) * 50,
  ])
  const line = points.map(([x, y]) => `${x},${y}`).join(' ')
  const end = points[points.length - 1]

  return (
    <svg
      viewBox="0 0 300 64"
      preserveAspectRatio="none"
      className={`w-full ${zone ? 'h-[66px]' : 'h-[48px]'}`}
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor={tone} stopOpacity=".26" />
          <stop offset="1" stopColor={tone} stopOpacity=".02" />
        </linearGradient>
      </defs>
      {zone && <rect x="6" y="2" width="288" height="59" rx="3" fill="#3b82f6" fillOpacity=".09" />}
      <path d="M6 14h288M6 36h288M6 60h288" stroke="#34343f" strokeWidth="1" strokeDasharray="3 4" />
      <polygon points={`6,60 ${line} 294,60`} fill={`url(#${id})`} />
      <polyline
        points={line}
        fill="none"
        stroke={tone}
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={end[0]} cy={end[1]} r="3" fill={tone} stroke="#141418" strokeWidth="1.2" />
    </svg>
  )
}
