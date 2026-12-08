
/**
 * Chat message rendering.
 *
 * Creates and displays the messages belonging to a conversation.
 */

/**
 * Creates and displays one message in the conversation.
 *
 * @param {string} role - The message role: "user" or "assistant".
 * @param {string} content - The message text.
 * @param {Object} elements - Required display elements and rendering libraries.
 */
export function appendMessage(role, content, { messagesEl, marked, DOMPurify }) {
  const row = document.createElement('div');
  row.className = `message-row ${role}`;

  if (role === 'assistant') {
    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = 'v';
    row.append(avatar);
  }

  const text = document.createElement('div');
  text.className = 'message-content';

  if (role === 'assistant') {
    // Convert Markdown to HTML and sanitise it before displaying.
    const html = marked.parse(content);
    text.innerHTML = DOMPurify.sanitize(html);
  } else {
    // Keep user messages as plain text for safety.
    text.textContent = content;
  }

  row.append(text);
  messagesEl.append(row);
}

/**
 * Redraws the active conversation from its saved message array.
 *
 * The temporary "Thinking…" indicator is displayed separately and is not
 * added to the conversation's saved messages.
 *
 * @param {Object} chat - The conversation to display.
 * @param {Object} elements - Required display elements and rendering libraries.
 */
export function renderMessages(chat, {
  messagesEl,
  conversationEl,
  sendingChatIds,
  marked,
  DOMPurify
}) {
  messagesEl.replaceChildren();

  for (const message of chat.messages) {
    appendMessage(message.role, message.content, {
      messagesEl,
      marked,
      DOMPurify
    });
  }

  if (sendingChatIds.has(chat.id)) {
    appendMessage('assistant', 'Thinking…', {
      messagesEl,
      marked,
      DOMPurify
    });
  }

  conversationEl.scrollTop = conversationEl.scrollHeight;
}