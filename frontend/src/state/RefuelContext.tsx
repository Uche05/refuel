import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { refuelApi } from '../api/client'
import type {
  FoodLogItem,
  FoodLogSource,
  FoodMacroItem,
  MealContext,
  ModalKind,
  NutrientKey,
  RefuelDashboardState,
  UserProfile,
  ViewId,
} from '../types/refuel'
import { downloadFuelWindowsIcs } from '../utils/ics'
import {
  requestNotificationPermission,
  showBrowserNotification,
} from '../utils/notifications'

interface RefuelContextValue {
  state: RefuelDashboardState | null
  loading: boolean
  saving: boolean
  error: string | null
  activeView: ViewId
  modal: ModalKind
  notice: string
  lowDataPreview: boolean
  foodLogs: FoodLogItem[]
  navigate: (next: ViewId) => void
  setModal: (modal: ModalKind) => void
  logNutrient: (nutrient: NutrientKey, delta: number) => Promise<void>
  resetAllFuel: () => Promise<void>
  logWeight: (weightKg: number, date?: string) => Promise<void>
  logFoodEntries: (
    items: FoodMacroItem[],
    meal: MealContext,
    source: FoodLogSource,
  ) => Promise<void>
  parseAndAddFood: (text: string, meal: MealContext) => Promise<void>
  editFoodEntry: (id: string, nextItem: FoodMacroItem) => Promise<void>
  removeFoodEntry: (id: string) => Promise<void>
  updateProfile: (profile: UserProfile) => Promise<void>
  toggleCreatine: () => Promise<void>
  toggleFuelPings: () => Promise<void>
  toggleLowDataPreview: () => Promise<void>
  connectHevy: () => Promise<void>
  exportFuelWindows: () => void
  refresh: () => Promise<void>
}

const RefuelContext = createContext<RefuelContextValue | null>(null)

