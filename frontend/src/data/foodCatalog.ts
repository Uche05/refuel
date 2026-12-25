import type { FoodMacroItem, OpenFoodFactsItem } from '../types/refuel'

export interface CommonMealPreset extends FoodMacroItem {
  id: string
  tag: 'Gym Staple' | 'Everyday' | 'Comfort'
}

export const COMMON_MEALS: CommonMealPreset[] = [
  {
    id: 'chicken-rice',
    name: 'Chicken & Rice',
    kcal: 540,
    protein: 46,
    carbs: 64,
    fats: 9,
    fiber: 2,
    tag: 'Gym Staple',
  },
  {
    id: 'boiled-eggs-toast',
    name: '2 Boiled Eggs & Toast',
    kcal: 310,
    protein: 18,
    carbs: 28,
    fats: 13,
    fiber: 3,
    tag: 'Everyday',
  },
  {
    id: 'oats-banana',
    name: 'Oats & Banana',
    kcal: 390,
    protein: 13,
    carbs: 68,
    fats: 7,
    fiber: 8,
    tag: 'Gym Staple',
  },
  {
    id: 'protein-shake',
    name: 'Protein Shake',
    kcal: 160,
    protein: 30,
    carbs: 5,
    fats: 2,
    fiber: 1,
    tag: 'Gym Staple',
  },
  {
    id: 'tuna-sandwich',
    name: 'Tuna Sandwich',
    kcal: 410,
    protein: 32,
    carbs: 42,
    fats: 11,
    fiber: 4,
    tag: 'Everyday',
  },
  {
    id: 'steak-potatoes',
    name: 'Steak & Potatoes',
    kcal: 620,
    protein: 48,
    carbs: 46,
    fats: 24,
    fiber: 4,
    tag: 'Gym Staple',
  },
  {
    id: 'greek-yogurt-bowl',
    name: 'Greek Yogurt Bowl',
    kcal: 280,
    protein: 24,
    carbs: 32,
    fats: 5,
    fiber: 4,
    tag: 'Gym Staple',
  },
  {
    id: 'burger-fries',
    name: 'Burger & Fries',
    kcal: 860,
    protein: 36,
    carbs: 84,
    fats: 42,
    fiber: 5,
    tag: 'Comfort',
  },
  {
    id: 'two-slices-pizza',
    name: '2 Slices Pizza',
    kcal: 570,
    protein: 24,
    carbs: 66,
    fats: 23,
    fiber: 3,
    tag: 'Comfort',
  },
  {
    id: 'fried-rice',
    name: 'Fried Rice',
    kcal: 520,
    protein: 19,
    carbs: 72,
    fats: 16,
    fiber: 3,
    tag: 'Everyday',
  },
  {
    id: 'avocado-toast',
    name: 'Avocado Toast',
    kcal: 340,
    protein: 10,
    carbs: 34,
    fats: 18,
    fiber: 7,
    tag: 'Everyday',
  },
  {
    id: 'pasta-bolognese',
    name: 'Pasta Bolognese',
    kcal: 640,
    protein: 34,
    carbs: 78,
    fats: 19,
    fiber: 5,
    tag: 'Everyday',
  },
  {
    id: 'beef-burrito',
    name: 'Beef Burrito',
    kcal: 690,
    protein: 35,
    carbs: 74,
    fats: 26,
    fiber: 8,
    tag: 'Comfort',
  },
  {
    id: 'biscuits-tea',
    name: 'Biscuits & Tea',
    kcal: 190,
    protein: 3,
    carbs: 28,
    fats: 7,
    fiber: 1,
    tag: 'Comfort',
  },
  {
    id: 'crisps-chips',
    name: 'Crisps / Chips',
    kcal: 240,
    protein: 3,
    carbs: 25,
    fats: 14,
    fiber: 2,
    tag: 'Comfort',
  },
]

export const OPEN_FOOD_FACTS_CATEGORIES = [
  'All',
  'Protein & Dairy',
  'Grains & Bread',
  'Snacks & Drinks',
  'Fruits & Pantry',
] as const

export type OpenFoodFactsCategory = (typeof OPEN_FOOD_FACTS_CATEGORIES)[number]

