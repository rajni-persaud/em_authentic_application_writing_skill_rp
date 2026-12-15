"""
File: routes.py

Purpose:
Defines HTTP endpoints for application settings.

Responsibilities:
- Handle requests to retrieve application settings.
- Handle requests to update application settings.
- Delegate settings operations to the settings service.

Dependencies:
- service.py: Performs settings-related application logic.
- core/settings_store.py: Provides the SettingsUpdate request model.

"""

from fastapi import APIRouter

from backend.core.settings_store import SettingsUpdate
from backend.features.settings import service

router = APIRouter()

@router.get("/api/settings")
async def get_settings() -> dict[str, object]:
    """
    Retrieve application settings.

    Delegates the operation to the settings service.

    Returns:
        dict[str, object]: Current application settings and defaults.
    """

    return service.get_settings_data()


@router.put("/api/settings")
async def update_settings(request: SettingsUpdate) -> dict[str, object]:
    """
    Update application settings.

    Delegates validation and persistence to the settings service.

    Args:
        request (SettingsUpdate): Settings submitted by the frontend.

    Returns:
        dict[str, object]: Updated settings and confirmation message.
    """

    return service.update_settings_data(request)

