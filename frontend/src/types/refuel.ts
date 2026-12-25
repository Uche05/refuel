export type ViewId = 'dashboard' | 'session' | 'insights' | 'target' | 'onboarding' | 'connect'

export type BiologicalSex = 'male' | 'female'

export type FitnessGoal = 'Cut' | 'Recomp' | 'Lean Bulk'

export type BmrEquation = 'mifflin' | 'harris' | 'katch'

export type ActivityLevel =
  | 'sedentary'
  | 'lightly_active'
  | 'moderately_active'
  | 'very_active'

export interface WeightEntry {
  date: string // YYYY-MM-DD
  weightKg: number
}

export type NutrientKey = 'protein' | 'carbs' | 'fats' | 'fiber' | 'hydration'

export type ModalKind = 'pings' | 'log' | 'log-food' | 'weight' | null

export type MealContext = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack/Brunch'

export type FoodLogSource =
  | 'voice-text'
  | 'common-meal'
  | 'open-food-facts'
  | 'quick-add'
  | 'manual'

export interface FoodMacroItem {
  name: string
  kcal: number
  protein: number
  carbs: number
  fats: number
  fiber?: number
  hydration?: number
  servingLabel?: string
}

export interface FoodLogItem extends FoodMacroItem {
  id: string
  meal: MealContext
  loggedAt: string
  source: FoodLogSource
}

export interface OpenFoodFactsItem extends FoodMacroItem {
  code: string
  brand?: string
  category: 'Protein & Dairy' | 'Grains & Bread' | 'Snacks & Drinks' | 'Fruits & Pantry'
}

export interface UserProfile {
  age: number
  heightCm: number
  weightKg: number
  sex: BiologicalSex
  goal: FitnessGoal
  bmrEquation?: BmrEquation
  bodyFatPct?: number
  activityLevel?: ActivityLevel
  goalCalorieDelta?: number
  proteinMultiplier?: number
  fatMultiplier?: number
  creatineEnabled: boolean
  trainingTime: string // HH:mm 24h format
}

export interface HevySessionSummary {
  title: string
  sets: number
  durationMinutes: number
  startTime: string
}

export interface HevyConnectionStatus {
  connected: boolean
  mode: 'demo' | 'oauth'
  athleteName: string
  athleteInitials: string
  lastSyncedAt: string | null
  recentWorkoutsCount: number
  weeklyWorkingSets: number
  weeklyMinutes: number
  nextSession: HevySessionSummary
}

export interface MacroEntry {
  key: NutrientKey
  label: string
  unit: 'g' | 'L'
  color: string
  current: number
  target: number
}

export interface TargetBreakdown {
  bmrKcal: number
  bmrEquationLabel?: string
  baselineActivityKcal: number
  activityLevelLabel?: string
  activityMultiplier?: number
  activitySource?: 'hevy' | 'manual'
  activityReason?: string
  trainingLoadKcal: number
  goalAdjustmentKcal: number
  minimumFloorAdjustmentKcal: number
  estimatedTotalKcal: number
  finalTargetKcal: number
  carbFloorWarning?: string
  confidence: 'high' | 'low'
  recentWorkoutsCount: number
  weeklyWorkingSets: number
  weeklyMinutes: number
}

export interface FuelSummary {
  caloriesConsumed: number
  targetKcal: number
  completionPct: number
  macros: MacroEntry[]
  breakdown: TargetBreakdown
}

export interface SessionWindow {
  type: 'pre' | 'post'
  label: string
  time: string
  shiftLabel: string
  title: string
  description: string
  tone: string
}

export interface RecoveryData {
  creatineLoggedToday: boolean
  creatineStreakDays: number
  creatineEnabled: boolean
  currentWeightKg: number
  weightDeltaKg: number
  saturationWindowDays: number
  weightSeries: number[]
  weightEntries: WeightEntry[]
  windowStartLabel: string
  windowEndLabel: string
  note: string
}

export interface PerformanceInsight {
  limitedData: boolean
  hasVolumeTrend: boolean
  insufficientWeighIns: boolean
  weighInsCount: number
  weighInsRequired: number
  workoutsLogged: number
  workoutsRequired: number
  windowLabel: string
  windowStartLabel: string
  windowEndLabel: string
  volumeDeltaLabel: string
  volumeSeries: number[]
  bodyweightDeltaLabel: string
  bodyweightDeltaKg: number
  bodyweightDeltaPctPerWeek: number
  bodyweightSeries: number[]
  weightEntries: WeightEntry[]
  alertTitle: string
  alertMessage: string
}

export interface RefuelDashboardState {
  profile: UserProfile
  hevy: HevyConnectionStatus
  fuel: FuelSummary
  sessionWindows: SessionWindow[]
  recovery: RecoveryData
  insights: PerformanceInsight
  fuelPingsEnabled: boolean
}

export interface LogNutrientRequest {
  nutrient: NutrientKey
  delta: number
}

export interface UpdateProfileRequest {
  profile: UserProfile
}

export interface ToggleCreatineRequest {
  logged: boolean
}

export interface ToggleFuelPingsRequest {
  enabled: boolean
}

export interface HevyOAuthStartResponse {
  mode: 'demo' | 'oauth'
  authorizeUrl?: string
  state?: RefuelDashboardState
}

export interface ApiErrorPayload {
  detail: string
  code?: string
}