export const CURATED_OFF_ITEMS: OpenFoodFactsItem[] = [
  {
    code: 'off-001',
    name: 'Fage Total 0% Greek Yogurt',
    brand: 'Fage',
    servingLabel: '170g pot',
    kcal: 95,
    protein: 18,
    carbs: 5,
    fats: 0,
    fiber: 0,
    category: 'Protein & Dairy',
  },
  {
    code: 'off-002',
    name: 'Optimum Nutrition Gold Standard Whey',
    brand: 'Optimum Nutrition',
    servingLabel: '1 scoop (31g)',
    kcal: 120,
    protein: 24,
    carbs: 3,
    fats: 1.5,
    fiber: 0,
    category: 'Protein & Dairy',
  },
  {
    code: 'off-003',
    name: 'Free-Range Whole Eggs (2 large)',
    brand: 'Open Food Facts',
    servingLabel: '2 eggs',
    kcal: 145,
    protein: 13,
    carbs: 1,
    fats: 10,
    fiber: 0,
    category: 'Protein & Dairy',
  },
  {
    code: 'off-004',
    name: 'Semi-Skimmed Milk',
    brand: 'Dairy',
    servingLabel: '250ml glass',
    kcal: 118,
    protein: 9,
    carbs: 12,
    fats: 4,
    fiber: 0,
    category: 'Protein & Dairy',
  },
  {
    code: 'off-005',
    name: 'Cottage Cheese (Low Fat)',
    brand: 'Open Food Facts',
    servingLabel: '150g serving',
    kcal: 128,
    protein: 19,
    carbs: 5,
    fats: 3,
    fiber: 0,
    category: 'Protein & Dairy',
  },
  {
    code: 'off-006',
    name: 'Tilda Microwave Basmati Rice',
    brand: 'Tilda',
    servingLabel: '250g pouch',
    kcal: 345,
    protein: 7,
    carbs: 74,
    fats: 2,
    fiber: 1,
    category: 'Grains & Bread',
  },
  {
    code: 'off-007',
    name: 'Quaker Rolled Porridge Oats',
    brand: 'Quaker',
    servingLabel: '50g dry',
    kcal: 187,
    protein: 6,
    carbs: 30,
    fats: 4,
    fiber: 4.5,
    category: 'Grains & Bread',
  },
  {
    code: 'off-008',
    name: 'Sourdough Toast (2 slices)',
    brand: 'Bakery',
    servingLabel: '2 slices (90g)',
    kcal: 220,
    protein: 8,
    carbs: 43,
    fats: 1.5,
    fiber: 2.5,
    category: 'Grains & Bread',
  },
  {
    code: 'off-009',
    name: 'Plain Bagel',
    brand: 'New York Bakery',
    servingLabel: '1 bagel (85g)',
    kcal: 230,
    protein: 8,
    carbs: 45,
    fats: 1.5,
    fiber: 2,
    category: 'Grains & Bread',
  },
  {
    code: 'off-010',
    name: 'Grenade Carb Killa Protein Bar',
    brand: 'Grenade',
    servingLabel: '60g bar',
    kcal: 214,
    protein: 21,
    carbs: 18,
    fats: 8,
    fiber: 2,
    category: 'Snacks & Drinks',
  },
  {
    code: 'off-011',
    name: 'Salted Potato Crisps',
    brand: 'Walkers',
    servingLabel: '32.5g bag',
    kcal: 171,
    protein: 2,
    carbs: 17,
    fats: 10,
    fiber: 1.5,
    category: 'Snacks & Drinks',
  },
  {
    code: 'off-012',
    name: 'Chocolate Digestives (2 biscuits)',
    brand: "McVitie's",
    servingLabel: '2 biscuits',
    kcal: 166,
    protein: 2,
    carbs: 21,
    fats: 8,
    fiber: 1,
    category: 'Snacks & Drinks',
  },
  {
    code: 'off-013',
    name: 'Iced Latte (Semi-Skimmed)',
    brand: 'Cafe',
    servingLabel: '350ml cup',
    kcal: 130,
    protein: 8,
    carbs: 13,
    fats: 4.5,
    fiber: 0,
    category: 'Snacks & Drinks',
  },
  {
    code: 'off-014',
    name: 'Banana (Medium)',
    brand: 'Fresh Produce',
    servingLabel: '1 medium (120g)',
    kcal: 105,
    protein: 1.3,
    carbs: 27,
    fats: 0.4,
    fiber: 3,
    category: 'Fruits & Pantry',
  },
  {
    code: 'off-015',
    name: 'Smooth Peanut Butter',
    brand: 'Whole Earth',
    servingLabel: '2 tbsp (32g)',
    kcal: 192,
    protein: 8,
    carbs: 4,
    fats: 16,
    fiber: 2.5,
    category: 'Fruits & Pantry',
  },
  {
    code: 'off-016',
    name: 'Honeycrisp Apple',
    brand: 'Fresh Produce',
    servingLabel: '1 medium (180g)',
    kcal: 95,
    protein: 0.5,
    carbs: 25,
    fats: 0.3,
    fiber: 4.4,
    category: 'Fruits & Pantry',
  },
]

