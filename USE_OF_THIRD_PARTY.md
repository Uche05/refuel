# Use of Third-Party Services, APIs & Open-Source Software

**Project:** Refuel for Hevy  
**Purpose:** Hackathon disclosure document detailing every external API, library, database, and hosting provider used in this project, along with rate limits, licensing/attribution, data privacy notes, and known free-tier limitations.

---

## 1. External APIs

| Service | Purpose in App | Auth Method | Rate Limit / Tier Notes | License / Attribution & Constraints |
| :--- | :--- | :--- | :--- | :--- |
| **Hevy API & OAuth 2.0** (`https://hevy.com/oauth/authorize`, `https://hevy.com/api/token`) | Read-only sync of workouts, routines, exercises, profile, and body measurements to dynamically compute activity multiplier, fuel windows, and bodyweight trends. | OAuth 2.0 Authorization Code (`client_secret` kept strictly server-side in FastAPI). | Read-only scopes: `read-workout`, `read-routine`, `read-body-measurement`, `read-profile`, `read-exercise`. | Requires user consent via Hevy OAuth. Demo sample data is used when OAuth credentials are unset. |
| **USDA FoodData Central (FDC)** (`https://api.nal.usda.gov/fdc/v1/foods/search`) | Primary free source for **full nutrition profiles** (calories, protein, carbs, fats, fiber) for whole foods and ingredients in *Browse Foods* (and recommended free fallback for meal parsing). | API key query param (`USDA_FDC_API_KEY` or `DEMO_KEY`). | **1,000 req/hr** per IP with registered key (`30 req/hr`, `50 req/day` on `DEMO_KEY`). | U.S. Public Domain (CC0 / USDA). Free for commercial and non-commercial use; attribution appreciated. |
| **Open Food Facts** (`https://world.openfoodfacts.org/cgi/search.pl`) | Packaged & branded foods search in *Browse Foods* (names, brands, servings, macros). **Free-tier feature only (never paywalled).** | None; requires identifying `User-Agent` header (`AppName/Version (ContactEmailOrURL)`). | **Strict official limits:** Search queries = **10 req/min per IP** (do NOT use for search-as-you-type); Product lookups = **15 req/min per IP**. | **ODbL (Open Database License)** for data; **CC BY-SA** for images. Required attribution: `© Open Food Facts contributors`. Source: [Open Food Facts API Docs](https://openfoodfacts.github.io/openfoodfacts-server/api/). |
| **API Ninjas Nutrition** *(formerly CalorieNinjas)* (`https://api.api-ninjas.com/v1/nutrition`) | Optional natural-language meal parsing for *Say or Type*. | `X-Api-Key` header (server-side only). | Free tier: **3,000 req/month** (non-commercial). Protected by app-level cache + `10/min`, `20/day`, `2,500/mo` global soft cap. | **Important Free-Tier Limitation:** Free plan returns only **fat, carbs, sugar, and sodium** (and gates `calories` and `protein` to paid plans). App handles gated string values safely without crashing and falls back to derived macro calories / USDA FDC for full protein & calorie tracking. |

---

## 2. Cloud Infrastructure & Storage

| Provider | Role | Security & Privacy Notes |
| :--- | :--- | :--- |
| **Supabase (PostgreSQL)** | Persistent database schema (`users`, `hevy_connections`, `daily_fuel_totals`, `food_entries`, `weight_entries`, `hevy_workouts_cache`, `food_parse_cache`, `api_usage_log`). | Row-Level Security (RLS) enabled on all tables. Accessed exclusively via server-side `SUPABASE_SERVICE_ROLE_KEY`; never exposed to browsers. |
| **Vercel** | Serverless hosting for the FastAPI backend (`@vercel/python` via `backend/vercel.json`) and optional frontend static hosting. | Environment secrets stored in Vercel Project Settings, never committed to Git. |
| **Browser `localStorage`** | Offline-first daily & weekly client state with automatic midnight (`00:00`) reset of daily fuel baselines. | Stored only on the user's device; zero sensitive tokens stored in `localStorage`. |

---

## 3. Core Open-Source Frameworks & Libraries

- **Frontend (`frontend/package.json`):** React 19, TypeScript, Vite, Tailwind CSS v4, Inter font (Google Fonts).
- **Backend (`backend/requirements.txt`):** FastAPI, Uvicorn, Pydantic v2, Pydantic Settings, HTTPX, Supabase Python Client, Python-dotenv, Pytest.
- **Browser APIs:** Native Web Speech API (`SpeechRecognition`) for optional voice dictation in *Say or Type* (no third-party audio API or server recording).

---

## 4. Open Food Facts Compliance Statement (Hackathon & Production)

Per the official [Open Food Facts Server API documentation](https://openfoodfacts.github.io/openfoodfacts-server/api/):
- **Allowed for Hevy Hackathon & ongoing app use:** **Yes.** Under the **Open Database License (ODbL)**, reusers are free to copy, distribute, adapt, and build upon the Open Food Facts database (product images are **CC BY-SA**).
- **Free-Tier Commitment:** Open Food Facts *Browse Foods* remains strictly a **free feature** for all Refuel users and is **never gated behind a paid plan**, staying fully aligned with ODbL's open-data / Share-Alike principles.
- **Required Attribution:** We display / credit `© Open Food Facts contributors` along with a link to Open Food Facts' terms of use.
- **Required Identification Header:** Every backend request sends a custom `User-Agent` header: `RefuelForHevy/1.0 (https://refuel.app; dev@refuel.app)`.
- **Rate-Limit Protection:** Official limits are **10 search req/min per IP** and **15 product req/min per IP** (not search-as-you-type). Exceeding these can trigger HTTP `503` or an IP ban. For high scale, bulk CSV/JSONL exports or Supabase caching are used instead of live hammering.

---

## 5. USDA FoodData Central (FDC) Compliance Statement

Per the official [USDA FoodData Central documentation](https://fdc.nal.usda.gov/):
- **Allowed for Hevy Hackathon & ongoing app use:** **Yes.** FoodData Central data are in the **public domain (not copyrighted)** and published under **Creative Commons CC0 1.0 Universal (CC0 1.0)**. No permission or licensing fees are required to use, modify, or distribute the data — including commercial or hackathon projects.
- **Free-Tier Commitment:** Like Open Food Facts, USDA FDC-powered *Browse Foods* stays completely **free** for all Refuel users (never paywalled).
- **Suggested Citation:**  
  > *U.S. Department of Agriculture, Agricultural Research Service, Beltsville Human Nutrition Research Center. FoodData Central. [Internet]. [cited Dec 25, 2026]. Available from https://fdc.nal.usda.gov/.*
- **API Endpoint & Auth:** Base URL `https://api.nal.usda.gov/fdc/v1/` with a free `data.gov` API key passed server-side (`api_key=YOUR_KEY`).
- **Rate-Limit Protection:** Registered key = **1,000 req/hr per IP** (exceeding returns HTTP `429` and blocks for 1 hour). `DEMO_KEY` = **30 req/hr** and **50 req/day** per IP (testing only).

---

## 6. Known Hackathon Limitations & Disclosures

1. **Nutrition Estimates, Not Medical Advice:** BMR (Mifflin–St Jeor, Revised Harris–Benedict, Katch–McArdle), TDEE, macro allocations, and check-in suggestions are algorithmic estimates for general fitness planning — not medical or dietetic prescriptions.
2. **Demo Mode Default:** When `HEVY_CLIENT_ID` / `HEVY_CLIENT_SECRET` or Supabase keys are not supplied, the app runs safely in read-only **Demo Mode** using representative sample workout data clearly labeled in the UI (`Demo` / `Hevy sample data`).
3. **API Ninjas Free-Tier Macro Gating:** Because API Ninjas' free plan restricts `protein` and `calories` (and only provides fat, carbs, sugar, and sodium), the production hackathon recommendation is to rely on **USDA FoodData Central** + **Open Food Facts** for full macros, or upgrade API Ninjas if commercial NLP parsing is required post-hackathon.
4. **No Push Notifications Yet:** Fuel window reminders currently export standard `.ics` calendar events and preview notifications in-app.
5. **No Secrets Committed:** `.env` files are gitignored; only `.env.example` templates are committed.
