import type { FitnessGoal, TargetBreakdown } from '../../types/refuel'
import { CardTitle } from '../ui/CardTitle'
import { buttonClass, formatNumber, panelClass } from '../ui/styles'

export interface TargetBreakdownCardProps {
  breakdown: TargetBreakdown
  goal: FitnessGoal
  lowDataPreview: boolean
  onToggleLowDataPreview: () => void
}

export function TargetBreakdownCard({
  breakdown,
  goal,
  lowDataPreview,
  onToggleLowDataPreview,
}: TargetBreakdownCardProps) {
  const rows: Array<[string, string]> = [
    [
      `Base metabolism · ${breakdown.bmrEquationLabel ?? 'Mifflin–St Jeor'}`,
      `${formatNumber(breakdown.bmrKcal)} kcal`,
    ],
    [
      `Activity · ${breakdown.activityLevelLabel ?? 'Baseline'} (×${breakdown.activityMultiplier ?? 1.55})`,
      `+${formatNumber(breakdown.baselineActivityKcal)} kcal`,
    ],
    [
      `Goal adjustment · ${goal}`,
      `${breakdown.goalAdjustmentKcal >= 0 ? '+' : ''}${formatNumber(breakdown.goalAdjustmentKcal)} kcal`,
    ],
  ]

  if (breakdown.minimumFloorAdjustmentKcal !== 0) {
    rows.push([
      'Minimum target adjustment',
      `${breakdown.minimumFloorAdjustmentKcal >= 0 ? '+' : ''}${formatNumber(breakdown.minimumFloorAdjustmentKcal)} kcal`,
    ])
  }

  return (
    <section className={`${panelClass} p-4 sm:p-5`}>
      <CardTitle
        icon="bolt"
        color="#cbf86b"
        title="How your target is calculated"
        subtitle="An estimate, not a prescription"
      />

      <div className="mt-4 divide-y divide-edge">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-3 text-sm text-muted">
            <span>{label}</span>
            <strong className="shrink-0 text-white tabular-nums">{value}</strong>
          </div>
        ))}
      </div>

      {breakdown.carbFloorWarning && (
        <div className="mt-3 rounded-xl border border-[#564126] bg-[#231c13] p-3 text-xs leading-relaxed text-[#ffd185]">
          {breakdown.carbFloorWarning}
        </div>
      )}

      <div className="flex justify-between gap-4 border-t border-edge pt-3 text-sm font-bold text-lime">
        <span>Today&apos;s target</span>
        <span>{formatNumber(breakdown.finalTargetKcal)} kcal</span>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
        <strong>Data confidence</strong>
        <span
          className={`rounded-md px-2 py-1 text-xs font-bold ${
            breakdown.confidence === 'low'
              ? 'bg-[#2d2217] text-[#ffd185]'
              : 'bg-[#10261f] text-[#78edbd]'
          }`}
        >
          {breakdown.confidence === 'low'
            ? `Low · ${breakdown.recentWorkoutsCount} recent workouts`
            : `High · ${breakdown.recentWorkoutsCount} recent workouts`}
        </span>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-muted">
        {breakdown.activityReason ||
          (breakdown.confidence === 'low'
            ? 'Training-load calories are conservative until at least three recent workouts are available.'
            : `Sample weekly load: ${breakdown.weeklyWorkingSets} working sets across ${breakdown.weeklyMinutes} minutes. Recent volume and duration inform the training-day estimate.`)}
      </p>

      <button
        className={`${buttonClass} mt-4`}
        aria-pressed={lowDataPreview}
        onClick={onToggleLowDataPreview}
      >
        {lowDataPreview ? 'Restore full sample data' : 'Preview low-data state'}
      </button>
    </section>
  )
}
