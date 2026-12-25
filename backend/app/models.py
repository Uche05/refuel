"""Pydantic v2 models matching frontend/src/types/refuel.ts exactly (camelCase aliases)."""

from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, model_validator

BiologicalSex = Literal["male", "female"]
FitnessGoal = Literal["Cut", "Recomp", "Lean Bulk"]
BmrEquation = Literal["mifflin", "harris", "katch"]
ActivityLevel = Literal[
    "sedentary", "lightly_active", "moderately_active", "very_active"
]
NutrientKey = Literal["protein", "carbs", "fats", "fiber", "hydration"]
MealContext = Literal["Breakfast", "Lunch", "Dinner", "Snack/Brunch"]
FoodLogSource = Literal[
    "voice-text",
    "common-meal",
    "open-food-facts",
    "quick-add",
    "manual",
]


class CamelModel(BaseModel):
    model_config = ConfigDict(populate_by_name=True)


class UserProfile(CamelModel):
    age: int = Field(ge=16, le=90)
    height_cm: float = Field(alias="heightCm", ge=120.0, le=230.0)
    weight_kg: float = Field(alias="weightKg", ge=35.0, le=250.0)
    sex: BiologicalSex = "male"
    goal: FitnessGoal = "Lean Bulk"
    bmr_equation: BmrEquation = Field(default="mifflin", alias="bmrEquation")
    body_fat_pct: Optional[float] = Field(
        default=None, alias="bodyFatPct", ge=4.0, le=60.0
    )
    activity_level: ActivityLevel = Field(
        default="moderately_active", alias="activityLevel"
    )
    goal_calorie_delta: Optional[int] = Field(
        default=None, alias="goalCalorieDelta", ge=-500, le=350
    )
    protein_multiplier: float = Field(
        default=1.8, alias="proteinMultiplier", ge=1.6, le=2.2
    )
    fat_multiplier: float = Field(default=0.85, alias="fatMultiplier", ge=0.7, le=1.0)
    creatine_enabled: bool = Field(default=True, alias="creatineEnabled")
    training_time: str = Field(default="18:00", alias="trainingTime")

    @model_validator(mode="after")
    def validate_katch_body_fat(self) -> "UserProfile":
        if self.bmr_equation == "katch" and self.body_fat_pct is None:
            raise ValueError(
                "bodyFatPct (4.0–60.0%) is required when using the Katch-McArdle equation."
            )
        return self


class WeightEntry(CamelModel):
    date: str  # YYYY-MM-DD
    weight_kg: float = Field(alias="weightKg", ge=35.0, le=250.0)


class FoodMacroItem(CamelModel):
    name: str = Field(min_length=1, max_length=140)
    kcal: int = Field(ge=0)
    protein: float = Field(ge=0)
    carbs: float = Field(ge=0)
    fats: float = Field(ge=0)
    fiber: Optional[float] = Field(default=0, ge=0)
    hydration: Optional[float] = Field(default=0, ge=0)
    serving_label: Optional[str] = Field(default=None, alias="servingLabel")


class OpenFoodFactsItem(FoodMacroItem):
    code: str
    brand: Optional[str] = None
    category: str = "Fruits & Pantry"
    source: Literal["usda_fdc", "open_food_facts", "curated"] = "open_food_facts"


class HevySessionSummary(CamelModel):
    title: str
    sets: int
    duration_minutes: int = Field(alias="durationMinutes")
    start_time: str = Field(alias="startTime")


class HevyConnectionStatus(CamelModel):
    connected: bool
    mode: Literal["demo", "oauth"]
    athlete_name: str = Field(alias="athleteName")
    athlete_initials: str = Field(alias="athleteInitials")
    last_synced_at: Optional[str] = Field(default=None, alias="lastSyncedAt")
    recent_workouts_count: int = Field(alias="recentWorkoutsCount")
    weekly_working_sets: int = Field(alias="weeklyWorkingSets")
    weekly_minutes: int = Field(alias="weeklyMinutes")
    next_session: HevySessionSummary = Field(alias="nextSession")


class MacroEntry(CamelModel):
    key: NutrientKey
    label: str
    unit: Literal["g", "L"]
    color: str
    current: float
    target: float


