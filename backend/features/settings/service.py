"""
File: service.py

Purpose:
Handles application settings operations.

Responsibilities:
- Retrieve application settings.
- Prepare built-in writing prompts.
- Check provider API-key configuration.
- Validate and persist settings updates.
- Manage session-only provider API keys.

Dependencies:
Dependencies:
- core/settings_store.py: Loads, validates, and saves application settings.
- core/schemas.py: Provides the WritingMode enum.
- features/writing_coaches/prompt_registry.py: Loads the built-in writing prompts.

"""

from backend.core.schemas import WritingMode
from backend.core.settings_store import (
    LocalSettings,
    SettingsUpdate,
    load_settings,
    save_settings,
    get_provider_api_key,
    update_session_api_keys,
)
from backend.features.writing_coaches.prompt_registry import load_system_prompt

def get_settings_data() -> dict[str, object]:
    """
    Retrieve application settings and prepare data for the settings interface.

    Loads the saved settings, built-in writing prompts, and provider
    API-key configuration status.

    Returns:
        dict[str, object]: Application settings, default prompts,
        and provider API-key configuration status.
    """

    settings = load_settings()

    defaults = {
        mode.value: load_system_prompt(mode)
        for mode in WritingMode
    }

    provider_api_keys_configured = {
        provider.id: bool(
            get_provider_api_key(
                provider.id,
                provider.api_key_env,
            )
        )
        for provider in settings.providers
    }

    return {
        "settings": settings.model_dump(mode="json"),
        "default_prompts": defaults,
        "provider_api_keys_configured": provider_api_keys_configured,
        "openai_api_key_configured": provider_api_keys_configured.get("openai", False),
    }

def update_settings_data(request: SettingsUpdate) -> dict[str, object]:
    """
    Validate and save application settings.

    Separates persistent settings from temporary API keys,
    saves the persistent configuration, and updates
    session-only provider API keys.

    Args:
        request (SettingsUpdate): Settings submitted by the frontend.

    Returns:
        dict[str, object]: Updated settings, provider API-key
        configuration status, and a confirmation message.
    """

    persistent_data = request.model_dump(
        exclude={
            "provider_api_keys",
            "forget_provider_api_keys",
            "openai_api_key",
            "forget_openai_api_key",
        },
    )

    settings = LocalSettings.model_validate(persistent_data)
    save_settings(settings)

    # Keep provider API keys in memory only, never in the JSON settings file.
    session_keys = dict(request.provider_api_keys)
    providers_to_forget = list(request.forget_provider_api_keys)

    # Temporarily support the legacy OpenAI frontend fields.
    if request.openai_api_key:
        session_keys["openai"] = request.openai_api_key

    if request.forget_openai_api_key:
        providers_to_forget.append("openai")

    update_session_api_keys(
        keys=session_keys,
        forget=providers_to_forget,
    )

    provider_api_keys_configured = {
        provider.id: bool(
            get_provider_api_key(
                provider.id,
                provider.api_key_env,
            )
        )
        for provider in settings.providers
    }

    return {
        "settings": settings.model_dump(mode="json"),
        "provider_api_keys_configured": provider_api_keys_configured,
        "openai_api_key_configured": provider_api_keys_configured.get("openai", False),
        "message": "Settings saved on this computer.",
    }