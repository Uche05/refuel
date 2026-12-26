"""Hevy OAuth & API client (server-side only — never expose client_secret)."""

from __future__ import annotations

import secrets
from urllib.parse import urlencode
import httpx

from app.config import Settings


class HevyOAuthClient:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def build_authorize_url(self, state: str | None = None) -> tuple[str, str]:
        oauth_state = state or secrets.token_urlsafe(24)
        params = {
            "client_id": self.settings.hevy_client_id,
            "redirect_uri": self.settings.hevy_redirect_uri,
            "response_type": "code",
            "scope": self.settings.hevy_scopes,
            "state": oauth_state,
        }
        return f"{self.settings.hevy_authorize_url}?{urlencode(params)}", oauth_state

    async def exchange_code_for_token(self, code: str) -> dict:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                self.settings.hevy_token_url,
                data={
                    "grant_type": "authorization_code",
                    "code": code,
                    "redirect_uri": self.settings.hevy_redirect_uri,
                    "client_id": self.settings.hevy_client_id,
                    "client_secret": self.settings.hevy_client_secret,
                },
                headers={"Accept": "application/json"},
            )
            resp.raise_for_status()
            return resp.json()

    async def fetch_profile(self, access_token: str) -> dict:
        """Fetch authenticated athlete profile from Hevy (scope: read-profile)."""
        async with httpx.AsyncClient(timeout=15.0) as client:
            for path in ("/user/info", "/profile", "/users/me"):
                resp = await client.get(
                    f"{self.settings.hevy_api_base_url}{path}",
                    headers={"Authorization": f"Bearer {access_token}"},
                )
                if resp.status_code == 200:
                    return resp.json()
            return {}

    async def fetch_routines(self, access_token: str, page_size: int = 10) -> dict:
        """Fetch routines from Hevy (scope: read-routine)."""
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(
                f"{self.settings.hevy_api_base_url}/routines",
                params={"page": 1, "pageSize": page_size},
                headers={"Authorization": f"Bearer {access_token}"},
            )
            if resp.status_code != 200:
                return {"routines": []}
            return resp.json()

    async def fetch_recent_workouts(
        self, access_token: str, page_size: int = 10
    ) -> dict:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(
                f"{self.settings.hevy_api_base_url}/workouts",
                params={"page": 1, "pageSize": page_size},
                headers={"Authorization": f"Bearer {access_token}"},
            )
            resp.raise_for_status()
            return resp.json()

    async def fetch_body_measurements(self, access_token: str) -> dict:
        async with httpx.AsyncClient(timeout=15.0) as client:
            for path in ("/body-measurements", "/body_measurements"):
                resp = await client.get(
                    f"{self.settings.hevy_api_base_url}{path}",
                    headers={"Authorization": f"Bearer {access_token}"},
                )
                if resp.status_code == 200:
                    return resp.json()
            return {}
