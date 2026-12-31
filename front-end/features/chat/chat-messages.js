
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
export function appendMessage(role, content, { messagesEl, marked, DOMPurify, showNotice, copyable = true }) {
  const row = document.createElement('div');
  row.className = `message-row ${role}`;

  if (role === 'assistant') {
    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = 'v';
    row.append(avatar);
  }

  const body = document.createElement('div');
  body.className = 'message-body';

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

  body.append(text);

  if (copyable) {
    const copyButton = document.createElement('button');
    copyButton.className = 'message-copy-button';
    copyButton.type = 'button';
    copyButton.setAttribute('aria-label', 'Copy message');
    copyButton.title = 'Copy message';
    copyButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"></rect><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"></path></svg>';
    copyButton.addEventListener('click', async () => {
      try {
        await copyText(content);
        showNotice?.('Message copied');
      } catch {
        showNotice?.('Could not copy message. Check your browser clipboard permissions.');
      }
    });
    body.append(copyButton);
  }

  row.append(body);
  messagesEl.append(row);
}

/** Shows an accessible, animated waiting indicator outside the chat history. */
function appendThinkingIndicator(messagesEl) {
  const row = document.createElement('div');
  row.className = 'message-row assistant thinking-row';

  const avatar = document.createElement('div');
  avatar.className = 'message-avatar';
  avatar.setAttribute('aria-hidden', 'true');
  avatar.textContent = 'v';

  const body = document.createElement('div');
  body.className = 'message-body';

  const indicator = document.createElement('div');
  indicator.className = 'thinking-indicator';
  indicator.setAttribute('role', 'status');
  indicator.setAttribute('aria-label', 'Thinking');
  indicator.innerHTML = '<span></span><span></span><span></span>';

  body.append(indicator);
  row.append(avatar, body);
  messagesEl.append(row);
}

async function copyText(content) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(content);
    return;
  }

  const input = document.createElement('textarea');
  input.value = content;
  input.setAttribute('readonly', '');
  input.style.position = 'fixed';
  input.style.opacity = '0';
  document.body.append(input);
  let copied = false;
  try {
    input.select();
    copied = document.execCommand('copy');
  } finally {
    input.remove();
  }
  if (!copied) throw new Error('Clipboard copy failed');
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
  DOMPurify,
  showNotice
}) {
  messagesEl.replaceChildren();

  for (const message of chat.messages) {
    appendMessage(message.role, message.content, {
      messagesEl,
      marked,
      DOMPurify,
      showNotice
    });
  }

  if (sendingChatIds.has(chat.id)) {
    appendThinkingIndicator(messagesEl);
  }

  conversationEl.scrollTop = conversationEl.scrollHeight;
}
