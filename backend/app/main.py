"""Refuel for Hevy — FastAPI entrypoint (Vercel-compatible ASGI app)."""

from __future__ import annotations

from datetime import date

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse

from app.auth import store
from app.config import get_settings
from app.food_client import FoodApiClient, RateLimitExceededError
from app.hevy_client import HevyOAuthClient
from app.models import (
    FoodMacroItem,
    HevyOAuthStartResponse,
    LogFoodItemsRequest,
    LogNutrientRequest,
    LogWeightRequest,
    OpenFoodFactsItem,
    ParseFoodRequest,
    RefuelDashboardState,
    RemoveFoodItemRequest,
    ToggleCreatineRequest,
    ToggleFuelPingsRequest,
    UpdateFoodItemRequest,
    UpdateProfileRequest,
    WeightEntry,
)

settings = get_settings()
food_client = FoodApiClient(settings)
hevy_client = HevyOAuthClient(settings)

app = FastAPI(
    title="Refuel for Hevy API",
    version="0.1.0",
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
    simulate_low_data: bool = Query(default=False),
) -> RefuelDashboardState:
    store.limited_data = simulate_low_data
    return store.build_dashboard()


@app.put("/api/v1/profile", response_model=RefuelDashboardState)
async def update_profile(payload: UpdateProfileRequest) -> RefuelDashboardState:
    store.profile = payload.profile
    return store.build_dashboard()


@app.post("/api/v1/fuel/log", response_model=RefuelDashboardState)
async def log_nutrient(payload: LogNutrientRequest) -> RefuelDashboardState:
    store.ensure_today()
    current = store.logs.get(payload.nutrient, 0.0)
    store.logs[payload.nutrient] = max(0.0, round(current + payload.delta, 2))
    return store.build_dashboard()


@app.post("/api/v1/fuel/reset", response_model=RefuelDashboardState)
async def reset_fuel() -> RefuelDashboardState:
    store.last_reset_date = date.today().isoformat()
    store.logs = {
        "protein": 0.0,
        "carbs": 0.0,
        "fats": 0.0,
        "fiber": 0.0,
        "hydration": 0.0,
    }
    return store.build_dashboard()


@app.post("/api/v1/recovery/creatine", response_model=RefuelDashboardState)
async def toggle_creatine(payload: ToggleCreatineRequest) -> RefuelDashboardState:
    store.ensure_today()
    if payload.logged != store.creatine_logged_today:
        store.creatine_streak_days = max(
            0, store.creatine_streak_days + (1 if payload.logged else -1)
        )
    store.creatine_logged_today = payload.logged
    return store.build_dashboard()


@app.post("/api/v1/recovery/weight", response_model=RefuelDashboardState)
async def log_weight(payload: LogWeightRequest) -> RefuelDashboardState:
    entry_date = payload.date or date.today().isoformat()
    rounded_kg = round(payload.weight_kg, 1)
    store.weight_history = sorted(
        [e for e in store.weight_history if e.date != entry_date]
        + [WeightEntry(date=entry_date, weightKg=rounded_kg)],
        key=lambda e: e.date,
    )
    store.profile.weight_kg = rounded_kg
    return store.build_dashboard()


@app.put("/api/v1/notifications/fuel-pings", response_model=RefuelDashboardState)
async def toggle_fuel_pings(payload: ToggleFuelPingsRequest) -> RefuelDashboardState:
    store.fuel_pings_enabled = payload.enabled
    return store.build_dashboard()


@app.post("/api/v1/food/parse", response_model=FoodMacroItem)
async def parse_food_text(payload: ParseFoodRequest):
    try:
        item, _cache_hit = await food_client.parse_with_calorieninjas(payload.text)
        return item
    except RateLimitExceededError as exc:
        return JSONResponse(
            status_code=429,
            content={
                "detail": exc.message,
                "code": "CALORIE_NINJAS_RATE_LIMIT",
            },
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
async def log_food_items(payload: LogFoodItemsRequest) -> RefuelDashboardState:
    store.ensure_today()
    for item in payload.items:
        store.logs["protein"] = round(store.logs["protein"] + item.protein, 1)
        store.logs["carbs"] = round(store.logs["carbs"] + item.carbs, 1)
        store.logs["fats"] = round(store.logs["fats"] + item.fats, 1)
        store.logs["fiber"] = round(store.logs["fiber"] + (item.fiber or 0), 1)
        store.logs["hydration"] = round(store.logs["hydration"] + (item.hydration or 0), 2)
    return store.build_dashboard()


@app.put("/api/v1/food/edit", response_model=RefuelDashboardState)
async def edit_food_item(payload: UpdateFoodItemRequest) -> RefuelDashboardState:
    store.ensure_today()
    prev, nxt = payload.previous, payload.next
    store.logs["protein"] = max(0.0, round(store.logs["protein"] - prev.protein + nxt.protein, 1))
    store.logs["carbs"] = max(0.0, round(store.logs["carbs"] - prev.carbs + nxt.carbs, 1))
    store.logs["fats"] = max(0.0, round(store.logs["fats"] - prev.fats + nxt.fats, 1))
    store.logs["fiber"] = max(
        0.0, round(store.logs["fiber"] - (prev.fiber or 0) + (nxt.fiber or 0), 1)
    )
    store.logs["hydration"] = max(
        0.0, round(store.logs["hydration"] - (prev.hydration or 0) + (nxt.hydration or 0), 2)
    )
    return store.build_dashboard()


@app.post("/api/v1/food/undo", response_model=RefuelDashboardState)
async def remove_food_item(payload: RemoveFoodItemRequest) -> RefuelDashboardState:
    store.ensure_today()
    item = payload.item
    store.logs["protein"] = max(0.0, round(store.logs["protein"] - item.protein, 1))
    store.logs["carbs"] = max(0.0, round(store.logs["carbs"] - item.carbs, 1))
    store.logs["fats"] = max(0.0, round(store.logs["fats"] - item.fats, 1))
    store.logs["fiber"] = max(0.0, round(store.logs["fiber"] - (item.fiber or 0), 1))
    store.logs["hydration"] = max(0.0, round(store.logs["hydration"] - (item.hydration or 0), 2))
    return store.build_dashboard()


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
    if error or not code:
        reason = error or "missing_code"
        return RedirectResponse(url=f"{settings.frontend_url}/?hevy_error={reason}")
    if not settings.hevy_oauth_configured:
        raise HTTPException(
            status_code=400,
            detail="Hevy OAuth credentials are not configured in backend/.env",
        )
    await hevy_client.exchange_code_for_token(code)
    store.hevy_connected_mode = "oauth"
    return RedirectResponse(url=f"{settings.frontend_url}/?hevy=connected")