export function RefuelProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<RefuelDashboardState | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeView, setActiveView] = useState<ViewId>('dashboard')
  const [modal, setModal] = useState<ModalKind>(null)
  const [notice, setNotice] = useState('')
  const [lowDataPreview, setLowDataPreview] = useState(false)
  const [foodLogs, setFoodLogs] = useState<FoodLogItem[]>(() =>
    refuelApi.getPersistedFoodLogs(),
  )

  const refresh = useCallback(async (simulateLowData = lowDataPreview) => {
    setLoading(true)
    setError(null)
    try {
      const next = await refuelApi.getDashboardState({ simulateLowData })
      setState(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Refuel data')
    } finally {
      setLoading(false)
    }
  }, [lowDataPreview])

  useEffect(() => {
    void refresh(false)
  }, []) // Initial mount fetch

  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(''), 3300)
    return () => window.clearTimeout(timeout)
  }, [notice])

  const navigate = useCallback((next: ViewId) => {
    setActiveView(next)
    window.scrollTo(0, 0)
  }, [])

  const logNutrient = useCallback(async (nutrient: NutrientKey, delta: number) => {
    setSaving(true)
    try {
      const next = await refuelApi.logNutrient({ nutrient, delta })
      const meta = next.fuel.macros.find((m) => m.key === nutrient)
      const label = meta?.label ?? 'Fuel'
      const unit = meta?.unit ?? 'g'
      const now = new Date()
      const loggedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      if (delta > 0) {
        const protein = nutrient === 'protein' ? delta : 0
        const carbs = nutrient === 'carbs' ? delta : 0
        const fats = nutrient === 'fats' ? delta : 0
        const fiber = nutrient === 'fiber' ? delta : 0
        const hydration = nutrient === 'hydration' ? delta : 0
        const entry: FoodLogItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: `${delta}${unit} ${label}`,
          meal: 'Snack/Brunch',
          kcal: Math.round(4 * (protein + carbs) + 9 * fats),
          protein,
          carbs,
          fats,
          fiber,
          hydration,
          loggedAt,
          source: 'quick-add',
        }
        setFoodLogs((prev) => {
          const updated = [entry, ...prev]
          refuelApi.persistFoodLogs(updated)
          return updated
        })
      }
      setState(next)
      setNotice(`${label} ${delta > 0 ? 'added' : 'updated'}`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not update fuel log')
    } finally {
      setSaving(false)
    }
  }, [])

  const resetAllFuel = useCallback(async () => {
    setSaving(true)
    try {
      const next = await refuelApi.resetAllFuel()
      setFoodLogs([])
      refuelApi.persistFoodLogs([])
      setState(next)
      setNotice('Daily fuel reset to 0')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not reset fuel log')
    } finally {
      setSaving(false)
    }
  }, [])

  const logWeight = useCallback(async (weightKg: number, date?: string) => {
    setSaving(true)
    try {
      const next = await refuelApi.logWeight({ weightKg, date })
      setState(next)
      setNotice(`Weight logged: ${weightKg.toFixed(1)} kg`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not log weight')
    } finally {
      setSaving(false)
    }
  }, [])

  const logFoodEntries = useCallback(
    async (items: FoodMacroItem[], meal: MealContext, source: FoodLogSource) => {
      if (items.length === 0) return
      setSaving(true)
      try {
        const next = await refuelApi.logFoodItems({ items })
        const now = new Date()
        const loggedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
        const created: FoodLogItem[] = items.map((item, idx) => ({
          ...item,
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          meal,
          loggedAt,
          source,
        }))
        setFoodLogs((prev) => {
          const updated = [...created, ...prev]
          refuelApi.persistFoodLogs(updated)
          return updated
        })
        setState(next)
        setNotice(
          items.length === 1
            ? `Added ${items[0].name} (${meal})`
            : `Added ${items.length} items (${meal})`,
        )
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Could not log food')
      } finally {
        setSaving(false)
      }
    },
    [],
  )

  const parseAndAddFood = useCallback(
    async (text: string, meal: MealContext) => {
      const trimmed = text.trim()
      if (!trimmed) return
      setSaving(true)
      try {
        const parsed = await refuelApi.parseFoodText({ text: trimmed, meal })
        const next = await refuelApi.logFoodItems({ items: [parsed] })
        const now = new Date()
        const loggedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
        const created: FoodLogItem = {
          ...parsed,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          meal,
          loggedAt,
          source: 'voice-text',
        }
        setFoodLogs((prev) => {
          const updated = [created, ...prev]
          refuelApi.persistFoodLogs(updated)
          return updated
        })
        setState(next)
        setNotice(`Added ${parsed.name} (+${parsed.kcal} kcal)`)
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Could not parse food entry')
      } finally {
        setSaving(false)
      }
    },
    [],
  )

  const editFoodEntry = useCallback(
    async (id: string, nextItem: FoodMacroItem) => {
      const target = foodLogs.find((item) => item.id === id)
      if (!target) return
      setSaving(true)
      try {
        const next = await refuelApi.updateFoodItem({ previous: target, next: nextItem })
        setFoodLogs((prev) => {
          const updated = prev.map((item) =>
            item.id === id ? { ...item, ...nextItem } : item,
          )
          refuelApi.persistFoodLogs(updated)
          return updated
        })
        setState(next)
        setNotice(`Updated ${nextItem.name}`)
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Could not edit food entry')
      } finally {
        setSaving(false)
      }
    },
    [foodLogs],
  )

  const removeFoodEntry = useCallback(
    async (id: string) => {
      const target = foodLogs.find((item) => item.id === id)
      if (!target) return
      setSaving(true)
      try {
        const next = await refuelApi.removeFoodItem({ item: target })
        setFoodLogs((prev) => {
          const updated = prev.filter((item) => item.id !== id)
          refuelApi.persistFoodLogs(updated)
          return updated
        })
        setState(next)
        setNotice(`Removed ${target.name}`)
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Could not remove food entry')
      } finally {
        setSaving(false)
      }
    },
    [foodLogs],
  )

  const updateProfile = useCallback(async (profile: UserProfile) => {
    setSaving(true)
    try {
      const next = await refuelApi.updateProfile({ profile })
      setState(next)
      setActiveView('dashboard')
      window.scrollTo(0, 0)
      setNotice('Your refuel plan was updated')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not save profile')
    } finally {
      setSaving(false)
    }
  }, [])

  const toggleCreatine = useCallback(async () => {
    if (!state) return
    setSaving(true)
    const nextLogged = !state.recovery.creatineLoggedToday
    try {
      const next = await refuelApi.toggleCreatine({ logged: nextLogged })
      setState(next)
      setNotice(nextLogged ? '5g creatine logged' : 'Creatine log removed')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not update creatine')
    } finally {
      setSaving(false)
    }
  }, [state])

  const toggleFuelPings = useCallback(async () => {
    if (!state) return
    setSaving(true)
    const nextEnabled = !state.fuelPingsEnabled
    try {
      let permNotice = ''
      if (nextEnabled) {
        const perm = await requestNotificationPermission()
        if (perm === 'granted') {
          showBrowserNotification(
            'Refuel for Hevy · Fuel Pings On',
            'You’ll be reminded before & after your scheduled training window.',
          )
          permNotice = 'Browser notifications enabled'
        } else if (perm === 'denied') {
          permNotice = 'Notifications blocked in browser — using in-app alerts'
        } else {
          permNotice = 'In-app fuel pings enabled'
        }
      } else {
        permNotice = 'Fuel pings disabled'
      }
      const next = await refuelApi.toggleFuelPings({ enabled: nextEnabled })
      setState(next)
      setNotice(permNotice)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not update notifications')
    } finally {
      setSaving(false)
    }
  }, [state])

  const toggleLowDataPreview = useCallback(async () => {
    const nextLowData = !lowDataPreview
    setLowDataPreview(nextLowData)
    setSaving(true)
    try {
      const next = await refuelApi.getDashboardState({ simulateLowData: nextLowData })
      setState(next)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not toggle sample state')
    } finally {
      setSaving(false)
    }
  }, [lowDataPreview])

  const connectHevy = useCallback(async () => {
    setSaving(true)
    try {
      const result = await refuelApi.startHevyOAuth()
      if (result.authorizeUrl) {
        window.location.assign(result.authorizeUrl)
        return
      }
      if (result.state) {
        setState(result.state)
      }
      setActiveView('onboarding')
      window.scrollTo(0, 0)
      setNotice('Sample Hevy metrics loaded')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not connect to Hevy')
    } finally {
      setSaving(false)
    }
  }, [])

  const exportFuelWindows = useCallback(() => {
    if (!state) return
    downloadFuelWindowsIcs(state.profile.trainingTime)
    setNotice('Fuel windows exported')
  }, [state])

  return (
    <RefuelContext.Provider
      value={{
        state,
        loading,
        saving,
        error,
        activeView,
        modal,
        notice,
        lowDataPreview,
        foodLogs,
        navigate,
        setModal,
        logNutrient,
        resetAllFuel,
        logWeight,
        logFoodEntries,
        parseAndAddFood,
        editFoodEntry,
        removeFoodEntry,
        updateProfile,
        toggleCreatine,
        toggleFuelPings,
        toggleLowDataPreview,
        connectHevy,
        exportFuelWindows,
        refresh: () => refresh(lowDataPreview),
      }}
    >
      {children}
    </RefuelContext.Provider>
  )
}

export function useRefuel(): RefuelContextValue {
  const ctx = useContext(RefuelContext)
  if (!ctx) {
    throw new Error('useRefuel must be used within a RefuelProvider')
  }
  return ctx
}