interface KeywordNutrition {
  keywords: string[]
  label: string
  kcal: number
  protein: number
  carbs: number
  fats: number
  fiber: number
}

const KEYWORD_FOOD_DB: KeywordNutrition[] = [
  { keywords: ['boiled egg', 'boiled eggs', 'egg', 'eggs'], label: 'Egg', kcal: 75, protein: 6.5, carbs: 0.6, fats: 5, fiber: 0 },
  { keywords: ['toast', 'bread', 'sourdough'], label: 'Toast', kcal: 95, protein: 3.5, carbs: 18, fats: 1, fiber: 1.5 },
  { keywords: ['chicken'], label: 'Chicken Breast', kcal: 240, protein: 42, carbs: 0, fats: 6, fiber: 0 },
  { keywords: ['rice'], label: 'Cooked Rice', kcal: 260, protein: 5, carbs: 56, fats: 1, fiber: 1 },
  { keywords: ['oat', 'oats', 'oatmeal', 'porridge'], label: 'Oats', kcal: 190, protein: 6.5, carbs: 32, fats: 3.5, fiber: 4.5 },
  { keywords: ['banana', 'bananas'], label: 'Banana', kcal: 105, protein: 1.3, carbs: 27, fats: 0.4, fiber: 3 },
  { keywords: ['protein shake', 'whey', 'shake'], label: 'Protein Shake', kcal: 160, protein: 30, carbs: 5, fats: 2, fiber: 1 },
  { keywords: ['tuna'], label: 'Tuna', kcal: 150, protein: 30, carbs: 0, fats: 2, fiber: 0 },
  { keywords: ['sandwich'], label: 'Sandwich', kcal: 360, protein: 20, carbs: 42, fats: 12, fiber: 3 },
  { keywords: ['steak', 'beef'], label: 'Steak', kcal: 350, protein: 40, carbs: 0, fats: 20, fiber: 0 },
  { keywords: ['potato', 'potatoes', 'mash'], label: 'Potatoes', kcal: 220, protein: 5, carbs: 48, fats: 1, fiber: 4 },
  { keywords: ['yogurt', 'yoghurt'], label: 'Greek Yogurt', kcal: 150, protein: 18, carbs: 8, fats: 4, fiber: 0 },
  { keywords: ['burger'], label: 'Burger', kcal: 520, protein: 29, carbs: 42, fats: 26, fiber: 2 },
  { keywords: ['fries', 'chips', 'crisps'], label: 'Fries / Crisps', kcal: 310, protein: 4, carbs: 38, fats: 16, fiber: 3 },
  { keywords: ['pizza', 'slice', 'slices'], label: 'Pizza Slice', kcal: 285, protein: 12, carbs: 33, fats: 11.5, fiber: 1.5 },
  { keywords: ['avocado'], label: 'Avocado', kcal: 160, protein: 2, carbs: 9, fats: 15, fiber: 7 },
  { keywords: ['pasta', 'spaghetti', 'bolognese'], label: 'Pasta', kcal: 420, protein: 18, carbs: 64, fats: 10, fiber: 4 },
  { keywords: ['burrito'], label: 'Burrito', kcal: 620, protein: 32, carbs: 68, fats: 22, fiber: 7 },
  { keywords: ['biscuit', 'biscuits', 'cookie', 'cookies'], label: 'Biscuits', kcal: 170, protein: 2, carbs: 23, fats: 8, fiber: 1 },
  { keywords: ['tea', 'coffee', 'latte'], label: 'Tea / Coffee', kcal: 60, protein: 3, carbs: 6, fats: 2.5, fiber: 0 },
  { keywords: ['salmon', 'fish'], label: 'Salmon', kcal: 320, protein: 34, carbs: 0, fats: 20, fiber: 0 },
  { keywords: ['apple'], label: 'Apple', kcal: 95, protein: 0.5, carbs: 25, fats: 0.3, fiber: 4 },
  { keywords: ['peanut butter'], label: 'Peanut Butter', kcal: 190, protein: 8, carbs: 6, fats: 16, fiber: 2 },
]

function extractLeadingCount(clause: string, keyword: string): number {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = clause.match(new RegExp(`\\b(\\d+(?:\\.\\d+)?)\\s+(?:[a-z]+\\s+)?${escaped}`, 'i'))
  if (match) {
    const n = Number(match[1])
    if (Number.isFinite(n) && n > 0 && n <= 12) return n
  }
  return 1
}

