import type { FoodLogItem, NutrientKey, UserProfile, WeightEntry } from '../types/refuel'

const STORAGE_KEY = 'refuel_for_hevy_store_v1'

export interface PersistedRefuelStore {
  lastResetDate: string // YYYY-MM-DD (local)
  profile: UserProfile
  logs: Record<NutrientKey, number>
  foodLogs: FoodLogItem[]
  weightHistory: WeightEntry[]
  creatineLoggedToday: boolean
  creatineStreakDays: number
  fuelPingsEnabled: boolean
  limitedData: boolean
}

export const ZERO_NUTRIENT_LOGS: Record<NutrientKey, number> = {
  protein: 0,
  carbs: 0,
  fats: 0,
  fiber: 0,
  hydration: 0,
}

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatDateDaysAgo(daysAgo: number, ref = new Date()): string {
  const d = new Date(ref)
  d.setDate(d.getDate() - daysAgo)
  return getTodayKey(d)
}

export function buildDefaultWeightHistory(): WeightEntry[] {
  // Single source of truth: 28-day history with realistic slight upward trend (+1.1 kg)
  return [
    { date: formatDateDaysAgo(27), weightKg: 67.9 },
    { date: formatDateDaysAgo(21), weightKg: 68.1 },
    { date: formatDateDaysAgo(14), weightKg: 68.3 },
    { date: formatDateDaysAgo(7), weightKg: 68.7 },
    { date: formatDateDaysAgo(0), weightKg: 69.0 },
  ]
}

export function resetDailyBaselines(
  store: PersistedRefuelStore,
  todayKey = getTodayKey(),
): PersistedRefuelStore {
  return {
    ...store,
    lastResetDate: todayKey,
    logs: { ...ZERO_NUTRIENT_LOGS },
    foodLogs: [],
    creatineLoggedToday: false,
  }
}

export function loadPersistedStore(
  defaults: Omit<PersistedRefuelStore, 'lastResetDate'>,
): PersistedRefuelStore {
  const todayKey = getTodayKey()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return {
        ...defaults,
        lastResetDate: todayKey,
      }
    }
    const parsed = JSON.parse(raw) as Partial<PersistedRefuelStore>
    const merged: PersistedRefuelStore = {
      lastResetDate: typeof parsed.lastResetDate === 'string' ? parsed.lastResetDate : todayKey,
      profile: { ...defaults.profile, ...(parsed.profile ?? {}) },
      logs: { ...ZERO_NUTRIENT_LOGS, ...(parsed.logs ?? {}) },
      foodLogs: Array.isArray(parsed.foodLogs) ? parsed.foodLogs : [],
      weightHistory:
        Array.isArray(parsed.weightHistory) && parsed.weightHistory.length > 0
          ? parsed.weightHistory
          : defaults.weightHistory,
      creatineLoggedToday: Boolean(parsed.creatineLoggedToday),
      creatineStreakDays:
        typeof parsed.creatineStreakDays === 'number'
          ? parsed.creatineStreakDays
          : defaults.creatineStreakDays,
      fuelPingsEnabled: Boolean(parsed.fuelPingsEnabled),
      limitedData: Boolean(parsed.limitedData),
    }

    // Automatic new-day baseline reset
    if (merged.lastResetDate !== todayKey) {
      const reset = resetDailyBaselines(merged, todayKey)
      savePersistedStore(reset)
      return reset
    }

    return merged
  } catch {
    return {
      ...defaults,
      lastResetDate: todayKey,
    }
  }
}

export function savePersistedStore(store: PersistedRefuelStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Ignore storage quota / private-browsing errors
  }
}
