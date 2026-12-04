// Settings page for provider, model, and writing-prompt configuration.
// OpenAI credentials are sent to the backend once and are never stored in this page.
const settingsForm = document.querySelector('#settingsForm');
const promptModeSelect = document.querySelector('#promptMode');
const useCustomPromptInput = document.querySelector('#useCustomPrompt');
const promptEditor = document.querySelector('#promptEditor');
const settingsSaveStatus = document.querySelector('#settingsSaveStatus');
const providerList = document.querySelector('#providerList');
const modelList = document.querySelector('#modelList');
const addProviderButton = document.querySelector('#addProviderButton');
const addModelButton = document.querySelector('#addModelButton');
const selectedModelSelect = document.querySelector('#selectedModel');
// Provider registration modal elements.
const providerModal = document.querySelector('#providerModal');
const closeProviderModalButton = document.querySelector('#closeProviderModal');

const newProviderNameInput = document.querySelector('#newProviderName');
const newProviderTypeSelect = document.querySelector('#newProviderType');
const newProviderBaseUrlInput = document.querySelector('#newProviderBaseUrl');
const saveProviderButton = document.querySelector('#saveProviderButton');
const cancelProviderButton = document.querySelector('#cancelProviderButton');
// Model registration modal elements.
const modelModal = document.querySelector('#modelModal');
const newModelProfileNameInput = document.querySelector('#newModelProfileName');
const newModelProviderSelect = document.querySelector('#newModelProvider');
const newModelNameInput = document.querySelector('#newModelName');
const newModelEnabledInput = document.querySelector('#newModelEnabled');
const saveModelButton = document.querySelector('#saveModelButton');
const cancelModelModalButton = document.querySelector('#cancelModelModal');
const closeModelModalButton = document.querySelector('#closeModelModal');

let settingsData = null;
let settingsDraft = null;

let editingProviderId = null;
const providerModalTitle = document.querySelector('#providerModalTitle');

let editingModelId = null;
const modelModalTitle = document.querySelector('#modelModalTitle');

const PROMPT_MODE_STORAGE_KEY = 'writingCoachSelectedPromptMode';

function showStatus(message, isError = false) {
  settingsSaveStatus.textContent = message;
  settingsSaveStatus.classList.toggle('error', isError);
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || `Request failed (${response.status}).`);
  return data;
}


