import type { HevyConnectionStatus, ViewId } from '../../types/refuel'
import { Icon, type IconName } from '../ui/Icon'
import { Logo } from '../ui/Logo'
import { buttonClass } from '../ui/styles'

export interface NavItem {
  label: string
  mobileLabel: string
  icon: IconName
  view: ViewId
}

export const CORE_MOBILE_NAV: NavItem[] = [
  { label: 'Overview', mobileLabel: 'Fuel', icon: 'bolt', view: 'dashboard' },
  { label: 'Session plan', mobileLabel: 'Session', icon: 'clock', view: 'session' },
  { label: 'Insights', mobileLabel: 'Insights', icon: 'chart', view: 'insights' },
]

export const WORKSPACE_NAV: NavItem[] = [
  { label: 'Overview', mobileLabel: 'Fuel', icon: 'grid', view: 'dashboard' },
  { label: 'Session plan', mobileLabel: 'Session', icon: 'dumbbell', view: 'session' },
  { label: 'Insights', mobileLabel: 'Insights', icon: 'chart', view: 'insights' },
  { label: 'Settings', mobileLabel: 'Settings', icon: 'settings', view: 'onboarding' },
]

export interface SidebarProps {
  activeView: ViewId
  hevy: HevyConnectionStatus
  onNavigate: (view: ViewId) => void
  onOpenPingsModal: () => void
}

export function Sidebar({
  activeView,
  hevy,
  onNavigate,
}: SidebarProps) {
  return (
    <>
      <aside className="flex flex-col border-b border-edge bg-[#0f0f12] px-4 py-2.5 lg:sticky lg:top-0 lg:h-screen lg:border-r lg:border-b-0 lg:px-[18px] lg:pt-7 lg:pb-0">
        <div className="flex items-center justify-between gap-2 lg:px-2">
          <button
            className="min-h-11 cursor-pointer text-left"
            aria-label="Refuel overview"
            onClick={() => onNavigate('dashboard')}
          >
            <Logo />
          </button>
          <div className="flex items-center gap-1.5 lg:hidden">
            <button
              onClick={() => onNavigate('connect')}
              className={`${buttonClass} min-h-11 border-transparent px-2.5 text-xs text-muted hover:border-edge`}
            >
              <span className="size-1.5 rounded-full bg-[#62a4ff]" />
              {hevy.mode === 'demo' ? 'Demo' : 'Synced'}
            </button>
            <button
              className={`${buttonClass} min-h-11 min-w-11 px-0 ${
                activeView === 'onboarding' ? 'border-[#323a23] bg-[#20261a] text-lime' : ''
              }`}
              aria-label="Settings"
              aria-current={activeView === 'onboarding' ? 'page' : undefined}
              onClick={() => onNavigate('onboarding')}
            >
              <Icon name="settings" size={18} />
            </button>
          </div>
        </div>

        <div className="mt-9 hidden px-2 text-xs font-bold tracking-[.15em] text-muted lg:block">
          WORKSPACE
        </div>

        <nav
          id="workspace-nav"
          aria-label="Workspace"
          className="mt-3 hidden lg:grid lg:grid-cols-1 lg:gap-1"
        >
          {WORKSPACE_NAV.map((item) => (
            <button
              key={item.view}
              onClick={() => onNavigate(item.view)}
              aria-current={activeView === item.view ? 'page' : undefined}
              className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 text-left text-sm font-semibold transition hover:bg-white/6 ${
                activeView === item.view
                  ? 'border-[#323a23] bg-[#20261a] text-lime'
                  : 'border-transparent text-muted'
              }`}
            >
              <Icon name={item.icon} size={17} />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="mt-auto hidden pb-5 lg:block">
          <button
            className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-edge bg-panel p-2.5 text-left transition hover:border-[#465977]"
            onClick={() => onNavigate('connect')}
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#17243a] text-[#84b5ff]">
              <Icon name="link" size={15} />
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block text-sm">Hevy connection</strong>
              <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                <span className="size-1.5 rounded-full bg-[#62a4ff]" />
                {hevy.mode === 'demo' ? 'Demo data' : 'Connected'}
              </span>
            </span>
            <Icon name="diagonal" size={14} />
          </button>

          <div className="mt-4 flex items-center gap-2.5 border-t border-edge px-1 pt-4">
            <div className="grid size-9 place-items-center rounded-full border border-[#3c4330] bg-[#242b1e] text-sm font-bold text-lime">
              {hevy.athleteInitials}
            </div>
            <div>
              <p className="text-sm font-bold">{hevy.athleteName}</p>
              <p className="text-xs text-muted">Training workspace</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile thumb-zone bottom navigation (3 core features) */}
      <nav
        aria-label="Primary mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 gap-1 border-t border-edge bg-[#0f0f12]/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden"
      >
        {CORE_MOBILE_NAV.map((item) => {
          const active = activeView === item.view
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => onNavigate(item.view)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-12 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl text-xs font-semibold transition ${
                active
                  ? 'bg-[#20261a] text-lime'
                  : 'text-muted hover:text-white'
              }`}
            >
              <Icon name={item.icon} size={19} />
              <span>{item.mobileLabel}</span>
            </button>
          )
        })}
      </nav>
    </>
  )
}
