import { Icon } from './Icon'

export interface CreatineStreakBarProps {
  streakDays: number
  loggedToday: boolean
  compact?: boolean
}

export function CreatineStreakBar({
  streakDays,
  loggedToday,
  compact = false,
}: CreatineStreakBarProps) {
  const goalDays = streakDays <= 14 ? 14 : 30
  const pct = Math.min(100, Math.round((streakDays / goalDays) * 100))
  const label = streakDays <= 14 ? '14d saturation' : '30d consistency'

  return (
    <div className={compact ? 'min-w-0 flex-1' : 'rounded-xl border border-edge bg-[#101014] p-3'}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 font-bold text-[#a0f0cf] tabular-nums">
          <Icon name="flask" size={13} />
          {streakDays}-day streak
        </span>
        <span className="text-[11px] font-medium text-muted tabular-nums">
          {streakDays}/{goalDays}d · {label}
        </span>
      </div>

      {/* Liquid fill-up progress meter with halfway milestone tick */}
      <div
        className="relative mt-1.5 h-2.5 overflow-hidden rounded-full border border-[#214938] bg-[#0A0A0C]"
        role="progressbar"
        aria-label="Creatine saturation streak"
        aria-valuenow={Math.min(streakDays, goalDays)}
        aria-valuemax={goalDays}
      >
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${pct}%`,
            background: loggedToday
              ? 'linear-gradient(90deg, #059669 0%, #10B981 55%, #43e4ac 100%)'
              : 'linear-gradient(90deg, #065f46 0%, #059669 100%)',
            boxShadow: loggedToday ? '0 0 10px rgba(16, 185, 129, 0.45)' : 'none',
          }}
        />
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-1/2 w-px bg-white/25"
        />
      </div>
    </div>
  )
}

export interface GymWeeklyStreakBarProps {
  completedThisWeek: number
  targetPerWeek?: number
  weekStreak: number
  compact?: boolean
}

export function GymWeeklyStreakBar({
  completedThisWeek,
  targetPerWeek = 4,
  weekStreak,
  compact = false,
}: GymWeeklyStreakBarProps) {
  const clampedCompleted = Math.min(targetPerWeek, Math.max(0, completedThisWeek))
  const slots = Array.from({ length: targetPerWeek }, (_, idx) => idx < clampedCompleted)

  return (
    <div
      className={
        compact
          ? 'rounded-xl border border-edge bg-[#101014] p-2.5'
          : 'rounded-xl border border-edge bg-[#101014] p-3'
      }
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 font-bold text-[#a9ceff] tabular-nums">
          <Icon name="dumbbell" size={13} />
          Gym streak · {weekStreak}-wk
        </span>
        <span className="text-[11px] font-medium text-muted tabular-nums">
          {clampedCompleted}/{targetPerWeek} sessions this week
        </span>
      </div>

      {/* Segmented fill-up slots */}
      <div
        className="mt-2 grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${targetPerWeek}, minmax(0, 1fr))` }}
        role="progressbar"
        aria-label="Weekly gym streak"
        aria-valuenow={clampedCompleted}
        aria-valuemax={targetPerWeek}
      >
        {slots.map((filled, idx) => (
          <div
            key={idx}
            className={`h-2.5 overflow-hidden rounded-full border transition-all duration-500 ${
              filled
                ? 'border-[#3B82F6]/60 bg-[#3B82F6]'
                : 'border-edge bg-[#0A0A0C]'
            }`}
            style={
              filled
                ? {
                    background: 'linear-gradient(90deg, #2563EB 0%, #3B82F6 60%, #62a4ff 100%)',
                    boxShadow: '0 0 8px rgba(59, 130, 246, 0.35)',
                  }
                : undefined
            }
          />
        ))}
      </div>
    </div>
  )
}
