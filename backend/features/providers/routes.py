"""
File: routes.py

Purpose:
Defines HTTP endpoints for provider management.

Responsibilities:
- Handle requests to add providers.
- Handle requests to enable or disable providers.
- Handle requests to edit provider configurations.
- Handle requests to delete providers.
- Delegate provider operations to the service layer.

Dependencies:
- service.py: Performs provider management operations.
- core/settings_store.py: Provides the ProviderConfig request model.
"""

from fastapi import APIRouter, Body

from backend.core.settings_store import ProviderConfig
from backend.features.providers import service


router = APIRouter()


@router.post("/api/providers", status_code=201)
async def add_provider(provider: ProviderConfig) -> dict[str, object]:
    """
    Add a new provider.

    Delegates provider validation and persistence to the service layer.

    Args:
        provider (ProviderConfig): Provider configuration submitted
            by the frontend.

    Returns:
        dict[str, object]: New provider details and confirmation message.
    """

    return service.add_provider_data(provider)


@router.patch("/api/providers/{provider_id}")
async def update_provider(
    provider_id: str,
    enabled: bool = Body(..., embed=True),
) -> dict[str, object]:
    """
    Enable or disable an existing provider.

    Delegates the status update to the provider service.

    Args:
        provider_id (str): ID of the provider to update.
        enabled (bool): Whether the provider should be enabled.

    Returns:
        dict[str, object]: Updated provider details and confirmation.
    """

    return service.update_provider_status(provider_id, enabled)


@router.put("/api/providers/{provider_id}")
async def edit_provider(
    provider_id: str,
    updated_provider: ProviderConfig,
) -> dict[str, object]:
    """
    Edit an existing provider.

    Delegates provider validation and updates to the service layer.

    Args:
        provider_id (str): ID of the provider being edited.
        updated_provider (ProviderConfig): Updated provider details.

    Returns:
        dict[str, object]: Updated provider details and confirmation.
    """

    return service.edit_provider_data(provider_id, updated_provider)


@router.delete("/api/providers/{provider_id}")
async def delete_provider(provider_id: str) -> dict[str, object]:
    """
    Delete an existing provider.

    Delegates deletion checks, persistence, and API-key cleanup
    to the provider service.

    Args:
        provider_id (str): ID of the provider to delete.

    Returns:
        dict[str, object]: Deletion confirmation and provider ID.
    """

    return service.delete_provider_data(provider_id)