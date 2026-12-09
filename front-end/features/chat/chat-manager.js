
/**
 * Chat manager.
 *
 * Handles creating and initializing conversations.
 */

/**
 * Creates a new conversation and prepares the chat interface.
 *
 * @param {string} mode - The selected writing mode.
 * @param {Object} dependencies - Required application state and functions.
 */
export function createChat(mode, {
  makeId,
  MODES,
  getChats,
  setActiveChatId,
  persistChats,
  STORAGE_KEY,
  render,
  closeModePicker,
  closeMobileSidebar,
  sidebar,
  mobileScrim,
  messageInput,
  requestAssistantReply
}) {
  // Create a conversation with no assistant text written in JavaScript.
  // An empty message history tells the backend this is the opening turn.
  const chat = {
    id: makeId(),
    mode,
    title: MODES[mode].label,
    createdAt: Date.now(),
    messages: [],
    pinned: false
  };

  getChats().unshift(chat);

  setActiveChatId(chat.id);

  persistChats(getChats(), STORAGE_KEY);
  render();

  closeModePicker();
  closeMobileSidebar(sidebar, mobileScrim);
  messageInput.focus();

  // Start the assistant turn immediately after a mode is selected.
  requestAssistantReply(chat);
}


/**
 * Retrieves the currently active conversation.
 *
 * @param {Array} chats - The available conversations.
 * @param {string|null} activeChatId - The ID of the active conversation.
 * @returns {Object|null} The active conversation, or null if not found.
 */
export function getActiveChat(chats, activeChatId) {
  // Resolve by ID each time to avoid retaining a potentially stale object reference.
  return chats.find((chat) => chat.id === activeChatId) || null;
}
