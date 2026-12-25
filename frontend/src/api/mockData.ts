import type {
  ActivityLevel,
  BmrEquation,
  FuelSummary,
  HevyConnectionStatus,
  MacroEntry,
  NutrientKey,
  PerformanceInsight,
  RecoveryData,
  RefuelDashboardState,
  SessionWindow,
  TargetBreakdown,
  UserProfile,
  WeightEntry,
} from '../types/refuel'
import { buildDefaultWeightHistory } from '../utils/storage'

export const SESSION_DURATION_MINUTES = 75

export const INITIAL_PROFILE: UserProfile = {
  age: 29,
  heightCm: 175,
  weightKg: 69,
  sex: 'male',
  goal: 'Lean Bulk',
  bmrEquation: 'mifflin',
  bodyFatPct: 16,
  activityLevel: 'moderately_active',
  goalCalorieDelta: 300,
  proteinMultiplier: 1.8,
  fatMultiplier: 0.85,
  creatineEnabled: true,
  trainingTime: '18:00',
}

export const INITIAL_NUTRIENT_LOGS: Record<NutrientKey, number> = {
  protein: 100,
  carbs: 310,
  fats: 46.7,
  fiber: 26,
  hydration: 2.1,
}

export const BMR_EQUATION_META: Record<BmrEquation, { label: string; short: string }> = {
  mifflin: { label: 'Mifflin–St Jeor', short: 'Recommended default' },
  harris: { label: 'Revised Harris–Benedict', short: 'Alternative standard' },
  katch: { label: 'Katch–McArdle', short: 'Uses body fat % (LBM)' },
}

export const ACTIVITY_LEVEL_META: Record<
  ActivityLevel,
  { label: string; description: string; multiplier: number }
> = {
  sedentary: {
    label: 'Sedentary',
    description: 'Desk job, little to no structured exercise',
    multiplier: 1.2,
  },
  lightly_active: {
    label: 'Lightly Active',
    description: 'Lifting 1–3 days/week or light daily walking',
    multiplier: 1.375,
  },
  moderately_active: {
    label: 'Moderately Active',
    description: 'Lifting 3–5 days/week + moderate movement',
    multiplier: 1.55,
  },
  very_active: {
    label: 'Very Active',
    description: 'Intense training 6–7 days/week or physical job',
    multiplier: 1.725,
  },
}

const MACRO_META: Array<{ key: NutrientKey; label: string; unit: 'g' | 'L'; color: string }> = [
  { key: 'protein', label: 'Protein', unit: 'g', color: '#43e4ac' },
  { key: 'carbs', label: 'Carbs', unit: 'g', color: '#f6b94c' },
  { key: 'fats', label: 'Fats', unit: 'g', color: '#d5d6df' },
  { key: 'fiber', label: 'Fiber', unit: 'g', color: '#a5a6b4' },
  { key: 'hydration', label: 'Hydration', unit: 'L', color: '#62a4ff' },
]

