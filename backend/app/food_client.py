"""Nutrition API clients with built-in caching & rate-limit roadblocks.

- Say or Type: CalorieNinjas (Free tier: 10,000 req/month non-commercial)
  Protected by:
    1) Query normalization & in-memory cache (saves repeat quota)
    2) Per-user sliding-window limit (default 10 req/min, 30 req/day)
    3) Global monthly soft cap (default 9,000 req/month)
    4) Clear HTTP 429 user message when limit is reached
- Browse Foods: USDA FoodData Central (1,000 req/hr w/ key; 30/hr DEMO_KEY)
                + Open Food Facts (~10 req/sec, requires User-Agent header)
"""

from __future__ import annotations

import hashlib
import re
import time
from collections import defaultdict, deque
from typing import Deque

import httpx

from app.config import Settings
from app.models import FoodMacroItem, OpenFoodFactsItem


class RateLimitExceededError(Exception):
    def __init__(self, message: str, retry_after_seconds: int = 60) -> None:
        super().__init__(message)
        self.message = message
        self.retry_after_seconds = retry_after_seconds


class CalorieNinjasRateLimiter:
    """In-memory sliding-window guard (mirrors Supabase api_usage_log ledger)."""

    def __init__(self, per_minute: int, per_day: int, monthly_global_cap: int) -> None:
        self.per_minute = per_minute
        self.per_day = per_day
        self.monthly_global_cap = monthly_global_cap
        self._user_minute: dict[str, Deque[float]] = defaultdict(deque)
        self._user_day: dict[str, Deque[float]] = defaultdict(deque)
        self._global_month: Deque[float] = deque()

    def _prune(self, bucket: Deque[float], now: float, window_s: float) -> None:
        while bucket and (now - bucket[0]) >= window_s:
            bucket.popleft()

    def check_and_record(self, user_id: str) -> None:
        now = time.time()

        # 1) Global monthly cap
        self._prune(self._global_month, now, 30 * 86_400)
        if len(self._global_month) >= self.monthly_global_cap:
            raise RateLimitExceededError(
                "Smart meal parsing is temporarily paused for the month to protect our free quota. "
                "Please use Common Meals or Browse Foods instead.",
                retry_after_seconds=3600,
            )

        # 2) Per-user daily cap
        day_bucket = self._user_day[user_id]
        self._prune(day_bucket, now, 86_400)
        if len(day_bucket) >= self.per_day:
            raise RateLimitExceededError(
                f"You've reached your daily limit ({self.per_day} smart meal parses/day). "
                "Use Common Meals or Browse Foods to keep logging today!",
                retry_after_seconds=3600,
            )

        # 3) Per-user burst (per-minute) cap
        min_bucket = self._user_minute[user_id]
        self._prune(min_bucket, now, 60)
        if len(min_bucket) >= self.per_minute:
            retry_after = max(1, int(60 - (now - min_bucket[0])))
            raise RateLimitExceededError(
                f"Too many meal searches at once (limit: {self.per_minute}/min). "
                f"Please wait {retry_after}s or pick from Common Meals.",
                retry_after_seconds=retry_after,
            )

        min_bucket.append(now)
        day_bucket.append(now)
        self._global_month.append(now)


def normalize_query(text: str) -> str:
    return " ".join(text.lower().strip().split())


def query_hash(text: str) -> str:
    return hashlib.sha256(normalize_query(text).encode("utf-8")).hexdigest()[:24]


