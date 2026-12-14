"""Build and run the provider/model-configured writing coach agent."""

import asyncio

from backend.core.schemas import ChatMessage
from backend.core.settings_store import LocalSettings, get_provider_api_key


OPENING_USER_PROMPT = "Begin the conversation now. Follow your instructions and ask the next necessary question."


def _build_model(settings: LocalSettings):
    """Build a Pydantic AI model using the selected model and its provider."""

    model_config = next(
        (
            model for model in settings.models
            if model.id == settings.selected_model_id
        ),
        None,
    )

    if model_config is None:
        raise ValueError("No valid model is selected. Please select a model in Settings.")

    if not model_config.enabled:
        raise ValueError(f"The selected model '{model_config.name}' is disabled.")

    provider_config = next(
        (
            provider for provider in settings.providers
            if provider.id == model_config.provider_id
        ),
        None,
    )

    if provider_config is None:
        raise ValueError("The selected model's provider could not be found.")

    if not provider_config.enabled:
        raise ValueError(f"The provider '{provider_config.name}' is disabled.")

    provider_type = provider_config.provider_type.lower()
    model_name = model_config.model_name
    base_url = provider_config.base_url

    api_key = None

    if provider_config.api_key_required:
        api_key = get_provider_api_key(
            provider_config.id,
            provider_config.api_key_env,
        )

        if not api_key:
            raise ValueError(
                f"No API key configured for {provider_config.name}. "
                f"Enter the API key in Providers & Models or set the "
                f"{provider_config.api_key_env or 'required API key'} environment variable."
            )

    if provider_type == "ollama":
        from pydantic_ai.models.ollama import OllamaModel
        from pydantic_ai.providers.ollama import OllamaProvider

        return OllamaModel(
            model_name,
            provider=OllamaProvider(
                base_url=base_url or "http://localhost:11434/v1",
            ),
        )

    if provider_type == "openai":
        from pydantic_ai.models.openai import OpenAIChatModel
        from pydantic_ai.providers.openai import OpenAIProvider

        return OpenAIChatModel(
            model_name,
            provider=OpenAIProvider(
                api_key=api_key,
                base_url=base_url,
            ),
        )

    if provider_type == "anthropic":
        from pydantic_ai.models.anthropic import AnthropicModel
        from pydantic_ai.providers.anthropic import AnthropicProvider

        return AnthropicModel(
            model_name,
            provider=AnthropicProvider(
                api_key=api_key,
                base_url=base_url,
            ),
        )

    if provider_type == "google":
        from pydantic_ai.models.google import GoogleModel
        from pydantic_ai.providers.google import GoogleProvider

        return GoogleModel(
            model_name,
            provider=GoogleProvider(
                api_key=api_key,
                base_url=base_url,
            ),
        )

    if provider_type == "openrouter":
        from pydantic_ai.models.openrouter import OpenRouterModel
        from pydantic_ai.providers.openrouter import OpenRouterProvider

        return OpenRouterModel(
            model_name,
            provider=OpenRouterProvider(
                api_key=api_key,
                base_url=base_url,
            ),
        )

    raise ValueError(f"Unsupported provider type: {provider_type}")



def _build_agent(settings: LocalSettings, system_prompt: str) -> "Agent":
    """Construct a plain Pydantic AI agent using only model and instructions."""

    from pydantic_ai import Agent

    return Agent(
        _build_model(settings),
        instructions=system_prompt,
    )


def _history_for_agent(messages: list[ChatMessage]):
    """Convert browser role/content history into Pydantic AI messages."""

    from pydantic_ai.messages import ModelRequest, ModelResponse, TextPart, UserPromptPart

    history: list[ModelRequest | ModelResponse] = []
    for message in messages:
        if message.role == "user":
            history.append(ModelRequest(parts=[UserPromptPart(content=message.content)]))
        else:
            history.append(ModelResponse(parts=[TextPart(content=message.content)]))
    return history


async def generate_reply(
    settings: LocalSettings,
    system_prompt: str,
    messages: list[ChatMessage],
) -> str:
    """Run one prompt-guided turn while preserving the existing chat contract."""

    from pydantic_ai.messages import ModelRequest, ModelResponse, TextPart, UserPromptPart

    agent = _build_agent(settings, system_prompt)
    if messages:
        previous_messages = messages[:-1]
        current_user_prompt = messages[-1].content
        if previous_messages and previous_messages[0].role == "assistant":
            history = [
                ModelRequest(parts=[UserPromptPart(content=OPENING_USER_PROMPT)]),
                ModelResponse(parts=[TextPart(content=previous_messages[0].content)]),
                *_history_for_agent(previous_messages[1:]),
            ]
        else:
            history = _history_for_agent(previous_messages)
    else:
        current_user_prompt = OPENING_USER_PROMPT
        history = []

    result = await asyncio.wait_for(
        agent.run(current_user_prompt, message_history=history),
        timeout=180,
    )
    return result.output
