import { useState } from 'react'
import type {
  FoodLogItem,
  FoodMacroItem,
  FuelSummary,
  NutrientKey,
  RecoveryData,
} from '../../types/refuel'
import { FluidFuelSilhouette } from '../FluidFuelSilhouette'
import { CardTitle } from '../ui/CardTitle'
import { Icon } from '../ui/Icon'
import { CreatineStreakBar, GymWeeklyStreakBar } from '../ui/StreakBars'
import { buttonClass, fieldClass, formatNumber, panelClass } from '../ui/styles'

const QUICK_LOG_ACTIONS: Array<{
  label: string
  nutrient: NutrientKey
  amount: number
  color: string
}> = [
  { label: '30g Protein', nutrient: 'protein', amount: 30, color: '#43e4ac' },
  { label: '50g Carbs', nutrient: 'carbs', amount: 50, color: '#f6b94c' },
  { label: '500ml Water', nutrient: 'hydration', amount: 0.5, color: '#62a4ff' },
]

export interface FuelCompletionCardProps {
  fuel: FuelSummary
  recovery: RecoveryData
  foodLogs: FoodLogItem[]
  onQuickLog: (nutrient: NutrientKey, delta: number) => void
  onToggleCreatine: () => void
  onOpenLogModal: () => void
  onOpenLogFoodModal: () => void
  onEditFoodEntry: (id: string, nextItem: FoodMacroItem) => void
  onRemoveFoodEntry: (id: string) => void
}

