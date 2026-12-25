-- Refuel for Hevy — Supabase (PostgreSQL) Schema
-- Run this in the Supabase SQL Editor to create all tables, constraints, and indexes.
-- Note: OAuth tokens are stored ONLY server-side (never exposed via anon/browser keys).

create extension if not exists "pgcrypto";

-- 1. Users & Onboarding Profile
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  display_name text not null default 'Athlete',
  age integer not null default 29 check (age between 16 and 90),
  height_cm numeric(5,1) not null default 175.0 check (height_cm between 120.0 and 230.0),
  weight_kg numeric(5,1) not null default 69.0 check (weight_kg between 35.0 and 250.0),
  sex text not null default 'male' check (sex in ('male', 'female')),
  goal text not null default 'Lean Bulk' check (goal in ('Cut', 'Recomp', 'Lean Bulk')),
  bmr_equation text not null default 'mifflin' check (bmr_equation in ('mifflin', 'harris', 'katch')),
  body_fat_pct numeric(4,1) check (body_fat_pct is null or body_fat_pct between 4.0 and 60.0),
  activity_level text not null default 'moderately_active'
    check (activity_level in ('sedentary', 'lightly_active', 'moderately_active', 'very_active')),
  goal_calorie_delta integer not null default 300 check (goal_calorie_delta between -500 and 350),
  protein_multiplier numeric(3,2) not null default 1.80 check (protein_multiplier between 1.60 and 2.20),
  fat_multiplier numeric(3,2) not null default 0.85 check (fat_multiplier between 0.70 and 1.00),
  creatine_enabled boolean not null default true,
  training_time text not null default '18:00',
  fuel_pings_enabled boolean not null default false,
  weekly_gym_target integer not null default 4 check (weekly_gym_target between 1 and 7),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Hevy OAuth Tokens (server-side only; never returned to client)
create table if not exists public.hevy_connections (
  user_id uuid primary key references public.users(id) on delete cascade,
  hevy_user_id text,
  access_token text not null,
  refresh_token text,
  scopes text not null,
  expires_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Daily Fuel Summary / Resettable Baseline (one row per user per local day)
create table if not exists public.daily_fuel_totals (
  user_id uuid not null references public.users(id) on delete cascade,
  log_date date not null,
  protein_g numeric(6,1) not null default 0 check (protein_g >= 0),
  carbs_g numeric(6,1) not null default 0 check (carbs_g >= 0),
  fats_g numeric(6,1) not null default 0 check (fats_g >= 0),
  fiber_g numeric(6,1) not null default 0 check (fiber_g >= 0),
  hydration_l numeric(5,2) not null default 0 check (hydration_l >= 0),
  creatine_logged boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, log_date)
);

-- 4. Individual Editable Food & Quick-Add Entries (single source of truth for Today's Intake)
create table if not exists public.food_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  log_date date not null default current_date,
  name text not null,
  meal text not null default 'Snack/Brunch'
    check (meal in ('Breakfast', 'Lunch', 'Dinner', 'Snack/Brunch')),
  source text not null default 'manual'
    check (source in ('voice-text', 'common-meal', 'open-food-facts', 'usda', 'quick-add', 'manual')),
  kcal integer not null default 0 check (kcal >= 0),
  protein_g numeric(6,1) not null default 0 check (protein_g >= 0),
  carbs_g numeric(6,1) not null default 0 check (carbs_g >= 0),
  fats_g numeric(6,1) not null default 0 check (fats_g >= 0),
  fiber_g numeric(6,1) not null default 0 check (fiber_g >= 0),
  hydration_l numeric(5,2) not null default 0 check (hydration_l >= 0),
  serving_label text,
  external_ref text, -- USDA FDC ID or Open Food Facts barcode
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_food_entries_user_date
  on public.food_entries (user_id, log_date desc, logged_at desc);

-- 5. Shared Bodyweight History (single source of truth for BOTH Insights & Creatine)
create table if not exists public.weight_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  entry_date date not null,
  weight_kg numeric(5,1) not null check (weight_kg between 35.0 and 250.0),
  source text not null default 'manual' check (source in ('manual', 'hevy')),
  created_at timestamptz not null default now(),
  unique (user_id, entry_date)
);

create index if not exists idx_weight_entries_user_date
  on public.weight_entries (user_id, entry_date desc);

-- 6. Cached Hevy Workouts (avoids re-fetching Hevy API on every dashboard load)
create table if not exists public.hevy_workouts_cache (
  user_id uuid not null references public.users(id) on delete cascade,
  workout_id text not null,
  title text not null,
  started_at timestamptz not null,
  duration_minutes integer not null default 0,
  working_sets integer not null default 0,
  total_volume_kg numeric(10,2) not null default 0,
  muscle_groups text[] not null default '{}',
  synced_at timestamptz not null default now(),
  primary key (user_id, workout_id)
);

create index if not exists idx_hevy_workouts_user_started
  on public.hevy_workouts_cache (user_id, started_at desc);

-- 7. CalorieNinjas Natural-Language Parse Cache (saves monthly quota!)
create table if not exists public.food_parse_cache (
  query_hash text primary key,
  normalized_query text not null,
  provider text not null check (provider in ('calorieninjas', 'local-fallback')),
  payload jsonb not null,
  hit_count integer not null default 1,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days')
);

-- 8. External API Usage & Rate-Limit Ledger (protects CalorieNinjas 10k/mo free cap)
create table if not exists public.api_usage_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  provider text not null check (provider in ('calorieninjas', 'usda_fdc', 'open_food_facts', 'hevy')),
  endpoint text not null,
  cache_hit boolean not null default false,
  status_code integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_api_usage_provider_time
  on public.api_usage_log (provider, created_at desc);

create index if not exists idx_api_usage_user_provider_time
  on public.api_usage_log (user_id, provider, created_at desc);

-- Enable Row-Level Security (service_role bypasses RLS; browser anon key is locked down)
alter table public.users enable row level security;
alter table public.hevy_connections enable row level security;
alter table public.daily_fuel_totals enable row level security;
alter table public.food_entries enable row level security;
alter table public.weight_entries enable row level security;
alter table public.hevy_workouts_cache enable row level security;
alter table public.food_parse_cache enable row level security;
alter table public.api_usage_log enable row level security;
