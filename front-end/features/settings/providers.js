
/**
 * Provider management UI.
 *
 * Responsibilities:
 * - Render configured providers.
 * - Display API key configuration status.
 * - Provide provider toggle, edit, and delete controls.
 *
 * Provider data and actions are supplied by agent_settings.js.
 */

import { createSettingsToggle } from './settings-ui.js';
import { requestJson } from './settings-api.js';
import { showStatus } from './settings-state.js';

/**
 * Renders the configured providers.
 *
 * @param {Object} options - Provider rendering dependencies.
 * @param {HTMLElement} options.providerList - Provider list container.
 * @param {Object} options.settingsState - Shared settings state.
 * @param {Function} options.onToggle - Provider status callback.
 * @param {Function} options.onEdit - Provider edit callback.
 * @param {Function} options.onDelete - Provider delete callback.
 */
export function renderProviders({
  providerList,
  settingsState,
  onToggle,
  onEdit,
  onDelete,
}) {
  providerList.replaceChildren();

  settingsState.draft.providers.forEach(provider => {
    const item = document.createElement('div');
    item.className = 'settings-list-item';

    const name = document.createElement('strong');
    name.textContent = provider.name;

    const type = document.createElement('span');
    type.textContent = provider.provider_type;

    const keyStatus = document.createElement('span');
    const isConfigured =
      settingsState.data.provider_api_keys_configured?.[provider.id] || false;

    keyStatus.textContent = provider.api_key_required
      ? (isConfigured ? 'API key configured' : 'API key required')
      : 'No API key required';

    const toggle = createSettingsToggle(
      `Enable ${provider.name}`,
      provider.enabled,
      (enabled, input, text) =>
        onToggle(provider.id, enabled, input, text)
    );

    const actions = document.createElement('div');
    actions.className = 'settings-item-actions';

    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'secondary-button';
    editButton.textContent = 'Edit';

    editButton.addEventListener('click', () => {
      onEdit(provider.id);
    });

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'secondary-button';
    deleteButton.textContent = 'Delete';

    deleteButton.addEventListener('click', () => {
      onDelete(provider.id);
    });

    actions.append(editButton, deleteButton);

    item.append(name, type, keyStatus, toggle, actions);

    if (provider.api_key_required) {
      const keyInput = document.createElement('input');
      keyInput.type = 'password';
      keyInput.placeholder = 'Enter API key';
      keyInput.autocomplete = 'new-password';
      keyInput.dataset.providerId = provider.id;
      keyInput.setAttribute('aria-label', `API key for ${provider.name}`);

      item.append(keyInput);

      const forgetLabel = document.createElement('label');
      const forgetCheckbox = document.createElement('input');

      forgetCheckbox.type = 'checkbox';
      forgetCheckbox.dataset.forgetProviderId = provider.id;

      forgetLabel.append(
        forgetCheckbox,
        document.createTextNode(' Forget saved API key')
      );

      item.append(forgetLabel);
    }

    providerList.append(item);
  });
}


/**
 * Updates a provider's enabled status.
 *
 * @param {Object} options - Dependencies required for the update.
 * @param {string} options.providerId - Provider identifier.
 * @param {boolean} options.enabled - New enabled status.
 * @param {HTMLInputElement} options.input - Toggle input element.
 * @param {HTMLElement} options.text - Toggle status text element.
 * @param {Object} options.settingsState - Shared settings state.
 * @param {Function} options.renderProviders - Provider rendering callback.
 * @param {Function} options.renderModels - Model rendering callback.
 */
