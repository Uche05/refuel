import { parseFoodSentence } from '../data/foodCatalog'
import type {
  ApiErrorPayload,
  FoodLogItem,
  FoodMacroItem,
  HevyOAuthStartResponse,
  LogNutrientRequest,
  MealContext,
  RefuelDashboardState,
  ToggleCreatineRequest,
  ToggleFuelPingsRequest,
  UpdateProfileRequest,
} from '../types/refuel'
import {
  ZERO_NUTRIENT_LOGS,
  buildDefaultWeightHistory,
  getTodayKey,
  loadPersistedStore,
  resetDailyBaselines,
  savePersistedStore,
  type PersistedRefuelStore,
} from '../utils/storage'
import {
  INITIAL_NUTRIENT_LOGS,
  INITIAL_PROFILE,
  buildMockDashboardState,
} from './mockData'

const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API !== 'false'
const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '')
const API_BASE_URL = RAW_API_BASE.endsWith('/api/v1') ? RAW_API_BASE : `${RAW_API_BASE}/api/v1`

export class RefuelApiError extends Error {
  status: number
  code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'RefuelApiError'
    this.status = status
    this.code = code
  }
}

let mockStore: PersistedRefuelStore = loadPersistedStore({
  profile: { ...INITIAL_PROFILE },
  logs: { ...INITIAL_NUTRIENT_LOGS },
  foodLogs: [],
  weightHistory: buildDefaultWeightHistory(),
  creatineLoggedToday: true,
  creatineStreakDays: 12,
  fuelPingsEnabled: false,
  limitedData: false,
})

function persist(): void {
  savePersistedStore(mockStore)
}

function ensureCurrentDay(): void {
  const todayKey = getTodayKey()
  if (mockStore.lastResetDate !== todayKey) {
    mockStore = resetDailyBaselines(mockStore, todayKey)
    persist()
  }
}

const SESSION_TOKEN_KEY = 'refuel_session_token'

