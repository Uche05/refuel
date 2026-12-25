"""FastAPI configuration loaded from environment variables."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    environment: str = "development"
    frontend_url: str = "http://localhost:8443"
    session_secret: str = "dev-insecure-change-me"
    demo_mode: bool = True

    # Hevy OAuth
    hevy_client_id: str = ""
    hevy_client_secret: str = ""
    hevy_redirect_uri: str = "http://localhost:8000/api/v1/hevy/oauth/callback"
    hevy_authorize_url: str = "https://hevy.com/oauth/authorize"
    hevy_token_url: str = "https://hevy.com/api/token"
    hevy_api_base_url: str = "https://api.hevyapp.com/v1"
    hevy_scopes: str = (
        "read-workout read-routine read-body-measurement read-profile read-exercise"
    )

    # Supabase (supports new sb_publishable/sb_secret keys AND legacy anon/service_role names)
    supabase_url: str = ""
    supabase_secret_key: str = ""
    supabase_publishable_key: str = ""
    supabase_jwks_url: str = ""
    supabase_service_role_key: str = ""
    supabase_anon_key: str = ""

    # API Ninjas (formerly CalorieNinjas; Free tier: 3,000 req/month, gates calories/protein)
    calorie_ninjas_api_key: str = ""
    calorie_ninjas_base_url: str = "https://api.api-ninjas.com/v1/nutrition"
    calorie_ninjas_user_per_minute_limit: int = 10
    calorie_ninjas_user_daily_limit: int = 20
    calorie_ninjas_monthly_global_cap: int = 2500

    # USDA FoodData Central
    usda_fdc_api_key: str = "DEMO_KEY"

    # Open Food Facts
    open_food_facts_user_agent: str = (
        "RefuelForHevy/1.0 (https://refuel.app; dev@refuel.app)"
    )

    @property
    def hevy_oauth_configured(self) -> bool:
        return bool(self.hevy_client_id and self.hevy_client_secret)

    @property
    def effective_supabase_secret_key(self) -> str:
        return self.supabase_secret_key or self.supabase_service_role_key

    @property
    def effective_supabase_publishable_key(self) -> str:
        return self.supabase_publishable_key or self.supabase_anon_key

    @property
    def supabase_configured(self) -> bool:
        return bool(self.supabase_url and self.effective_supabase_secret_key)


@lru_cache
def get_settings() -> Settings:
    return Settings()
