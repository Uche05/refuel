import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

export interface CardTitleProps {
  icon: IconName
  color: string
  title: string
  subtitle: string
  right?: ReactNode
}

export function CardTitle({ icon, color, title, subtitle, right }: CardTitleProps) {
  return (
    <div className="flex items-start justify-between gap-2">
      <div className="flex min-w-0 items-center gap-3">
        <span
          className="grid size-9 shrink-0 place-items-center rounded-[10px]"
          style={{ color, backgroundColor: `${color}17` }}
        >
          <Icon name={icon} />
        </span>
        <div>
          <h2 className="text-[17px] leading-tight font-bold tracking-[-.025em] sm:text-lg">
            {title}
          </h2>
          <p className="mt-1 text-sm leading-snug text-muted">{subtitle}</p>
        </div>
      </div>
      {right}
    </div>
  )
}
