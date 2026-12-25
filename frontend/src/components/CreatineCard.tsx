import type { RecoveryData } from '../types/refuel'
import { CardTitle } from './ui/CardTitle'
import { Icon } from './ui/Icon'
import { Sparkline } from './ui/Sparkline'
import { CreatineStreakBar, GymWeeklyStreakBar } from './ui/StreakBars'
import { buttonClass, panelClass } from './ui/styles'

export interface CreatineCardProps {
  recovery: RecoveryData
  onToggleCreatine: () => void
}

export function CreatineCard({ recovery, onToggleCreatine }: CreatineCardProps) {
  const isActive = recovery.creatineLoggedToday && recovery.creatineEnabled

  return (
    <section className={`${panelClass} p-4 sm:p-5`}>
      <CardTitle
        icon="flask"
        color="#43e4ac"
        title="Creatine & bodyweight"
        subtitle="Consistency over the scale"
      />

      <button
        disabled={!recovery.creatineEnabled}
        aria-pressed={isActive}
        className={`${buttonClass} mt-4 w-full justify-between disabled:cursor-not-allowed ${
          isActive ? 'border-[#214938] bg-[#10261f] text-[#78edbd]' : 'text-muted'
        }`}
        onClick={onToggleCreatine}
      >
        <span className="flex items-center gap-2">
          <Icon name={isActive ? 'check' : 'plus'} size={16} />
          {!recovery.creatineEnabled
            ? 'Creatine tracking off'
            : recovery.creatineLoggedToday
              ? '5g Creatine Logged Today'
              : 'Log 5g Creatine'}
        </span>
      </button>

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        {recovery.creatineEnabled && (
          <CreatineStreakBar
            streakDays={recovery.creatineStreakDays}
            loggedToday={recovery.creatineLoggedToday}
          />
        )}
        <GymWeeklyStreakBar
          completedThisWeek={3}
          targetPerWeek={4}
          weekStreak={5}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold">
          {recovery.currentWeightKg.toFixed(1)} kg{' '}
          <span className="ml-1 font-medium text-muted">bodyweight</span>
        </span>
        <span className="rounded bg-[#16253a] px-2 py-1 text-xs font-semibold text-[#a8ccff]">
          Last 28 days
        </span>
      </div>

      <div className="mt-2">
        <Sparkline
          values={recovery.weightSeries}
          tone="#66a8ff"
          zone
          label={`Sample bodyweight increased ${recovery.weightDeltaKg} kg over ${recovery.saturationWindowDays} days`}
        />
      </div>

      <div className="flex justify-between text-xs font-medium text-muted">
        <span>{recovery.windowStartLabel}</span>
        <span>{recovery.windowEndLabel}</span>
      </div>

      <p className="mt-3 flex items-start gap-2 text-sm text-muted">
        <span className="mt-0.5 text-[#8dbdff]">
          <Icon name="info" size={14} />
        </span>
        <span>{recovery.note}</span>
      </p>
    </section>
  )
}
