"""Session/store layer (in-memory demo fallback + Supabase hook)."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta

from app.engine import (
    EngineHevyMetrics,
    EngineProfile,
    EngineWeightPoint,
    build_session_windows,
    compute_calories_consumed,
    compute_check_in_advice,
    compute_macro_targets,
    compute_weight_trend,
)
from app.models import (
    FuelSummary,
    HevyConnectionStatus,
    HevySessionSummary,
    MacroEntry,
    NutrientKey,
    PerformanceInsight,
    RecoveryData,
    RefuelDashboardState,
    SessionWindow,
    TargetBreakdown,
    UserProfile,
    WeightEntry,
)


def _default_weight_history() -> list[WeightEntry]:
    today = date.today()
    return [
        WeightEntry(date=(today - timedelta(days=27)).isoformat(), weightKg=67.9),
        WeightEntry(date=(today - timedelta(days=21)).isoformat(), weightKg=68.1),
        WeightEntry(date=(today - timedelta(days=14)).isoformat(), weightKg=68.3),
        WeightEntry(date=(today - timedelta(days=7)).isoformat(), weightKg=68.7),
        WeightEntry(date=today.isoformat(), weightKg=69.0),
    ]


@dataclass
class UserStateStore:
    last_reset_date: str = field(default_factory=lambda: date.today().isoformat())
    profile: UserProfile = field(
        default_factory=lambda: UserProfile(
            age=29,
            heightCm=175,
            weightKg=69,
            sex="male",
            goal="Lean Bulk",
            bmrEquation="mifflin",
            bodyFatPct=16,
            activityLevel="moderately_active",
            goalCalorieDelta=300,
            proteinMultiplier=1.8,
            fatMultiplier=0.85,
            creatineEnabled=True,
            trainingTime="18:00",
        )
    )
    logs: dict[NutrientKey, float] = field(
        default_factory=lambda: {
            "protein": 100.0,
            "carbs": 310.0,
            "fats": 46.7,
            "fiber": 26.0,
            "hydration": 2.1,
        }
    )
    weight_history: list[WeightEntry] = field(default_factory=_default_weight_history)
    creatine_logged_today: bool = True
    creatine_streak_days: int = 12
    fuel_pings_enabled: bool = False
    hevy_connected_mode: str = "demo"
    limited_data: bool = False

    def ensure_today(self) -> None:
        today_str = date.today().isoformat()
        if self.last_reset_date != today_str:
            self.last_reset_date = today_str
            self.logs = {
                "protein": 0.0,
                "carbs": 0.0,
                "fats": 0.0,
                "fiber": 0.0,
                "hydration": 0.0,
            }
            self.creatine_logged_today = False

    def build_dashboard(self) -> RefuelDashboardState:
        self.ensure_today()
        p = self.profile
        eng_profile = EngineProfile(
            age=p.age,
            height_cm=p.height_cm,
            weight_kg=p.weight_kg,
            sex=p.sex,
            goal=p.goal,
            bmr_equation=p.bmr_equation,
            body_fat_pct=p.body_fat_pct,
            activity_level=p.activity_level,
            goal_calorie_delta=p.goal_calorie_delta,
            protein_multiplier=p.protein_multiplier,
            fat_multiplier=p.fat_multiplier,
            creatine_enabled=p.creatine_enabled,
            training_time=p.training_time,
        )
        workouts_logged = 2 if self.limited_data else 12
        weekly_sets = 18 if self.limited_data else 66
        weekly_minutes = 65 if self.limited_data else 225
        latest_bw = self.weight_history[-1].weight_kg if self.weight_history else p.weight_kg
        hevy_metrics = EngineHevyMetrics(
            workouts_last_4_weeks=workouts_logged,
            weekly_working_sets=weekly_sets,
            weekly_minutes=weekly_minutes,
            latest_bodyweight_kg=latest_bw,
        )
        targets = compute_macro_targets(eng_profile, hevy_metrics=hevy_metrics)
        kcal_consumed = compute_calories_consumed(
            self.logs["protein"], self.logs["carbs"], self.logs["fats"]
        )
        completion_pct = round((kcal_consumed / targets.final_target_kcal) * 100)

        macros = [
            MacroEntry(key="protein", label="Protein", unit="g", color="#43e4ac", current=self.logs["protein"], target=targets.protein_g),
            MacroEntry(key="carbs", label="Carbs", unit="g", color="#f6b94c", current=self.logs["carbs"], target=targets.carbs_g),
            MacroEntry(key="fats", label="Fats", unit="g", color="#d5d6df", current=self.logs["fats"], target=targets.fats_g),
            MacroEntry(key="fiber", label="Fiber", unit="g", color="#a5a6b4", current=self.logs["fiber"], target=targets.fiber_g),
            MacroEntry(key="hydration", label="Hydration", unit="L", color="#62a4ff", current=self.logs["hydration"], target=targets.hydration_l),
        ]

        breakdown = TargetBreakdown(
            bmrKcal=targets.bmr_kcal,
            bmrEquationLabel=targets.bmr_equation_label,
            baselineActivityKcal=targets.baseline_activity_kcal,
            activityLevelLabel=targets.activity_level_label,
            activityMultiplier=targets.activity_multiplier,
            activitySource=targets.activity_source,
            activityReason=targets.activity_reason,
            trainingLoadKcal=0,
            goalAdjustmentKcal=targets.goal_adjustment_kcal,
            minimumFloorAdjustmentKcal=targets.minimum_floor_adjustment_kcal,
            estimatedTotalKcal=targets.estimated_total_kcal,
            finalTargetKcal=targets.final_target_kcal,
            carbFloorWarning=targets.carb_floor_warning,
            confidence="low" if self.limited_data else "high",
            recentWorkoutsCount=workouts_logged,
            weeklyWorkingSets=weekly_sets,
            weeklyMinutes=weekly_minutes,
        )

        # Single source of truth for weight trend
        pts = [
            EngineWeightPoint(entry_date=e.date, weight_kg=e.weight_kg)
            for e in (self.weight_history[-1:] if self.limited_data else self.weight_history)
        ]
        trend = compute_weight_trend(pts, p.weight_kg)
        entries_out = [WeightEntry(date=e.entry_date, weightKg=e.weight_kg) for e in trend.entries]
        series_out = [e.weight_kg for e in trend.entries] or [p.weight_kg]

        insufficient_weigh_ins = not trend.has_enough_span
        insufficient_workouts = workouts_logged < 3
        limited = insufficient_weigh_ins or insufficient_workouts

        if insufficient_weigh_ins:
            alert_title = "Collecting data"
            alert_msg = f"Collecting data ({len(entries_out)}/2 weigh-ins) — add another weigh-in at least 7 days apart to unlock Fuel vs. Performance insights."
        elif insufficient_workouts:
            alert_title = "Collecting workout data"
            alert_msg = f"{workouts_logged}/3 workouts logged. Keep lifting to unlock Fuel vs. Performance insights."
        else:
            adv = compute_check_in_advice(p.goal, trend)
            alert_title, alert_msg = adv.title, adv.message

        sign = "+" if trend.delta_kg > 0 else ""
        arrow = "↑" if trend.delta_kg > 0 else ("↓" if trend.delta_kg < 0 else "→")
        bw_label = (
            "—"
            if insufficient_weigh_ins
            else f"{arrow} {sign}{trend.delta_kg} kg ({sign}{trend.delta_pct_per_week:.1f}%/wk)"
        )

        return RefuelDashboardState(
            profile=p,
            hevy=HevyConnectionStatus(
                connected=True,
                mode="oauth" if self.hevy_connected_mode == "oauth" else "demo",
                athleteName="Alex Morgan",
                athleteInitials="AM",
                lastSyncedAt=date.today().isoformat(),
                recentWorkoutsCount=workouts_logged,
                weeklyWorkingSets=18 if self.limited_data else 66,
                weeklyMinutes=65 if self.limited_data else 225,
                nextSession=HevySessionSummary(
                    title="Heavy Push Day",
                    sets=22,
                    durationMinutes=75,
                    startTime=p.training_time,
                ),
            ),
            fuel=FuelSummary(
                caloriesConsumed=kcal_consumed,
                targetKcal=targets.final_target_kcal,
                completionPct=completion_pct,
                macros=macros,
                breakdown=breakdown,
            ),
            sessionWindows=[SessionWindow(**w) for w in build_session_windows(p.training_time)],
            recovery=RecoveryData(
                creatineLoggedToday=self.creatine_logged_today,
                creatineStreakDays=self.creatine_streak_days,
                creatineEnabled=p.creatine_enabled,
                currentWeightKg=trend.current_weight_kg,
                weightDeltaKg=trend.delta_kg,
                saturationWindowDays=trend.span_days or 14,
                weightSeries=series_out,
                weightEntries=entries_out,
                windowStartLabel=trend.start_label,
                windowEndLabel=trend.end_label,
                note=(
                    f"{sign}{trend.delta_kg} kg over {trend.span_days or 1} days could reflect water retention as creatine stores build, not necessarily fat gain."
                    if trend.delta_kg > 0
                    else f"Trend reflects your shared weigh-in log ({trend.start_label} – {trend.end_label})."
                ),
            ),
            insights=PerformanceInsight(
                limitedData=limited,
                hasVolumeTrend=not insufficient_workouts,
                insufficientWeighIns=insufficient_weigh_ins,
                weighInsCount=len(entries_out),
                weighInsRequired=2,
                workoutsLogged=workouts_logged,
                workoutsRequired=3,
                windowLabel="Last 28 days",
                windowStartLabel=trend.start_label,
                windowEndLabel=trend.end_label,
                volumeDeltaLabel="↓ −6.2% vs prior 2 wks" if not insufficient_workouts else "—",
                volumeSeries=[5, 5.8, 5.5, 6.1, 5.4, 5.8, 4.6, 4.8, 4.1],
                bodyweightDeltaLabel=bw_label,
                bodyweightDeltaKg=trend.delta_kg,
                bodyweightDeltaPctPerWeek=trend.delta_pct_per_week,
                bodyweightSeries=series_out,
                weightEntries=entries_out,
                alertTitle=alert_title,
                alertMessage=alert_msg,
            ),
            fuelPingsEnabled=self.fuel_pings_enabled,
        )


store = UserStateStore()
