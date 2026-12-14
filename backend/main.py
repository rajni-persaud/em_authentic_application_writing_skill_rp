"""FastAPI application for the locally configurable writing coach.

The API validates browser requests, loads the selected writing prompt and
single-machine configuration, then delegates generation to a Pydantic AI
agent. FastAPI also serves the HTML/CSS/JavaScript app from the same origin.
"""

import logging
from pathlib import Path
from uuid import uuid4

import httpx
from fastapi import Body, FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.core.agent_runtime import generate_reply
from backend.features.writing_coaches.prompt_registry import load_system_prompt
from backend.core.schemas import ChatRequest, ChatResponse, WritingMode
from backend.core.settings_store import (
    LocalSettings,
    ModelConfig,
    ProviderConfig,
    SettingsUpdate,
    get_provider_api_key,
    load_settings,
    save_settings,
    update_session_api_keys,
)

logger = logging.getLogger(__name__)
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "front-end"

app = FastAPI(
    title="Local Writing Coach",
    description="A local writing coach using Pydantic AI with Ollama or OpenAI.",
    version="0.2.0",
)


@app.get("/health")
async def health_check() -> dict[str, str]:
    """Report that FastAPI is running; provider availability is checked on use."""

    return {"status": "ok"}


@app.get("/agent_settings", include_in_schema=False)
async def agent_settings_page() -> FileResponse:
    """Serve the dedicated settings page from the front-end directory."""

    return FileResponse(FRONTEND_DIR / "agent_settings.html")

@app.get("/api/settings")
async def get_settings() -> dict[str, object]:
    """Return provider/model settings and the built-in writing prompts."""

    settings = load_settings()
    defaults = {mode.value: load_system_prompt(mode) for mode in WritingMode}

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

@app.put("/api/settings")
async def update_settings(request: SettingsUpdate) -> dict[str, object]:
    """Validate and save provider, model, and prompt selections."""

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

@app.post("/api/providers", status_code=201)
async def add_provider(provider: ProviderConfig) -> dict[str, object]:
    """Immediately add and persist a new AI provider."""

    allowed_types = {
        "ollama",
        "openai",
        "anthropic",
        "google",
        "openrouter",
    }

    if provider.provider_type not in allowed_types:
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

@app.post("/api/models", status_code=201)
async def add_model(model: ModelConfig) -> dict[str, object]:
    """Immediately add and persist a new AI model."""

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

@app.patch("/api/providers/{provider_id}")
async def update_provider(
    provider_id: str,
    enabled: bool = Body(..., embed=True),
) -> dict[str, object]:
    """Enable or disable a provider and immediately persist the change."""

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

    # Clear the active model if it belongs to a provider being disabled.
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



@app.put("/api/providers/{provider_id}")
async def edit_provider(
    provider_id: str,
    updated_provider: ProviderConfig,
) -> dict[str, object]:
    """Edit and immediately persist an existing provider."""

    allowed_types = {
        "ollama",
        "openai",
        "anthropic",
        "google",
        "openrouter",
    }

    if updated_provider.provider_type not in allowed_types:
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



@app.delete("/api/providers/{provider_id}")
async def delete_provider(provider_id: str) -> dict[str, object]:
    """Delete a provider that has no registered models."""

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


@app.patch("/api/models/{model_id}")
async def update_model(
    model_id: str,
    enabled: bool = Body(..., embed=True),
) -> dict[str, object]:
    """Enable or disable a model and immediately persist the change."""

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


@app.put("/api/models/{model_id}")
async def edit_model(
    model_id: str,
    updated_model: ModelConfig,
) -> dict[str, object]:
    """Edit and immediately persist an existing model."""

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

    if (settings.selected_model_id == model_id and (not model.enabled or not provider.enabled)):
        settings.selected_model_id = None

    # Persist every model edit, regardless of whether it is selected.
    save_settings(settings)

    return {
        "model": model.model_dump(mode="json"),
        "selected_model_id": settings.selected_model_id,
        "message": "Model updated successfully.",
    }


@app.delete("/api/models/{model_id}")
async def delete_model(model_id: str) -> dict[str, object]:
    """Delete a model and clear it if it is currently selected."""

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


@app.post("/api/chat", response_model=ChatResponse)
async def create_chat_turn(request: ChatRequest) -> ChatResponse:
    """Run a prompt-guided turn using this installation's selected agent setup."""

    settings = load_settings()
    system_prompt = settings.prompt_overrides.get(request.mode)

    if system_prompt is None:
        try:
            system_prompt = load_system_prompt(request.mode)
        except RuntimeError as exc:
            raise HTTPException(status_code=500, detail=str(exc)) from exc

    try:
        reply = await generate_reply(settings, system_prompt, request.messages)

    except ValueError as exc:
        # Missing provider credentials and invalid local model configuration
        # are actionable setup problems and can be shown directly to the user.
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    except ImportError as exc:
        raise HTTPException(
            status_code=503,
            detail="Pydantic AI dependencies are missing. Install backend requirements and restart the server.",
        ) from exc

    except (TimeoutError, httpx.TimeoutException) as exc:
        raise HTTPException(
            status_code=504,
            detail="The selected model took too long to respond. Check it is running and try again.",
        ) from exc

    except httpx.ConnectError as exc:
        selected_model = next(
            (
                model for model in settings.models
                if model.id == settings.selected_model_id
            ),
            None,
        )

        selected_provider = next(
            (
                provider for provider in settings.providers
                if selected_model and provider.id == selected_model.provider_id
            ),
            None,
        )

        provider_hint = selected_provider.name if selected_provider else "AI provider"

        raise HTTPException(
            status_code=503,
            detail=f"Cannot connect to {provider_hint}. Check the provider settings and try again.",
        ) from exc

    except Exception as exc:
        # Avoid returning provider internals (which can include request data or
        # credential details) to the browser. Keep diagnostics in the local log.
        logger.exception(
            "Pydantic AI request failed for selected model %s",
            settings.selected_model_id,
        )
        raise HTTPException(
            status_code=502,
            detail="The agent could not complete this request. Check the backend terminal for details.",
        ) from exc

    if not reply.strip():
        raise HTTPException(
            status_code=502,
            detail="The selected model returned an empty reply.",
        )

    return ChatResponse(
        chat_id=request.chat_id or str(uuid4()),
        mode=request.mode,
        reply=reply,
    )


# Register static hosting after API routes so requests for API paths are
# resolved first, and the chat UI and API stay on one local origin.
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