export async function updateProviderEnabled({
  providerId,
  enabled,
  input,
  text,
  settingsState,
  renderProviders,
  renderModels,
}) {
  input.disabled = true;
  showStatus('Updating provider...');

  try {
    const result = await requestJson(
      `/api/providers/${encodeURIComponent(providerId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ enabled }),
      }
    );

    const index = settingsState.draft.providers.findIndex(
      provider => provider.id === providerId
    );

    if (index !== -1) {
      settingsState.draft.providers[index] = result.provider;
    }

    settingsState.draft.selected_model_id = result.selected_model_id;
    settingsState.data.settings.providers = [...settingsState.draft.providers];
    settingsState.data.settings.selected_model_id = result.selected_model_id;

    renderProviders();
    renderModels();

    showStatus('Provider status saved successfully.');

  } catch (error) {
    input.checked = !enabled;
    text.textContent = !enabled ? 'Enabled' : 'Disabled';

    showStatus(error.message || 'Could not update provider.', true);

  } finally {
    input.disabled = false;
  }
}


/**
 * Adds a new provider or updates an existing provider.
 *
 * @param {Object} options - Dependencies required for saving.
 * @param {Object} options.elements - Provider modal elements.
 * @param {Object} options.settingsState - Shared settings state.
 * @param {string|null} options.editingProviderId - Provider being edited.
 * @param {Function} options.setEditingProviderId - Updates editing state.
 * @param {Function} options.renderProviders - Refreshes provider list.
 * @param {Function} options.renderModels - Refreshes model list.
 * @param {Function} options.closeProviderModal - Closes provider modal.
 */
export async function saveProvider({
  elements,
  settingsState,
  editingProviderId,
  setEditingProviderId,
  renderProviders,
  renderModels,
  closeProviderModal,
}) {
  const {
    newProviderNameInput,
    newProviderTypeSelect,
    newProviderBaseUrlInput,
    saveProviderButton,
  } = elements;

  const name = newProviderNameInput.value.trim();
  const providerType = newProviderTypeSelect.value;
  const baseUrl = newProviderBaseUrlInput.value.trim();

  if (!name) {
    showStatus('Enter a provider name.', true);
    return;
  }

  const apiKeyEnvironment = {
    openai: 'OPENAI_API_KEY',
    anthropic: 'ANTHROPIC_API_KEY',
    google: 'GEMINI_API_KEY',
    openrouter: 'OPENROUTER_API_KEY',
  };

  const isEditing = Boolean(editingProviderId);

  const existingProvider = isEditing
    ? settingsState.draft.providers.find(
        provider => provider.id === editingProviderId
      )
    : null;

  if (isEditing && !existingProvider) {
    showStatus('Provider not found.', true);
    return;
  }

  const provider = {
    id: isEditing ? editingProviderId : crypto.randomUUID(),
    name,
    provider_type: providerType,
    base_url: baseUrl || null,
    api_key_required: providerType !== 'ollama',
    api_key_env: apiKeyEnvironment[providerType] || null,
    enabled: isEditing ? existingProvider.enabled : true,
  };

  saveProviderButton.disabled = true;
  showStatus(isEditing ? 'Updating provider...' : 'Adding provider...');

  try {
    const result = await requestJson(
      isEditing
        ? `/api/providers/${encodeURIComponent(editingProviderId)}`
        : '/api/providers',
      {
        method: isEditing ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(provider),
      }
    );

    const index = settingsState.draft.providers.findIndex(
      item => item.id === result.provider.id
    );

    if (index !== -1) {
      settingsState.draft.providers[index] = result.provider;
    } else {
      settingsState.draft.providers.push(result.provider);
    }

    settingsState.data.settings.providers = [...settingsState.draft.providers];

    renderProviders();
    renderModels();

    closeProviderModal();

    setEditingProviderId(null);

    newProviderNameInput.value = '';
    newProviderBaseUrlInput.value = '';

    showStatus(
      isEditing
        ? 'Provider updated successfully.'
        : 'Provider added and saved successfully.'
    );

  } catch (error) {
    showStatus(
      error.message || 'Could not save provider.',
      true
    );

  } finally {
    saveProviderButton.disabled = false;
  }
}


/**
 * Deletes a provider after checking for associated models.
 *
 * @param {Object} options - Dependencies required for deletion.
 * @param {string} options.providerId - Provider identifier.
 * @param {Object} options.settingsState - Shared settings state.
 * @param {Function} options.renderProviders - Refreshes provider list.
 * @param {Function} options.renderModels - Refreshes model list.
 */
export async function deleteProvider({
  providerId,
  settingsState,
  renderProviders,
  renderModels,
}) {
  const provider = settingsState.draft.providers.find(
    item => item.id === providerId
  );

  if (!provider) {
    showStatus('Provider not found.', true);
    return;
  }

  const associatedModels = settingsState.draft.models.filter(
    model => model.provider_id === providerId
  );

  if (associatedModels.length > 0) {
    showStatus(
      `Cannot delete ${provider.name}. Delete its ${associatedModels.length} associated model(s) first.`,
      true
    );
    return;
  }

  const confirmed = window.confirm(
    `Are you sure you want to delete "${provider.name}"?\n\nThis action cannot be undone.`
  );

  if (!confirmed) return;

  showStatus('Deleting provider...');

  try {
    await requestJson(
      `/api/providers/${encodeURIComponent(providerId)}`,
      { method: 'DELETE' }
    );

    settingsState.draft.providers = settingsState.draft.providers.filter(
      item => item.id !== providerId
    );

    settingsState.data.settings.providers = [...settingsState.draft.providers];

    if (settingsState.data.provider_api_keys_configured) {
      delete settingsState.data.provider_api_keys_configured[providerId];
    }

    renderProviders();
    renderModels();

    showStatus('Provider deleted successfully.');

  } catch (error) {
    showStatus(error.message || 'Could not delete provider.', true);
  }
}

/**
 * Opens the provider modal for adding a new provider.
 */
export function openProviderModal({
  providerModal,
  providerModalTitle,
  saveProviderButton,
  newProviderNameInput,
  newProviderTypeSelect,
  newProviderBaseUrlInput,
  setEditingProviderId,
}) {
  setEditingProviderId(null);

  providerModalTitle.textContent = 'Add provider';
  saveProviderButton.textContent = 'Add provider';

  newProviderNameInput.value = '';
  newProviderTypeSelect.value = 'ollama';
  newProviderBaseUrlInput.value = '';

  providerModal.hidden = false;
  newProviderNameInput.focus();
}

/**
 * Opens the provider modal with the selected provider's details.
 */
export function openEditProviderModal({
  providerId,
  settingsState,
  providerModal,
  providerModalTitle,
  saveProviderButton,
  newProviderNameInput,
  newProviderTypeSelect,
  newProviderBaseUrlInput,
  setEditingProviderId,
  showStatus,
}) {
  const provider = settingsState.draft.providers.find(
    item => item.id === providerId
  );

  if (!provider) {
    showStatus('Provider not found.', true);
    return;
  }

  setEditingProviderId(providerId);

  providerModalTitle.textContent = 'Edit provider';
  saveProviderButton.textContent = 'Save changes';

  newProviderNameInput.value = provider.name;
  newProviderTypeSelect.value = provider.provider_type;
  newProviderBaseUrlInput.value = provider.base_url || '';

  providerModal.hidden = false;
  newProviderNameInput.focus();
}

/**
 * Closes the provider modal.
 */
export function closeProviderModal({ providerModal }) {
  providerModal.hidden = true;
}