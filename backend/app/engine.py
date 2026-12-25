"""Pure-Python calculation engine for Refuel for Hevy.

SWE Rule #1: ZERO database calls, ZERO network calls, ZERO side effects.
Every function takes plain inputs/dataclasses and returns plain dicts/dataclasses
so unit tests run instantaneously and deterministically.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal, Sequence

BiologicalSex = Literal["male", "female"]
FitnessGoal = Literal["Cut", "Recomp", "Lean Bulk"]
BmrEquation = Literal["mifflin", "harris", "katch"]
ActivityLevel = Literal[
    "sedentary", "lightly_active", "moderately_active", "very_active"
]

ACTIVITY_MULTIPLIERS: dict[ActivityLevel, tuple[str, float]] = {
    "sedentary": ("Sedentary", 1.2),
    "lightly_active": ("Lightly Active", 1.375),
    "moderately_active": ("Moderately Active", 1.55),
    "very_active": ("Very Active", 1.725),
}

BMR_LABELS: dict[BmrEquation, str] = {
    "mifflin": "Mifflin–St Jeor",
    "harris": "Revised Harris–Benedict",
    "katch": "Katch–McArdle",
}

SESSION_DURATION_MINUTES = 75


@dataclass(frozen=True)
class EngineProfile:
    age: int
    height_cm: float
    weight_kg: float
    sex: BiologicalSex
    goal: FitnessGoal
    bmr_equation: BmrEquation = "mifflin"
    body_fat_pct: float | None = None
    activity_level: ActivityLevel = "moderately_active"
    goal_calorie_delta: int | None = None
    protein_multiplier: float = 1.8
    fat_multiplier: float = 0.85
    creatine_enabled: bool = True
    training_time: str = "18:00"


@dataclass(frozen=True)
class EngineHevyMetrics:
    workouts_last_4_weeks: int
    weekly_working_sets: int
    weekly_minutes: int
    total_weekly_volume_kg: float = 0.0
    latest_bodyweight_kg: float | None = None


@dataclass(frozen=True)
class EngineDerivedActivity:
    activity_level: ActivityLevel
    label: str
    multiplier: float
    source: Literal["hevy", "manual"]
    reason: str


@dataclass(frozen=True)
class EngineWeightPoint:
    entry_date: str  # YYYY-MM-DD
    weight_kg: float


@dataclass(frozen=True)
class EngineBmrResult:
    bmr_kcal: int
    equation_label: str


@dataclass(frozen=True)
class EngineMacroTargets:
    bmr_kcal: int
    bmr_equation_label: str
    tdee_kcal: int
    baseline_activity_kcal: int
    activity_level_label: str
    activity_multiplier: float
    goal_adjustment_kcal: int
    estimated_total_kcal: int
    final_target_kcal: int
    minimum_floor_adjustment_kcal: int
    protein_g: int
    fats_g: int
    carbs_g: int
    fiber_g: int
    hydration_l: float
    carb_floor_warning: str | None
    activity_source: Literal["hevy", "manual"] = "manual"
    activity_reason: str = ""


@dataclass(frozen=True)
class EngineWeightTrend:
    entries: tuple[EngineWeightPoint, ...]
    current_weight_kg: float
    delta_kg: float
    delta_pct_per_week: float
    span_days: int
    has_enough_span: bool
    start_label: str
    end_label: str


@dataclass(frozen=True)
class EngineCheckInAdvice:
    title: str
    message: str


def default_goal_delta(goal: FitnessGoal) -> int:
    if goal == "Cut":
        return -400
    if goal == "Lean Bulk":
        return 300
    return 0


def compute_bmr(profile: EngineProfile) -> EngineBmrResult:
    """Compute BMR using Mifflin-St Jeor, Revised Harris-Benedict, or Katch-McArdle."""
    w = profile.weight_kg
    h = profile.height_cm
    a = profile.age

    if profile.bmr_equation == "harris":
        if profile.sex == "male":
            raw = 88.362 + (13.397 * w) + (4.799 * h) - (5.677 * a)
        else:
            raw = 447.593 + (9.247 * w) + (3.098 * h) - (4.330 * a)
        return EngineBmrResult(bmr_kcal=round(raw), equation_label=BMR_LABELS["harris"])

    if profile.bmr_equation == "katch":
        if profile.body_fat_pct is None:
            raise ValueError("body_fat_pct is required for Katch-McArdle BMR")
        bf = min(60.0, max(4.0, profile.body_fat_pct))
        lbm = w * (1.0 - bf / 100.0)
        raw = 370.0 + (21.6 * lbm)
        return EngineBmrResult(bmr_kcal=round(raw), equation_label=BMR_LABELS["katch"])

    # Default: Mifflin-St Jeor
    offset = 5.0 if profile.sex == "male" else -161.0
    raw = (10.0 * w) + (6.25 * h) - (5.0 * a) + offset
    return EngineBmrResult(bmr_kcal=round(raw), equation_label=BMR_LABELS["mifflin"])


def derive_activity_from_hevy(metrics: EngineHevyMetrics) -> EngineDerivedActivity:
    """Dynamically compute activity level & TDEE multiplier from Hevy workout data.

    Replaces static dropdowns whenever Hevy workout history is available.
    """
    if metrics.workouts_last_4_weeks < 3:
        return EngineDerivedActivity(
            activity_level="sedentary",
            label="Baseline (Low Hevy Data)",
            multiplier=1.2,
            source="hevy",
            reason=(
                f"Only {metrics.workouts_last_4_weeks} recent Hevy workouts "
                f"({metrics.weekly_working_sets} sets · {metrics.weekly_minutes} min/wk). "
                "Using conservative ×1.2 baseline until 3+ sessions sync."
            ),
        )

    workouts_per_week = metrics.workouts_last_4_weeks / 4.0
    if (
        workouts_per_week >= 5.5
        or metrics.weekly_minutes >= 360
        or metrics.weekly_working_sets >= 90
    ):
        lvl: ActivityLevel = "very_active"
    elif (
        workouts_per_week >= 3.0
        or metrics.weekly_minutes >= 180
        or metrics.weekly_working_sets >= 50
    ):
        lvl = "moderately_active"
    else:
        lvl = "lightly_active"

    label, mult = ACTIVITY_MULTIPLIERS[lvl]
    return EngineDerivedActivity(
        activity_level=lvl,
        label=label,
        multiplier=mult,
        source="hevy",
        reason=(
            f"Auto-computed from Hevy: {workouts_per_week:.1f} sessions/wk · "
            f"{metrics.weekly_working_sets} working sets · {metrics.weekly_minutes} min/wk"
        ),
    )


def compute_macro_targets(
    profile: EngineProfile,
    hevy_metrics: EngineHevyMetrics | None = None,
) -> EngineMacroTargets:
    """Exact macro & fiber allocation sequence from domain spec.

    When `hevy_metrics` is supplied, activity multiplier (and optionally
    bodyweight) are derived dynamically from Hevy instead of static dropdowns.
    """
    effective_weight = (
        hevy_metrics.latest_bodyweight_kg
        if (hevy_metrics and hevy_metrics.latest_bodyweight_kg)
        else profile.weight_kg
    )
    effective_profile = (
        EngineProfile(
            age=profile.age,
            height_cm=profile.height_cm,
            weight_kg=effective_weight,
            sex=profile.sex,
            goal=profile.goal,
            bmr_equation=profile.bmr_equation,
            body_fat_pct=profile.body_fat_pct,
            activity_level=profile.activity_level,
            goal_calorie_delta=profile.goal_calorie_delta,
            protein_multiplier=profile.protein_multiplier,
            fat_multiplier=profile.fat_multiplier,
            creatine_enabled=profile.creatine_enabled,
            training_time=profile.training_time,
        )
        if effective_weight != profile.weight_kg
        else profile
    )

    bmr = compute_bmr(effective_profile)
    if hevy_metrics is not None:
        derived = derive_activity_from_hevy(hevy_metrics)
        activity_label = derived.label
        activity_mult = derived.multiplier
        activity_source: Literal["hevy", "manual"] = "hevy"
        activity_reason = derived.reason
    else:
        activity_label, activity_mult = ACTIVITY_MULTIPLIERS[effective_profile.activity_level]
        activity_source = "manual"
        activity_reason = "Manual activity setting (connect Hevy to auto-compute from workouts)."

    tdee_kcal = round(bmr.bmr_kcal * activity_mult)
    baseline_activity_kcal = tdee_kcal - bmr.bmr_kcal

    goal_delta = (
        effective_profile.goal_calorie_delta
        if effective_profile.goal_calorie_delta is not None
        else default_goal_delta(effective_profile.goal)
    )
    estimated_total = tdee_kcal + goal_delta
    final_target = max(1200, estimated_total)
    floor_adj = final_target - estimated_total

    # 1. Protein (4 kcal/g): 1.6–2.2 g/kg
    protein_mult = min(2.2, max(1.6, effective_profile.protein_multiplier))
    protein_g = round(effective_weight * protein_mult)
    protein_kcal = protein_g * 4

    # 2. Fats (9 kcal/g): 0.7–1.0 g/kg
    fat_mult = min(1.0, max(0.7, effective_profile.fat_multiplier))
    fats_g = round(effective_weight * fat_mult)
    fat_kcal = fats_g * 9

    # 3. Carbohydrates (4 kcal/g): remaining kcal, clamped >= 0
    remaining_kcal = max(0, final_target - (protein_kcal + fat_kcal))
    carbs_g = round(remaining_kcal / 4)
    carb_warning = (
        f"Carbs are below 100g ({carbs_g}g). Consider lowering fat multiplier or raising calories for gym performance."
        if carbs_g < 100
        else None
    )

    # 4. Dietary fiber: 14g per 1000 kcal
    fiber_g = round((final_target / 1000.0) * 14.0)

    # 5. Hydration baseline (scales with bodyweight + training minutes)
    session_water_bonus = (hevy_metrics.weekly_minutes / 7.0) * 0.01 if hevy_metrics else 0.0
    hydration_l = round(effective_weight * 0.035 + 0.8 + session_water_bonus, 1)

    return EngineMacroTargets(
        bmr_kcal=bmr.bmr_kcal,
        bmr_equation_label=bmr.equation_label,
        tdee_kcal=tdee_kcal,
        baseline_activity_kcal=baseline_activity_kcal,
        activity_level_label=activity_label,
        activity_multiplier=activity_mult,
        goal_adjustment_kcal=goal_delta,
        estimated_total_kcal=estimated_total,
        final_target_kcal=final_target,
        minimum_floor_adjustment_kcal=floor_adj,
        protein_g=protein_g,
        fats_g=fats_g,
        carbs_g=carbs_g,
        fiber_g=fiber_g,
        hydration_l=hydration_l,
        carb_floor_warning=carb_warning,
        activity_source=activity_source,
        activity_reason=activity_reason,
    )


def compute_calories_consumed(protein_g: float, carbs_g: float, fats_g: float) -> int:
    return round(4.0 * (protein_g + carbs_g) + 9.0 * fats_g)


def shift_time(training_time: str, offset_minutes: int) -> str:
    try:
        raw_h, raw_m = training_time.split(":")
        hh, mm = int(raw_h), int(raw_m)
    except Exception:
        hh, mm = 18, 0
    total = (hh * 60 + mm + offset_minutes) % 1440
    return f"{total // 60:02d}:{total % 60:02d}"


def build_session_windows(
    training_time: str, duration_minutes: int = SESSION_DURATION_MINUTES
) -> list[dict[str, str]]:
    return [
        {
            "type": "pre",
            "label": "PRE-WORKOUT",
            "time": shift_time(training_time, -120),
            "shiftLabel": "T−2h",
            "title": "Prime with easy carbs",
            "description": "Prioritize 40–60g of easy carbs before your heavy push session.",
            "tone": "#f6b94c",
        },
        {
            "type": "post",
            "label": "POST-WORKOUT",
            "time": shift_time(training_time, duration_minutes + 30),
            "shiftLabel": "T+30m",
            "title": "Refuel and rehydrate",
            "description": "Aim for ~30g protein post-session, plus water to rehydrate.",
            "tone": "#62a4ff",
        },
    ]


def _format_short_date(iso_str: str) -> str:
    d = date.fromisoformat(iso_str)
    return d.strftime("%b ") + str(d.day)


def compute_weight_trend(
    raw_entries: Sequence[EngineWeightPoint],
    fallback_weight_kg: float,
    window_days: int = 28,
) -> EngineWeightTrend:
    """Single source of truth for bodyweight trend across Insights & Creatine."""
    valid = sorted(
        (e for e in raw_entries if e.weight_kg > 0 and e.entry_date),
        key=lambda e: e.entry_date,
    )
    if not valid:
        today = date.today()
        return EngineWeightTrend(
            entries=(),
            current_weight_kg=fallback_weight_kg,
            delta_kg=0.0,
            delta_pct_per_week=0.0,
            span_days=0,
            has_enough_span=False,
            start_label=(today - timedelta(days=27)).strftime("%b ") + str((today - timedelta(days=27)).day),
            end_label=today.strftime("%b ") + str(today.day),
        )

    latest = date.fromisoformat(valid[-1].entry_date)
    in_window = tuple(
        e for e in valid if (latest - date.fromisoformat(e.entry_date)).days <= window_days
    )
    first = in_window[0]
    last = in_window[-1]
    span_days = max(
        0, (date.fromisoformat(last.entry_date) - date.fromisoformat(first.entry_date)).days
    )
    delta_kg = round(last.weight_kg - first.weight_kg, 1)
    delta_pct = (delta_kg / first.weight_kg) * 100.0 if first.weight_kg > 0 else 0.0
    weeks = span_days / 7.0 if span_days > 0 else 0.0
    delta_pct_per_week = round(delta_pct / weeks, 1) if weeks > 0 else 0.0

    return EngineWeightTrend(
        entries=in_window,
        current_weight_kg=last.weight_kg,
        delta_kg=delta_kg,
        delta_pct_per_week=delta_pct_per_week,
        span_days=span_days,
        has_enough_span=(len(in_window) >= 2 and span_days >= 7),
        start_label=_format_short_date(first.entry_date),
        end_label=_format_short_date(last.entry_date),
    )


def compute_check_in_advice(
    goal: FitnessGoal, trend: EngineWeightTrend
) -> EngineCheckInAdvice:
    """Progressive check-in logic per domain specification."""
    pct = trend.delta_pct_per_week
    sign = "+" if pct > 0 else ""
    pct_str = f"{sign}{pct:.1f}%/wk"
    kg_sign = "+" if trend.delta_kg >= 0 else ""

    if goal == "Lean Bulk":
        if pct < 0.25:
            return EngineCheckInAdvice(
                title="Lean bulk below target pace",
                message=f"Weekly change is {pct_str} ({kg_sign}{trend.delta_kg} kg). Recommend +150 kcal from carbs if stalled across 2 check-ins.",
            )
        if pct <= 0.5:
            return EngineCheckInAdvice(
                title="On track for lean muscle gain",
                message=f"Weekly change is {pct_str} ({kg_sign}{trend.delta_kg} kg). Stay consistent with current targets.",
            )
        return EngineCheckInAdvice(
            title="Gaining faster than target",
            message=f"Weekly change is {pct_str} ({kg_sign}{trend.delta_kg} kg). Recommend −150 kcal to minimize excess fat gain.",
        )

    if goal == "Cut":
        if pct > -0.5:
            return EngineCheckInAdvice(
                title="Fat-loss pace below target",
                message=f"Weekly change is {pct_str}. Recommend −150 kcal (from carbs/fats, keeping protein fixed).",
            )
        if pct >= -1.0:
            return EngineCheckInAdvice(
                title="Optimal fat-loss pace",
                message=f"Weekly change is {pct_str}. Keep protein high and maintain your current deficit.",
            )
        return EngineCheckInAdvice(
            title="Losing weight too quickly",
            message=f"Weekly change is {pct_str}. Recommend +150 kcal to protect muscle retention and gym performance.",
        )

    if abs(pct) <= 0.3:
        return EngineCheckInAdvice(
            title="On track for body recomposition",
            message=f"Weekly change is {pct_str} ({kg_sign}{trend.delta_kg} kg). Maintenance intake looks dialed in.",
        )
    return EngineCheckInAdvice(
        title="Weight drifting from maintenance",
        message=f"Weekly change is {pct_str}. Adjust daily intake by ~150 kcal toward maintenance for steady recomposition.",
    )
