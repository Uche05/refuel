import { InsightCard } from './components/InsightCard'
import { SessionCard } from './components/SessionCard'
import { TargetBreakdownCard } from './components/cards/TargetBreakdownCard'
import { Sidebar } from './components/layout/Sidebar'
import { TopBar } from './components/layout/TopBar'
import { LogFoodDialog } from './components/modals/LogFoodDialog'
import { RefuelDialog } from './components/modals/RefuelDialog'
import { Icon } from './components/ui/Icon'
import { ToastNotice } from './components/ui/ToastNotice'
import { buttonClass, panelClass, primaryButtonClass } from './components/ui/styles'
import { Connect } from './pages/Connect'
import { Dashboard } from './pages/Dashboard'
import { Onboarding } from './pages/Onboarding'
import { RefuelProvider, useRefuel } from './state/RefuelContext'
import type { ViewId } from './types/refuel'

const VIEW_HEADERS: Record<ViewId, { eyebrow: string; title: string; subtitle: string }> = {
  dashboard: {
    eyebrow: 'Training dashboard',
    title: 'Good to see you, Alex.',
    subtitle: 'Here’s your fuel and recovery plan for today.',
  },
  session: {
    eyebrow: 'Training plan',
    title: 'Session plan',
    subtitle: 'See what to fuel, when to fuel, and how your target was calculated.',
  },
  insights: {
    eyebrow: 'Recovery analytics',
    title: 'Performance insights',
    subtitle: 'Compare your nutrition and recovery against your training.',
  },
  target: {
    eyebrow: 'Target breakdown',
    title: 'Target calculation',
    subtitle: 'See how your training-day calorie target was estimated.',
  },
  onboarding: {
    eyebrow: 'Smart onboarding',
    title: 'Build your refuel plan',
    subtitle: 'Personalize your targets and fuel windows in one step.',
  },
  connect: {
    eyebrow: 'Hevy integration',
    title: 'Connect your training',
    subtitle: 'Bring your workouts and recovery into the same view.',
  },
}

