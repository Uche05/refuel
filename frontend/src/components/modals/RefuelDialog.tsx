import { useEffect, useRef, useState } from 'react'
import type { MacroEntry, ModalKind, NutrientKey, SessionWindow } from '../../types/refuel'
import { getTodayKey } from '../../utils/storage'
import {
  getNotificationPermission,
  requestNotificationPermission,
  showBrowserNotification,
} from '../../utils/notifications'
import { Icon } from '../ui/Icon'
import { buttonClass, fieldClass, primaryButtonClass } from '../ui/styles'

export interface RefuelDialogProps {
  modal: ModalKind
  macros: MacroEntry[]
  windows: SessionWindow[]
  currentWeightKg: number
  fuelPingsEnabled: boolean
  onClose: () => void
  onLogNutrient: (nutrient: NutrientKey, delta: number) => void
  onResetAllFuel: () => void
  onLogWeight: (weightKg: number, date?: string) => void
  onToggleFuelPings: () => void
  onExportIcs: () => void
}

export function RefuelDialog({
  modal,
  macros,
  windows,
  currentWeightKg,
  fuelPingsEnabled,
  onClose,
  onLogNutrient,
  onResetAllFuel,
  onLogWeight,
  onToggleFuelPings,
  onExportIcs,
}: RefuelDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [selectedKey, setSelectedKey] = useState<NutrientKey | 'all'>('protein')
  const [amount, setAmount] = useState('30')
  const [weightInput, setWeightInput] = useState(String(currentWeightKg))
  const [weightDate, setWeightDate] = useState(getTodayKey())

  useEffect(() => {
    setWeightInput(String(currentWeightKg))
  }, [currentWeightKg, modal])

  useEffect(() => {
    const dialogEl = dialogRef.current
    if (!dialogEl) return
    const isThisModalOpen = modal === 'log' || modal === 'pings' || modal === 'weight'
    if (isThisModalOpen && !dialogEl.open) {
      dialogEl.showModal()
    } else if (!isThisModalOpen && dialogEl.open) {
      dialogEl.close()
    }
  }, [modal])

  const selectedMacro =
    selectedKey === 'all' ? undefined : macros.find((m) => m.key === selectedKey) ?? macros[0]
  const parsedAmount = Number(amount)
  const isValidAmount = Number.isFinite(parsedAmount) && parsedAmount > 0

  const parsedWeight = Number(weightInput)
  const isValidWeight = Number.isFinite(parsedWeight) && parsedWeight >= 35 && parsedWeight <= 250

  const preTime = windows.find((w) => w.type === 'pre')?.time ?? '16:00'
  const postTime = windows.find((w) => w.type === 'post')?.time ?? '19:45'

  const heading =
    modal === 'log'
      ? 'Adjust your fuel'
      : modal === 'weight'
        ? 'Log bodyweight'
        : 'Fuel ping preview'

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="dialog-heading"
      onClose={onClose}
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-edge bg-panel p-5 text-white backdrop:bg-black/75"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="dialog-heading" className="text-xl font-bold">
          {heading}
        </h2>
        <button className={buttonClass} autoFocus aria-label="Close dialog" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>

      {modal === 'log' && (
        <form className="mt-3 space-y-3" onSubmit={(e) => e.preventDefault()}>
          <label className="block text-sm font-semibold">
            Nutrient
            <select
              className={fieldClass}
              value={selectedKey}
              onChange={(event) => {
                const nextKey = event.target.value as NutrientKey | 'all'
                setSelectedKey(nextKey)
                if (nextKey === 'hydration') setAmount('0.5')
                else if (nextKey !== 'all') setAmount('30')
              }}
            >
              {macros.map((macro) => (
                <option key={macro.key} value={macro.key}>
                  {macro.label}
                </option>
              ))}
              <option value="all">All (reset daily totals to 0)</option>
            </select>
          </label>

          {selectedKey === 'all' ? (
            <div className="space-y-3 pt-1">
              <p className="rounded-lg border border-[#564126] bg-[#231c13] p-3 text-xs leading-relaxed text-[#ffd185]">
                Resets Protein, Carbs, Fats, Fiber, Hydration, and Logged Today back to 0. Your
                profile, weight history, and settings stay saved.
              </p>
              <button
                type="button"
                className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-red-500/40 bg-red-500/15 px-4 text-sm font-bold text-red-300 transition hover:bg-red-500/25"
                onClick={() => {
                  onResetAllFuel()
                  onClose()
                }}
              >
                <Icon name="trash" size={16} />
                Reset All to 0
              </button>
            </div>
          ) : (
            <>
              <label className="block text-sm font-semibold">
                Amount ({selectedMacro?.unit ?? 'g'})
                <input
                  className={fieldClass}
                  type="number"
                  value={amount}
                  min=".01"
                  step=".01"
                  onChange={(event) => setAmount(event.target.value)}
                />
              </label>

              <div className="flex gap-2">
                {(
                  [
                    { sign: -1, label: 'Subtract', icon: 'minus' },
                    { sign: 1, label: 'Add', icon: 'plus' },
                  ] as const
                ).map((action) => (
                  <button
                    key={action.sign}
                    type="button"
                    className={`${buttonClass} grow disabled:cursor-not-allowed disabled:text-muted`}
                    disabled={!isValidAmount}
                    onClick={() => {
                      onLogNutrient(selectedKey, parsedAmount * action.sign)
                      onClose()
                    }}
                  >
                    <Icon name={action.icon} size={16} />
                    {action.label}
                  </button>
                ))}
              </div>

              <div className="border-t border-edge pt-3">
                <button
                  type="button"
                  className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-edge text-xs font-semibold text-muted transition hover:border-red-500/40 hover:text-red-300"
                  onClick={() => {
                    onResetAllFuel()
                    onClose()
                  }}
                >
                  <Icon name="trash" size={14} />
                  Reset All Today to 0
                </button>
              </div>
            </>
          )}
        </form>
      )}

      {modal === 'weight' && (
        <form
          className="mt-3 space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!isValidWeight) return
            onLogWeight(parsedWeight, weightDate)
            onClose()
          }}
        >
          <p className="text-xs leading-relaxed text-muted">
            Weigh-ins update both <strong>Fuel vs. performance</strong> and{' '}
            <strong>Creatine &amp; bodyweight</strong> from the same history.
          </p>
          <label className="block text-sm font-semibold">
            Bodyweight (kg)
            <input
              className={fieldClass}
              type="number"
              min="35"
              max="250"
              step="0.1"
              required
              value={weightInput}
              onChange={(event) => setWeightInput(event.target.value)}
            />
          </label>
          <label className="block text-sm font-semibold">
            Date
            <input
              className={fieldClass}
              type="date"
              required
              value={weightDate}
              onChange={(event) => setWeightDate(event.target.value)}
            />
          </label>
          {!isValidWeight && (
            <p className="text-xs text-[#F59E0B]">Enter a weight between 35.0 and 250.0 kg.</p>
          )}
          <button
            type="submit"
            disabled={!isValidWeight}
            className={`${primaryButtonClass} w-full disabled:cursor-not-allowed disabled:opacity-50`}
          >
            <Icon name="plus" size={16} />
            Save Weigh-In
          </button>
        </form>
      )}

      {modal === 'pings' && (
        <div className="mt-3 space-y-3 text-sm text-muted">
          <p>
            Enable browser notifications for in-app fuel reminders (pre-workout, post-workout,
            hydration &amp; creatine). For background push when the app is closed, add Web Push /
            FCM in the Android build.
          </p>
          <div className="rounded-lg border border-edge bg-[#101014] p-3 text-white">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-muted uppercase">Browser permission</span>
              <span className="rounded bg-[#141418] px-2 py-0.5 font-semibold text-[#a9ceff]">
                {getNotificationPermission()}
              </span>
            </div>
            <div className="mt-2 text-sm tabular-nums">
              Pre-workout · {preTime}
              <br />
              Post-workout · {postTime}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              className={primaryButtonClass}
              aria-pressed={fuelPingsEnabled}
              onClick={onToggleFuelPings}
            >
              {fuelPingsEnabled ? 'Disable Fuel Pings' : 'Enable Fuel Pings'}
            </button>
            <button
              type="button"
              className={buttonClass}
              onClick={async () => {
                const perm = await requestNotificationPermission()
                if (perm === 'granted') {
                  showBrowserNotification(
                    `Pre-workout fuel · ${preTime}`,
                    'Prioritize 40–60g of easy carbs before your Hevy session.',
                  )
                }
              }}
            >
              Send Test Notification
            </button>
            <button className={buttonClass} onClick={onExportIcs}>
              Export .ics
            </button>
          </div>
        </div>
      )}
    </dialog>
  )
}
