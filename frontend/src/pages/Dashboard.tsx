import { InsightCard } from '../components/InsightCard'
import { SessionCard } from '../components/SessionCard'
import { FuelCompletionCard } from '../components/cards/FuelCompletionCard'
import type {
  FoodLogItem,
  FoodMacroItem,
  NutrientKey,
  RefuelDashboardState,
} from '../types/refuel'

export interface DashboardPageProps {
  state: RefuelDashboardState
  foodLogs: FoodLogItem[]
  onQuickLog: (nutrient: NutrientKey, delta: number) => void
  onOpenLogModal: () => void
  onOpenLogFoodModal: () => void
  onEditFoodEntry: (id: string, nextItem: FoodMacroItem) => void
  onRemoveFoodEntry: (id: string) => void
  onToggleFuelPings: () => void
  onExportIcs: () => void
  onToggleCreatine: () => void
  onOpenInsights: () => void
  onOpenLogWeight: () => void
}

export function Dashboard({
  state,
  foodLogs,
  onQuickLog,
  onOpenLogModal,
  onOpenLogFoodModal,
  onEditFoodEntry,
  onRemoveFoodEntry,
  onToggleFuelPings,
  onExportIcs,
  onToggleCreatine,
  onOpenInsights,
  onOpenLogWeight,
}: DashboardPageProps) {
  return (
    <div className="grid items-stretch gap-4 min-[1120px]:grid-cols-[1.53fr_1fr]">
      <FuelCompletionCard
        fuel={state.fuel}
        recovery={state.recovery}
        foodLogs={foodLogs}
        onQuickLog={onQuickLog}
        onToggleCreatine={onToggleCreatine}
        onOpenLogModal={onOpenLogModal}
        onOpenLogFoodModal={onOpenLogFoodModal}
        onEditFoodEntry={onEditFoodEntry}
        onRemoveFoodEntry={onRemoveFoodEntry}
      />
      <div className="hidden lg:contents">
        <SessionCard
          windows={state.sessionWindows}
          fuelPingsEnabled={state.fuelPingsEnabled}
          onToggleFuelPings={onToggleFuelPings}
          onExportIcs={onExportIcs}
        />
      </div>
      <div className="hidden lg:contents">
        <InsightCard
          insights={state.insights}
          onOpenInsights={onOpenInsights}
          onOpenLogWeight={onOpenLogWeight}
        />
      </div>
    </div>
  )
}
