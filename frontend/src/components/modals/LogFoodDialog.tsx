import { useEffect, useMemo, useRef, useState } from 'react'
import {
  COMMON_MEALS,
  OPEN_FOOD_FACTS_CATEGORIES,
  searchOpenFoodFacts,
  type OpenFoodFactsCategory,
} from '../../data/foodCatalog'
import type {
  FoodLogItem,
  FoodLogSource,
  FoodMacroItem,
  FuelSummary,
  MealContext,
  OpenFoodFactsItem,
} from '../../types/refuel'
import { Icon } from '../ui/Icon'
import { formatNumber } from '../ui/styles'

type FoodTabId = 'say-type' | 'common' | 'browse'

const MEAL_CONTEXTS: MealContext[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack/Brunch']

const TABS: Array<{ id: FoodTabId; label: string }> = [
  { id: 'say-type', label: 'Say or Type' },
  { id: 'common', label: 'Common Meals' },
  { id: 'browse', label: 'Browse Foods' },
]

interface SpeechRecognitionInstance {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

export interface LogFoodDialogProps {
  open: boolean
  fuel: FuelSummary
  foodLogs: FoodLogItem[]
  saving: boolean
  onClose: () => void
  onParseAndAdd: (text: string, meal: MealContext) => Promise<void>
  onAddFoodItems: (
    items: FoodMacroItem[],
    meal: MealContext,
    source: FoodLogSource,
  ) => Promise<void>
  onRemoveFoodItem: (id: string) => Promise<void>
}

export function LogFoodDialog({
  open,
  fuel,
  foodLogs,
  saving,
  onClose,
  onParseAndAdd,
  onAddFoodItems,
  onRemoveFoodItem,
}: LogFoodDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)

  const [activeTab, setActiveTab] = useState<FoodTabId>('say-type')
  const [meal, setMeal] = useState<MealContext>('Breakfast')
  const [sentence, setSentence] = useState('')
  const [listening, setListening] = useState(false)
  const [voiceHint, setVoiceHint] = useState('')
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<OpenFoodFactsCategory>('All')
  const [offItems, setOffItems] = useState<OpenFoodFactsItem[]>([])
  const [offLoading, setOffLoading] = useState(false)
  const [offLive, setOffLive] = useState(false)
  const [selectedCodes, setSelectedCodes] = useState<Record<string, OpenFoodFactsItem>>({})

  useEffect(() => {
    const dialogEl = dialogRef.current
    if (!dialogEl) return
    if (open && !dialogEl.open) {
      dialogEl.showModal()
    } else if (!open && dialogEl.open) {
      dialogEl.close()
    }
  }, [open])

  useEffect(() => {
    if (!open) {
      recognitionRef.current?.stop()
      setListening(false)
    }
  }, [open])

  // Only call live Open Food Facts on explicit Search submit (Enter or button)
  // to comply with the official 10 req/min search limit (no search-as-you-type).
  useEffect(() => {
    if (!open || activeTab !== 'browse') return
    let cancelled = false
    const run = async () => {
      setOffLoading(true)
      const result = await searchOpenFoodFacts(submittedQuery, selectedCategory)
      if (!cancelled) {
        setOffItems(result.items)
        setOffLive(result.fromLiveApi)
        setOffLoading(false)
      }
    }
    void run()

    return () => {
      cancelled = true
    }
  }, [open, activeTab, submittedQuery, selectedCategory])

  const macroMap = useMemo(() => {
    const byKey = new Map(fuel.macros.map((m) => [m.key, m]))
    return {
      protein: byKey.get('protein')?.current ?? 0,
      carbs: byKey.get('carbs')?.current ?? 0,
      fats: byKey.get('fats')?.current ?? 0,
    }
  }, [fuel.macros])

  const selectedList = Object.values(selectedCodes)

  const handleToggleVoice = () => {
    setVoiceHint('')
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance
    }
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition
    if (!SpeechRec) {
      setVoiceHint('Voice input is not supported in this browser. Type your meal above.')
      return
    }

    try {
      const recognition = new SpeechRec()
      recognition.lang = 'en-US'
      recognition.interimResults = false
      recognition.maxAlternatives = 1
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim()
        if (transcript) {
          setSentence((prev) => (prev.trim() ? `${prev.trim()}, ${transcript}` : transcript))
        }
      }
      recognition.onerror = () => {
        setListening(false)
        setVoiceHint('Could not capture voice audio. Please type your meal above.')
      }
      recognition.onend = () => {
        setListening(false)
      }
      recognitionRef.current = recognition
      setListening(true)
      recognition.start()
    } catch {
      setListening(false)
      setVoiceHint('Microphone unavailable. Please type your meal above.')
    }
  }

  const handleCalculateAndAdd = async () => {
    const trimmed = sentence.trim()
    if (!trimmed || saving) return
    await onParseAndAdd(trimmed, meal)
    setSentence('')
  }

  const handleTapCommonMeal = async (presetId: string, item: FoodMacroItem) => {
    if (saving) return
    await onAddFoodItems([item], meal, 'common-meal')
    setRecentlyAddedId(presetId)
    window.setTimeout(() => {
      setRecentlyAddedId((curr) => (curr === presetId ? null : curr))
    }, 1100)
  }

  const toggleOffSelection = (item: OpenFoodFactsItem) => {
    setSelectedCodes((prev) => {
      const next = { ...prev }
      if (next[item.code]) {
        delete next[item.code]
      } else {
        next[item.code] = item
      }
      return next
    })
  }

  const handleAddSelectedOff = async () => {
    if (selectedList.length === 0 || saving) return
    await onAddFoodItems(selectedList, meal, 'open-food-facts')
    setSelectedCodes({})
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="log-food-heading"
      onClose={onClose}
      className="fixed inset-x-0 bottom-0 top-auto m-0 h-[92dvh] max-h-[92dvh] w-full max-w-none rounded-t-2xl border-t border-[#26262E] bg-[#0A0A0C] p-0 text-white backdrop:bg-black/75 sm:inset-y-0 sm:right-0 sm:left-auto sm:h-full sm:max-h-none sm:max-w-xl sm:rounded-l-2xl sm:rounded-tr-none sm:border-t-0 sm:border-l"
    >
      <div className="flex h-full flex-col">
        {/* Header + Running Total + Meal Context */}
        <div className="shrink-0 border-b border-[#26262E] bg-[#141418] px-5 pt-5 pb-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-lg border border-[#26262E] bg-[#0A0A0C] text-[#3B82F6]">
                <Icon name="utensils" size={18} />
              </span>
              <div>
                <h2 id="log-food-heading" className="text-lg font-bold tracking-tight">
                  Log Food
                </h2>
                <p className="text-xs text-[#a5a9b5]">
                  Add meals or packaged foods to today&apos;s total
                </p>
              </div>
            </div>
            <button
              type="button"
              autoFocus
              aria-label="Close Log Food"
              onClick={onClose}
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-[#26262E] bg-[#0A0A0C] text-white transition hover:bg-white/8"
            >
              <Icon name="close" size={18} />
            </button>
          </div>

          {/* Subtle Today's Running Total Bar */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#26262E] bg-[#0A0A0C] px-3.5 py-2.5 text-xs tabular-nums">
            <span className="font-semibold tracking-wide text-[#a5a9b5] uppercase">
              Today&apos;s Running Total
            </span>
            <div className="flex flex-wrap items-center gap-3 font-semibold">
              <span className="text-white">
                {formatNumber(fuel.caloriesConsumed)}{' '}
                <span className="font-normal text-[#a5a9b5]">kcal</span>
              </span>
              <span className="text-[#10B981]">P {macroMap.protein}g</span>
              <span className="text-[#F59E0B]">C {macroMap.carbs}g</span>
              <span className="text-white/90">F {macroMap.fats}g</span>
            </div>
          </div>

          {/* Meal Context Selector Pill Row */}
          <div
            className="mt-3 flex flex-wrap gap-1.5"
            role="radiogroup"
            aria-label="Meal context"
          >
            {MEAL_CONTEXTS.map((ctx) => {
              const active = meal === ctx
              return (
                <button
                  key={ctx}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setMeal(ctx)}
                  className={`min-h-9 cursor-pointer rounded-full border px-3.5 text-xs font-semibold transition ${
                    active
                      ? 'border-[#3B82F6] bg-[#3B82F6] text-white'
                      : 'border-[#26262E] bg-[#0A0A0C] text-[#a5a9b5] hover:text-white'
                  }`}
                >
                  {ctx}
                </button>
              )
            })}
          </div>

          {/* 3-Tab Switcher */}
          <div
            className="mt-3.5 grid grid-cols-3 gap-1.5 rounded-xl border border-[#26262E] bg-[#0A0A0C] p-1"
            role="tablist"
            aria-label="Log food methods"
          >
            {TABS.map((tab) => {
              const selected = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-10 cursor-pointer rounded-lg px-2 text-xs font-semibold transition sm:text-sm ${
                    selected
                      ? 'bg-[#141418] text-white shadow-sm ring-1 ring-[#26262E]'
                      : 'text-[#a5a9b5] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Tab Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {activeTab === 'say-type' && (
            <div className="space-y-4">
              <div className="relative rounded-xl border border-[#26262E] bg-[#141418] p-3 focus-within:border-[#3B82F6]">
                <label htmlFor="food-say-type-input" className="sr-only">
                  Type or say what you ate
                </label>
                <textarea
                  id="food-say-type-input"
                  rows={4}
                  value={sentence}
                  onChange={(e) => setSentence(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault()
                      void handleCalculateAndAdd()
                    }
                  }}
                  placeholder="Type or say what you ate (e.g., 'I had 2 boiled eggs and toast for breakfast' or 'chicken and rice for lunch')."
                  className="w-full resize-none bg-transparent pr-12 text-sm leading-relaxed text-white placeholder:text-[#a5a9b5]/70 focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={listening ? 'Stop voice note' : 'Start voice note'}
                  title={listening ? 'Listening… click to stop' : 'Speak your meal'}
                  onClick={handleToggleVoice}
                  className={`absolute right-3 bottom-3 inline-flex size-11 cursor-pointer items-center justify-center rounded-xl border transition ${
                    listening
                      ? 'animate-pulse border-[#10B981] bg-[#10B981]/20 text-[#10B981]'
                      : 'border-[#26262E] bg-[#0A0A0C] text-[#3B82F6] hover:border-[#3B82F6]/60 hover:bg-[#19253b]'
                  }`}
                >
                  <Icon name="mic" size={19} />
                </button>
              </div>

              {voiceHint && (
                <p className="text-xs text-[#F59E0B]">{voiceHint}</p>
              )}

              <button
                type="button"
                disabled={!sentence.trim() || saving}
                onClick={() => void handleCalculateAndAdd()}
                className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 text-sm font-bold text-white transition hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Icon name="plus" size={16} />
                {saving ? 'Adding…' : `Calculate & Add to ${meal}`}
              </button>

              {/* Compact Logged Today List */}
              <div className="pt-2">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold tracking-wider text-[#a5a9b5] uppercase">
                    Logged Today ({foodLogs.length})
                  </h3>
                  {foodLogs.length > 0 && (
                    <span className="shrink-0 text-xs text-[#a5a9b5] tabular-nums">
                      Trash to undo
                    </span>
                  )}
                </div>

                {foodLogs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#26262E] bg-[#141418]/50 px-4 py-5 text-center text-xs text-[#a5a9b5]">
                    No meals logged in this session yet. Add breakfast, lunch, or a snack above.
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {foodLogs.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#26262E] bg-[#141418] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-white">
                              {item.name}
                            </span>
                            <span className="shrink-0 rounded-md border border-[#26262E] bg-[#0A0A0C] px-1.5 py-0.5 text-[11px] font-medium text-[#a5a9b5]">
                              {item.meal}
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap gap-2.5 text-xs tabular-nums">
                            <span className="font-semibold text-white">{item.kcal} kcal</span>
                            <span className="text-[#10B981]">P {item.protein}g</span>
                            <span className="text-[#F59E0B]">C {item.carbs}g</span>
                            <span className="text-[#a5a9b5]">F {item.fats}g</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${item.name}`}
                          title="Remove / undo entry"
                          disabled={saving}
                          onClick={() => void onRemoveFoodItem(item.id)}
                          className="inline-flex min-h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#26262E] bg-[#0A0A0C] text-[#a5a9b5] transition hover:border-red-500/40 hover:text-red-400"
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {activeTab === 'common' && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {COMMON_MEALS.map((preset) => {
                const isAdded = recentlyAddedId === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={saving}
                    onClick={() => void handleTapCommonMeal(preset.id, preset)}
                    className="flex min-h-16 cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#26262E] bg-[#141418] p-3.5 text-left transition hover:border-[#3B82F6]/60 hover:bg-[#191920]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-white">
                        {preset.name}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                        <span className="font-semibold text-white">{preset.kcal} kcal</span>
                        <span className="text-[#10B981]">P {preset.protein}g</span>
                        <span className="text-[#F59E0B]">C {preset.carbs}g</span>
                        <span className="text-[#a5a9b5]">F {preset.fats}g</span>
                      </div>
                    </div>
                    <span
                      className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition ${
                        isAdded
                          ? 'border-[#10B981]/50 bg-[#10B981]/15 text-[#10B981]'
                          : 'border-[#26262E] bg-[#0A0A0C] text-[#3B82F6]'
                      }`}
                    >
                      <Icon name={isAdded ? 'check' : 'plus'} size={14} />
                      {isAdded ? 'Added' : 'Add'}
                    </span>
                  </button>
                )
              })}
            </div>
          )}

          {activeTab === 'browse' && (
            <div className="space-y-3">
              {/* Search Bar (explicit submit to respect Open Food Facts 10 req/min limit) */}
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  setSubmittedQuery(searchQuery.trim())
                }}
              >
                <div className="relative flex-1">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#a5a9b5]">
                    <Icon name="search" size={16} />
                  </span>
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      const val = e.target.value
                      setSearchQuery(val)
                      if (!val.trim()) setSubmittedQuery('')
                    }}
                    placeholder="Search packaged foods (press Enter or Search)..."
                    className="min-h-11 w-full rounded-xl border border-[#26262E] bg-[#141418] pr-3 pl-10 text-sm text-white placeholder:text-[#a5a9b5]/70 focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={offLoading}
                  className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#2b426b] bg-[#132036] px-4 text-xs font-bold text-[#a9ceff] transition hover:bg-[#192a47] disabled:opacity-50"
                >
                  {offLoading ? 'Searching…' : 'Search'}
                </button>
              </form>

              {/* Category Pills */}
              <div className="flex flex-wrap gap-1.5">
                {OPEN_FOOD_FACTS_CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-9 cursor-pointer rounded-full border px-3 text-xs font-semibold transition ${
                        active
                          ? 'border-[#3B82F6] bg-[#3B82F6]/20 text-[#93c5fd]'
                          : 'border-[#26262E] bg-[#141418] text-[#a5a9b5] hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  )
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#a5a9b5]">
                <span>
                  {offLoading
                    ? 'Searching Open Food Facts…'
                    : offLive
                      ? 'Live Open Food Facts results'
                      : 'Open Food Facts catalog'}
                </span>
                <span>Tap rows to multi-select</span>
              </div>

              {/* Product List */}
              <div className="space-y-2 pb-2">
                {offItems.length === 0 && !offLoading ? (
                  <div className="rounded-xl border border-dashed border-[#26262E] bg-[#141418]/50 px-4 py-6 text-center text-xs text-[#a5a9b5]">
                    No packaged foods matched &ldquo;{submittedQuery}&rdquo;. Try another keyword.
                  </div>
                ) : (
                  offItems.map((item) => {
                    const checked = Boolean(selectedCodes[item.code])
                    return (
                      <button
                        key={item.code}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggleOffSelection(item)}
                        className={`flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${
                          checked
                            ? 'border-[#3B82F6] bg-[#132036]'
                            : 'border-[#26262E] bg-[#141418] hover:border-[#3B82F6]/50'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`grid size-5 shrink-0 place-items-center rounded border transition ${
                              checked
                                ? 'border-[#3B82F6] bg-[#3B82F6] text-white'
                                : 'border-[#26262E] bg-[#0A0A0C] text-transparent'
                            }`}
                          >
                            <Icon name="check" size={13} />
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-white">
                              {item.name}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#a5a9b5] tabular-nums">
                              {item.brand && <span className="truncate">{item.brand}</span>}
                              {item.servingLabel && <span>· {item.servingLabel}</span>}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 text-right text-xs tabular-nums">
                          <div className="font-bold text-white">{item.kcal} kcal</div>
                          <div className="mt-0.5 flex gap-1.5 text-[11px]">
                            <span className="text-[#10B981]">P{item.protein}</span>
                            <span className="text-[#F59E0B]">C{item.carbs}</span>
                            <span className="text-[#a5a9b5]">F{item.fats}</span>
                          </div>
                        </div>
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Bottom Bar for Browse Foods Multi-Select */}
        {activeTab === 'browse' && (
          <div className="shrink-0 border-t border-[#26262E] bg-[#141418] px-5 py-3">
            <button
              type="button"
              disabled={selectedList.length === 0 || saving}
              onClick={() => void handleAddSelectedOff()}
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 text-sm font-bold text-white transition hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon name="plus" size={16} />
              Add Selected ({selectedList.length}{' '}
              {selectedList.length === 1 ? 'item' : 'items'})
            </button>
            <p className="mt-2 text-center text-[10px] text-[#a5a9b5]/80">
              Data: © Open Food Facts contributors (ODbL) · USDA FoodData Central (CC0)
            </p>
          </div>
        )}
      </div>
    </dialog>
  )
}