function captureSessionTokenFromUrl(): void {
  if (typeof window === 'undefined') return
  const params = new URLSearchParams(window.location.search)
  const token = params.get('session')
  if (token) {
    try {
      window.localStorage.setItem(SESSION_TOKEN_KEY, token)
    } catch {
      // Ignore storage restrictions
    }
    params.delete('session')
    const cleanQuery = params.toString()
    const cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`
    window.history.replaceState({}, '', cleanUrl)
  }
}

captureSessionTokenFromUrl()

function getSessionToken(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(SESSION_TOKEN_KEY)
  } catch {
    return null
  }
}

async function httpRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getSessionToken()
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    ...init,
  })

  if (!response.ok) {
    let payload: ApiErrorPayload | null = null
    try {
      payload = (await response.json()) as ApiErrorPayload
    } catch {
      // Ignore non-JSON error body
    }
    throw new RefuelApiError(
      payload?.detail || `Request failed (${response.status})`,
      response.status,
      payload?.code,
    )
  }

  return (await response.json()) as T
}

export const refuelApi = {
  isMockMode: USE_MOCK_API,

  getPersistedFoodLogs(): FoodLogItem[] {
    if (!USE_MOCK_API) return []
    ensureCurrentDay()
    return mockStore.foodLogs
  },

  persistFoodLogs(foodLogs: FoodLogItem[]): void {
    if (!USE_MOCK_API) return
    mockStore = { ...mockStore, foodLogs }
    persist()
  },

  async getDashboardState(options?: { simulateLowData?: boolean }): Promise<RefuelDashboardState> {
    if (USE_MOCK_API) {
      ensureCurrentDay()
      if (typeof options?.simulateLowData === 'boolean') {
        mockStore = { ...mockStore, limitedData: options.simulateLowData }
        persist()
      }
      return buildMockDashboardState(mockStore)
    }

    const query = options?.simulateLowData ? '?simulate_low_data=true' : ''
    return httpRequest<RefuelDashboardState>(`/dashboard${query}`)
  },

  async updateProfile(payload: UpdateProfileRequest): Promise<RefuelDashboardState> {
    if (USE_MOCK_API) {
      ensureCurrentDay()
      mockStore = { ...mockStore, profile: { ...payload.profile } }
      persist()
      return buildMockDashboardState(mockStore)
    }

    return httpRequest<RefuelDashboardState>('/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  async logNutrient(payload: LogNutrientRequest): Promise<RefuelDashboardState> {
    if (USE_MOCK_API) {
      ensureCurrentDay()
      const current = mockStore.logs[payload.nutrient] ?? 0
      mockStore = {
        ...mockStore,
        logs: {
          ...mockStore.logs,
          [payload.nutrient]: Math.max(0, Math.round((current + payload.delta) * 100) / 100),
        },
      }
      persist()
      return buildMockDashboardState(mockStore)
    }

    return httpRequest<RefuelDashboardState>('/fuel/log', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async resetAllFuel(): Promise<RefuelDashboardState> {
    if (USE_MOCK_API) {
      mockStore = {
        ...mockStore,
        lastResetDate: getTodayKey(),
        logs: { ...ZERO_NUTRIENT_LOGS },
        foodLogs: [],
      }
      persist()
      return buildMockDashboardState(mockStore)
    }

    return httpRequest<RefuelDashboardState>('/fuel/reset', {
      method: 'POST',
    })
  },

  async logWeight(payload: {
    weightKg: number
    date?: string
  }): Promise<RefuelDashboardState> {
    if (USE_MOCK_API) {
      ensureCurrentDay()
      const entryDate = payload.date || getTodayKey()
      const clampedWeight = Math.min(250, Math.max(35, Math.round(payload.weightKg * 10) / 10))
      const withoutSameDay = mockStore.weightHistory.filter((e) => e.date !== entryDate)
      const nextHistory = [...withoutSameDay, { date: entryDate, weightKg: clampedWeight }].sort(
        (a, b) => a.date.localeCompare(b.date),
      )
      mockStore = {
        ...mockStore,
        weightHistory: nextHistory,
        profile: {
          ...mockStore.profile,
          weightKg: clampedWeight,
        },
      }
      persist()
      return buildMockDashboardState(mockStore)
    }

    return httpRequest<RefuelDashboardState>('/recovery/weight', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async toggleCreatine(payload: ToggleCreatineRequest): Promise<RefuelDashboardState> {
    if (USE_MOCK_API) {
      ensureCurrentDay()
      const wasLogged = mockStore.creatineLoggedToday
      const delta = payload.logged === wasLogged ? 0 : payload.logged ? 1 : -1
      mockStore = {
        ...mockStore,
        creatineLoggedToday: payload.logged,
        creatineStreakDays: Math.max(0, mockStore.creatineStreakDays + delta),
      }
      persist()
      return buildMockDashboardState(mockStore)
    }

    return httpRequest<RefuelDashboardState>('/recovery/creatine', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async toggleFuelPings(payload: ToggleFuelPingsRequest): Promise<RefuelDashboardState> {
    if (USE_MOCK_API) {
      mockStore = { ...mockStore, fuelPingsEnabled: payload.enabled }
      persist()
      return buildMockDashboardState(mockStore)
    }

    return httpRequest<RefuelDashboardState>('/notifications/fuel-pings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  async startHevyOAuth(): Promise<HevyOAuthStartResponse> {
    if (USE_MOCK_API) {
      return {
        mode: 'demo',
        state: buildMockDashboardState(mockStore),
      }
    }

    return httpRequest<HevyOAuthStartResponse>('/hevy/oauth/start', {
      method: 'POST',
    })
  },

  async parseFoodText(payload: {
    text: string
    meal: MealContext
  }): Promise<FoodMacroItem> {
    if (USE_MOCK_API) {
      return parseFoodSentence(payload.text)
    }

    return httpRequest<FoodMacroItem>('/food/parse', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async logFoodItems(payload: {
    items: FoodMacroItem[]
  }): Promise<RefuelDashboardState> {
    if (USE_MOCK_API) {
      ensureCurrentDay()
      const nextLogs = { ...mockStore.logs }
      for (const item of payload.items) {
        nextLogs.protein = Math.round((nextLogs.protein + item.protein) * 10) / 10
        nextLogs.carbs = Math.round((nextLogs.carbs + item.carbs) * 10) / 10
        nextLogs.fats = Math.round((nextLogs.fats + item.fats) * 10) / 10
        if (item.fiber) {
          nextLogs.fiber = Math.round((nextLogs.fiber + item.fiber) * 10) / 10
        }
        if (item.hydration) {
          nextLogs.hydration = Math.round((nextLogs.hydration + item.hydration) * 100) / 100
        }
      }
      mockStore = { ...mockStore, logs: nextLogs }
      persist()
      return buildMockDashboardState(mockStore)
    }

    return httpRequest<RefuelDashboardState>('/food/log', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async updateFoodItem(payload: {
    previous: FoodMacroItem
    next: FoodMacroItem
  }): Promise<RefuelDashboardState> {
    if (USE_MOCK_API) {
      ensureCurrentDay()
      const { previous, next } = payload
      const nextLogs = { ...mockStore.logs }
      nextLogs.protein = Math.max(
        0,
        Math.round((nextLogs.protein - previous.protein + next.protein) * 10) / 10,
      )
      nextLogs.carbs = Math.max(
        0,
        Math.round((nextLogs.carbs - previous.carbs + next.carbs) * 10) / 10,
      )
      nextLogs.fats = Math.max(
        0,
        Math.round((nextLogs.fats - previous.fats + next.fats) * 10) / 10,
      )
      nextLogs.fiber = Math.max(
        0,
        Math.round((nextLogs.fiber - (previous.fiber ?? 0) + (next.fiber ?? 0)) * 10) / 10,
      )
      nextLogs.hydration = Math.max(
        0,
        Math.round(
          (nextLogs.hydration - (previous.hydration ?? 0) + (next.hydration ?? 0)) * 100,
        ) / 100,
      )
      mockStore = { ...mockStore, logs: nextLogs }
      persist()
      return buildMockDashboardState(mockStore)
    }

    return httpRequest<RefuelDashboardState>('/food/edit', {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  async removeFoodItem(payload: {
    item: FoodMacroItem
  }): Promise<RefuelDashboardState> {
    if (USE_MOCK_API) {
      ensureCurrentDay()
      const nextLogs = { ...mockStore.logs }
      nextLogs.protein = Math.max(0, Math.round((nextLogs.protein - payload.item.protein) * 10) / 10)
      nextLogs.carbs = Math.max(0, Math.round((nextLogs.carbs - payload.item.carbs) * 10) / 10)
      nextLogs.fats = Math.max(0, Math.round((nextLogs.fats - payload.item.fats) * 10) / 10)
      if (payload.item.fiber) {
        nextLogs.fiber = Math.max(0, Math.round((nextLogs.fiber - payload.item.fiber) * 10) / 10)
      }
      if (payload.item.hydration) {
        nextLogs.hydration = Math.max(
          0,
          Math.round((nextLogs.hydration - payload.item.hydration) * 100) / 100,
        )
      }
      mockStore = { ...mockStore, logs: nextLogs }
      persist()
      return buildMockDashboardState(mockStore)
    }

    return httpRequest<RefuelDashboardState>('/food/undo', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },
}