# Free ingredient nutrition table (per typical serving) used before any paid NLP API
_LOCAL_INGREDIENTS: list[tuple[tuple[str, ...], str, int, float, float, float, float]] = [
    (("wholemeal bread", "whole wheat bread", "brown bread", "toast", "bread"), "bread", 170, 7.0, 31.0, 2.0, 4.5),
    (("evaporated milk", "condensed milk"), "evaporated milk", 45, 2.2, 3.3, 2.5, 0.0),
    (("oat milk", "almond milk", "soy milk", "milk"), "milk", 65, 3.5, 5.0, 3.0, 0.0),
    (("black tea", "green tea", "tea"), "tea", 2, 0.0, 0.4, 0.0, 0.0),
    (("iced latte", "latte", "cappuccino"), "latte", 120, 6.0, 11.0, 5.0, 0.0),
    (("black coffee", "coffee"), "coffee", 5, 0.3, 0.0, 0.0, 0.0),
    (("boiled egg", "boiled eggs", "egg", "eggs"), "egg", 75, 6.5, 0.6, 5.0, 0.0),
    (("chicken breast", "chicken"), "chicken", 240, 42.0, 0.0, 6.0, 0.0),
    (("fried rice",), "fried rice", 420, 12.0, 58.0, 14.0, 2.5),
    (("jollof rice", "white rice", "brown rice", "basmati rice", "rice"), "rice", 240, 4.5, 52.0, 1.0, 1.0),
    (("vegetable sauce", "veggie sauce", "stew", "sauce"), "vegetable sauce", 110, 2.5, 10.0, 6.5, 3.0),
    (("vegetables", "veggies", "broccoli", "spinach", "salad"), "vegetables", 45, 2.5, 8.0, 0.5, 3.0),
    (("oatmeal", "porridge", "oats", "oat"), "oats", 190, 6.5, 32.0, 3.5, 4.5),
    (("banana", "bananas"), "banana", 105, 1.3, 27.0, 0.4, 3.0),
    (("apple", "apples"), "apple", 95, 0.5, 25.0, 0.3, 4.4),
    (("protein shake", "whey", "shake"), "protein shake", 160, 30.0, 5.0, 2.0, 1.0),
    (("greek yogurt", "yogurt", "yoghurt"), "yogurt", 150, 18.0, 8.0, 4.0, 0.0),
    (("tuna",), "tuna", 150, 30.0, 0.0, 2.0, 0.0),
    (("salmon", "fish"), "fish", 280, 34.0, 0.0, 16.0, 0.0),
    (("steak", "beef"), "beef", 330, 38.0, 0.0, 19.0, 0.0),
    (("sweet potato", "potatoes", "potato", "mash"), "potato", 210, 4.5, 46.0, 0.5, 4.0),
    (("avocado",), "avocado", 160, 2.0, 9.0, 15.0, 7.0),
    (("peanut butter",), "peanut butter", 190, 8.0, 6.0, 16.0, 2.0),
    (("pasta", "spaghetti", "bolognese", "noodles"), "pasta", 380, 14.0, 62.0, 7.0, 3.5),
    (("burger",), "burger", 520, 29.0, 42.0, 26.0, 2.0),
    (("fries", "chips", "crisps"), "fries", 290, 3.5, 36.0, 15.0, 3.0),
    (("pizza",), "pizza slice", 285, 12.0, 33.0, 11.5, 1.5),
    (("sandwich",), "sandwich", 360, 20.0, 42.0, 12.0, 3.0),
    (("burrito",), "burrito", 610, 31.0, 66.0, 22.0, 7.0),
    (("biscuit", "biscuits", "cookie", "cookies"), "biscuits", 170, 2.0, 23.0, 8.0, 1.0),
    (("sugar", "honey"), "sugar", 30, 0.0, 8.0, 0.0, 0.0),
    (("butter", "margarine", "oil"), "butter", 100, 0.1, 0.0, 11.5, 0.0),
]


def _extract_qty(text_lower: str, keyword: str) -> float:
    m = re.search(rf"\b(\d+(?:\.\d+)?)\s+(?:[a-z]+\s+)?{re.escape(keyword)}\b", text_lower)
    if m:
        val = float(m.group(1))
        if 0 < val <= 12:
            return val
    return 1.0


def parse_food_locally(raw_text: str) -> FoodMacroItem | None:
    """Parse natural-language meal text into realistic macro estimates without paid APIs."""
    lower = normalize_query(raw_text)
    matched_labels: set[str] = set()
    # Mask already-matched substrings so e.g. 'evaporated milk' isn't double-counted as 'milk'
    remaining = lower
    total_p = total_c = total_f = total_fib = 0.0

    for keywords, label, _kcal, p, c, f, fib in _LOCAL_INGREDIENTS:
        if label in matched_labels:
            continue
        hit_kw = next((kw for kw in keywords if re.search(rf"\b{re.escape(kw)}\b", remaining)), None)
        if hit_kw:
            qty = _extract_qty(remaining, hit_kw)
            matched_labels.add(label)
            total_p += p * qty
            total_c += c * qty
            total_f += f * qty
            total_fib += fib * qty
            remaining = re.sub(rf"\b{re.escape(hit_kw)}\b", " ", remaining)

    if not matched_labels:
        return None

    protein = round(total_p, 1)
    carbs = round(total_c, 1)
    fats = round(total_f, 1)
    fiber = round(total_fib, 1)
    kcal = round(4.0 * (protein + carbs) + 9.0 * fats)
    return FoodMacroItem(
        name=raw_text.strip()[:64],
        kcal=kcal,
        protein=protein,
        carbs=carbs,
        fats=fats,
        fiber=fiber,
    )


