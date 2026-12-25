import type { SessionWindow } from '../types/refuel'
import { CardTitle } from './ui/CardTitle'
import { Icon } from './ui/Icon'
import { buttonClass, panelClass } from './ui/styles'

export interface SessionCardProps {
  windows: SessionWindow[]
  fuelPingsEnabled: boolean
  onToggleFuelPings: () => void
  onExportIcs: () => void
}

export function SessionCard({
  windows,
  fuelPingsEnabled,
  onToggleFuelPings,
  onExportIcs,
}: SessionCardProps) {
  return (
    <section className={`${panelClass} flex flex-col p-4 sm:p-5`}>
      <CardTitle icon="clock" color="#62a4ff" title="Session fuel" subtitle="Timed to your Hevy workout" />

      <div className="mt-5 flex flex-1 flex-col justify-center gap-2.5">
        {windows.map((windowItem) => (
          <div
            key={windowItem.type}
            className="flex items-start gap-3 rounded-xl border border-edge bg-[#101014] p-3"
          >
            <span
              className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg"
              style={{ color: windowItem.tone, background: `${windowItem.tone}16` }}
            >
              <Icon name={windowItem.type === 'pre' ? 'bolt' : 'drop'} size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span
                  className="text-xs font-bold tracking-[.09em]"
                  style={{ color: windowItem.tone }}
                >
                  {windowItem.label}
                </span>
                <span className="rounded bg-[#202027] px-1.5 py-0.5 text-xs font-semibold text-[#d1d3dc]">
                  {windowItem.shiftLabel} <span className="text-muted">·</span> {windowItem.time}
                </span>
              </div>
              <h3 className="mt-1 text-sm font-bold">{windowItem.title}</h3>
              <p className="mt-1 text-sm leading-snug text-muted">{windowItem.description}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          className={`${buttonClass} flex-1 border-[#27446d] bg-[#14223a] text-[#9dc6ff]`}
          aria-pressed={fuelPingsEnabled}
          onClick={onToggleFuelPings}
        >
          <Icon name={fuelPingsEnabled ? 'check' : 'bell'} size={15} />
          {fuelPingsEnabled ? 'Fuel Pings On' : 'Enable Fuel Pings'}
        </button>
        <button className={`${buttonClass} flex-1`} onClick={onExportIcs}>
          <Icon name="calendar" size={15} />
          Export .ics
        </button>
      </div>
    </section>
  )
}
