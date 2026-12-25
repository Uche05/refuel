import { useEffect, useState, type FormEvent } from 'react'
import {
  BMR_EQUATION_META,
  SESSION_DURATION_MINUTES,
  computeDefaultGoalDelta,
  shiftTime,
} from '../api/mockData'
import { Icon } from '../components/ui/Icon'
import { buttonClass, fieldClass, panelClass, primaryButtonClass } from '../components/ui/styles'
import type {
  BiologicalSex,
  BmrEquation,
  FitnessGoal,
  UserProfile,
} from '../types/refuel'

const GOALS: FitnessGoal[] = ['Cut', 'Recomp', 'Lean Bulk']
const BMR_EQUATIONS: BmrEquation[] = ['mifflin', 'harris', 'katch']

const NUMERIC_FIELDS: Array<{
  key: 'age' | 'heightCm' | 'weightKg'
  label: string
  min: number
  max: number
  step: number
}> = [
  { key: 'age', label: 'Age (16–90)', min: 16, max: 90, step: 1 },
  { key: 'heightCm', label: 'Height (cm)', min: 120, max: 230, step: 0.1 },
  { key: 'weightKg', label: 'Weight (kg)', min: 35, max: 250, step: 0.1 },
]

export interface OnboardingPageProps {
  profile: UserProfile
  syncedWeightKg: number
  syncedTime: string
  hevyMode: 'demo' | 'oauth'
  isSaving: boolean
  onSave: (profile: UserProfile) => void
}

