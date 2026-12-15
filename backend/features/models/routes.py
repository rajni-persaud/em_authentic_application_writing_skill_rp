"""
File: routes.py

Purpose:
Defines HTTP endpoints for model management.

Responsibilities:
- Handle requests to add models.
- Handle requests to enable or disable models.
- Handle requests to edit model configurations.
- Handle requests to delete models.
- Delegate model operations to the service layer.

Dependencies:
- service.py: Performs model management operations.
- core/settings_store.py: Provides the ModelConfig request model.
"""

from fastapi import APIRouter, Body

from backend.core.settings_store import ModelConfig
from backend.features.models import service


router = APIRouter()


@router.post("/api/models", status_code=201)
async def add_model(model: ModelConfig) -> dict[str, object]:
    """
    Add a new model.

    Delegates model validation and persistence to the service layer.

    Args:
        model (ModelConfig): Model configuration submitted
            by the frontend.

    Returns:
        dict[str, object]: New model details and confirmation message.
    """

    return service.add_model_data(model)


@router.patch("/api/models/{model_id}")
async def update_model(
    model_id: str,
    enabled: bool = Body(..., embed=True),
) -> dict[str, object]:
    """
    Enable or disable an existing model.

    Delegates the status update to the model service.

    Args:
        model_id (str): ID of the model to update.
        enabled (bool): Whether the model should be enabled.

    Returns:
        dict[str, object]: Updated model details and confirmation.
    """

    return service.update_model_status(model_id, enabled)


@router.put("/api/models/{model_id}")
async def edit_model(
    model_id: str,
    updated_model: ModelConfig,
) -> dict[str, object]:
    """
    Edit an existing model.

    Delegates model validation and updates to the model service.

    Args:
        model_id (str): ID of the model being edited.
        updated_model (ModelConfig): Updated model configuration.

    Returns:
        dict[str, object]: Updated model details and confirmation.
    """

    return service.edit_model_data(model_id, updated_model)


@router.delete("/api/models/{model_id}")
async def delete_model(model_id: str) -> dict[str, object]:
    """
    Delete an existing model.

    Delegates deletion and selection cleanup to the model service.

    Args:
        model_id (str): ID of the model to delete.

    Returns:
        dict[str, object]: Deletion confirmation and updated selection.
    """

    return service.delete_model_data(model_id)