"""
File: service.py

Purpose:
Handles provider configuration and management operations.

Responsibilities:
- Add new providers.
- Enable or disable providers.
- Edit existing provider configurations.
- Delete providers that have no associated models.
- Manage provider API-key cleanup.

Dependencies:
- core/settings_store.py: Provides provider configuration models
  and settings persistence and API-key functions.
"""

from fastapi import HTTPException

from backend.core.settings_store import (
    ProviderConfig,
    get_provider_api_key,
    load_settings,
    save_settings,
    update_session_api_keys,
)


ALLOWED_PROVIDER_TYPES = {
    "ollama",
    "openai",
    "anthropic",
    "google",
    "openrouter",
}


def add_provider_data(provider: ProviderConfig) -> dict[str, object]:
    """
    Add a new provider and save the updated settings.

    Validates the provider type and checks that its ID is unique
    before adding it.

    Args:
        provider (ProviderConfig): Provider configuration submitted
            by the frontend.

    Returns:
        dict[str, object]: The new provider, API-key configuration
        status for all providers, and a confirmation message.
    """

    if provider.provider_type not in ALLOWED_PROVIDER_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Unsupported provider type.",
        )

    settings = load_settings()

    if any(item.id == provider.id for item in settings.providers):
        raise HTTPException(
            status_code=409,
            detail="A provider with this ID already exists.",
        )

    settings.providers.append(provider)

    save_settings(settings)

    provider_api_keys_configured = {
        item.id: bool(
            get_provider_api_key(item.id, item.api_key_env)
        )
        for item in settings.providers
    }

    return {
        "provider": provider.model_dump(mode="json"),
        "provider_api_keys_configured": provider_api_keys_configured,
        "message": "Provider added successfully.",
    }


def update_provider_status(
    provider_id: str,
    enabled: bool,
) -> dict[str, object]:
    """
    Enable or disable an existing provider and save the change.

    If the provider is disabled, clears the selected model when
    that model belongs to the provider.

    Args:
        provider_id (str): ID of the provider to update.
        enabled (bool): Whether the provider should be enabled.

    Returns:
        dict[str, object]: Updated provider, selected model ID,
        and a confirmation message.
    """

    settings = load_settings()

    provider = next(
        (item for item in settings.providers if item.id == provider_id),
        None,
    )

    if provider is None:
        raise HTTPException(
            status_code=404,
            detail="Provider not found.",
        )

    provider.enabled = enabled

    # A disabled provider cannot remain the source of the active model.
    if not enabled:
        selected_model = next(
            (
                model for model in settings.models
                if model.id == settings.selected_model_id
            ),
            None,
        )

        if selected_model and selected_model.provider_id == provider_id:
            settings.selected_model_id = None

    save_settings(settings)

    return {
        "provider": provider.model_dump(mode="json"),
        "selected_model_id": settings.selected_model_id,
        "message": "Provider status updated successfully.",
    }


def edit_provider_data(
    provider_id: str,
    updated_provider: ProviderConfig,
) -> dict[str, object]:
    """
    Update the configuration of an existing provider.

    Validates the provider type and ensures its ID remains unchanged.

    Args:
        provider_id (str): ID of the provider being edited.
        updated_provider (ProviderConfig): Updated provider details.

    Returns:
        dict[str, object]: Updated provider and a confirmation message.
    """

    if updated_provider.provider_type not in ALLOWED_PROVIDER_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Unsupported provider type.",
        )

    if updated_provider.id != provider_id:
        raise HTTPException(
            status_code=400,
            detail="Provider ID cannot be changed.",
        )

    settings = load_settings()

    provider = next(
        (item for item in settings.providers if item.id == provider_id),
        None,
    )

    if provider is None:
        raise HTTPException(
            status_code=404,
            detail="Provider not found.",
        )

    provider.name = updated_provider.name
    provider.provider_type = updated_provider.provider_type
    provider.base_url = updated_provider.base_url
    provider.api_key_required = updated_provider.api_key_required
    provider.api_key_env = updated_provider.api_key_env

    save_settings(settings)

    return {
        "provider": provider.model_dump(mode="json"),
        "message": "Provider updated successfully.",
    }


def delete_provider_data(provider_id: str) -> dict[str, object]:
    """
    Delete an existing provider if it has no associated models.

    Removes the provider from saved settings and clears its
    session-only API key.

    Args:
        provider_id (str): ID of the provider to delete.

    Returns:
        dict[str, object]: Confirmation message and deleted provider ID.
    """

    settings = load_settings()

    provider = next(
        (item for item in settings.providers if item.id == provider_id),
        None,
    )

    if provider is None:
        raise HTTPException(
            status_code=404,
            detail="Provider not found.",
        )

    associated_models = [
        model for model in settings.models
        if model.provider_id == provider_id
    ]

    if associated_models:
        raise HTTPException(
            status_code=409,
            detail="Delete this provider's models before deleting the provider.",
        )

    settings.providers = [
        item for item in settings.providers
        if item.id != provider_id
    ]

    save_settings(settings)

    update_session_api_keys(forget=[provider_id])

    return {
        "message": "Provider deleted successfully.",
        "provider_id": provider_id,
    }