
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


/**
 * Opens the modal for registering a new model.
 *
 * @param {Object} options - Modal elements and state dependencies.
 */
export function openModelModal({
  modelModal,
  modelModalTitle,
  saveModelButton,
  profileNameInput,
  providerSelect,
  modelNameInput,
  enabledInput,
  settingsState,
  setEditingModelId,
}) {
  setEditingModelId(null);

  renderModelProviderOptions({
    providerSelect,
    settingsState,
  });

  modelModalTitle.textContent = 'Add model';
  saveModelButton.textContent = 'Add model';

  profileNameInput.value = '';
  providerSelect.value = '';
  modelNameInput.value = '';
  enabledInput.checked = true;

  modelModal.hidden = false;
  profileNameInput.focus();
}

/**
 * Opens the modal with an existing model's configuration.
 *
 * @param {Object} options - Modal elements and state dependencies.
 */
export function openEditModelModal({
  modelId,
  settingsState,
  modelModal,
  modelModalTitle,
  saveModelButton,
  profileNameInput,
  providerSelect,
  modelNameInput,
  enabledInput,
  setEditingModelId,
  showStatus,
}) {
  const model = settingsState.draft.models.find(
    item => item.id === modelId
  );

  if (!model) {
    showStatus('Model not found.', true);
    return;
  }

  setEditingModelId(modelId);

  renderModelProviderOptions({
    providerSelect,
    settingsState,
  });

  modelModalTitle.textContent = 'Edit model';
  saveModelButton.textContent = 'Save changes';

  profileNameInput.value = model.name;
  providerSelect.value = model.provider_id;
  modelNameInput.value = model.model_name;
  enabledInput.checked = model.enabled;

  if (providerSelect.value !== model.provider_id) {
    showStatus(
      'This model belongs to a disabled provider. Select an enabled provider to edit it.',
      true
    );
  }

  modelModal.hidden = false;
  profileNameInput.focus();
}

/**
 * Closes the model modal and clears its editing state.
 *
 * @param {Object} options - Modal and state dependencies.
 */
export function closeModelModal({
  modelModal,
  setEditingModelId,
}) {
  modelModal.hidden = true;
  setEditingModelId(null);
}
