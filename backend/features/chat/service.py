"""
File: service.py

Purpose:
Coordinates chat reply generation.

Responsibilities:
- Load the current application settings.
- Retrieve the appropriate writing coach instructions.
- Apply custom prompt overrides when available.
- Delegate reply generation to the agent runtime.

Dependencies:
- core/settings_store.py: Provides application settings.
- features/writing_coaches/prompt_registry.py: Loads default
  writing coach prompts.
- core/agent_runtime.py: Builds the AI agent and generates replies.
"""

from backend.core.agent_runtime import generate_reply
from backend.core.schemas import ChatRequest
from backend.core.settings_store import load_settings
from backend.features.writing_coaches.prompt_registry import load_system_prompt


async def generate_chat_reply(request: ChatRequest) -> str:
    """
    Generate a reply for the current chat turn.

    Loads application settings, selects the appropriate writing
    coach instructions, and delegates reply generation to the
    agent runtime.

    Args:
        request: Validated chat request containing the writing
            mode, conversation messages, and optional chat ID.

    Returns:
        str: The generated assistant reply.
    """

    settings = load_settings()

    system_prompt = settings.prompt_overrides.get(request.mode)

    if system_prompt is None:
        system_prompt = load_system_prompt(request.mode)

    return await generate_reply(
        settings,
        system_prompt,
        request.messages,
    )