export function FuelCompletionCard({
  fuel,
  recovery,
  foodLogs,
  onQuickLog,
  onToggleCreatine,
  onOpenLogModal,
  onOpenLogFoodModal,
  onEditFoodEntry,
  onRemoveFoodEntry,
}: FuelCompletionCardProps) {
  const creatineActive = recovery.creatineLoggedToday && recovery.creatineEnabled
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState<{
    name: string
    protein: string
    carbs: string
    fats: string
    hydration: string
  }>({ name: '', protein: '0', carbs: '0', fats: '0', hydration: '0' })

  const startEdit = (item: FoodLogItem) => {
    setEditingId(item.id)
    setEditDraft({
      name: item.name,
      protein: String(item.protein),
      carbs: String(item.carbs),
      fats: String(item.fats),
      hydration: String(item.hydration ?? 0),
    })
  }

  const saveEdit = (original: FoodLogItem) => {
    const protein = Math.max(0, Number(editDraft.protein) || 0)
    const carbs = Math.max(0, Number(editDraft.carbs) || 0)
    const fats = Math.max(0, Number(editDraft.fats) || 0)
    const hydration = Math.max(0, Number(editDraft.hydration) || 0)
    const kcal = Math.round(4 * (protein + carbs) + 9 * fats)
    onEditFoodEntry(original.id, {
      name: editDraft.name.trim() || original.name,
      kcal,
      protein,
      carbs,
      fats,
      fiber: original.fiber,
      hydration,
      servingLabel: original.servingLabel,
    })
    setEditingId(null)
  }

  return (
    <section className={`${panelClass} p-4 sm:p-5`}>
      <CardTitle
        icon="bolt"
        color="#cbf86b"
        title="Daily fuel completion"
        subtitle="Your training-day nutrition targets"
        right={
          <span className="hidden shrink-0 rounded-md border border-[#343823] bg-[#24291b] px-2 py-1 text-xs font-bold tracking-wide text-lime sm:inline">
            DAILY TARGET
          </span>
        }
      />

      <div className="mt-4 grid items-center gap-x-6 gap-y-5 sm:grid-cols-[.94fr_1.06fr]">
        <div className="min-w-0">
          <FluidFuelSilhouette pct={fuel.completionPct} />
          <div className="mt-1 text-center text-sm font-medium text-muted">
            <strong className="text-base font-bold text-white">
              {formatNumber(fuel.caloriesConsumed)}
            </strong>{' '}
            / {formatNumber(fuel.targetKcal)} kcal
          </div>
        </div>

        <div className="min-w-0 space-y-[13px]">
          {fuel.macros.map((macro) => (
            <div key={macro.key}>
              <div className="mb-1.5 flex justify-between gap-2 text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <span
                    className="size-1.5 rounded-full"
                    style={{ background: macro.color }}
                  />
                  {macro.label}
                </span>
                <span className="shrink-0 text-muted">
                  <strong className="font-semibold text-white">
                    {macro.current}
                    {macro.unit}
                  </strong>{' '}
                  / {macro.target}
                  {macro.unit}
                </span>
              </div>
              <div
                className="h-1.5 overflow-hidden rounded-full bg-[#2b2b33]"
                role="progressbar"
                aria-label={macro.label}
                aria-valuenow={Math.min(macro.current, macro.target)}
                aria-valuemax={macro.target}
                aria-valuetext={`${macro.current}${macro.unit} of ${macro.target}${macro.unit}`}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    background: macro.color,
                    width: `${Math.min(100, (macro.current / macro.target) * 100)}%`,
                  }}
                />
              </div>
            </div>
          ))}

          {/* Unified Creatine row inside daily fuel consumption list */}
          <div className="rounded-xl border border-edge bg-[#101014] p-2.5">
            <button
              type="button"
              disabled={!recovery.creatineEnabled}
              aria-pressed={creatineActive}
              onClick={onToggleCreatine}
              className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 text-left disabled:cursor-not-allowed"
            >
              <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                <span
                  className={`grid size-5 shrink-0 place-items-center rounded border transition ${
                    creatineActive
                      ? 'border-[#10B981] bg-[#10B981] text-[#071510]'
                      : 'border-[#3a3a46] bg-[#0A0A0C] text-transparent'
                  }`}
                >
                  <Icon name="check" size={13} />
                </span>
                <span className="min-w-0 text-xs leading-snug font-semibold text-white sm:text-sm">
                  Extra 5g creatine intake{' '}
                  <span className="font-normal text-muted">(separate from food intake)</span>
                </span>
              </span>
              <span
                className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                  !recovery.creatineEnabled
                    ? 'bg-[#202027] text-muted'
                    : creatineActive
                      ? 'bg-[#10261f] text-[#78edbd]'
                      : 'bg-[#202027] text-[#a5a9b5]'
                }`}
              >
                {!recovery.creatineEnabled
                  ? 'Off'
                  : creatineActive
                    ? 'Logged'
                    : 'Log 5g'}
              </span>
            </button>

            {recovery.creatineEnabled && (
              <div className="mt-2 space-y-1.5 pl-7">
                <CreatineStreakBar
                  streakDays={recovery.creatineStreakDays}
                  loggedToday={recovery.creatineLoggedToday}
                  compact
                />
                <p className="text-xs leading-snug text-muted">{recovery.note}</p>
              </div>
            )}
          </div>

          <GymWeeklyStreakBar
            completedThisWeek={3}
            targetPerWeek={4}
            weekStreak={5}
            compact
          />
        </div>
      </div>

      {/* Quick-add chips + Log Food + Adjust */}
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-edge pt-3.5">
        {QUICK_LOG_ACTIONS.map((action) => (
          <button
            key={action.nutrient}
            className={`${buttonClass} grow px-2.5 xl:grow-0`}
            onClick={() => onQuickLog(action.nutrient, action.amount)}
          >
            <span style={{ color: action.color }}>
              <Icon name="plus" size={15} />
            </span>
            {action.label}
          </button>
        ))}
        <button
          className={`${buttonClass} grow border-[#2b426b] bg-[#132036] px-3 text-[#a9ceff] hover:bg-[#192a47] xl:grow-0`}
          onClick={onOpenLogFoodModal}
        >
          <span className="text-[#3B82F6]">
            <Icon name="plus" size={15} />
          </span>
          Log Food
        </button>
        <button
          aria-label="Adjust fuel log"
          title="Add, subtract, or reset logged fuel"
          className={`${buttonClass} ml-auto px-2.5`}
          onClick={onOpenLogModal}
        >
          <Icon name="minus" size={14} />
          <Icon name="plus" size={14} />
        </button>
      </div>

      {/* Unified editable intake history (all sources) */}
      <div className="mt-4 border-t border-edge pt-3.5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-bold tracking-wider text-muted uppercase">
            Today&apos;s intake entries ({foodLogs.length})
          </h3>
          {foodLogs.length > 0 && (
            <span className="text-[11px] text-muted">Edit or remove to recalculate score</span>
          )}
        </div>

        {foodLogs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-edge bg-[#101014] px-3.5 py-3 text-xs text-muted">
            No individual entries saved yet. Tap a quick-add chip or <strong>+ Log Food</strong>{' '}
            to record meals you can edit anytime.
          </p>
        ) : (
          <ul className="space-y-2">
            {foodLogs.map((item) => {
              const isEditing = editingId === item.id
              return (
                <li
                  key={item.id}
                  className="rounded-xl border border-edge bg-[#101014] px-3 py-2.5"
                >
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <input
                        className={`${fieldClass} mt-0 min-h-9 text-xs`}
                        aria-label="Entry name"
                        value={editDraft.name}
                        onChange={(e) =>
                          setEditDraft((prev) => ({ ...prev, name: e.target.value }))
                        }
                      />
                      <div className="grid grid-cols-4 gap-2 text-xs">
                        <label className="text-muted">
                          Protein (g)
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            className={`${fieldClass} mt-1 min-h-9 px-2 text-xs`}
                            value={editDraft.protein}
                            onChange={(e) =>
                              setEditDraft((prev) => ({ ...prev, protein: e.target.value }))
                            }
                          />
                        </label>
                        <label className="text-muted">
                          Carbs (g)
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            className={`${fieldClass} mt-1 min-h-9 px-2 text-xs`}
                            value={editDraft.carbs}
                            onChange={(e) =>
                              setEditDraft((prev) => ({ ...prev, carbs: e.target.value }))
                            }
                          />
                        </label>
                        <label className="text-muted">
                          Fats (g)
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            className={`${fieldClass} mt-1 min-h-9 px-2 text-xs`}
                            value={editDraft.fats}
                            onChange={(e) =>
                              setEditDraft((prev) => ({ ...prev, fats: e.target.value }))
                            }
                          />
                        </label>
                        <label className="text-muted">
                          Water (L)
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            className={`${fieldClass} mt-1 min-h-9 px-2 text-xs`}
                            value={editDraft.hydration}
                            onChange={(e) =>
                              setEditDraft((prev) => ({ ...prev, hydration: e.target.value }))
                            }
                          />
                        </label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          className={`${buttonClass} min-h-9 px-3 text-xs`}
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-lg bg-[#3B82F6] px-3 text-xs font-bold text-white transition hover:bg-[#2563EB]"
                          onClick={() => saveEdit(item)}
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-white">
                            {item.name}
                          </span>
                          <span className="shrink-0 rounded border border-edge bg-[#141418] px-1.5 py-0.5 text-[10px] font-semibold text-muted">
                            {item.meal}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap gap-2 text-xs tabular-nums">
                          {item.kcal > 0 && (
                            <span className="font-semibold text-white">{item.kcal} kcal</span>
                          )}
                          {item.protein > 0 && (
                            <span className="text-[#10B981]">P {item.protein}g</span>
                          )}
                          {item.carbs > 0 && (
                            <span className="text-[#F59E0B]">C {item.carbs}g</span>
                          )}
                          {item.fats > 0 && (
                            <span className="text-muted">F {item.fats}g</span>
                          )}
                          {item.hydration ? (
                            <span className="text-[#62a4ff]">{item.hydration}L water</span>
                          ) : null}
                          <span className="text-muted/80">{item.loggedAt}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Edit ${item.name}`}
                          title="Edit entry"
                          onClick={() => startEdit(item)}
                          className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-edge bg-[#141418] text-muted transition hover:border-[#3B82F6]/60 hover:text-white"
                        >
                          <Icon name="edit" size={14} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${item.name}`}
                          title="Delete entry"
                          onClick={() => onRemoveFoodEntry(item.id)}
                          className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-edge bg-[#141418] text-muted transition hover:border-red-500/40 hover:text-red-400"
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