export function parseFoodSentence(rawText: string): FoodMacroItem {
  const text = rawText.trim()
  const lower = text.toLowerCase()

  // First check if the sentence closely matches one of the common meals
  for (const meal of COMMON_MEALS) {
    if (lower.includes(meal.name.toLowerCase())) {
      return {
        name: text.length <= 64 ? text : meal.name,
        kcal: meal.kcal,
        protein: meal.protein,
        carbs: meal.carbs,
        fats: meal.fats,
        fiber: meal.fiber ?? 0,
      }
    }
  }

  let totalKcal = 0
  let totalProtein = 0
  let totalCarbs = 0
  let totalFats = 0
  let totalFiber = 0
  const matchedLabels = new Set<string>()

  for (const entry of KEYWORD_FOOD_DB) {
    const matchedKeyword = entry.keywords.find((kw) => lower.includes(kw))
    if (matchedKeyword && !matchedLabels.has(entry.label)) {
      matchedLabels.add(entry.label)
      const count = extractLeadingCount(lower, matchedKeyword)
      totalKcal += entry.kcal * count
      totalProtein += entry.protein * count
      totalCarbs += entry.carbs * count
      totalFats += entry.fats * count
      totalFiber += entry.fiber * count
    }
  }

  if (matchedLabels.size > 0) {
    return {
      name: text.length <= 64 ? text : Array.from(matchedLabels).join(' & '),
      kcal: Math.round(totalKcal),
      protein: Math.round(totalProtein * 10) / 10,
      carbs: Math.round(totalCarbs * 10) / 10,
      fats: Math.round(totalFats * 10) / 10,
      fiber: Math.round(totalFiber * 10) / 10,
    }
  }

  // Fallback balanced meal estimate for unrecognized free-form entries
  return {
    name: text.length <= 64 ? text : `${text.slice(0, 61)}...`,
    kcal: 380,
    protein: 22,
    carbs: 42,
    fats: 13,
    fiber: 4,
  }
}

interface OffApiProduct {
  code?: string
  product_name?: string
  brands?: string
  serving_size?: string
  nutriments?: Record<string, number | undefined>
}

export async function searchOpenFoodFacts(
  query: string,
  category: OpenFoodFactsCategory,
): Promise<{ items: OpenFoodFactsItem[]; fromLiveApi: boolean }> {
  const trimmed = query.trim()

  const filterCurated = () =>
    CURATED_OFF_ITEMS.filter((item) => {
      const catMatch = category === 'All' || item.category === category
      const textMatch =
        !trimmed ||
        item.name.toLowerCase().includes(trimmed.toLowerCase()) ||
        (item.brand?.toLowerCase().includes(trimmed.toLowerCase()) ?? false)
      return catMatch && textMatch
    })

  // Without a search query, return the fast curated Open Food Facts catalog
  if (!trimmed) {
    return { items: filterCurated(), fromLiveApi: false }
  }

  try {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 3500)
    const url =
      `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(trimmed)}` +
      '&search_simple=1&action=process&json=1&page_size=18' +
      '&fields=code,product_name,brands,serving_size,nutriments'

    const res = await fetch(url, { signal: controller.signal })
    window.clearTimeout(timeout)
    if (!res.ok) throw new Error(`OFF HTTP ${res.status}`)

    const data = (await res.json()) as { products?: OffApiProduct[] }
    const parsed: OpenFoodFactsItem[] = (data.products ?? [])
      .filter((p) => p.product_name && p.nutriments)
      .map((p, idx) => {
        const n = p.nutriments!
        const kcal = Math.round(
          n['energy-kcal_serving'] ?? n['energy-kcal_100g'] ?? 180,
        )
        const protein = Math.round((n.proteins_serving ?? n.proteins_100g ?? 6) * 10) / 10
        const carbs = Math.round((n.carbohydrates_serving ?? n.carbohydrates_100g ?? 20) * 10) / 10
        const fats = Math.round((n.fat_serving ?? n.fat_100g ?? 6) * 10) / 10
        const fiber = Math.round((n.fiber_serving ?? n.fiber_100g ?? 1) * 10) / 10

        return {
          code: p.code || `off-live-${idx}`,
          name: p.product_name!.trim(),
          brand: p.brands?.split(',')[0]?.trim(),
          servingLabel: p.serving_size || '100g / serving',
          kcal: Math.max(0, kcal),
          protein: Math.max(0, protein),
          carbs: Math.max(0, carbs),
          fats: Math.max(0, fats),
          fiber: Math.max(0, fiber),
          category: category === 'All' ? 'Fruits & Pantry' : category,
        }
      })
      .slice(0, 15)

    if (parsed.length > 0) {
      return { items: parsed, fromLiveApi: true }
    }
    return { items: filterCurated(), fromLiveApi: false }
  } catch {
    return { items: filterCurated(), fromLiveApi: false }
  }
}