function RefuelShell() {
  const {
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
    refresh,
  } = useRefuel()

  if (loading && !state) {
    return (
      <div className="grid min-h-screen place-items-center bg-base p-6 text-white">
        <div className={`${panelClass} max-w-sm p-6 text-center`}>
          <p className="text-sm font-semibold text-muted">Loading Refuel for Hevy…</p>
        </div>
      </div>
    )
  }

  if (error && !state) {
    return (
      <div className="grid min-h-screen place-items-center bg-base p-6 text-white">
        <div className={`${panelClass} max-w-md space-y-4 p-6 text-center`}>
          <h1 className="text-lg font-bold">Unable to load dashboard</h1>
          <p className="text-sm text-muted">{error}</p>
          <button className={primaryButtonClass} onClick={() => void refresh()}>
            Retry
          </button>
        </div>
      </div>
    )
  }

  if (!state) return null

  const dateLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })

  const header = VIEW_HEADERS[activeView]
  const firstName = (state.hevy.athleteName || 'Athlete').split(' ')[0]
  const headerTitle =
    activeView === 'dashboard' ? `Good to see you, ${firstName}.` : header.title
  const nextSession = state.hevy.nextSession

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[232px_minmax(0,1fr)]">
      <Sidebar
        activeView={activeView}
        hevy={state.hevy}
        onNavigate={navigate}
        onOpenPingsModal={() => setModal('pings')}
      />

      <main className="min-w-0">
        <TopBar
          dateLabel={dateLabel}
          hevy={state.hevy}
          onNavigate={navigate}
          onOpenPingsModal={() => setModal('pings')}
        />

        <div className="mx-auto max-w-[1360px] px-4 pt-4 pb-24 sm:px-7 lg:pt-6 lg:pb-8 xl:px-9">
          <header className="mb-4 flex flex-wrap items-end justify-between gap-3 lg:mb-5 lg:gap-4">
            <div>
              <div className="mb-1.5 hidden items-center gap-2 text-xs font-bold tracking-[.2em] text-lime uppercase sm:flex">
                <span className="h-px w-4 bg-lime" />
                {header.eyebrow}
              </div>
              <h1 className="text-2xl leading-[1.1] font-extrabold tracking-[-.04em] sm:text-[43px] sm:leading-[1.06] sm:tracking-[-.055em]">
                {headerTitle}
              </h1>
              <p className="mt-1 hidden text-sm text-muted sm:mt-2 sm:block sm:text-base">
                {header.subtitle}
              </p>
            </div>

            {activeView === 'dashboard' && (
              <button
                className={`${buttonClass} hidden flex-wrap border-[#263d5d] bg-[#132036] text-[#a9ceff] sm:inline-flex`}
                onClick={() => navigate('session')}
              >
                <Icon name="dumbbell" size={16} />
                <span>{nextSession.title}</span>
                <span className="text-[#a5b5cf]">
                  · {nextSession.sets} sets · ~{nextSession.durationMinutes} min
                </span>
                <span className="flex items-center gap-1.5 border-l border-[#354b68] pl-2">
                  <Icon name="clock" size={14} />
                  {nextSession.startTime}
                </span>
              </button>
            )}
          </header>

          {activeView === 'dashboard' && (
            <Dashboard
              state={state}
              foodLogs={foodLogs}
              onQuickLog={(nutrient, delta) => void logNutrient(nutrient, delta)}
              onOpenLogModal={() => setModal('log')}
              onOpenLogFoodModal={() => setModal('log-food')}
              onEditFoodEntry={(id, nextItem) => void editFoodEntry(id, nextItem)}
              onRemoveFoodEntry={(id) => void removeFoodEntry(id)}
              onToggleFuelPings={() => void toggleFuelPings()}
              onExportIcs={exportFuelWindows}
              onToggleCreatine={() => void toggleCreatine()}
              onOpenInsights={() => navigate('insights')}
              onOpenLogWeight={() => setModal('weight')}
            />
          )}

          {activeView === 'session' && (
            <div className="max-w-2xl">
              <SessionCard
                windows={state.sessionWindows}
                fuelPingsEnabled={state.fuelPingsEnabled}
                onToggleFuelPings={() => void toggleFuelPings()}
                onExportIcs={exportFuelWindows}
              />
            </div>
          )}

          {activeView === 'insights' && (
            <div className="grid items-start gap-4 xl:grid-cols-2">
              <InsightCard
                insights={state.insights}
                onOpenInsights={() => navigate('insights')}
                onOpenLogWeight={() => setModal('weight')}
              />
              {/* <CreatineCard
                recovery={state.recovery}
                onToggleCreatine={() => void toggleCreatine()}
              /> */}
            </div>
          )}

          {activeView === 'target' && (
            <div className="max-w-2xl space-y-4">
              <TargetBreakdownCard
                breakdown={state.fuel.breakdown}
                goal={state.profile.goal}
                lowDataPreview={lowDataPreview}
                onToggleLowDataPreview={() => void toggleLowDataPreview()}
              />
            </div>
          )}

          {activeView === 'connect' && (
            <Connect
              completionPct={state.fuel.completionPct}
              isConnecting={saving}
              isLiveApi={import.meta.env.VITE_USE_MOCK_API === 'false'}
              mode={state.hevy.mode}
              onConnect={() => void connectHevy()}
            />
          )}

          {activeView === 'onboarding' && (
            <Onboarding
              profile={state.profile}
              syncedWeightKg={state.profile.weightKg}
              syncedTime={state.profile.trainingTime}
              hevyMode={state.hevy.mode}
              isSaving={saving}
              onSave={(profile) => void updateProfile(profile)}
            />
          )}

          <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
            <span className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-[#62a4ff]" />
              {state.hevy.mode === 'demo'
                ? 'Hevy sample data · Changes last until refresh'
                : 'Synced with Hevy'}
            </span>
            {activeView !== 'target' && (
              <button
                className="min-h-11 cursor-pointer font-semibold text-[#afcfff] hover:underline"
                onClick={() => navigate('target')}
              >
                How your target is calculated <span aria-hidden="true">↗</span>
              </button>
            )}
          </footer>
        </div>
      </main>

      <RefuelDialog
        modal={modal}
        macros={state.fuel.macros}
        windows={state.sessionWindows}
        currentWeightKg={state.recovery.currentWeightKg}
        fuelPingsEnabled={state.fuelPingsEnabled}
        onClose={() => setModal(null)}
        onLogNutrient={(nutrient, delta) => void logNutrient(nutrient, delta)}
        onResetAllFuel={() => void resetAllFuel()}
        onLogWeight={(w, d) => void logWeight(w, d)}
        onToggleFuelPings={() => void toggleFuelPings()}
        onExportIcs={exportFuelWindows}
      />

      <LogFoodDialog
        open={modal === 'log-food'}
        fuel={state.fuel}
        foodLogs={foodLogs}
        saving={saving}
        onClose={() => setModal(null)}
        onParseAndAdd={parseAndAddFood}
        onAddFoodItems={logFoodEntries}
        onRemoveFoodItem={removeFoodEntry}
      />

      <ToastNotice message={notice} />
    </div>
  )
}

export function App() {
  return (
    <RefuelProvider>
      <RefuelShell />
    </RefuelProvider>
  )
}

export default App
