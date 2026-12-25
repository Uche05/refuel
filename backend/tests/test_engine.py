"""Unit tests for pure calculation engine (zero DB or network calls)."""

import pytest

from app.engine import (
    EngineHevyMetrics,
    EngineProfile,
    EngineWeightPoint,
    compute_bmr,
    compute_check_in_advice,
    compute_macro_targets,
    compute_weight_trend,
    derive_activity_from_hevy,
    shift_time,
)


def test_bmr_mifflin_male_and_female():
    male = EngineProfile(age=29, height_cm=175, weight_kg=69, sex="male", goal="Lean Bulk")
    assert compute_bmr(male).bmr_kcal == 1644

    female = EngineProfile(age=29, height_cm=165, weight_kg=60, sex="female", goal="Cut")
    assert compute_bmr(female).bmr_kcal == 1325


def test_bmr_harris_and_katch():
    harris = EngineProfile(
        age=29,
        height_cm=175,
        weight_kg=69,
        sex="male",
        goal="Recomp",
        bmr_equation="harris",
    )
    assert compute_bmr(harris).bmr_kcal == 1688

    katch = EngineProfile(
        age=29,
        height_cm=175,
        weight_kg=69,
        sex="male",
        goal="Recomp",
        bmr_equation="katch",
        body_fat_pct=15.0,
    )
    # LBM = 69 * 0.85 = 58.65; BMR = 370 + 21.6 * 58.65 = 1636.84 -> 1637
    assert compute_bmr(katch).bmr_kcal == 1637


def test_katch_requires_body_fat():
    bad = EngineProfile(
        age=29,
        height_cm=175,
        weight_kg=69,
        sex="male",
        goal="Recomp",
        bmr_equation="katch",
        body_fat_pct=None,
    )
    with pytest.raises(ValueError):
        compute_bmr(bad)


def test_macro_allocation_and_carb_warning():
    profile = EngineProfile(
        age=29,
        height_cm=175,
        weight_kg=69,
        sex="male",
        goal="Lean Bulk",
        activity_level="moderately_active",
        goal_calorie_delta=300,
        protein_multiplier=1.8,
        fat_multiplier=0.85,
    )
    targets = compute_macro_targets(profile)
    assert targets.tdee_kcal == round(1644 * 1.55)
    assert targets.final_target_kcal == targets.tdee_kcal + 300
    assert targets.protein_g == round(69 * 1.8)
    assert targets.fats_g == round(69 * 0.85)
    assert targets.fiber_g == round((targets.final_target_kcal / 1000) * 14)
    assert targets.carb_floor_warning is None

    # Extreme cut triggers <100g carb warning
    low_carb = EngineProfile(
        age=55,
        height_cm=155,
        weight_kg=48,
        sex="female",
        goal="Cut",
        activity_level="sedentary",
        goal_calorie_delta=-500,
        protein_multiplier=2.2,
        fat_multiplier=1.0,
    )
    low_targets = compute_macro_targets(low_carb)
    assert low_targets.final_target_kcal == 1200
    assert low_targets.carbs_g < 100
    assert low_targets.carb_floor_warning is not None


def test_weight_trend_and_insufficient_span():
    single = [EngineWeightPoint(entry_date="2026-12-25", weight_kg=69.0)]
    t_single = compute_weight_trend(single, fallback_weight_kg=69.0)
    assert t_single.has_enough_span is False

    short = [
        EngineWeightPoint(entry_date="2026-12-22", weight_kg=68.8),
        EngineWeightPoint(entry_date="2026-12-25", weight_kg=69.0),
    ]
    assert compute_weight_trend(short, 69.0).has_enough_span is False

    good = [
        EngineWeightPoint(entry_date="2026-12-01", weight_kg=68.0),
        EngineWeightPoint(entry_date="2026-12-15", weight_kg=68.5),
    ]
    t_good = compute_weight_trend(good, 68.5)
    assert t_good.has_enough_span is True
    assert t_good.delta_kg == 0.5
    assert t_good.span_days == 14
    advice = compute_check_in_advice("Lean Bulk", t_good)
    assert "On track" in advice.title


def test_shift_time():
    assert shift_time("18:00", -120) == "16:00"
    assert shift_time("18:00", 105) == "19:45"
    assert shift_time("00:30", -60) == "23:30"


def test_derive_activity_from_hevy_replaces_static_dropdown():
    low = derive_activity_from_hevy(
        EngineHevyMetrics(workouts_last_4_weeks=2, weekly_working_sets=18, weekly_minutes=65)
    )
    assert low.activity_level == "sedentary"
    assert low.multiplier == 1.2
    assert low.source == "hevy"

    light = derive_activity_from_hevy(
        EngineHevyMetrics(workouts_last_4_weeks=6, weekly_working_sets=32, weekly_minutes=120)
    )
    assert light.activity_level == "lightly_active"
    assert light.multiplier == 1.375

    mod = derive_activity_from_hevy(
        EngineHevyMetrics(workouts_last_4_weeks=12, weekly_working_sets=66, weekly_minutes=225)
    )
    assert mod.activity_level == "moderately_active"
    assert mod.multiplier == 1.55

    high = derive_activity_from_hevy(
        EngineHevyMetrics(workouts_last_4_weeks=22, weekly_working_sets=110, weekly_minutes=410)
    )
    assert high.activity_level == "very_active"
    assert high.multiplier == 1.725

    # Targets dynamically scale with Hevy metrics even if profile says sedentary
    sed_profile = EngineProfile(
        age=29,
        height_cm=175,
        weight_kg=69,
        sex="male",
        goal="Lean Bulk",
        activity_level="sedentary",
    )
    dynamic = compute_macro_targets(
        sed_profile,
        hevy_metrics=EngineHevyMetrics(
            workouts_last_4_weeks=22,
            weekly_working_sets=110,
            weekly_minutes=410,
            latest_bodyweight_kg=71.0,
        ),
    )
    assert dynamic.activity_source == "hevy"
    assert dynamic.activity_multiplier == 1.725
    assert dynamic.protein_g == round(71.0 * 1.8)
    assert dynamic.final_target_kcal > compute_macro_targets(sed_profile).final_target_kcal
