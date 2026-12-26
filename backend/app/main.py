"""Refuel for Hevy — FastAPI entrypoint (Vercel-compatible ASGI app).

Supports BOTH:
- Multi-user Supabase persistence scoped by signed session token (Bearer / HttpOnly cookie)
  created during Hevy OAuth login (new users start at 0 fuel, zero demo data).
- Safe unauthenticated demo fallback so visitors can preview before signing in.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse

from app.auth import store
from app.config import get_settings
from app.db import SupabaseDB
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
from app.food_client import FoodApiClient, RateLimitExceededError
from app.hevy_client import HevyOAuthClient
from app.models import (
    FoodMacroItem,
    FuelSummary,
    HevyConnectionStatus,
    HevyOAuthStartResponse,
    HevySessionSummary,
    LogFoodItemsRequest,
    LogNutrientRequest,
    LogWeightRequest,
    MacroEntry,
    OpenFoodFactsItem,
    ParseFoodRequest,
    PerformanceInsight,
    RecoveryData,
    RefuelDashboardState,
    RemoveFoodItemRequest,
    SessionWindow,
    TargetBreakdown,
    ToggleCreatineRequest,
    ToggleFuelPingsRequest,
    UpdateFoodItemRequest,
    UpdateProfileRequest,
    UserProfile,
    WeightEntry,
)
from app.session import create_session_token, verify_session_token

settings = get_settings()
db = SupabaseDB(settings)
food_client = FoodApiClient(settings)
hevy_client = HevyOAuthClient(settings)

SESSION_COOKIE = "refuel_session"

app = FastAPI(
    title="Refuel for Hevy API",
    version="0.2.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.frontend_url.rstrip("/"),
        "https://refuelfront.vercel.app",
        "http://localhost:8443",
        "http://localhost:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _current_user_id(request: Request) -> str | None:
    auth_header = request.headers.get("Authorization", "")
    token = None
    if auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()
    if not token:
        token = request.cookies.get(SESSION_COOKIE)
    return verify_session_token(token, settings.session_secret)


def _initials(name: str) -> str:
    parts = [p for p in (name or "Athlete").split() if p]
    if not parts:
        return "AT"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[-1][0]).upper()


def _extract_profile_fields(hevy_profile: dict[str, Any]) -> tuple[str, str]:
    data = hevy_profile.get("data", hevy_profile) if isinstance(hevy_profile, dict) else {}
    hevy_id = str(
        data.get("id")
        or data.get("user_id")
        or data.get("username")
        or ""
    )
    name = str(
        data.get("name")
        or data.get("full_name")
        or data.get("display_name")
        or data.get("username")
        or "Athlete"
    ).strip()
    return hevy_id, name or "Athlete"


def _row_to_profile(row: dict[str, Any]) -> UserProfile:
    return UserProfile(
        age=int(row.get("age") or 29),
        heightCm=float(row.get("height_cm") or 175.0),
        weightKg=float(row.get("weight_kg") or 69.0),
        sex=row.get("sex") or "male",
        goal=row.get("goal") or "Lean Bulk",
        bmrEquation=row.get("bmr_equation") or "mifflin",
        bodyFatPct=float(row["body_fat_pct"]) if row.get("body_fat_pct") is not None else None,
        activityLevel=row.get("activity_level") or "moderately_active",
        goalCalorieDelta=int(row.get("goal_calorie_delta") or 300),
        proteinMultiplier=float(row.get("protein_multiplier") or 1.8),
        fatMultiplier=float(row.get("fat_multiplier") or 0.85),
        creatineEnabled=bool(row.get("creatine_enabled", True)),
        trainingTime=str(row.get("training_time") or "18:00"),
    )


async def _build_user_dashboard(user_id: str) -> RefuelDashboardState | None:
    user_row = await db.get_user(user_id)
    if not user_row:
        return None
    p = _row_to_profile(user_row)
    display_name = str(user_row.get("display_name") or "Athlete")
    today_totals = await db.get_or_init_daily_totals(user_id)
    creatine_streak = await db.get_recent_creatine_streak(user_id)
    weight_rows = await db.get_weight_entries(user_id, limit=30)
    workout_rows = await db.get_hevy_workouts(user_id, limit=30)
    conn = await db.get_hevy_connection(user_id)

    cutoff = datetime.now(timezone.utc) - timedelta(days=28)
    recent_workouts = []
    for w in workout_rows:
        try:
            started = datetime.fromisoformat(str(w["started_at"]).replace("Z", "+00:00"))
            if started >= cutoff:
                recent_workouts.append(w)
        except Exception:
            recent_workouts.append(w)

    workouts_logged = len(recent_workouts)
    weekly_sets = round(sum(int(w.get("working_sets") or 0) for w in recent_workouts) / 4) if recent_workouts else 0
    weekly_minutes = round(sum(int(w.get("duration_minutes") or 0) for w in recent_workouts) / 4) if recent_workouts else 0

    latest_bw = float(weight_rows[-1]["weight_kg"]) if weight_rows else p.weight_kg
    hevy_metrics = EngineHevyMetrics(
        workouts_last_4_weeks=workouts_logged,
        weekly_working_sets=weekly_sets,
        weekly_minutes=weekly_minutes,
        latest_bodyweight_kg=latest_bw,
    )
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
    targets = compute_macro_targets(eng_profile, hevy_metrics=hevy_metrics)

    logs = {
        "protein": float(today_totals.get("protein_g") or 0.0),
        "carbs": float(today_totals.get("carbs_g") or 0.0),
        "fats": float(today_totals.get("fats_g") or 0.0),
        "fiber": float(today_totals.get("fiber_g") or 0.0),
        "hydration": float(today_totals.get("hydration_l") or 0.0),
    }
    creatine_logged = bool(today_totals.get("creatine_logged", False))
    kcal_consumed = compute_calories_consumed(logs["protein"], logs["carbs"], logs["fats"])
    completion_pct = round((kcal_consumed / targets.final_target_kcal) * 100)

    pts = [
        EngineWeightPoint(entry_date=str(r["entry_date"]), weight_kg=float(r["weight_kg"]))
        for r in weight_rows
    ]
    trend = compute_weight_trend(pts, p.weight_kg)
    entries_out = [WeightEntry(date=e.entry_date, weightKg=e.weight_kg) for e in trend.entries]
    series_out = [e.weight_kg for e in trend.entries] or [p.weight_kg]

    insufficient_weigh_ins = not trend.has_enough_span
    insufficient_workouts = workouts_logged < 3
    limited = insufficient_weigh_ins or insufficient_workouts

    if insufficient_weigh_ins:
        alert_title = "Collecting data"
        alert_msg = (
            f"Collecting data ({len(entries_out)}/2 weigh-ins) — add another weigh-in "
            "at least 7 days apart to unlock Fuel vs. Performance insights."
        )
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

    next_title = str(workout_rows[0]["title"]) if workout_rows else "Next Training Session"
    next_sets = int(workout_rows[0].get("working_sets") or 0) if workout_rows else 0
    next_dur = int(workout_rows[0].get("duration_minutes") or 60) if workout_rows else 60

    return RefuelDashboardState(
        profile=p,
        hevy=HevyConnectionStatus(
            connected=bool(conn),
            mode="oauth" if conn else "demo",
            athleteName=display_name,
            athleteInitials=_initials(display_name),
            lastSyncedAt=str(conn.get("last_synced_at")) if conn else None,
            recentWorkoutsCount=workouts_logged,
            weeklyWorkingSets=weekly_sets,
            weeklyMinutes=weekly_minutes,
            nextSession=HevySessionSummary(
                title=next_title,
                sets=next_sets,
                durationMinutes=next_dur,
                startTime=p.training_time,
            ),
        ),
        fuel=FuelSummary(
            caloriesConsumed=kcal_consumed,
            targetKcal=targets.final_target_kcal,
            completionPct=completion_pct,
            macros=[
                MacroEntry(key="protein", label="Protein", unit="g", color="#43e4ac", current=logs["protein"], target=targets.protein_g),
                MacroEntry(key="carbs", label="Carbs", unit="g", color="#f6b94c", current=logs["carbs"], target=targets.carbs_g),
                MacroEntry(key="fats", label="Fats", unit="g", color="#d5d6df", current=logs["fats"], target=targets.fats_g),
                MacroEntry(key="fiber", label="Fiber", unit="g", color="#a5a6b4", current=logs["fiber"], target=targets.fiber_g),
                MacroEntry(key="hydration", label="Hydration", unit="L", color="#62a4ff", current=logs["hydration"], target=targets.hydration_l),
            ],
            breakdown=TargetBreakdown(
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
                confidence="low" if insufficient_workouts else "high",
                recentWorkoutsCount=workouts_logged,
                weeklyWorkingSets=weekly_sets,
                weeklyMinutes=weekly_minutes,
            ),
        ),
        sessionWindows=[SessionWindow(**w) for w in build_session_windows(p.training_time, next_dur)],
        recovery=RecoveryData(
            creatineLoggedToday=creatine_logged,
            creatineStreakDays=creatine_streak,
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
                else "Log daily 5g creatine to build your saturation streak."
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
            volumeDeltaLabel="Synced from Hevy" if not insufficient_workouts else "—",
            volumeSeries=[float(w.get("total_volume_kg") or 0) for w in reversed(recent_workouts)] or [0.0],
            bodyweightDeltaLabel=bw_label,
            bodyweightDeltaKg=trend.delta_kg,
            bodyweightDeltaPctPerWeek=trend.delta_pct_per_week,
            bodyweightSeries=series_out,
            weightEntries=entries_out,
            alertTitle=alert_title,
            alertMessage=alert_msg,
        ),
        fuelPingsEnabled=bool(user_row.get("fuel_pings_enabled", False)),
    )


async def _apply_macro_delta(
    user_id: str,
    *,
    protein: float = 0.0,
    carbs: float = 0.0,
    fats: float = 0.0,
    fiber: float = 0.0,
    hydration: float = 0.0,
) -> RefuelDashboardState | None:
    day = date.today().isoformat()
    curr = await db.get_or_init_daily_totals(user_id, day)
    await db.upsert_daily_totals(
        user_id,
        day,
        {
            "protein_g": max(0.0, round(float(curr.get("protein_g") or 0) + protein, 1)),
            "carbs_g": max(0.0, round(float(curr.get("carbs_g") or 0) + carbs, 1)),
            "fats_g": max(0.0, round(float(curr.get("fats_g") or 0) + fats, 1)),
            "fiber_g": max(0.0, round(float(curr.get("fiber_g") or 0) + fiber, 1)),
            "hydration_l": max(0.0, round(float(curr.get("hydration_l") or 0) + hydration, 2)),
            "creatine_logged": bool(curr.get("creatine_logged", False)),
        },
    )
    return await _build_user_dashboard(user_id)


@app.get("/")
async def root() -> dict:
    return {
        "service": "Refuel for Hevy API",
        "status": "ok",
        "health": "/health",
        "docs": "/docs",
    }


@app.get("/health")
async def health() -> dict:
    return {
        "status": "ok",
        "demoMode": settings.demo_mode,
        "hevyOAuthConfigured": settings.hevy_oauth_configured,
        "supabaseConfigured": settings.supabase_configured,
        "calorieNinjasConfigured": bool(settings.calorie_ninjas_api_key),
    }


@app.get("/api/v1/dashboard", response_model=RefuelDashboardState)
async def get_dashboard(
    request: Request,
    simulate_low_data: bool = Query(default=False),
) -> RefuelDashboardState:
    uid = _current_user_id(request)
    if uid and db.enabled:
        dash = await _build_user_dashboard(uid)
        if dash is not None:
            return dash
    store.limited_data = simulate_low_data
    return store.build_dashboard()


@app.put("/api/v1/profile", response_model=RefuelDashboardState)
async def update_profile(
    request: Request, payload: UpdateProfileRequest
) -> RefuelDashboardState:
    uid = _current_user_id(request)
    if uid and db.enabled:
        p = payload.profile
        await db.update_user(
            uid,
            {
                "age": p.age,
                "height_cm": p.height_cm,
                "weight_kg": p.weight_kg,
                "sex": p.sex,
                "goal": p.goal,
                "bmr_equation": p.bmr_equation,
                "body_fat_pct": p.body_fat_pct,
                "activity_level": p.activity_level,
                "goal_calorie_delta": p.goal_calorie_delta,
                "protein_multiplier": p.protein_multiplier,
                "fat_multiplier": p.fat_multiplier,
                "creatine_enabled": p.creatine_enabled,
                "training_time": p.training_time,
            },
        )
        dash = await _build_user_dashboard(uid)
        if dash is not None:
            return dash
    store.profile = payload.profile
    return store.build_dashboard()


@app.post("/api/v1/fuel/log", response_model=RefuelDashboardState)
async def log_nutrient(
    request: Request, payload: LogNutrientRequest
) -> RefuelDashboardState:
    uid = _current_user_id(request)
    if uid and db.enabled:
        deltas = {
            "protein": payload.delta if payload.nutrient == "protein" else 0.0,
            "carbs": payload.delta if payload.nutrient == "carbs" else 0.0,
            "fats": payload.delta if payload.nutrient == "fats" else 0.0,
            "fiber": payload.delta if payload.nutrient == "fiber" else 0.0,
            "hydration": payload.delta if payload.nutrient == "hydration" else 0.0,
        }
        dash = await _apply_macro_delta(uid, **deltas)
        if dash is not None:
            return dash
    store.ensure_today()
    current = store.logs.get(payload.nutrient, 0.0)
    store.logs[payload.nutrient] = max(0.0, round(current + payload.delta, 2))
    return store.build_dashboard()


@app.post("/api/v1/fuel/reset", response_model=RefuelDashboardState)
async def reset_fuel(request: Request) -> RefuelDashboardState:
    uid = _current_user_id(request)
    if uid and db.enabled:
        day = date.today().isoformat()
        await db.upsert_daily_totals(
            uid,
            day,
            {
                "protein_g": 0.0,
                "carbs_g": 0.0,
                "fats_g": 0.0,
                "fiber_g": 0.0,
                "hydration_l": 0.0,
                "creatine_logged": False,
            },
        )
        await db.delete_food_entries_for_date(uid, day)
        dash = await _build_user_dashboard(uid)
        if dash is not None:
            return dash
    store.last_reset_date = date.today().isoformat()
    store.logs = {"protein": 0.0, "carbs": 0.0, "fats": 0.0, "fiber": 0.0, "hydration": 0.0}
    return store.build_dashboard()


@app.post("/api/v1/recovery/creatine", response_model=RefuelDashboardState)
async def toggle_creatine(
    request: Request, payload: ToggleCreatineRequest
) -> RefuelDashboardState:
    uid = _current_user_id(request)
    if uid and db.enabled:
        day = date.today().isoformat()
        curr = await db.get_or_init_daily_totals(uid, day)
        await db.upsert_daily_totals(
            uid,
            day,
            {
                "protein_g": float(curr.get("protein_g") or 0),
                "carbs_g": float(curr.get("carbs_g") or 0),
                "fats_g": float(curr.get("fats_g") or 0),
                "fiber_g": float(curr.get("fiber_g") or 0),
                "hydration_l": float(curr.get("hydration_l") or 0),
                "creatine_logged": payload.logged,
            },
        )
        dash = await _build_user_dashboard(uid)
        if dash is not None:
            return dash
    store.ensure_today()
    if payload.logged != store.creatine_logged_today:
        store.creatine_streak_days = max(
            0, store.creatine_streak_days + (1 if payload.logged else -1)
        )
    store.creatine_logged_today = payload.logged
    return store.build_dashboard()


@app.post("/api/v1/recovery/weight", response_model=RefuelDashboardState)
async def log_weight(
    request: Request, payload: LogWeightRequest
) -> RefuelDashboardState:
    entry_date = payload.date or date.today().isoformat()
    rounded_kg = round(payload.weight_kg, 1)
    uid = _current_user_id(request)
    if uid and db.enabled:
        await db.upsert_weight_entry(uid, entry_date, rounded_kg, source="manual")
        await db.update_user(uid, {"weight_kg": rounded_kg})
        dash = await _build_user_dashboard(uid)
        if dash is not None:
            return dash
    store.weight_history = sorted(
        [e for e in store.weight_history if e.date != entry_date]
        + [WeightEntry(date=entry_date, weightKg=rounded_kg)],
        key=lambda e: e.date,
    )
    store.profile.weight_kg = rounded_kg
    return store.build_dashboard()


@app.put("/api/v1/notifications/fuel-pings", response_model=RefuelDashboardState)
async def toggle_fuel_pings(
    request: Request, payload: ToggleFuelPingsRequest
) -> RefuelDashboardState:
    uid = _current_user_id(request)
    if uid and db.enabled:
        await db.update_user(uid, {"fuel_pings_enabled": payload.enabled})
        dash = await _build_user_dashboard(uid)
        if dash is not None:
            return dash
    store.fuel_pings_enabled = payload.enabled
    return store.build_dashboard()


@app.post("/api/v1/food/parse", response_model=FoodMacroItem)
async def parse_food_text(request: Request, payload: ParseFoodRequest):
    uid = _current_user_id(request) or "demo-user"
    try:
        item, _cache_hit = await food_client.parse_with_calorieninjas(payload.text, user_id=uid)
        return item
    except RateLimitExceededError as exc:
        return JSONResponse(
            status_code=429,
            content={"detail": exc.message, "code": "CALORIE_NINJAS_RATE_LIMIT"},
            headers={"Retry-After": str(exc.retry_after_seconds)},
        )


@app.get("/api/v1/food/browse", response_model=list[OpenFoodFactsItem])
async def browse_foods(
    q: str = Query(default="", max_length=120),
    source: str = Query(default="both", pattern="^(both|usda|off)$"),
) -> list[OpenFoodFactsItem]:
    query = q.strip()
    if not query:
        return []
    results: list[OpenFoodFactsItem] = []
    if source in ("both", "usda"):
        results.extend(await food_client.search_usda_fdc(query, page_size=8))
    if source in ("both", "off"):
        results.extend(await food_client.search_open_food_facts(query, page_size=8))
    return results


@app.post("/api/v1/food/log", response_model=RefuelDashboardState)
async def log_food_items(
    request: Request, payload: LogFoodItemsRequest
) -> RefuelDashboardState:
    uid = _current_user_id(request)
    if uid and db.enabled:
        dash = await _apply_macro_delta(
            uid,
            protein=sum(i.protein for i in payload.items),
            carbs=sum(i.carbs for i in payload.items),
            fats=sum(i.fats for i in payload.items),
            fiber=sum((i.fiber or 0) for i in payload.items),
            hydration=sum((i.hydration or 0) for i in payload.items),
        )
        if dash is not None:
            return dash
    store.ensure_today()
    for item in payload.items:
        store.logs["protein"] = round(store.logs["protein"] + item.protein, 1)
        store.logs["carbs"] = round(store.logs["carbs"] + item.carbs, 1)
        store.logs["fats"] = round(store.logs["fats"] + item.fats, 1)
        store.logs["fiber"] = round(store.logs["fiber"] + (item.fiber or 0), 1)
        store.logs["hydration"] = round(store.logs["hydration"] + (item.hydration or 0), 2)
    return store.build_dashboard()


@app.put("/api/v1/food/edit", response_model=RefuelDashboardState)
async def edit_food_item(
    request: Request, payload: UpdateFoodItemRequest
) -> RefuelDashboardState:
    prev, nxt = payload.previous, payload.next
    uid = _current_user_id(request)
    if uid and db.enabled:
        dash = await _apply_macro_delta(
            uid,
            protein=nxt.protein - prev.protein,
            carbs=nxt.carbs - prev.carbs,
            fats=nxt.fats - prev.fats,
            fiber=(nxt.fiber or 0) - (prev.fiber or 0),
            hydration=(nxt.hydration or 0) - (prev.hydration or 0),
        )
        if dash is not None:
            return dash
    store.ensure_today()
    store.logs["protein"] = max(0.0, round(store.logs["protein"] - prev.protein + nxt.protein, 1))
    store.logs["carbs"] = max(0.0, round(store.logs["carbs"] - prev.carbs + nxt.carbs, 1))
    store.logs["fats"] = max(0.0, round(store.logs["fats"] - prev.fats + nxt.fats, 1))
    store.logs["fiber"] = max(0.0, round(store.logs["fiber"] - (prev.fiber or 0) + (nxt.fiber or 0), 1))
    store.logs["hydration"] = max(0.0, round(store.logs["hydration"] - (prev.hydration or 0) + (nxt.hydration or 0), 2))
    return store.build_dashboard()


@app.post("/api/v1/food/undo", response_model=RefuelDashboardState)
async def remove_food_item(
    request: Request, payload: RemoveFoodItemRequest
) -> RefuelDashboardState:
    item = payload.item
    uid = _current_user_id(request)
    if uid and db.enabled:
        dash = await _apply_macro_delta(
            uid,
            protein=-item.protein,
            carbs=-item.carbs,
            fats=-item.fats,
            fiber=-(item.fiber or 0),
            hydration=-(item.hydration or 0),
        )
        if dash is not None:
            return dash
    store.ensure_today()
    store.logs["protein"] = max(0.0, round(store.logs["protein"] - item.protein, 1))
    store.logs["carbs"] = max(0.0, round(store.logs["carbs"] - item.carbs, 1))
    store.logs["fats"] = max(0.0, round(store.logs["fats"] - item.fats, 1))
    store.logs["fiber"] = max(0.0, round(store.logs["fiber"] - (item.fiber or 0), 1))
    store.logs["hydration"] = max(0.0, round(store.logs["hydration"] - (item.hydration or 0), 2))
    return store.build_dashboard()


@app.delete("/api/v1/account")
async def delete_account(request: Request) -> dict:
    """Google Play Store compliance: delete authenticated user's data."""
    uid = _current_user_id(request)
    if not uid or not db.enabled:
        raise HTTPException(status_code=401, detail="Not signed in")
    await db.delete_user(uid)
    resp = JSONResponse({"deleted": True})
    resp.delete_cookie(SESSION_COOKIE)
    return {"deleted": True}


