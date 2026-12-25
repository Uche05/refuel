import type { HevyConnectionStatus, ViewId } from '../../types/refuel'
import { Icon } from '../ui/Icon'
import { buttonClass } from '../ui/styles'

export interface TopBarProps {
  dateLabel: string
  hevy: HevyConnectionStatus
  onNavigate: (view: ViewId) => void
  onOpenPingsModal: () => void
}

export function TopBar({
  dateLabel,
  hevy,
  onNavigate,
  onOpenPingsModal,
}: TopBarProps) {
  return (
    <div className="hidden border-b border-edge lg:block">
      <div className="mx-auto flex min-h-[65px] max-w-[1360px] items-center justify-between gap-3 px-4 sm:px-7 xl:px-9">
        <div className="flex items-center gap-2 text-sm font-medium text-muted">
          <Icon name="calendar" size={16} />
          {dateLabel}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('connect')}
            className={`${buttonClass} border-transparent text-muted hover:border-edge`}
          >
            <span className="size-1.5 rounded-full bg-[#62a4ff]" />
            {hevy.mode === 'demo' ? 'Hevy demo' : 'Hevy synced'}
          </button>
          <button
            aria-label="Notification preview"
            className={`${buttonClass} relative hidden text-[#d5d7e0] lg:inline-flex`}
            onClick={onOpenPingsModal}
          >
            <Icon name="bell" size={17} />
            <span className="absolute top-2 right-2 size-1.5 rounded-full bg-lime" />
          </button>
        </div>
      </div>
    </div>
  )
}
