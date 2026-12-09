/**
 * Shared state-related UI utilities for the settings page.
 *
 * Responsibilities:
 * - Display settings status messages.
 * - Apply error styling when an operation fails.
 *
 * Used by:
 * - agent_settings.js
 * - providers.js
 * - models.js
 */

const settingsSaveStatus = document.querySelector('#settingsSaveStatus');
// Shared settings data used across settings modules.
export const settingsState = {
  data: null,
  draft: null,
};

export function showStatus(message, isError = false) {
  settingsSaveStatus.textContent = message;
  settingsSaveStatus.classList.toggle('error', isError);
}