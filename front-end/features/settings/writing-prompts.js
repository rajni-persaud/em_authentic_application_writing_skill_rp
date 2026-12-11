/**
 * Saves the current prompt editor content to the settings draft.
 *
 * Stores custom prompts as overrides. Removes the override when
 * the built-in prompt is selected.
 *
 * @param {object} elements - Prompt editor and mode selector elements.
 * @param {object} settingsState - Shared settings state.
 */

export function stashPromptEditor({
  promptModeSelect,
  useCustomPromptInput,
  promptEditor,
  settingsState,
  mode,
}) {
  if (!settingsState.draft) return;

  if (useCustomPromptInput.checked) {
    settingsState.draft.prompt_overrides[mode] = promptEditor.value;
  } else {
    delete settingsState.draft.prompt_overrides[mode];
  }
}

/**
 * Displays the custom prompt for the selected mode,
 * or falls back to its built-in prompt.
 *
 * @param {object} elements - Prompt editor controls.
 * @param {object} settingsState - Shared settings state.
 */
export function showPromptEditor({
  promptModeSelect,
  useCustomPromptInput,
  promptEditor,
  settingsState,
}) {
  if (!settingsState.draft || !settingsState.data) return;

  const mode = promptModeSelect.value;
  const override = settingsState.draft.prompt_overrides[mode];

  useCustomPromptInput.checked = Boolean(override);
  promptEditor.value =
    override || settingsState.data.default_prompts[mode] || '';
  promptEditor.disabled = !override;
}