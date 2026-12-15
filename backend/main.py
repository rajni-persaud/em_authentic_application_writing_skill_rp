"""FastAPI application for the locally configurable writing coach.

The API validates browser requests, loads the selected writing prompt and
single-machine configuration, then delegates generation to a Pydantic AI
agent. FastAPI also serves the HTML/CSS/JavaScript app from the same origin.
"""

import logging
from pathlib import Path
from uuid import uuid4

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.core.agent_runtime import generate_reply
from backend.features.writing_coaches.prompt_registry import load_system_prompt
from backend.core.schemas import ChatRequest, ChatResponse
from backend.core.settings_store import (
    load_settings,
    save_settings,
)

from backend.features.settings.routes import router as settings_router
from backend.features.providers.routes import router as providers_router
from backend.features.models.routes import router as models_router

logger = logging.getLogger(__name__)
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "front-end"

app = FastAPI(
    title="Local Writing Coach",
    description="A local writing coach using Pydantic AI with Ollama or OpenAI.",
    version="0.2.0",
)

app.include_router(settings_router)
app.include_router(providers_router)
app.include_router(models_router)

@app.get("/health")
async def health_check() -> dict[str, str]:
    """Report that FastAPI is running; provider availability is checked on use."""

    return {"status": "ok"}


@app.get("/agent_settings", include_in_schema=False)
async def agent_settings_page() -> FileResponse:
    """Serve the dedicated settings page from the front-end directory."""

    return FileResponse(FRONTEND_DIR / "agent_settings.html")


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
