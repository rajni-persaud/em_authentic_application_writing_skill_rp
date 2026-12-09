
/**
 * Shared UI utilities for the settings page.
 *
 * Responsibilities:
 * - Create reusable toggle controls.
 *
 * Used by:
 * - agent_settings.js
 * - providers.js
 * - models.js
 */

/**
 * Creates a toggle control with an enabled/disabled label.
 *
 * @param {string} labelText - Accessible label for the toggle.
 * @param {boolean} checked - Initial toggle state.
 * @param {Function} onChange - Callback triggered when the toggle changes.
 * @returns {HTMLLabelElement} The completed toggle control.
 */
export function createSettingsToggle(labelText, checked, onChange) {
  const label = document.createElement('label');
  label.className = 'settings-toggle';

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = checked;
  input.setAttribute('role', 'switch');
  input.setAttribute('aria-label', labelText);

  const track = document.createElement('span');
  track.className = 'settings-toggle-track';

  const text = document.createElement('span');
  text.textContent = checked ? 'Enabled' : 'Disabled';

  input.addEventListener('change', async () => {
    text.textContent = input.checked ? 'Enabled' : 'Disabled';
    await onChange(input.checked, input, text);
  });

  label.append(input, track, text);

  return label;
}