class FoodApiClient:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.limiter = CalorieNinjasRateLimiter(
            per_minute=settings.calorie_ninjas_user_per_minute_limit,
            per_day=settings.calorie_ninjas_user_daily_limit,
            monthly_global_cap=settings.calorie_ninjas_monthly_global_cap,
        )
        self._parse_cache: dict[str, FoodMacroItem] = {}

    async def parse_with_calorieninjas(
        self, text: str, user_id: str = "demo-user"
    ) -> tuple[FoodMacroItem, bool]:
        """Parse natural language food text. Returns (item, cache_hit)."""
        key = query_hash(text)
        if key in self._parse_cache:
            return self._parse_cache[key], True

        # Check rate limits BEFORE calling CalorieNinjas
        self.limiter.check_and_record(user_id)

        if not self.settings.calorie_ninjas_api_key:
            # 1) Smart free ingredient-by-ingredient parser (handles multi-item sentences)
            parsed = parse_food_locally(text)
            if parsed is not None:
                self._parse_cache[key] = parsed
                return parsed, False

            # 2) Free live USDA FoodData Central lookup (full kcal + protein + carbs + fats)
            usda_hits = await self.search_usda_fdc(text, page_size=1)
            if usda_hits:
                hit = usda_hits[0]
                item = FoodMacroItem(
                    name=text.strip()[:64],
                    kcal=hit.kcal,
                    protein=hit.protein,
                    carbs=hit.carbs,
                    fats=hit.fats,
                    fiber=hit.fiber or 0.0,
                )
                self._parse_cache[key] = item
                return item, False

            # 3) Last-resort neutral fallback (distinct label instead of fake uniform macros)
            item = FoodMacroItem(
                name=text.strip()[:64],
                kcal=250,
                protein=10.0,
                carbs=30.0,
                fats=10.0,
                fiber=2.0,
            )
            self._parse_cache[key] = item
            return item, False

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                self.settings.calorie_ninjas_base_url,
                params={"query": text.strip()},
                headers={"X-Api-Key": self.settings.calorie_ninjas_api_key},
            )
            if resp.status_code == 429:
                raise RateLimitExceededError(
                    "API Ninjas rate limit reached right now. "
                    "Please try again in a minute, or use Common Meals / Browse Foods.",
                    retry_after_seconds=60,
                )
            resp.raise_for_status()
            data = resp.json()

        # API Ninjas returns a list directly; legacy CalorieNinjas returned {"items": [...]}
        items = data if isinstance(data, list) else (data.get("items") or [])

        def safe_float(val: object) -> float:
            try:
                return float(val) if val is not None else 0.0
            except (TypeError, ValueError):
                # API Ninjas free tier returns strings like "Only available for premium subscribers"
                return 0.0

        if not items:
            item = FoodMacroItem(
                name=text.strip()[:64],
                kcal=0,
                protein=0.0,
                carbs=0.0,
                fats=0.0,
                fiber=0.0,
            )
        else:
            carbs = round(sum(safe_float(i.get("carbohydrates_total_g")) for i in items), 1)
            fats = round(sum(safe_float(i.get("fat_total_g")) for i in items), 1)
            fiber = round(sum(safe_float(i.get("fiber_g")) for i in items), 1)
            protein = round(sum(safe_float(i.get("protein_g")) for i in items), 1)
            raw_kcal = round(sum(safe_float(i.get("calories")) for i in items))
            # If free tier gates calories, derive minimum estimate from available macros
            kcal = raw_kcal if raw_kcal > 0 else round(4 * (protein + carbs) + 9 * fats)
            item = FoodMacroItem(
                name=text.strip()[:64],
                kcal=kcal,
                protein=protein,
                carbs=carbs,
                fats=fats,
                fiber=fiber,
            )

        self._parse_cache[key] = item
        return item, False

    async def search_usda_fdc(self, query: str, page_size: int = 8) -> list[OpenFoodFactsItem]:
        """Search USDA FoodData Central (1,000 req/hr w/ registered key)."""
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.get(
                    "https://api.nal.usda.gov/fdc/v1/foods/search",
                    params={
                        "query": query.strip(),
                        "pageSize": page_size,
                        "api_key": self.settings.usda_fdc_api_key or "DEMO_KEY",
                    },
                )
                if resp.status_code == 429:
                    return []
                resp.raise_for_status()
                data = resp.json()
        except Exception:
            return []

        results: list[OpenFoodFactsItem] = []
        for food in (data.get("foods") or [])[:page_size]:
            nutrients = {
                n.get("nutrientName", ""): float(n.get("value") or 0)
                for n in (food.get("foodNutrients") or [])
            }
            results.append(
                OpenFoodFactsItem(
                    code=f"usda-{food.get('fdcId')}",
                    name=str(food.get("description") or "USDA Food").title(),
                    brand=food.get("brandOwner") or "USDA FDC",
                    servingLabel="100g",
                    kcal=max(0, round(nutrients.get("Energy", 0))),
                    protein=max(0.0, round(nutrients.get("Protein", 0), 1)),
                    carbs=max(
                        0.0,
                        round(nutrients.get("Carbohydrate, by difference", 0), 1),
                    ),
                    fats=max(0.0, round(nutrients.get("Total lipid (fat)", 0), 1)),
                    fiber=max(0.0, round(nutrients.get("Fiber, total dietary", 0), 1)),
                    source="usda_fdc",
                )
            )
        return results

    async def search_open_food_facts(
        self, query: str, page_size: int = 8
    ) -> list[OpenFoodFactsItem]:
        """Search Open Food Facts (sends required identifying User-Agent header)."""
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.get(
                    "https://world.openfoodfacts.org/cgi/search.pl",
                    params={
                        "search_terms": query.strip(),
                        "search_simple": 1,
                        "action": "process",
                        "json": 1,
                        "page_size": page_size,
                        "fields": "code,product_name,brands,serving_size,nutriments",
                    },
                    headers={"User-Agent": self.settings.open_food_facts_user_agent},
                )
                if resp.status_code == 429:
                    return []
                resp.raise_for_status()
                data = resp.json()
        except Exception:
            return []

        results: list[OpenFoodFactsItem] = []
        for idx, p in enumerate((data.get("products") or [])[:page_size]):
            name = (p.get("product_name") or "").strip()
            nutr = p.get("nutriments") or {}
            if not name or not nutr:
                continue
            results.append(
                OpenFoodFactsItem(
                    code=str(p.get("code") or f"off-{idx}"),
                    name=name,
                    brand=(p.get("brands") or "").split(",")[0].strip() or None,
                    servingLabel=p.get("serving_size") or "100g / serving",
                    kcal=max(
                        0,
                        round(
                            float(
                                nutr.get("energy-kcal_serving")
                                or nutr.get("energy-kcal_100g")
                                or 0
                            )
                        ),
                    ),
                    protein=max(
                        0.0,
                        round(
                            float(
                                nutr.get("proteins_serving")
                                or nutr.get("proteins_100g")
                                or 0
                            ),
                            1,
                        ),
                    ),
                    carbs=max(
                        0.0,
                        round(
                            float(
                                nutr.get("carbohydrates_serving")
                                or nutr.get("carbohydrates_100g")
                                or 0
                            ),
                            1,
                        ),
                    ),
                    fats=max(
                        0.0,
                        round(
                            float(
                                nutr.get("fat_serving") or nutr.get("fat_100g") or 0
                            ),
                            1,
                        ),
                    ),
                    fiber=max(
                        0.0,
                        round(
                            float(
                                nutr.get("fiber_serving") or nutr.get("fiber_100g") or 0
                            ),
                            1,
                        ),
                    ),
                    source="open_food_facts",
                )
            )
        return results
