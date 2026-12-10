
/**
 * Model management UI.
 *
 * Responsibilities:
 * - Render configured models.
 * - Display associated provider information.
 * - Provide model toggle, edit, and delete controls.
 * - Populate the active model selection list.
 *
 * Model data and actions are supplied by agent_settings.js.
 */

import { createSettingsToggle } from './settings-ui.js';

/**
 * Renders configured models and available active model options.
 *
 * @param {Object} options - Model rendering dependencies.
 * @param {HTMLElement} options.modelList - Model list container.
 * @param {HTMLSelectElement} options.selectedModelSelect - Active model selector.
 * @param {Object} options.settingsState - Shared settings state.
 * @param {Function} options.onToggle - Model status callback.
 * @param {Function} options.onEdit - Model edit callback.
 * @param {Function} options.onDelete - Model delete callback.
 */
export function renderModels({
  modelList,
  selectedModelSelect,
  settingsState,
  onToggle,
  onEdit,
  onDelete,
}) {
  modelList.replaceChildren();
  selectedModelSelect.replaceChildren();

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Select a model';
  selectedModelSelect.append(placeholder);

  settingsState.draft.models.forEach(model => {
    const provider = settingsState.draft.providers.find(
      item => item.id === model.provider_id
    );

    const item = document.createElement('div');
    item.className = 'settings-list-item';

    const name = document.createElement('strong');
    name.textContent = model.name;

    const providerName = document.createElement('span');
    providerName.textContent = provider
      ? provider.name
      : 'Unknown provider';

    const toggle = createSettingsToggle(
      `Enable ${model.name}`,
      model.enabled,
      (enabled, input, text) =>
        onToggle(model.id, enabled, input, text)
    );

    const actions = document.createElement('div');
    actions.className = 'settings-item-actions';

    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'secondary-button';
    editButton.textContent = 'Edit';

    editButton.addEventListener('click', () => {
      onEdit(model.id);
    });

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'secondary-button';
    deleteButton.textContent = 'Delete';

    deleteButton.addEventListener('click', () => {
      onDelete(model.id);
    });

    actions.append(editButton, deleteButton);

    item.append(name, providerName, toggle, actions);
    modelList.append(item);

    if (model.enabled && provider?.enabled) {
      const option = document.createElement('option');
      option.value = model.id;
      option.textContent = `${model.name} (${provider.name})`;
      selectedModelSelect.append(option);
    }
  });

  selectedModelSelect.value = settingsState.draft.selected_model_id || '';
}

/**
 * Populates the model provider dropdown with enabled providers.
 *
 * @param {HTMLSelectElement} providerSelect - Provider dropdown.
 * @param {Object} settingsState - Shared settings state.
 */
export function renderModelProviderOptions({
  providerSelect,
  settingsState,
}) {
  providerSelect.replaceChildren();

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Select a provider';

  providerSelect.append(placeholder);

  settingsState.draft.providers
    .filter(provider => provider.enabled)
    .forEach(provider => {
      const option = document.createElement('option');
      option.value = provider.id;
      option.textContent = `${provider.name} (${provider.provider_type})`;

      providerSelect.append(option);
    });
}