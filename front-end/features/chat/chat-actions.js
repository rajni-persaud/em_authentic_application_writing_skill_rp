/**
 * Chat actions.
 *
 * Handles actions performed on individual conversations.
 */

/**
 * Starts the process of renaming a conversation.
 *
 * @param {Object} chat - The conversation being renamed.
 * @param {HTMLElement} titleButton - The conversation title button.
 * @param {Object} dependencies - Required application data and functions.
 */
export function startChatRename(chat, titleButton, {
  MODES,
  chats,
  persistChats,
  STORAGE_KEY,
  refreshHistory
}) {
  // Create an editable field using the current conversation title.
  const input = document.createElement('input');

  input.type = 'text';
  input.className = 'history-rename-input';
  input.value = chat.title || MODES[chat.mode].label;
  input.maxLength = 80;
  input.setAttribute('aria-label', 'Rename conversation');

  // Replace the title button with the editable input.
  titleButton.replaceWith(input);

  input.focus();
  input.select();

  let finished = false;

  function finishRename(save) {
    if (finished) return;

    finished = true;

    if (save) {
      const newTitle = input.value.trim();

      // Only save if the title is not empty.
      if (newTitle) {
        chat.title = newTitle;
        chat.titleManuallyEdited = true;
        persistChats(chats, STORAGE_KEY);
      }
    }

    // Refresh the sidebar to display the updated title.
    refreshHistory();
  }

  // Enter saves the new title.
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      finishRename(true);
    }

    // Escape cancels the rename.
    if (event.key === 'Escape') {
      event.preventDefault();
      finishRename(false);
    }
  });

  // Clicking outside saves the new title.
  input.addEventListener('blur', () => {
    finishRename(true);
  });
}