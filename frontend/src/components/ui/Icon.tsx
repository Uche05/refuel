import type { ReactNode } from 'react'

export type IconName =
  | 'bolt'
  | 'grid'
  | 'dumbbell'
  | 'chart'
  | 'settings'
  | 'bell'
  | 'clock'
  | 'arrow'
  | 'diagonal'
  | 'plus'
  | 'minus'
  | 'drop'
  | 'flask'
  | 'check'
  | 'calendar'
  | 'info'
  | 'link'
  | 'close'
  | 'shield'
  | 'trend'
  | 'mic'
  | 'search'
  | 'trash'
  | 'utensils'
  | 'menu'
  | 'edit'

const ICONS: Record<IconName, ReactNode> = {
  bolt: <path d="m13 2-9 12h7l-1 8 10-12h-7z" />,
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  dumbbell: <path d="m6 18 12-12M4 14l6 6m4-16 6 6M2 17l5 5M17 2l5 5" />,
  chart: <path d="M3 3v18h18M7 15l4-4 4 2 5-6" />,
  settings: (
    <>
      <path d="m10 3-.8 2.3-2 .9-2.2-1-2 3.5 1.9 1.6v2.4L3 14.3l2 3.5 2.2-1 2 .9.8 2.3h4l.8-2.3 2-.9 2.2 1 2-3.5-1.9-1.6v-2.4L21 8.7l-2-3.5-2.2 1-2-.9L14 3z" />
      <circle cx="12" cy="11.5" r="3" />
    </>
  ),
  bell: (
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0" />
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  diagonal: <path d="M7 17 17 7M8 7h9v9" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  drop: <path d="M12 2c3 5 7 8 7 13a7 7 0 1 1-14 0c0-5 4-8 7-13Z" />,
  flask: (
    <path d="M9 3h6m-5 0v7l-6 9a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-9V3M7 15h10" />
  ),
  check: <path d="m5 12 4 4L19 6" />,
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5m0-8h.01" />
    </>
  ),
  link: (
    <path d="m10 14 4-4m-6 6-1 1a3.5 3.5 0 0 1-5-5l4-4a3.5 3.5 0 0 1 5 0m2 8a3.5 3.5 0 0 0 5 0l4-4a3.5 3.5 0 0 0-5-5l-1 1" />
  ),
  close: <path d="m6 6 12 12M6 18 18 6" />,
  shield: (
    <>
      <path d="M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  trend: <path d="m3 7 6 6 4-4 7 7m-5 0h5v-5" />,
  mic: (
    <>
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  trash: (
    <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m2 0v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6m4 5v6m4-6v6" />
  ),
  utensils: (
    <path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M17 3v18m0-18c2.5 0 4 2.5 4 6 0 2-1.5 3-4 3" />
  ),
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  edit: <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />,
}

export interface IconProps {
  name: IconName
  size?: number
}

export function Icon({ name, size = 18 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  )
}
