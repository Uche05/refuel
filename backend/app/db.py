"""Lightweight Supabase PostgREST client using httpx (server-side only).

Uses SUPABASE_SECRET_KEY (service role) so RLS protects tables from direct
browser access while FastAPI enforces per-user scoping via `user_id`.
"""

from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any

import httpx

from app.config import Settings


class SupabaseDB:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.base_url = settings.supabase_url.rstrip("/") + "/rest/v1"
        self._headers = {
            "apikey": settings.effective_supabase_secret_key,
            "Authorization": f"Bearer {settings.effective_supabase_secret_key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        }

    @property
    def enabled(self) -> bool:
        return self.settings.supabase_configured

    async def _req(
        self,
        method: str,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        json_body: Any = None,
        prefer: str | None = None,
    ) -> Any:
        headers = dict(self._headers)
        if prefer:
            headers["Prefer"] = prefer
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.request(
                method,
                f"{self.base_url}{path}",
                params=params,
                json=json_body,
                headers=headers,
            )
            resp.raise_for_status()
            if resp.status_code == 204 or not resp.text.strip():
                return None
            return resp.json()

    # ── Users & Hevy Connections ──────────────────────────────────────────

    async def get_user(self, user_id: str) -> dict[str, Any] | None:
        rows = await self._req(
            "GET",
            "/users",
            params={"id": f"eq.{user_id}", "limit": 1},
        )
        return rows[0] if rows else None

    async def get_hevy_connection_by_hevy_id(
        self, hevy_user_id: str
    ) -> dict[str, Any] | None:
        rows = await self._req(
            "GET",
            "/hevy_connections",
            params={"hevy_user_id": f"eq.{hevy_user_id}", "limit": 1},
        )
        return rows[0] if rows else None

    async def get_hevy_connection(self, user_id: str) -> dict[str, Any] | None:
        rows = await self._req(
            "GET",
            "/hevy_connections",
            params={"user_id": f"eq.{user_id}", "limit": 1},
        )
        return rows[0] if rows else None

    async def create_user_for_hevy(
        self,
        *,
        display_name: str,
        weight_kg: float | None = None,
    ) -> dict[str, Any]:
        body: dict[str, Any] = {
            "display_name": (display_name or "Athlete").strip()[:80],
        }
        if weight_kg is not None and 35.0 <= weight_kg <= 250.0:
            body["weight_kg"] = round(weight_kg, 1)
        rows = await self._req("POST", "/users", json_body=body)
        return rows[0]

    async def update_user(
        self, user_id: str, fields: dict[str, Any]
    ) -> dict[str, Any] | None:
        payload = {**fields, "updated_at": datetime.now(timezone.utc).isoformat()}
        rows = await self._req(
            "PATCH",
            "/users",
            params={"id": f"eq.{user_id}"},
            json_body=payload,
        )
        return rows[0] if rows else None

    async def delete_user(self, user_id: str) -> None:
        # ON DELETE CASCADE removes hevy_connections, daily_fuel_totals,
        # food_entries, weight_entries, and hevy_workouts_cache automatically.
        await self._req("DELETE", "/users", params={"id": f"eq.{user_id}"})

    async def upsert_hevy_connection(
        self,
        *,
        user_id: str,
        hevy_user_id: str,
        access_token: str,
        refresh_token: str | None,
        scopes: str,
        expires_at: str | None,
    ) -> dict[str, Any]:
        body = {
            "user_id": user_id,
            "hevy_user_id": hevy_user_id,
            "access_token": access_token,
            "refresh_token": refresh_token,
            "scopes": scopes,
            "expires_at": expires_at,
            "last_synced_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        rows = await self._req(
            "POST",
            "/hevy_connections",
            params={"on_conflict": "user_id"},
            json_body=body,
            prefer="resolution=merge-duplicates,return=representation",
        )
        return rows[0]

    # ── Daily Fuel Totals (starts at 0 for every new user/day) ────────────

    async def get_or_init_daily_totals(
        self, user_id: str, log_date: str | None = None
    ) -> dict[str, Any]:
        day = log_date or date.today().isoformat()
        rows = await self._req(
            "GET",
            "/daily_fuel_totals",
            params={"user_id": f"eq.{user_id}", "log_date": f"eq.{day}", "limit": 1},
        )
        if rows:
            return rows[0]
        body = {
            "user_id": user_id,
            "log_date": day,
            "protein_g": 0,
            "carbs_g": 0,
            "fats_g": 0,
            "fiber_g": 0,
            "hydration_l": 0,
            "creatine_logged": False,
        }
        inserted = await self._req(
            "POST",
            "/daily_fuel_totals",
            params={"on_conflict": "user_id,log_date"},
            json_body=body,
            prefer="resolution=ignore-duplicates,return=representation",
        )
        if inserted:
            return inserted[0]
        rows = await self._req(
            "GET",
            "/daily_fuel_totals",
            params={"user_id": f"eq.{user_id}", "log_date": f"eq.{day}", "limit": 1},
        )
        return rows[0] if rows else body

    async def upsert_daily_totals(
        self, user_id: str, log_date: str, fields: dict[str, Any]
    ) -> dict[str, Any]:
        body = {
            "user_id": user_id,
            "log_date": log_date,
            **fields,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        rows = await self._req(
            "POST",
            "/daily_fuel_totals",
            params={"on_conflict": "user_id,log_date"},
            json_body=body,
            prefer="resolution=merge-duplicates,return=representation",
        )
        return rows[0]

    async def get_recent_creatine_streak(
        self, user_id: str, up_to_date: str | None = None
    ) -> int:
        rows = await self._req(
            "GET",
            "/daily_fuel_totals",
            params={
                "user_id": f"eq.{user_id}",
                "creatine_logged": "eq.true",
                "order": "log_date.desc",
                "limit": 60,
            },
        )
        if not rows:
            return 0
        logged_dates = {r["log_date"] for r in rows}
        anchor = date.fromisoformat(up_to_date or date.today().isoformat())
        streak = 0
        # If today isn't logged yet, allow counting consecutive days ending yesterday
        cursor = anchor if anchor.isoformat() in logged_dates else anchor.fromordinal(anchor.toordinal() - 1)
        while cursor.isoformat() in logged_dates:
            streak += 1
            cursor = cursor.fromordinal(cursor.toordinal() - 1)
        return streak

    # ── Weight Entries (shared single source of truth) ────────────────────

    async def get_weight_entries(
        self, user_id: str, limit: int = 30
    ) -> list[dict[str, Any]]:
        rows = await self._req(
            "GET",
            "/weight_entries",
            params={
                "user_id": f"eq.{user_id}",
                "order": "entry_date.asc",
                "limit": limit,
            },
        )
        return rows or []

    async def upsert_weight_entry(
        self,
        user_id: str,
        entry_date: str,
        weight_kg: float,
        source: str = "manual",
    ) -> None:
        if not (35.0 <= weight_kg <= 250.0):
            return
        body = {
            "user_id": user_id,
            "entry_date": entry_date,
            "weight_kg": round(weight_kg, 1),
            "source": source,
        }
        await self._req(
            "POST",
            "/weight_entries",
            params={"on_conflict": "user_id,entry_date"},
            json_body=body,
            prefer="resolution=merge-duplicates,return=minimal",
        )

    # ── Food Entries (editable intake history) ────────────────────────────

    async def get_food_entries(
        self, user_id: str, log_date: str | None = None
    ) -> list[dict[str, Any]]:
        day = log_date or date.today().isoformat()
        rows = await self._req(
            "GET",
            "/food_entries",
            params={
                "user_id": f"eq.{user_id}",
                "log_date": f"eq.{day}",
                "order": "logged_at.desc",
            },
        )
        return rows or []

    async def insert_food_entries(
        self, user_id: str, entries: list[dict[str, Any]]
    ) -> list[dict[str, Any]]:
        if not entries:
            return []
        payload = [{**e, "user_id": user_id} for e in entries]
        rows = await self._req("POST", "/food_entries", json_body=payload)
        return rows or []

    async def delete_food_entries_for_date(
        self, user_id: str, log_date: str
    ) -> None:
        await self._req(
            "DELETE",
            "/food_entries",
            params={"user_id": f"eq.{user_id}", "log_date": f"eq.{log_date}"},
        )

    # ── Cached Hevy Workouts ──────────────────────────────────────────────

    async def upsert_hevy_workouts(
        self, user_id: str, workouts: list[dict[str, Any]]
    ) -> None:
        if not workouts:
            return
        payload = [{**w, "user_id": user_id} for w in workouts]
        await self._req(
            "POST",
            "/hevy_workouts_cache",
            params={"on_conflict": "user_id,workout_id"},
            json_body=payload,
            prefer="resolution=merge-duplicates,return=minimal",
        )

    async def get_hevy_workouts(
        self, user_id: str, limit: int = 30
    ) -> list[dict[str, Any]]:
        rows = await self._req(
            "GET",
            "/hevy_workouts_cache",
            params={
                "user_id": f"eq.{user_id}",
                "order": "started_at.desc",
                "limit": limit,
            },
        )
        return rows or []