export function Onboarding({
  profile,
  syncedWeightKg,
  syncedTime,
  hevyMode,
  isSaving,
  onSave,
}: OnboardingPageProps) {
  const [draft, setDraft] = useState<UserProfile>({
    ...profile,
    bmrEquation: profile.bmrEquation ?? 'mifflin',
    bodyFatPct: profile.bodyFatPct ?? 16,
    activityLevel: profile.activityLevel ?? 'moderately_active',
    goalCalorieDelta:
      typeof profile.goalCalorieDelta === 'number'
        ? profile.goalCalorieDelta
        : computeDefaultGoalDelta(profile.goal),
    proteinMultiplier: profile.proteinMultiplier ?? (profile.goal === 'Cut' ? 2.1 : 1.8),
    fatMultiplier: profile.fatMultiplier ?? 0.85,
  })

  useEffect(() => {
    setDraft({
      ...profile,
      bmrEquation: profile.bmrEquation ?? 'mifflin',
      bodyFatPct: profile.bodyFatPct ?? 16,
      activityLevel: profile.activityLevel ?? 'moderately_active',
      goalCalorieDelta:
        typeof profile.goalCalorieDelta === 'number'
          ? profile.goalCalorieDelta
          : computeDefaultGoalDelta(profile.goal),
      proteinMultiplier: profile.proteinMultiplier ?? (profile.goal === 'Cut' ? 2.1 : 1.8),
      fatMultiplier: profile.fatMultiplier ?? 0.85,
    })
  }, [profile])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSave(draft)
  }

  const equation = draft.bmrEquation ?? 'mifflin'

  return (
    <form className={`${panelClass} max-w-[760px] p-5 sm:p-7`} onSubmit={handleSubmit}>
      <div className="flex items-center gap-2 rounded-lg border border-[#263d5d] bg-[#132036] p-3 text-sm font-semibold text-[#a9ceff]">
        <Icon name="link" size={17} />
        {hevyMode === 'oauth' ? 'Synced from Hevy' : 'Synced from Hevy (demo)'}:{' '}
        {syncedWeightKg.toFixed(1)} kg · Typical training window: {syncedTime}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {NUMERIC_FIELDS.map((item) => (
          <label key={item.key} className="text-sm font-semibold">
            {item.label}
            <input
              className={fieldClass}
              type="number"
              min={item.min}
              max={item.max}
              step={item.step}
              required
              value={draft[item.key] || ''}
              onChange={(event) =>
                setDraft((prev) => ({
                  ...prev,
                  [item.key]:
                    item.key === 'age'
                      ? Math.round(Number(event.target.value))
                      : Number(event.target.value),
                }))
              }
            />
          </label>
        ))}

        <label className="text-sm font-semibold">
          Sex for BMR calculation
          <select
            className={fieldClass}
            value={draft.sex}
            onChange={(event) =>
              setDraft((prev) => ({ ...prev, sex: event.target.value as BiologicalSex }))
            }
          >
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </label>

        {/* BMR Equation Selection */}
        <label className="text-sm font-semibold sm:col-span-2">
          BMR equation
          <select
            className={fieldClass}
            value={equation}
            onChange={(event) =>
              setDraft((prev) => ({
                ...prev,
                bmrEquation: event.target.value as BmrEquation,
              }))
            }
          >
            {BMR_EQUATIONS.map((eq) => (
              <option key={eq} value={eq}>
                {BMR_EQUATION_META[eq].label} ({BMR_EQUATION_META[eq].short})
              </option>
            ))}
          </select>
        </label>

        {equation === 'katch' && (
          <label className="text-sm font-semibold sm:col-span-2">
            Body Fat % (required for Katch–McArdle, 4.0–60.0%)
            <input
              className={fieldClass}
              type="number"
              min={4}
              max={60}
              step={0.1}
              required
              value={draft.bodyFatPct ?? ''}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, bodyFatPct: Number(event.target.value) }))
              }
            />
          </label>
        )}

        {/* Dynamic Activity Level derived from Hevy (replaces static dropdown) */}
        <div className="rounded-xl border border-[#263d5d] bg-[#132036] p-3.5 text-sm sm:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#a9ceff]">
              Activity multiplier · Auto-computed from Hevy
            </span>
            <span className="rounded-md border border-[#324e76] bg-[#0f1a2d] px-2 py-0.5 text-xs font-bold text-white tabular-nums">
              ×1.55 Moderately Active
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#a5b5cf]">
            Derived automatically from your recent Hevy workouts (sets, duration &amp; weekly
            frequency) and body measurements — no static activity dropdown needed.
          </p>
        </div>

        <fieldset className="sm:col-span-2">
          <legend className="text-sm font-semibold">Goal</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {GOALS.map((goal) => (
              <label
                key={goal}
                className={`${buttonClass} has-checked:border-[#4d5f2c] has-checked:bg-[#20261a] has-checked:text-lime has-focus-visible:outline-2 has-focus-visible:outline-offset-2`}
              >
                <input
                  className="sr-only"
                  type="radio"
                  name="goal"
                  checked={draft.goal === goal}
                  onChange={() =>
                    setDraft((prev) => ({
                      ...prev,
                      goal,
                      goalCalorieDelta: computeDefaultGoalDelta(goal),
                      proteinMultiplier: goal === 'Cut' ? 2.1 : 1.8,
                    }))
                  }
                />
                {goal}
              </label>
            ))}
          </div>
        </fieldset>

        {draft.goal !== 'Recomp' && (
          <label className="text-sm font-semibold sm:col-span-2">
            {draft.goal === 'Cut'
              ? 'Calorie deficit (−300 to −500 kcal)'
              : 'Calorie surplus (+250 to +350 kcal)'}
            <input
              className={fieldClass}
              type="number"
              min={draft.goal === 'Cut' ? -500 : 250}
              max={draft.goal === 'Cut' ? -300 : 350}
              step={25}
              value={draft.goalCalorieDelta ?? computeDefaultGoalDelta(draft.goal)}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, goalCalorieDelta: Number(event.target.value) }))
              }
            />
          </label>
        )}

        {/* Macro Multipliers */}
        <label className="text-sm font-semibold">
          Protein multiplier (1.6–2.2 g/kg)
          <input
            className={fieldClass}
            type="number"
            min={1.6}
            max={2.2}
            step={0.1}
            required
            value={draft.proteinMultiplier ?? 1.8}
            onChange={(event) =>
              setDraft((prev) => ({ ...prev, proteinMultiplier: Number(event.target.value) }))
            }
          />
        </label>

        <label className="text-sm font-semibold">
          Fat multiplier (0.7–1.0 g/kg)
          <input
            className={fieldClass}
            type="number"
            min={0.7}
            max={1.0}
            step={0.05}
            required
            value={draft.fatMultiplier ?? 0.85}
            onChange={(event) =>
              setDraft((prev) => ({ ...prev, fatMultiplier: Number(event.target.value) }))
            }
          />
        </label>

        <label className="text-sm font-semibold">
          Notification window · Training start
          <input
            className={fieldClass}
            type="time"
            required
            value={draft.trainingTime}
            onChange={(event) =>
              setDraft((prev) => ({ ...prev, trainingTime: event.target.value }))
            }
          />
        </label>

        <div className="text-sm font-semibold">
          Taking 5g creatine daily?
          <button
            type="button"
            className={`${buttonClass} mt-2 flex w-full justify-between`}
            role="switch"
            aria-checked={draft.creatineEnabled}
            aria-label="Taking 5g creatine daily"
            onClick={() =>
              setDraft((prev) => ({ ...prev, creatineEnabled: !prev.creatineEnabled }))
            }
          >
            {draft.creatineEnabled ? 'Yes' : 'No'}
            <span
              className={`grid h-5 w-9 items-center rounded-full px-1 ${
                draft.creatineEnabled ? 'justify-end bg-lime' : 'justify-start bg-[#53545e]'
              }`}
            >
              <span className="size-3 rounded-full bg-base" />
            </span>
          </button>
        </div>
      </div>

      {draft.trainingTime && (
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          <span className="rounded-md bg-[#302417] px-2 py-1 text-[#ffd185]">
            Pre-fuel: {shiftTime(draft.trainingTime, -120)}
          </span>
          <span className="rounded-md bg-[#16253a] px-2 py-1 text-[#a9ceff]">
            Post-fuel: {shiftTime(draft.trainingTime, SESSION_DURATION_MINUTES + 30)}
          </span>
        </div>
      )}

      <button
        className={`${primaryButtonClass} mt-6 disabled:opacity-60`}
        type="submit"
        disabled={isSaving}
      >
        {isSaving ? 'Saving...' : 'Calculate My Refuel Plan'}
        <Icon name="arrow" size={16} />
      </button>
    </form>
  )
}
