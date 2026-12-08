/**
 * Shared API functions used to communicate with the backend.
 */

/**
 * Retrieves the application's settings from the backend.
 *
 * @returns {Promise<Object>} The settings data returned by the API.
 * @throws {Error} If the request fails.
 */
export async function fetchSettingsData() {
  const response = await fetch('/api/settings');
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.detail || `Settings request failed (${response.status}).`
    );
  }

  return data;
}