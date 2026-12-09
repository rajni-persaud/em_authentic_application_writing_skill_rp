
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
