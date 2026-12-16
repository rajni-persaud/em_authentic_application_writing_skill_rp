"""FastAPI application for the locally configurable writing coach.

Responsibilities:
- Create and configure the FastAPI application.
- Register feature-specific API routers.
- Serve the frontend HTML, CSS, and JavaScript files.
- Provide application-level health and settings-page endpoints.

Feature-specific request handling and business logic are delegated
to their respective modules.
"""

from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.features.settings.routes import router as settings_router
from backend.features.providers.routes import router as providers_router
from backend.features.models.routes import router as models_router
from backend.features.chat.routes import router as chat_router


FRONTEND_DIR = Path(__file__).resolve().parent.parent / "front-end"

app = FastAPI(
    title="Local Writing Coach",
    description="A local writing coach using Pydantic AI with Ollama or OpenAI.",
    version="0.2.0",
)

app.include_router(settings_router)
app.include_router(providers_router)
app.include_router(models_router)
app.include_router(chat_router)

@app.get("/health")
async def health_check() -> dict[str, str]:
    """Report that FastAPI is running; provider availability is checked on use."""

    return {"status": "ok"}


@app.get("/agent_settings", include_in_schema=False)
async def agent_settings_page() -> FileResponse:
    """Serve the dedicated settings page from the front-end directory."""

    return FileResponse(FRONTEND_DIR / "agent_settings.html")


# Register static hosting after API routes so requests for API paths are
# resolved first, and the chat UI and API stay on one local origin.
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
