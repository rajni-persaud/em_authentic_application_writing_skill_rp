
/**
 * Chat message handler.
 *
 * Handles submitting user messages and preparing the conversation
 * for an assistant response.
 */

/**
 * Submits a user's message to the active conversation.
 *
 * @param {Object} dependencies - Required application state and functions.
 */
export function sendMessage({
  getActiveChat,
  messageInput,
  sendingChatIds,
  updateChatTitle,
  resizeInput,
  updateSendButton,
  persistChats,
  getChats,
  STORAGE_KEY,
  render,
  requestAssistantReply
}) {
  const chat = getActiveChat();
  const content = messageInput.value.trim();

  if (!chat || !content || sendingChatIds.has(chat.id)) return;

  chat.messages.push({ role: 'user', content });

  updateChatTitle(chat);

  messageInput.value = '';
  resizeInput();
  updateSendButton();

  persistChats(getChats(), STORAGE_KEY);
  render();

  requestAssistantReply(chat);
}