@app.post("/api/v1/hevy/oauth/start", response_model=HevyOAuthStartResponse)
async def start_hevy_oauth() -> HevyOAuthStartResponse:
    if not settings.hevy_oauth_configured:
        return HevyOAuthStartResponse(mode="demo", state=store.build_dashboard())
    authorize_url, _oauth_state = hevy_client.build_authorize_url()
    return HevyOAuthStartResponse(mode="oauth", authorizeUrl=authorize_url)


@app.get("/api/v1/hevy/oauth/callback")
async def hevy_oauth_callback(
    code: str | None = Query(default=None),
    error: str | None = Query(default=None),
):
    frontend = settings.frontend_url.rstrip("/")
    if error or not code:
        return RedirectResponse(url=f"{frontend}/?hevy_error={error or 'missing_code'}")
    if not settings.hevy_oauth_configured:
        raise HTTPException(
            status_code=400,
            detail="Hevy OAuth credentials are not configured in backend/.env",
        )

    token_data = await hevy_client.exchange_code_for_token(code)
    access_token = str(token_data.get("access_token") or "")
    refresh_token = token_data.get("refresh_token")
    scopes = str(token_data.get("scope") or settings.hevy_scopes)

    if db.enabled and access_token:
        # 1. Fetch real Hevy athlete profile
        hevy_profile = await hevy_client.fetch_profile(access_token)
        hevy_user_id, display_name = _extract_profile_fields(hevy_profile)
        if not hevy_user_id:
            hevy_user_id = f"hevy-{display_name.lower().replace(' ', '-')}"

        # 2. Find or create isolated Supabase user row
        existing = await db.get_hevy_connection_by_hevy_id(hevy_user_id)
        if existing:
            user_id = str(existing["user_id"])
        else:
            created = await db.create_user_for_hevy(display_name=display_name)
            user_id = str(created["id"])
            # New user starts strictly at 0 fuel!
            await db.get_or_init_daily_totals(user_id)

        # 3. Store OAuth tokens server-side only
        expires_in = token_data.get("expires_in")
        expires_at = (
            (datetime.now(timezone.utc) + timedelta(seconds=int(expires_in))).isoformat()
            if expires_in
            else None
        )
        await db.upsert_hevy_connection(
            user_id=user_id,
            hevy_user_id=hevy_user_id,
            access_token=access_token,
            refresh_token=str(refresh_token) if refresh_token else None,
            scopes=scopes,
            expires_at=expires_at,
        )

        # 4. Sync real recent Hevy workouts into cache (best effort)
        try:
            wk_payload = await hevy_client.fetch_recent_workouts(access_token, page_size=20)
            workouts_raw = wk_payload.get("workouts") or []
            cache_rows = []
            for w in workouts_raw:
                wid = str(w.get("id") or "")
                if not wid:
                    continue
                exercises = w.get("exercises") or []
                sets_count = sum(len(ex.get("sets") or []) for ex in exercises)
                start_iso = str(w.get("start_time") or datetime.now(timezone.utc).isoformat())
                end_iso = str(w.get("end_time") or start_iso)
                try:
                    dur_min = max(
                        1,
                        round(
                            (
                                datetime.fromisoformat(end_iso.replace("Z", "+00:00"))
                                - datetime.fromisoformat(start_iso.replace("Z", "+00:00"))
                            ).total_seconds()
                            / 60
                        ),
                    )
                except Exception:
                    dur_min = 60
                cache_rows.append(
                    {
                        "workout_id": wid,
                        "title": str(w.get("title") or "Hevy Workout"),
                        "started_at": start_iso,
                        "duration_minutes": dur_min,
                        "working_sets": sets_count,
                        "total_volume_kg": 0,
                        "muscle_groups": [],
                    }
                )
            await db.upsert_hevy_workouts(user_id, cache_rows)
        except Exception:
            pass

        # 5. Issue signed session token (works cross-origin on Vercel + cookie fallback)
        session_token = create_session_token(user_id, settings.session_secret)
        redirect = RedirectResponse(url=f"{frontend}/?hevy=connected&session={session_token}")
        redirect.set_cookie(
            SESSION_COOKIE,
            session_token,
            httponly=True,
            samesite="lax",
            secure=(settings.environment == "production"),
            max_age=60 * 60 * 24 * 30,
        )
        return redirect

    # Fallback when Supabase isn't configured
    store.hevy_connected_mode = "oauth"
    return RedirectResponse(url=f"{frontend}/?hevy=connected")