function createSettingsToggle(labelText, checked, onChange) {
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


async function updateProviderEnabled(providerId, enabled, input, text) {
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

    const index = settingsDraft.providers.findIndex(
      provider => provider.id === providerId
    );

    if (index !== -1) {
      settingsDraft.providers[index] = result.provider;
    }

    settingsDraft.selected_model_id = result.selected_model_id;
    settingsData.settings.providers = [...settingsDraft.providers];
    settingsData.settings.selected_model_id = result.selected_model_id;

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


async function updateModelEnabled(modelId, enabled, input, text) {
  input.disabled = true;
  showStatus('Updating model...');

  try {
    const result = await requestJson(
      `/api/models/${encodeURIComponent(modelId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ enabled }),
      }
    );

    const index = settingsDraft.models.findIndex(
      model => model.id === modelId
    );

    if (index !== -1) {
      settingsDraft.models[index] = result.model;
    }

    settingsDraft.selected_model_id = result.selected_model_id;
    settingsData.settings.models = [...settingsDraft.models];
    settingsData.settings.selected_model_id = result.selected_model_id;

    renderModels();

    showStatus('Model status saved successfully.');

  } catch (error) {
    input.checked = !enabled;
    text.textContent = !enabled ? 'Enabled' : 'Disabled';

    showStatus(error.message || 'Could not update model.', true);

  } finally {
    input.disabled = false;
  }
}



function renderProviders() {
  providerList.replaceChildren();

  settingsDraft.providers.forEach(provider => {
    const item = document.createElement('div');
    item.className = 'settings-list-item';

    const name = document.createElement('strong');
    name.textContent = provider.name;

    const type = document.createElement('span');
    type.textContent = provider.provider_type;

    const keyStatus = document.createElement('span');
    const isConfigured =
      settingsData.provider_api_keys_configured?.[provider.id] || false;

    keyStatus.textContent = provider.api_key_required
      ? (isConfigured ? 'API key configured' : 'API key required')
      : 'No API key required';

    const toggle = createSettingsToggle(
      `Enable ${provider.name}`,
      provider.enabled,
      (enabled, input, text) =>
        updateProviderEnabled(provider.id, enabled, input, text)
    );

    const actions = document.createElement('div');
    actions.className = 'settings-item-actions';

    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'secondary-button';
    editButton.textContent = 'Edit';

    editButton.addEventListener('click', () => {
      openEditProviderModal(provider.id);
    });

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'secondary-button';
    deleteButton.textContent = 'Delete';

    deleteButton.addEventListener('click', () => {
      deleteProvider(provider.id);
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


function renderModelProviderOptions() {
  newModelProviderSelect.replaceChildren();

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Select a provider';

  newModelProviderSelect.append(placeholder);

  settingsDraft.providers
    .filter(provider => provider.enabled)
    .forEach(provider => {
      const option = document.createElement('option');
      option.value = provider.id;
      option.textContent = `${provider.name} (${provider.provider_type})`;

      newModelProviderSelect.append(option);
    });
}

function openModelModal() {
  editingModelId = null;

  renderModelProviderOptions();

  modelModalTitle.textContent = 'Add model';
  saveModelButton.textContent = 'Add model';

  newModelProfileNameInput.value = '';
  newModelProviderSelect.value = '';
  newModelNameInput.value = '';
  newModelEnabledInput.checked = true;

  modelModal.hidden = false;
  newModelProfileNameInput.focus();
}

function openEditModelModal(modelId) {
  const model = settingsDraft.models.find(
    item => item.id === modelId
  );

  if (!model) {
    showStatus('Model not found.', true);
    return;
  }

  editingModelId = modelId;

  renderModelProviderOptions();

  modelModalTitle.textContent = 'Edit model';
  saveModelButton.textContent = 'Save changes';

  newModelProfileNameInput.value = model.name;
  newModelProviderSelect.value = model.provider_id;
  newModelNameInput.value = model.model_name;
  newModelEnabledInput.checked = model.enabled;

  if (newModelProviderSelect.value !== model.provider_id) {
    showStatus(
      'This model belongs to a disabled provider. Select an enabled provider to edit it.',
      true
    );
  }

  modelModal.hidden = false;
  newModelProfileNameInput.focus();
}

function closeModelModal() {
  modelModal.hidden = true;
  editingModelId = null;
}

function renderModels() {
  modelList.replaceChildren();
  selectedModelSelect.replaceChildren();

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Select a model';
  selectedModelSelect.append(placeholder);

  settingsDraft.models.forEach(model => {
    const provider = settingsDraft.providers.find(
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
        updateModelEnabled(model.id, enabled, input, text)
    );

    const actions = document.createElement('div');
    actions.className = 'settings-item-actions';

    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'secondary-button';
    editButton.textContent = 'Edit';

    editButton.addEventListener('click', () => {
      openEditModelModal(model.id);
    });

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'secondary-button';
    deleteButton.textContent = 'Delete';

    deleteButton.addEventListener('click', () => {
      deleteModel(model.id);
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

  selectedModelSelect.value = settingsDraft.selected_model_id || '';
}


async function addModel() {
  const profileName = newModelProfileNameInput.value.trim();
  const providerId = newModelProviderSelect.value;
  const modelName = newModelNameInput.value.trim();

  if (!providerId) {
    showStatus('Select an enabled provider for this model.', true);
    return;
  }

  if (!modelName) {
    showStatus('Enter a model name.', true);
    return;
  }

  const isEditing = Boolean(editingModelId);

  const existingModel = isEditing
    ? settingsDraft.models.find(
        model => model.id === editingModelId
      )
    : null;

  if (isEditing && !existingModel) {
    showStatus('Model not found.', true);
    return;
  }

  const model = {
    id: isEditing ? editingModelId : crypto.randomUUID(),
    name: profileName || modelName,
    model_name: modelName,
    provider_id: providerId,
    enabled: newModelEnabledInput.checked,
  };

  saveModelButton.disabled = true;

  showStatus(isEditing ? 'Updating model...' : 'Adding model...');

  try {
    const result = await requestJson(
      isEditing
        ? `/api/models/${encodeURIComponent(editingModelId)}`
        : '/api/models',
      {
        method: isEditing ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(model),
      }
    );

    const index = settingsDraft.models.findIndex(
      item => item.id === result.model.id
    );

    if (index !== -1) {
      settingsDraft.models[index] = result.model;
    } else {
      settingsDraft.models.push(result.model);
    }

    if (isEditing) {
      settingsDraft.selected_model_id = result.selected_model_id;
      settingsData.settings.selected_model_id = result.selected_model_id;
    }

    settingsData.settings.models = [...settingsDraft.models];

    renderModels();

    closeModelModal();
    editingModelId = null;

    showStatus(
      isEditing
        ? 'Model updated and saved successfully.'
        : 'Model added and saved successfully.'
    );

  } catch (error) {
    showStatus(
      error.message || 'Could not save model.',
      true
    );

  } finally {
    saveModelButton.disabled = false;
  }
}


async function deleteModel(modelId) {
  const model = settingsDraft.models.find(
    item => item.id === modelId
  );

  if (!model) {
    showStatus('Model not found.', true);
    return;
  }

  const confirmed = window.confirm(
    `Are you sure you want to delete "${model.name}"?\n\nThis action cannot be undone.`
  );

  if (!confirmed) return;

  showStatus('Deleting model...');

  try {
    const result = await requestJson(
      `/api/models/${encodeURIComponent(modelId)}`,
      { method: 'DELETE' }
    );

    settingsDraft.models = settingsDraft.models.filter(
      item => item.id !== modelId
    );

    settingsDraft.selected_model_id = result.selected_model_id;

    settingsData.settings.models = [...settingsDraft.models];
    settingsData.settings.selected_model_id = result.selected_model_id;

    renderModels();

    showStatus('Model deleted successfully.');

  } catch (error) {
    showStatus(
      error.message || 'Could not delete model.',
      true
    );
  }
}


function openProviderModal() {
  editingProviderId = null;

  providerModalTitle.textContent = 'Add provider';
  saveProviderButton.textContent = 'Add provider';

  newProviderNameInput.value = '';
  newProviderTypeSelect.value = 'ollama';
  newProviderBaseUrlInput.value = '';

  providerModal.hidden = false;
  newProviderNameInput.focus();
}

function openEditProviderModal(providerId) {
  const provider = settingsDraft.providers.find(
    item => item.id === providerId
  );

  if (!provider) {
    showStatus('Provider not found.', true);
    return;
  }

  editingProviderId = providerId;

  providerModalTitle.textContent = 'Edit provider';
  saveProviderButton.textContent = 'Save changes';

  newProviderNameInput.value = provider.name;
  newProviderTypeSelect.value = provider.provider_type;
  newProviderBaseUrlInput.value = provider.base_url || '';

  providerModal.hidden = false;
  newProviderNameInput.focus();
}

function closeProviderModal() {
  providerModal.hidden = true;
}

async function addProvider() {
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
    ? settingsDraft.providers.find(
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

    const index = settingsDraft.providers.findIndex(
      item => item.id === result.provider.id
    );

    if (index !== -1) {
      settingsDraft.providers[index] = result.provider;
    } else {
      settingsDraft.providers.push(result.provider);
    }

    settingsData.settings.providers = [...settingsDraft.providers];

    renderProviders();
    renderModels();

    closeProviderModal();

    editingProviderId = null;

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

async function deleteProvider(providerId) {
  const provider = settingsDraft.providers.find(
    item => item.id === providerId
  );

  if (!provider) {
    showStatus('Provider not found.', true);
    return;
  }

  const associatedModels = settingsDraft.models.filter(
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

    settingsDraft.providers = settingsDraft.providers.filter(
      item => item.id !== providerId
    );

    settingsData.settings.providers = [...settingsDraft.providers];

    if (settingsData.provider_api_keys_configured) {
      delete settingsData.provider_api_keys_configured[providerId];
    }

    renderProviders();
    renderModels();

    showStatus('Provider deleted successfully.');

  } catch (error) {
    showStatus(error.message || 'Could not delete provider.', true);
  }
}

function stashPromptEditor() {
  if (!settingsDraft) return;
  const mode = promptModeSelect.value;
  if (useCustomPromptInput.checked) {
    settingsDraft.prompt_overrides[mode] = promptEditor.value;
  } else {
    delete settingsDraft.prompt_overrides[mode];
  }
}

function showPromptEditor() {
  if (!settingsDraft || !settingsData) return;
  const mode = promptModeSelect.value;
  const override = settingsDraft.prompt_overrides[mode];
  useCustomPromptInput.checked = Boolean(override);
  promptEditor.value = override || settingsData.default_prompts[mode] || '';
  promptEditor.disabled = !override;
}

async function saveSettings(event) {
  event.preventDefault();
  stashPromptEditor();
  showStatus('Saving...');

  const providerApiKeys = {};
  const forgetProviderApiKeys = [];

  providerList.querySelectorAll('input[data-provider-id]').forEach(input => {
    const providerId = input.dataset.providerId;
    const forgetCheckbox = providerList.querySelector(
      `input[data-forget-provider-id="${providerId}"]`
    );

    if (forgetCheckbox?.checked) {
      forgetProviderApiKeys.push(providerId);
    } else {
      const apiKey = input.value.trim();

      if (apiKey) {
        providerApiKeys[providerId] = apiKey;
      }
    }
  });

  const payload = {
    ...settingsDraft,
    provider_api_keys: providerApiKeys,
    forget_provider_api_keys: forgetProviderApiKeys,
  };

  try {
    const result = await requestJson('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    settingsDraft = result.settings;
    settingsData.settings = result.settings;
    settingsData.provider_api_keys_configured =
      result.provider_api_keys_configured;
      renderProviders();

    showStatus('Settings saved on this computer. New replies will use these settings.');
  } catch (error) {
    showStatus(error.message || 'Could not save settings.', true);
  }
}

async function loadSettings() {
  try {
    settingsData = await requestJson('/api/settings');
    settingsDraft = structuredClone(settingsData.settings);
    renderProviders();
    renderModels();

    // Restore the last selected writing mode.
    const savedMode = localStorage.getItem(PROMPT_MODE_STORAGE_KEY);
    const availableModes = Array.from(promptModeSelect.options)
      .map(option => option.value);

    if (savedMode && availableModes.includes(savedMode)) {
      promptModeSelect.value = savedMode;
    } else {
      // If no mode was previously selected, open a mode
      // that already has a custom prompt, if one exists.
      const customModes = Object.keys(settingsDraft.prompt_overrides || {});
      const firstCustomMode = customModes.find(mode =>
        availableModes.includes(mode)
      );

      if (firstCustomMode) {
        promptModeSelect.value = firstCustomMode;
      }
    }

    showPromptEditor();
    showStatus('');

  } catch (error) {
    showStatus(
      `${error.message || 'Could not load settings.'} Check that the backend is running.`,
      true
    );
  }
}

settingsForm.addEventListener('submit', saveSettings);

addModelButton.addEventListener('click', openModelModal);

cancelModelModalButton.addEventListener('click', closeModelModal);

closeModelModalButton.addEventListener('click', closeModelModal);

saveModelButton.addEventListener('click', addModel);

// Provider modal events.
addProviderButton.addEventListener('click', openProviderModal);

saveProviderButton.addEventListener('click', addProvider);

cancelProviderButton.addEventListener('click', closeProviderModal);

closeProviderModalButton.addEventListener('click', closeProviderModal);

selectedModelSelect.addEventListener('change', () => {
  settingsDraft.selected_model_id = selectedModelSelect.value || null;
  showStatus('Active model changed. Save settings to apply it.');
});

promptModeSelect.addEventListener('change', () => {
  stashPromptEditor();

  localStorage.setItem(
    PROMPT_MODE_STORAGE_KEY,
    promptModeSelect.value
  );

  showPromptEditor();
});
useCustomPromptInput.addEventListener('change', () => {
  const mode = promptModeSelect.value;
  if (useCustomPromptInput.checked) {
    promptEditor.disabled = false;
    if (!settingsDraft.prompt_overrides[mode]) {
      promptEditor.value = settingsData.default_prompts[mode] || '';
    }
  } else {
    delete settingsDraft.prompt_overrides[mode];
    promptEditor.value = settingsData.default_prompts[mode] || '';
    promptEditor.disabled = true;
  }
});
promptEditor.addEventListener('input', stashPromptEditor);
document.querySelector('#restorePrompt').addEventListener('click', () => {
  delete settingsDraft.prompt_overrides[promptModeSelect.value];
  showPromptEditor();
  showStatus('Built-in prompt selected. Save settings to apply it.');
});


// Switch between the settings sections.
const settingsNavItems = document.querySelectorAll('.settings-nav-item');
const settingsPanels = document.querySelectorAll('.settings-panel');

settingsNavItems.forEach(button => {
  button.addEventListener('click', () => {
    const target = button.dataset.settingsTarget;

    settingsNavItems.forEach(item => {
      const isActive = item === button;

      item.classList.toggle('active', isActive);

      if (isActive) {
        item.setAttribute('aria-current', 'page');
      } else {
        item.removeAttribute('aria-current');
      }
    });

    settingsPanels.forEach(panel => {
      panel.hidden = panel.dataset.settingsPanel !== target;
    });
  });
});


// Switch between the Providers and Models tabs.
const workspaceTabs = document.querySelectorAll('.settings-tab');
const workspacePanels = document.querySelectorAll('.settings-tab-panel');

workspaceTabs.forEach(button => {
  button.addEventListener('click', () => {
    const target = button.dataset.workspaceTarget;

    workspaceTabs.forEach(tab => {
      const isActive = tab === button;

      tab.classList.toggle('active', isActive);

      if (isActive) {
        tab.setAttribute('aria-current', 'page');
      } else {
        tab.removeAttribute('aria-current');
      }
    });

    workspacePanels.forEach(panel => {
      panel.hidden = panel.dataset.workspacePanel !== target;
    });
  });
});


loadSettings();
