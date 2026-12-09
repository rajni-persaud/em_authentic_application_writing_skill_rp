/**
 * Shared API utilities for the settings page.
 *
 * Responsibilities:
 * - Send HTTP requests to the settings API.
 * - Parse JSON responses.
 * - Convert unsuccessful responses into readable errors.
 *
 * Used by:
 * - agent_settings.js
 * - providers.js
 * - models.js
 */

export async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.detail || `Request failed (${response.status}).`
    );
  }

  return data;
}