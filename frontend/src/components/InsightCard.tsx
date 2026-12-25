import type { PerformanceInsight } from '../types/refuel'
import { CardTitle } from './ui/CardTitle'
import { Icon } from './ui/Icon'
import { Sparkline } from './ui/Sparkline'
import { buttonClass, panelClass } from './ui/styles'

export interface InsightCardProps {
  insights: PerformanceInsight
  onOpenInsights: () => void
  onOpenLogWeight: () => void
}

export function InsightCard({
  insights,
  onOpenLogWeight,
}: InsightCardProps) {
  return (
    <section className={`${panelClass} p-4 sm:p-5`}>
      <CardTitle
        icon="chart"
        color="#62a4ff"
        title="Fuel vs. performance"
        subtitle="Training volume vs. bodyweight"
        right={
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-md border border-edge bg-[#101014] px-2 py-1 text-[11px] font-semibold text-muted sm:inline">
              {insights.windowLabel}
            </span>
            <button
              type="button"
              className={`${buttonClass} min-h-9 border-[#2b426b] bg-[#132036] px-2.5 text-xs text-[#a9ceff] hover:bg-[#192a47]`}
              onClick={onOpenLogWeight}
            >
              <Icon name="plus" size={13} />
              Log weight
            </button>
          </div>
        }
      />

      <div className="mt-2 sm:hidden">
        <span className="inline-flex rounded-md border border-edge bg-[#101014] px-2 py-0.5 text-[11px] font-semibold text-muted">
          {insights.windowLabel}
        </span>
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {/* Training volume mini card */}
        <div className="min-w-0 rounded-xl border border-edge bg-[#101014] p-3">
          <div className="text-xs font-medium text-muted">Training volume</div>
          <div className="mt-1 text-sm leading-tight font-bold text-[#68aaff] tabular-nums">
            {insights.volumeDeltaLabel}
          </div>
          {insights.hasVolumeTrend && (
            <Sparkline
              values={insights.volumeSeries}
              tone="#68aaff"
              label={`Training volume: ${insights.volumeDeltaLabel}`}
            />
          )}
          <div className="mt-1 flex justify-between text-[11px] text-muted tabular-nums">
            <span>{insights.windowStartLabel}</span>
            <span>{insights.windowEndLabel}</span>
          </div>
        </div>

        {/* Bodyweight mini card (reads from shared weightEntries) */}
        <div className="min-w-0 rounded-xl border border-edge bg-[#101014] p-3">
          <div className="text-xs font-medium text-muted">Bodyweight</div>
          <div className="mt-1 text-sm leading-tight font-bold text-[#e1e4ec] tabular-nums">
            {insights.bodyweightDeltaLabel}
          </div>
          {!insights.insufficientWeighIns && insights.bodyweightSeries.length >= 2 && (
            <Sparkline
              values={insights.bodyweightSeries}
              tone="#e1e4ec"
              label={`Bodyweight: ${insights.bodyweightDeltaLabel}`}
            />
          )}
          <div className="mt-1 flex justify-between text-[11px] text-muted tabular-nums">
            <span>{insights.windowStartLabel}</span>
            <span>{insights.windowEndLabel}</span>
          </div>
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-[#564126] bg-[#231c13] p-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#ffd185]">
          <Icon name={insights.limitedData ? 'info' : 'trend'} size={16} />
          {insights.alertTitle}
        </div>
        <p className="mt-1 text-sm leading-snug text-[#d8cbbb]">{insights.alertMessage}</p>
      </div>
    </section>
  )
}
