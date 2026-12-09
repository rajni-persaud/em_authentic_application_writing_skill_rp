
/**
 * Chat composer controls.
 *
 * Handles the message input area's button state and textarea sizing.
 */

/**
 * Updates the Send button's disabled state.
 *
 * @param {Object} dependencies - Required application elements and state.
 */
export function updateSendButton({
  sendButton,
  messageInput,
  sendingChatIds,
  getActiveChatId
}) {
  // Disable sending when the input is empty or the active chat is busy.
  sendButton.disabled =
    messageInput.value.trim().length === 0 ||
    sendingChatIds.has(getActiveChatId());
}

/**
 * Resizes the message textarea to fit its content.
 *
 * @param {HTMLTextAreaElement} messageInput - The message input element.
 */
export function resizeInput(messageInput) {
  // Grow the textarea with typed content up to the CSS maximum height.
  messageInput.style.height = 'auto';
  messageInput.style.height = `${Math.min(messageInput.scrollHeight, 170)}px`;
}


/**
 * Sets up the chat composer event listeners.
 *
 * @param {Object} dependencies - Required DOM elements and functions.
 */
export function setupChatComposer({
  composerForm,
  messageInput,
  sendMessage,
  resizeInput,
  updateSendButton
}) {
  // Handle message submission through the form.
  composerForm.addEventListener('submit', (event) => {
    event.preventDefault();
    sendMessage();
  });

  // Resize the input and update the Send button as the user types.
  messageInput.addEventListener('input', () => {
    resizeInput();
    updateSendButton();
  });

  // Enter submits; Shift+Enter inserts a line break.
  // Ignore IME composition to prevent accidental submissions.
  messageInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      sendMessage();
    }
  });
}