class TargetBreakdown(CamelModel):
    bmr_kcal: int = Field(alias="bmrKcal")
    bmr_equation_label: str = Field(alias="bmrEquationLabel")
    baseline_activity_kcal: int = Field(alias="baselineActivityKcal")
    activity_level_label: str = Field(alias="activityLevelLabel")
    activity_multiplier: float = Field(alias="activityMultiplier")
    activity_source: Literal["hevy", "manual"] = Field(default="hevy", alias="activitySource")
    activity_reason: str = Field(default="", alias="activityReason")
    training_load_kcal: int = Field(alias="trainingLoadKcal")
    goal_adjustment_kcal: int = Field(alias="goalAdjustmentKcal")
    minimum_floor_adjustment_kcal: int = Field(alias="minimumFloorAdjustmentKcal")
    estimated_total_kcal: int = Field(alias="estimatedTotalKcal")
    final_target_kcal: int = Field(alias="finalTargetKcal")
    carb_floor_warning: Optional[str] = Field(default=None, alias="carbFloorWarning")
    confidence: Literal["high", "low"]
    recent_workouts_count: int = Field(alias="recentWorkoutsCount")
    weekly_working_sets: int = Field(alias="weeklyWorkingSets")
    weekly_minutes: int = Field(alias="weeklyMinutes")


class FuelSummary(CamelModel):
    calories_consumed: int = Field(alias="caloriesConsumed")
    target_kcal: int = Field(alias="targetKcal")
    completion_pct: int = Field(alias="completionPct")
    macros: list[MacroEntry]
    breakdown: TargetBreakdown


class SessionWindow(CamelModel):
    type: Literal["pre", "post"]
    label: str
    time: str
    shift_label: str = Field(alias="shiftLabel")
    title: str
    description: str
    tone: str


class RecoveryData(CamelModel):
    creatine_logged_today: bool = Field(alias="creatineLoggedToday")
    creatine_streak_days: int = Field(alias="creatineStreakDays")
    creatine_enabled: bool = Field(alias="creatineEnabled")
    current_weight_kg: float = Field(alias="currentWeightKg")
    weight_delta_kg: float = Field(alias="weightDeltaKg")
    saturation_window_days: int = Field(alias="saturationWindowDays")
    weight_series: list[float] = Field(alias="weightSeries")
    weight_entries: list[WeightEntry] = Field(alias="weightEntries")
    window_start_label: str = Field(alias="windowStartLabel")
    window_end_label: str = Field(alias="windowEndLabel")
    note: str


class PerformanceInsight(CamelModel):
    limited_data: bool = Field(alias="limitedData")
    has_volume_trend: bool = Field(alias="hasVolumeTrend")
    insufficient_weigh_ins: bool = Field(alias="insufficientWeighIns")
    weigh_ins_count: int = Field(alias="weighInsCount")
    weigh_ins_required: int = Field(alias="weighInsRequired")
    workouts_logged: int = Field(alias="workoutsLogged")
    workouts_required: int = Field(alias="workoutsRequired")
    window_label: str = Field(alias="windowLabel")
    window_start_label: str = Field(alias="windowStartLabel")
    window_end_label: str = Field(alias="windowEndLabel")
    volume_delta_label: str = Field(alias="volumeDeltaLabel")
    volume_series: list[float] = Field(alias="volumeSeries")
    bodyweight_delta_label: str = Field(alias="bodyweightDeltaLabel")
    bodyweight_delta_kg: float = Field(alias="bodyweightDeltaKg")
    bodyweight_delta_pct_per_week: float = Field(alias="bodyweightDeltaPctPerWeek")
    bodyweight_series: list[float] = Field(alias="bodyweightSeries")
    weight_entries: list[WeightEntry] = Field(alias="weightEntries")
    alert_title: str = Field(alias="alertTitle")
    alert_message: str = Field(alias="alertMessage")


class RefuelDashboardState(CamelModel):
    profile: UserProfile
    hevy: HevyConnectionStatus
    fuel: FuelSummary
    session_windows: list[SessionWindow] = Field(alias="sessionWindows")
    recovery: RecoveryData
    insights: PerformanceInsight
    fuel_pings_enabled: bool = Field(alias="fuelPingsEnabled")


# Request DTOs
class UpdateProfileRequest(CamelModel):
    profile: UserProfile


class LogNutrientRequest(CamelModel):
    nutrient: NutrientKey
    delta: float


class ToggleCreatineRequest(CamelModel):
    logged: bool


class ToggleFuelPingsRequest(CamelModel):
    enabled: bool


class LogWeightRequest(CamelModel):
    weight_kg: float = Field(alias="weightKg", ge=35.0, le=250.0)
    date: Optional[str] = None


class ParseFoodRequest(CamelModel):
    text: str = Field(min_length=1, max_length=400)
    meal: MealContext = "Snack/Brunch"


class LogFoodItemsRequest(CamelModel):
    items: list[FoodMacroItem] = Field(min_length=1)


class UpdateFoodItemRequest(CamelModel):
    previous: FoodMacroItem
    next: FoodMacroItem


class RemoveFoodItemRequest(CamelModel):
    item: FoodMacroItem


class HevyOAuthStartResponse(CamelModel):
    mode: Literal["demo", "oauth"]
    authorize_url: Optional[str] = Field(default=None, alias="authorizeUrl")
    state: Optional[RefuelDashboardState] = None