export function shiftTime(trainingTime: string, offsetMinutes: number): string {
  const [rawH, rawM] = trainingTime.split(':').map(Number)
  const hh = Number.isFinite(rawH) ? rawH : 18
  const mm = Number.isFinite(rawM) ? rawM : 0
  const total = (((hh * 60 + mm + offsetMinutes) % 1440) + 1440) % 1440
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

function formatShortIsoDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  const date = new Date(y, m - 1, d)
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function formatShortDaysAgo(daysAgo: number, referenceDate = new Date()): string {
  const date = new Date(referenceDate)
  date.setDate(date.getDate() - daysAgo)
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function diffDaysIso(startIso: string, endIso: string): number {
  const [y1, m1, d1] = startIso.split('-').map(Number)
  const [y2, m2, d2] = endIso.split('-').map(Number)
  const a = new Date(y1, (m1 || 1) - 1, d1 || 1).getTime()
  const b = new Date(y2, (m2 || 1) - 1, d2 || 1).getTime()
  return Math.round((b - a) / 86_400_000)
}

export function computeBmr(profile: UserProfile): { bmrKcal: number; equationLabel: string } {
  const equation: BmrEquation = profile.bmrEquation ?? 'mifflin'
  const w = profile.weightKg
  const h = profile.heightCm
  const a = profile.age

  if (equation === 'harris') {
    const raw =
      profile.sex === 'male'
        ? 88.362 + 13.397 * w + 4.799 * h - 5.677 * a
        : 447.593 + 9.247 * w + 3.098 * h - 4.33 * a
    return { bmrKcal: Math.round(raw), equationLabel: BMR_EQUATION_META.harris.label }
  }

  if (equation === 'katch' && typeof profile.bodyFatPct === 'number') {
    const bf = Math.min(60, Math.max(4, profile.bodyFatPct))
    const lbm = w * (1 - bf / 100)
    return { bmrKcal: Math.round(370 + 21.6 * lbm), equationLabel: BMR_EQUATION_META.katch.label }
  }

  const raw = 10 * w + 6.25 * h - 5 * a + (profile.sex === 'male' ? 5 : -161)
  return { bmrKcal: Math.round(raw), equationLabel: BMR_EQUATION_META.mifflin.label }
}

export function computeDefaultGoalDelta(goal: UserProfile['goal']): number {
  if (goal === 'Cut') return -400
  if (goal === 'Lean Bulk') return 300
  return 0
}

export function deriveActivityFromHevy(metrics: {
  workoutsLast4Weeks: number
  weeklyWorkingSets: number
  weeklyMinutes: number
}): {
  level: ActivityLevel
  label: string
  multiplier: number
  reason: string
} {
  if (metrics.workoutsLast4Weeks < 3) {
    return {
      level: 'sedentary',
      label: 'Baseline (Low Hevy Data)',
      multiplier: 1.2,
      reason: `Only ${metrics.workoutsLast4Weeks} recent Hevy workouts (${metrics.weeklyWorkingSets} sets · ${metrics.weeklyMinutes} min/wk). Using conservative ×1.2 baseline until 3+ sessions sync.`,
    }
  }
  const perWeek = metrics.workoutsLast4Weeks / 4
  const level: ActivityLevel =
    perWeek >= 5.5 || metrics.weeklyMinutes >= 360 || metrics.weeklyWorkingSets >= 90
      ? 'very_active'
      : perWeek >= 3 || metrics.weeklyMinutes >= 180 || metrics.weeklyWorkingSets >= 50
        ? 'moderately_active'
        : 'lightly_active'
  const meta = ACTIVITY_LEVEL_META[level]
  return {
    level,
    label: meta.label,
    multiplier: meta.multiplier,
    reason: `Auto-computed from Hevy: ${perWeek.toFixed(1)} sessions/wk · ${metrics.weeklyWorkingSets} working sets · ${metrics.weeklyMinutes} min/wk`,
  }
}

export function computeFuelSummary(
  profile: UserProfile,
  logs: Record<NutrientKey, number>,
  limitedData: boolean,
): FuelSummary {
  const { bmrKcal, equationLabel } = computeBmr(profile)
  const recentWorkoutsCount = limitedData ? 2 : 12
  const weeklyWorkingSets = limitedData ? 18 : 66
  const weeklyMinutes = limitedData ? 65 : 225

  // Dynamically derive activity multiplier from Hevy workout data (no static dropdown)
  const derived = deriveActivityFromHevy({
    workoutsLast4Weeks: recentWorkoutsCount,
    weeklyWorkingSets,
    weeklyMinutes,
  })
  const tdeeKcal = Math.round(bmrKcal * derived.multiplier)
  const baselineActivityKcal = tdeeKcal - bmrKcal

  const trainingLoadKcal = 0 // Incorporated in TDEE activity multiplier
  const goalAdjustmentKcal =
    typeof profile.goalCalorieDelta === 'number'
      ? profile.goalCalorieDelta
      : computeDefaultGoalDelta(profile.goal)

  const estimatedTotalKcal = tdeeKcal + goalAdjustmentKcal
  const finalTargetKcal = Math.max(1200, estimatedTotalKcal)

  // Macro & Fiber Allocation Rules (exact spec order)
  const defaultProteinMult = profile.goal === 'Cut' ? 2.1 : 1.8
  const proteinMultiplier = Math.min(
    2.2,
    Math.max(1.6, profile.proteinMultiplier ?? defaultProteinMult),
  )
  const fatMultiplier = Math.min(1.0, Math.max(0.7, profile.fatMultiplier ?? 0.85))

  const proteinTarget = Math.round(profile.weightKg * proteinMultiplier)
  const proteinKcal = proteinTarget * 4

  const fatTarget = Math.round(profile.weightKg * fatMultiplier)
  const fatKcal = fatTarget * 9

  const remainingKcal = Math.max(0, finalTargetKcal - (proteinKcal + fatKcal))
  const carbsTarget = Math.round(remainingKcal / 4)
  const carbFloorWarning =
    carbsTarget < 100
      ? `Carbs are below 100g (${carbsTarget}g). Consider lowering fat multiplier or raising calories for gym performance.`
      : undefined

  const fiberTarget = Math.round((finalTargetKcal / 1000) * 14)
  const sessionWaterBonus = (weeklyMinutes / 7) * 0.01
  const hydrationTarget = Math.round((profile.weightKg * 0.035 + 0.8 + sessionWaterBonus) * 10) / 10

  const targetByKey: Record<NutrientKey, number> = {
    protein: proteinTarget,
    carbs: carbsTarget,
    fats: fatTarget,
    fiber: fiberTarget,
    hydration: hydrationTarget,
  }

  const macros: MacroEntry[] = MACRO_META.map((meta) => ({
    ...meta,
    current: logs[meta.key],
    target: targetByKey[meta.key],
  }))

  const caloriesConsumed = Math.round(4 * (logs.protein + logs.carbs) + 9 * logs.fats)
  const completionPct = Math.round((caloriesConsumed / finalTargetKcal) * 100)

  const breakdown: TargetBreakdown = {
    bmrKcal,
    bmrEquationLabel: equationLabel,
    baselineActivityKcal,
    activityLevelLabel: derived.label,
    activityMultiplier: derived.multiplier,
    activitySource: 'hevy',
    activityReason: derived.reason,
    trainingLoadKcal,
    goalAdjustmentKcal,
    minimumFloorAdjustmentKcal: finalTargetKcal - estimatedTotalKcal,
    estimatedTotalKcal,
    finalTargetKcal,
    carbFloorWarning,
    confidence: limitedData ? 'low' : 'high',
    recentWorkoutsCount,
    weeklyWorkingSets,
    weeklyMinutes,
  }

  return {
    caloriesConsumed,
    targetKcal: finalTargetKcal,
    completionPct,
    macros,
    breakdown,
  }
}

export function buildSessionWindows(trainingTime: string): SessionWindow[] {
  return [
    {
      type: 'pre',
      label: 'PRE-WORKOUT',
      time: shiftTime(trainingTime, -120),
      shiftLabel: 'T−2h',
      title: 'Prime with easy carbs',
      description: 'Prioritize 40–60g of easy carbs before your heavy push session.',
      tone: '#f6b94c',
    },
    {
      type: 'post',
      label: 'POST-WORKOUT',
      time: shiftTime(trainingTime, SESSION_DURATION_MINUTES + 30),
      shiftLabel: 'T+30m',
      title: 'Refuel and rehydrate',
      description: 'Aim for ~30g protein post-session, plus water to rehydrate.',
      tone: '#62a4ff',
    },
  ]
}

interface SharedWeightTrend {
  entries: WeightEntry[]
  currentWeightKg: number
  deltaKg: number
  deltaPctPerWeek: number
  spanDays: number
  hasEnoughSpan: boolean
  startLabel: string
  endLabel: string
  series: number[]
}

export function computeSharedWeightTrend(
  rawEntries: WeightEntry[],
  fallbackWeightKg: number,
): SharedWeightTrend {
  const sorted = [...rawEntries]
    .filter((e) => Number.isFinite(e.weightKg) && e.weightKg > 0 && Boolean(e.date))
    .sort((a, b) => a.date.localeCompare(b.date))

  // Restrict trend window to last 28 days (if entries exist inside it)
  const latestDate = sorted[sorted.length - 1]?.date
  const entries = latestDate
    ? sorted.filter((e) => diffDaysIso(e.date, latestDate) <= 28)
    : []

  if (entries.length === 0) {
    return {
      entries: [],
      currentWeightKg: fallbackWeightKg,
      deltaKg: 0,
      deltaPctPerWeek: 0,
      spanDays: 0,
      hasEnoughSpan: false,
      startLabel: formatShortDaysAgo(27),
      endLabel: formatShortDaysAgo(0),
      series: [fallbackWeightKg],
    }
  }

  const first = entries[0]
  const last = entries[entries.length - 1]
  const spanDays = Math.max(0, diffDaysIso(first.date, last.date))
  const deltaKg = Math.round((last.weightKg - first.weightKg) * 10) / 10
  const weeks = spanDays > 0 ? spanDays / 7 : 0
  const deltaPct = first.weightKg > 0 ? (deltaKg / first.weightKg) * 100 : 0
  const deltaPctPerWeek =
    weeks > 0 ? Math.round((deltaPct / weeks) * 10) / 10 : 0

  return {
    entries,
    currentWeightKg: last.weightKg,
    deltaKg,
    deltaPctPerWeek,
    spanDays,
    hasEnoughSpan: entries.length >= 2 && spanDays >= 7,
    startLabel: formatShortIsoDate(first.date),
    endLabel: formatShortIsoDate(last.date),
    series: entries.map((e) => e.weightKg),
  }
}

export function computeCheckInAdvice(
  profile: UserProfile,
  trend: SharedWeightTrend,
): { title: string; message: string } {
  const { deltaPctPerWeek, deltaKg } = trend
  const pctStr = `${deltaPctPerWeek > 0 ? '+' : ''}${deltaPctPerWeek.toFixed(1)}%/wk`

  if (profile.goal === 'Lean Bulk') {
    if (deltaPctPerWeek < 0.25) {
      return {
        title: 'Lean bulk below target pace',
        message: `Weekly change is ${pctStr} (${deltaKg >= 0 ? '+' : ''}${deltaKg} kg). Recommend +150 kcal from carbs if stalled across 2 check-ins.`,
      }
    }
    if (deltaPctPerWeek <= 0.5) {
      return {
        title: 'On track for lean muscle gain',
        message: `Weekly change is ${pctStr} (${deltaKg >= 0 ? '+' : ''}${deltaKg} kg). Stay consistent with current targets.`,
      }
    }
    return {
      title: 'Gaining faster than target',
      message: `Weekly change is ${pctStr} (${deltaKg >= 0 ? '+' : ''}${deltaKg} kg). Recommend −150 kcal to minimize excess fat gain.`,
    }
  }

  if (profile.goal === 'Cut') {
    if (deltaPctPerWeek > -0.5) {
      return {
        title: 'Fat-loss pace below target',
        message: `Weekly change is ${pctStr}. Recommend −150 kcal (from carbs/fats, keeping protein fixed).`,
      }
    }
    if (deltaPctPerWeek >= -1.0) {
      return {
        title: 'Optimal fat-loss pace',
        message: `Weekly change is ${pctStr}. Keep protein high and maintain your current deficit.`,
      }
    }
    return {
      title: 'Losing weight too quickly',
      message: `Weekly change is ${pctStr}. Recommend +150 kcal to protect muscle retention and gym performance.`,
    }
  }

  // Recomp
  if (Math.abs(deltaPctPerWeek) <= 0.3) {
    return {
      title: 'On track for body recomposition',
      message: `Weekly change is ${pctStr} (${deltaKg >= 0 ? '+' : ''}${deltaKg} kg). Maintenance intake looks dialed in.`,
    }
  }
  return {
    title: 'Weight drifting from maintenance',
    message: `Weekly change is ${pctStr}. Adjust daily intake by ~150 kcal toward maintenance for steady recomposition.`,
  }
}

export function buildRecoveryData(
  profile: UserProfile,
  creatineLoggedToday: boolean,
  creatineStreakDays: number,
  weightHistory: WeightEntry[],
): RecoveryData {
  const trend = computeSharedWeightTrend(weightHistory, profile.weightKg)
  const deltaSign = trend.deltaKg > 0 ? '+' : ''
  const note =
    trend.deltaKg > 0
      ? `${deltaSign}${trend.deltaKg} kg over ${trend.spanDays || 1} days could reflect water retention as creatine stores build, not necessarily fat gain.`
      : `Trend reflects your shared weigh-in log (${trend.startLabel} – ${trend.endLabel}).`

  return {
    creatineLoggedToday,
    creatineStreakDays,
    creatineEnabled: profile.creatineEnabled,
    currentWeightKg: trend.currentWeightKg,
    weightDeltaKg: trend.deltaKg,
    saturationWindowDays: trend.spanDays || 14,
    weightSeries: trend.series,
    weightEntries: trend.entries,
    windowStartLabel: trend.startLabel,
    windowEndLabel: trend.endLabel,
    note,
  }
}

export function buildPerformanceInsight(
  profile: UserProfile,
  weightHistory: WeightEntry[],
  limitedDataFlag: boolean,
): PerformanceInsight {
  const workoutsLogged = limitedDataFlag ? 2 : 12
  const workoutsRequired = 3
  const trend = computeSharedWeightTrend(
    limitedDataFlag ? weightHistory.slice(-1) : weightHistory,
    profile.weightKg,
  )

  const insufficientWorkouts = workoutsLogged < workoutsRequired
  const insufficientWeighIns = !trend.hasEnoughSpan
  const limitedData = insufficientWorkouts || insufficientWeighIns
  const hasVolumeTrend = !insufficientWorkouts

  const bwArrow = trend.deltaKg > 0 ? '↑' : trend.deltaKg < 0 ? '↓' : '→'
  const bwSign = trend.deltaKg > 0 ? '+' : ''
  const bodyweightDeltaLabel = insufficientWeighIns
    ? '—'
    : `${bwArrow} ${bwSign}${trend.deltaKg} kg (${bwSign}${trend.deltaPctPerWeek.toFixed(1)}%/wk)`

  let alertTitle: string
  let alertMessage: string

  if (insufficientWeighIns) {
    const count = trend.entries.length
    alertTitle = 'Collecting data'
    alertMessage = `Collecting data (${count}/2 weigh-ins) — add another weigh-in at least 7 days apart to unlock Fuel vs. Performance insights.`
  } else if (insufficientWorkouts) {
    alertTitle = 'Collecting workout data'
    alertMessage = `${workoutsLogged}/${workoutsRequired} workouts logged. Keep lifting to unlock Fuel vs. Performance insights.`
  } else {
    const advice = computeCheckInAdvice(profile, trend)
    alertTitle = advice.title
    alertMessage = advice.message
  }

  return {
    limitedData,
    hasVolumeTrend,
    insufficientWeighIns,
    weighInsCount: trend.entries.length,
    weighInsRequired: 2,
    workoutsLogged,
    workoutsRequired,
    windowLabel: 'Last 28 days',
    windowStartLabel: trend.startLabel,
    windowEndLabel: trend.endLabel,
    volumeDeltaLabel: hasVolumeTrend ? '↓ −6.2% vs prior 2 wks' : '—',
    volumeSeries: [5, 5.8, 5.5, 6.1, 5.4, 5.8, 4.6, 4.8, 4.1],
    bodyweightDeltaLabel,
    bodyweightDeltaKg: trend.deltaKg,
    bodyweightDeltaPctPerWeek: trend.deltaPctPerWeek,
    bodyweightSeries: trend.series,
    weightEntries: trend.entries,
    alertTitle,
    alertMessage,
  }
}

export function buildHevyStatus(
  profile: UserProfile,
  limitedData: boolean,
): HevyConnectionStatus {
  return {
    connected: true,
    mode: 'demo',
    athleteName: 'Alex Morgan',
    athleteInitials: 'AM',
    lastSyncedAt: new Date().toISOString(),
    recentWorkoutsCount: limitedData ? 2 : 12,
    weeklyWorkingSets: limitedData ? 18 : 66,
    weeklyMinutes: limitedData ? 65 : 225,
    nextSession: {
      title: 'Heavy Push Day',
      sets: 22,
      durationMinutes: SESSION_DURATION_MINUTES,
      startTime: profile.trainingTime,
    },
  }
}

export function buildMockDashboardState(params: {
  profile: UserProfile
  logs: Record<NutrientKey, number>
  creatineLoggedToday: boolean
  creatineStreakDays?: number
  weightHistory?: WeightEntry[]
  fuelPingsEnabled: boolean
  limitedData: boolean
}): RefuelDashboardState {
  const {
    profile,
    logs,
    creatineLoggedToday,
    creatineStreakDays = creatineLoggedToday ? 12 : 11,
    weightHistory = buildDefaultWeightHistory(),
    fuelPingsEnabled,
    limitedData,
  } = params
  return {
    profile,
    hevy: buildHevyStatus(profile, limitedData),
    fuel: computeFuelSummary(profile, logs, limitedData),
    sessionWindows: buildSessionWindows(profile.trainingTime),
    recovery: buildRecoveryData(profile, creatineLoggedToday, creatineStreakDays, weightHistory),
    insights: buildPerformanceInsight(profile, weightHistory, limitedData),
    fuelPingsEnabled,
  }
}
