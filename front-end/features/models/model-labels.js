/**
 * File: model-labels.js
 *
 * Purpose:
 * Handles the display of the currently selected AI model
 * in the main application.
 *
 * Responsibilities:
 * - Identify the currently selected model.
 * - Provide model information for display in the interface.
 *
 * Model configuration and selection are managed by the
 * Settings feature. This module only displays that information.
 */

/**
 * Retrieves the currently selected model from application settings.
 *
 * Uses the selected model ID to find its corresponding model
 * configuration.
 *
 * @param {Object} settings - Application settings returned by the backend.
 * @returns {Object|null} The selected model, or null if none is found.
 */
export function getSelectedModel(settings) {
  if (
    !settings ||
    !settings.selected_model_id ||
    !Array.isArray(settings.models)
  ) {
    return null;
  }

  return settings.models.find(
    model => model.id === settings.selected_model_id
  ) || null;
}

/**
 * Updates the model label displayed in the main application.
 *
 * Displays the configured name of the selected model.
 * Shows a fallback message when no model is selected.
 *
 * @param {Object|null} model - The selected model configuration.
 * @param {HTMLElement} modelLabel - The DOM element displaying the model name.
 * @returns {void}
 */
export function updateModelLabel(model, modelLabel) {
  modelLabel.textContent = model
    ? model.name
    : 'No model selected';
}