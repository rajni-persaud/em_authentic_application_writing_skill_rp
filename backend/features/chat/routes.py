"""
File: routes.py

Purpose:
Defines the HTTP endpoint for chat interactions.

Responsibilities:
- Receive chat requests.
- Delegate reply generation to the chat service.
- Handle HTTP errors and status codes.
- Return structured chat responses.

Dependencies:
- service.py: Coordinates chat reply generation.
- core/schemas.py: Provides chat request and response models.
"""

import logging
from uuid import uuid4

import httpx
from fastapi import APIRouter, HTTPException

from backend.core.schemas import ChatRequest, ChatResponse
from backend.core.settings_store import load_settings
from backend.features.chat.service import generate_chat_reply


logger = logging.getLogger(__name__)

router = APIRouter()


@router.post("/api/chat", response_model=ChatResponse)
async def create_chat_turn(request: ChatRequest) -> ChatResponse:
    """
    Handle a chat turn and return the generated assistant reply.

    Delegates reply generation to the chat service and translates
    runtime errors into appropriate HTTP responses.

    Args:
        request (ChatRequest): Validated chat request from the frontend.

    Returns:
        ChatResponse: Chat ID, writing mode, and generated reply.
    """

    settings = load_settings()
    
    try:
        reply = await generate_chat_reply(request)

    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    except ValueError as exc:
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


