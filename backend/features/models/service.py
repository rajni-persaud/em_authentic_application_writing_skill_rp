"""
File: service.py

Purpose:
Handles model configuration and management operations.

Responsibilities:
- Add new models.
- Enable or disable existing models.
- Edit model configurations.
- Delete models.
- Maintain valid model selections.

Dependencies:
- core/settings_store.py: Provides model configuration models
  and settings persistence.
"""

from fastapi import HTTPException

from backend.core.settings_store import (
    ModelConfig,
    load_settings,
    save_settings,
)


def add_model_data(model: ModelConfig) -> dict[str, object]:
    """
    Add a new model and save the updated settings.

    Checks that the model ID is unique and that its selected
    provider exists and is enabled.

    Args:
        model (ModelConfig): Model configuration submitted
            by the frontend.

    Returns:
        dict[str, object]: New model details and confirmation message.
    """

    settings = load_settings()

    # Prevent duplicate model IDs.
    if any(item.id == model.id for item in settings.models):
        raise HTTPException(
            status_code=409,
            detail="A model with this ID already exists.",
        )

    # Confirm that the selected provider exists.
    provider = next(
        (
            item for item in settings.providers
            if item.id == model.provider_id
        ),
        None,
    )

    if provider is None:
        raise HTTPException(
            status_code=400,
            detail="The selected provider does not exist.",
        )

    # Disabled providers cannot receive new models.
    if not provider.enabled:
        raise HTTPException(
            status_code=400,
            detail="The selected provider is disabled.",
        )

    settings.models.append(model)

    save_settings(settings)

    return {
        "model": model.model_dump(mode="json"),
        "message": "Model added successfully.",
    }


def update_model_status(
    model_id: str,
    enabled: bool,
) -> dict[str, object]:
    """
    Enable or disable an existing model and save the change.

    Clears the active model selection if the selected model
    is being disabled.

    Args:
        model_id (str): ID of the model to update.
        enabled (bool): Whether the model should be enabled.

    Returns:
        dict[str, object]: Updated model, selected model ID,
        and a confirmation message.
    """

    settings = load_settings()

    model = next(
        (item for item in settings.models if item.id == model_id),
        None,
    )

    if model is None:
        raise HTTPException(
            status_code=404,
            detail="Model not found.",
        )

    model.enabled = enabled

    # Clear the active selection if this model is being disabled.
    if not enabled and settings.selected_model_id == model_id:
        settings.selected_model_id = None

    save_settings(settings)

    return {
        "model": model.model_dump(mode="json"),
        "selected_model_id": settings.selected_model_id,
        "message": "Model status updated successfully.",
    }


def edit_model_data(
    model_id: str,
    updated_model: ModelConfig,
) -> dict[str, object]:
    """
    Update the configuration of an existing model.

    Validates that the model ID remains unchanged and that
    the selected provider exists and is enabled.

    Clears the active model selection if the updated model
    is disabled.

    Args:
        model_id (str): ID of the model being edited.
        updated_model (ModelConfig): Updated model configuration.

    Returns:
        dict[str, object]: Updated model, selected model ID,
        and a confirmation message.
    """

    if updated_model.id != model_id:
        raise HTTPException(
            status_code=400,
            detail="Model ID cannot be changed.",
        )

    settings = load_settings()

    model = next(
        (item for item in settings.models if item.id == model_id),
        None,
    )

    if model is None:
        raise HTTPException(
            status_code=404,
            detail="Model not found.",
        )

    provider = next(
        (
            item for item in settings.providers
            if item.id == updated_model.provider_id
        ),
        None,
    )

    if provider is None:
        raise HTTPException(
            status_code=400,
            detail="The selected provider does not exist.",
        )

    if not provider.enabled:
        raise HTTPException(
            status_code=400,
            detail="The selected provider is disabled.",
        )

    model.name = updated_model.name
    model.model_name = updated_model.model_name
    model.provider_id = updated_model.provider_id
    model.enabled = updated_model.enabled

    if settings.selected_model_id == model_id and not model.enabled:
        settings.selected_model_id = None

    # Persist every model edit, regardless of whether it is selected.
    save_settings(settings)

    return {
        "model": model.model_dump(mode="json"),
        "selected_model_id": settings.selected_model_id,
        "message": "Model updated successfully.",
    }


def delete_model_data(model_id: str) -> dict[str, object]:
    """
    Delete an existing model and clear it if it is currently selected.

    Args:
        model_id (str): ID of the model to delete.

    Returns:
        dict[str, object]: Deleted model ID, updated selection,
        and a confirmation message.
    """

    settings = load_settings()

    model = next(
        (item for item in settings.models if item.id == model_id),
        None,
    )

    if model is None:
        raise HTTPException(
            status_code=404,
            detail="Model not found.",
        )

    settings.models = [
        item for item in settings.models
        if item.id != model_id
    ]

    if settings.selected_model_id == model_id:
        settings.selected_model_id = None

    save_settings(settings)

    return {
        "model_id": model_id,
        "selected_model_id": settings.selected_model_id,
        "message": "Model deleted successfully.",
    }

