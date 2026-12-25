"""Manual smoke-test script for USDA FDC, Open Food Facts, and CalorieNinjas.

Run from backend/:
    python scripts/test_food_apis.py
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import get_settings
from app.food_client import FoodApiClient, RateLimitExceededError


async def main() -> None:
    settings = get_settings()
    client = FoodApiClient(settings)

    print("=== 1. Testing Open Food Facts (query: 'greek yogurt') ===")
    off_items = await client.search_open_food_facts("greek yogurt", page_size=3)
    print(f"Found {len(off_items)} OFF items")
    for item in off_items:
        print(f"  - {item.name} ({item.kcal} kcal | P {item.protein}g / C {item.carbs}g / F {item.fats}g)")

    print("\n=== 2. Testing USDA FoodData Central (query: 'chicken breast') ===")
    usda_items = await client.search_usda_fdc("chicken breast", page_size=3)
    print(f"Found {len(usda_items)} USDA items")
    for item in usda_items:
        print(f"  - {item.name} ({item.kcal} kcal | P {item.protein}g / C {item.carbs}g / F {item.fats}g)")

    print("\n=== 3. Testing CalorieNinjas (query: '2 boiled eggs and toast') ===")
    try:
        parsed, cache_hit = await client.parse_with_calorieninjas("2 boiled eggs and toast")
        print(f"Parsed (cache_hit={cache_hit}): {parsed.name} -> {parsed.kcal} kcal | P {parsed.protein}g / C {parsed.carbs}g / F {parsed.fats}g")
    except RateLimitExceededError as exc:
        print(f"Rate limit triggered cleanly: {exc.message}")


if __name__ == "__main__":
    asyncio.run(main())
