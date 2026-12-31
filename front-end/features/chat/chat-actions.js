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



/**
 * Sets up the conversation deletion dialog.
 *
 * Handles opening, closing, and confirming the deletion of a conversation.
 *
 * @param {Object} dependencies - Required DOM elements and application functions.
 * @returns {Object} Functions for opening and closing the delete dialog.
 */
export function setupDeleteDialog({
  deleteModal,
  deleteChatTitle,
  cancelDeleteButton,
  confirmDeleteButton,
  closeDeleteModalButton,
  getChats,
  setChats,
  persistChats,
  STORAGE_KEY,
  refreshHistory
}) {
  let chatPendingDeletion = null;

  function openDeleteDialog(chat) {
    chatPendingDeletion = chat;
    deleteChatTitle.textContent = chat.title || 'Untitled chat';
    deleteModal.hidden = false;
  }

  function closeDeleteDialog() {
    deleteModal.hidden = true;
    chatPendingDeletion = null;
  }

  cancelDeleteButton.addEventListener('click', closeDeleteDialog);

  deleteModal.addEventListener('click', (event) => {
    if (event.target === deleteModal) {
      closeDeleteDialog();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !deleteModal.hidden) {
      closeDeleteDialog();
    }
  });

  confirmDeleteButton.addEventListener('click', () => {
    if (!chatPendingDeletion) return;

    const chatId = chatPendingDeletion.id;
    const updatedChats = getChats().filter((chat) => chat.id !== chatId);

    setChats(updatedChats);

    persistChats(updatedChats, STORAGE_KEY);
    refreshHistory();

    closeDeleteDialog();
  });

  closeDeleteModalButton.addEventListener('click', closeDeleteDialog);

  return {
    openDeleteDialog,
    closeDeleteDialog
  };
}


/**
 * Updates a conversation's title using its first user message.
 *
 * @param {Object} chat - The conversation whose title should be updated.
 */
export function updateChatTitle(chat) {
  // Use the first user message as a compact sidebar title; this is display
  // text only and does not alter the message sent to the model.
  // Do not overwrite a title that the user has manually renamed.
  if (chat.titleManuallyEdited) return;

  const firstUserMessage = chat.messages.find(
    (message) => message.role === 'user'
  );

  if (!firstUserMessage) return;

  const plain = firstUserMessage.content.replace(/\s+/g, ' ').trim();

  chat.title = plain.length > 30
    ? `${plain.slice(0, 30).trimEnd()}…`
    : plain;
}


/**
 * Toggles the pinned status of a conversation.
 *
 * Updates the conversation, saves the chat history, and refreshes
 * the sidebar so the conversation appears in the correct section.
 *
 * @param {Object} chat - The conversation being pinned or unpinned.
 * @param {Object} dependencies - Required application data and functions.
 * @param {Array} dependencies.chats - The current conversation list.
 * @param {Function} dependencies.persistChats - Saves conversations to storage.
 * @param {string} dependencies.STORAGE_KEY - The localStorage key.
 * @param {Function} dependencies.refreshHistory - Refreshes the sidebar.
 */
export function toggleChatPin(chat, {
  chats,
  persistChats,
  STORAGE_KEY,
  refreshHistory
}) {
  // Toggle the conversation's pinned status.
  chat.pinned = !chat.pinned;

  // Save the updated conversation list.
  persistChats(chats, STORAGE_KEY);

  // Refresh the sidebar to update the Pinned and Recent sections.
  refreshHistory();
}

/** Archive or restore a conversation and persist the change. */
export function toggleChatArchive(chat, {
  chats,
  persistChats,
  STORAGE_KEY,
  refreshHistory,
  isActive,
  clearActiveChat
}) {
  chat.archived = !chat.archived;
  if (chat.archived) chat.pinned = false;
  persistChats(chats, STORAGE_KEY);
  if (chat.archived && isActive(chat.id)) clearActiveChat();
  refreshHistory();
}
