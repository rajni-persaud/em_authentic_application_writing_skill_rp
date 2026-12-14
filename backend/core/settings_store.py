"""Read and write the local provider, model, and prompt configuration."""

import os
from pathlib import Path

from pydantic import BaseModel, ConfigDict, Field, field_validator

from backend.core.schemas import WritingMode


BACKEND_DIR = Path(__file__).resolve().parents[1]
LOCAL_DATA_DIR = BACKEND_DIR / "local_data"
SETTINGS_FILE = LOCAL_DATA_DIR / "agent_settings.json"

class ProviderConfig(BaseModel):
    """Configuration for a registered AI provider."""

    id: str
    name: str
    provider_type: str
    base_url: str | None = None
    api_key_required: bool = False
    api_key_env: str | None = None
    enabled: bool = True

class ModelConfig(BaseModel):
    """Configuration for a registered AI model."""

    id: str
    name: str
    model_name: str
    provider_id: str
    enabled: bool = True


class LocalSettings(BaseModel):
    """Validated settings for this local writing-coach installation."""

    model_config = ConfigDict(extra="ignore")

    provider: str = "ollama"
    model: str = "gemma3:4b"
    ollama_base_url: str = "http://localhost:11434/v1"
    prompt_overrides: dict[WritingMode, str] = Field(default_factory=dict)
    providers: list[ProviderConfig] = Field(default_factory=list)
    models: list[ModelConfig] = Field(default_factory=list)
    selected_model_id: str | None = None

    @field_validator("provider")
    @classmethod
    def supported_provider(cls, value: str) -> str:
        value = value.strip().lower()
        if value not in {"ollama", "openai", "anthropic", "google", "openrouter"}:
            raise ValueError(
                "Provider must be ollama, openai, anthropic, google or openrouter."
            )
        return value

    @field_validator("model")
    @classmethod
    def valid_model_name(cls, value: str) -> str:
        value = value.strip()
        if not value or len(value) > 160:
            raise ValueError("Enter a model name of 1 to 160 characters.")
        return value

    @field_validator("ollama_base_url")
    @classmethod
    def valid_ollama_url(cls, value: str) -> str:
        value = value.strip().rstrip("/")
        if not value.startswith(("http://", "https://")):
            raise ValueError("Ollama URL must start with http:// or https://.")
        return value

    @field_validator("prompt_overrides")
    @classmethod
    def bounded_prompt_overrides(cls, values: dict[WritingMode, str]) -> dict[WritingMode, str]:
        for mode, prompt in values.items():
            if not prompt.strip():
                raise ValueError(f"The custom {mode.value} prompt cannot be blank.")
            if len(prompt) > 50_000:
                raise ValueError(f"The custom {mode.value} prompt is too long (50,000 characters maximum).")
        return {mode: prompt.strip() for mode, prompt in values.items()}


class SettingsUpdate(LocalSettings):
    """Settings submitted by the UI, with session-only provider API keys."""

    provider_api_keys: dict[str, str] = Field(default_factory=dict)
    forget_provider_api_keys: list[str] = Field(default_factory=list)

    # Legacy OpenAI fields retained temporarily for compatibility.
    openai_api_key: str | None = Field(default=None, max_length=500)
    forget_openai_api_key: bool = False


_session_api_keys: dict[str, str] = {}


def migrate_legacy_settings(settings: LocalSettings) -> LocalSettings:
    """Convert legacy provider/model settings into registered configurations."""

    if settings.selected_model_id or settings.models:
        return settings

    provider_id = settings.provider

    provider = ProviderConfig(
        id=provider_id,
        name=provider_id.capitalize(),
        provider_type=provider_id,
        base_url=(
            settings.ollama_base_url
            if provider_id == "ollama"
            else None
        ),
        api_key_required=provider_id != "ollama",
        api_key_env={
            "openai": "OPENAI_API_KEY",
            "anthropic": "ANTHROPIC_API_KEY",
            "google": "GEMINI_API_KEY",
            "openrouter": "OPENROUTER_API_KEY",
        }.get(provider_id),
    )

    model = ModelConfig(
        id=f"{provider_id}-default",
        name=settings.model,
        model_name=settings.model,
        provider_id=provider_id,
    )

    settings.providers = [provider]
    settings.models = [model]
    settings.selected_model_id = model.id

    return settings


def load_settings() -> LocalSettings:
    """Load settings, ignore obsolete fields, and migrate legacy configurations."""

    LOCAL_DATA_DIR.mkdir(parents=True, exist_ok=True)
    if not SETTINGS_FILE.exists():
        return LocalSettings()
    try:
        raw = SETTINGS_FILE.read_text(encoding="utf-8")
        # Older versions stored enabled_tools and enabled_skills. The model
        # intentionally ignores those obsolete fields during migration.
        settings = LocalSettings.model_validate_json(raw)

        if not settings.selected_model_id and not settings.models:
            settings = migrate_legacy_settings(settings)
            save_settings(settings)

        return settings
    except (OSError, ValueError):
        return LocalSettings()


def save_settings(settings: LocalSettings) -> None:
    """Persist provider, model, selection, and prompt settings."""

    LOCAL_DATA_DIR.mkdir(parents=True, exist_ok=True)
    temporary_file = SETTINGS_FILE.with_suffix(".tmp")
    temporary_file.write_text(settings.model_dump_json(indent=2), encoding="utf-8")
    temporary_file.replace(SETTINGS_FILE)

def update_session_api_keys(
    keys: dict[str, str] | None = None,
    forget: list[str] | None = None,
) -> None:
    """Store or remove provider-specific API keys in memory only."""

    for provider_id in forget or []:
        _session_api_keys.pop(provider_id.strip(), None)

    for provider_id, key in (keys or {}).items():
        provider_id = provider_id.strip()
        if key and key.strip():
            _session_api_keys[provider_id] = key.strip()

def get_provider_api_key(
    provider_id: str,
    api_key_env: str | None = None,
) -> str | None:
    """Return a provider-specific session key or fall back to its environment variable."""

    provider_id = provider_id.strip()

    return (
        _session_api_keys.get(provider_id)
        or (os.getenv(api_key_env) if api_key_env else None)
    )

def update_session_key(key: str | None, forget: bool = False) -> None:
    """Maintain compatibility with the existing OpenAI settings endpoint."""

    update_session_api_keys(
        keys={"openai": key} if key else {},
        forget=["openai"] if forget else [],
    )


def get_openai_api_key() -> str | None:
    """Return the OpenAI session key or environment-provided key."""

    return get_provider_api_key("openai", "OPENAI_API_KEY")
