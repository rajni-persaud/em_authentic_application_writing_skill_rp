// These mode identifiers are the API contract values. Keep them in sync with
// WritingMode in backend/schemas.py and the prompt mapping in backend/prompts.py.
const MODES = {
  // The browser needs each mode's display label. The actual opening message
  // comes from the configured agent after the backend loads that mode's prompt.
  blog_post: { label: 'Blog post' },
  facebook: { label: 'Facebook' },
  instagram: { label: 'Instagram' },
  linkedin: { label: 'LinkedIn' },
};

// Browser-only storage key and same-origin backend route.
const STORAGE_KEY = 'voice-first-writing-coach-chats-v1';
const CHAT_API_URL = '/api/chat';

// Cache the important page elements once so event handlers can update them.
const sidebar = document.querySelector('#sidebar');
const historyEl = document.querySelector('#chatHistory');
const chatSearchInput = document.querySelector('#chatSearch');
const welcome = document.querySelector('#welcome');
const messagesEl = document.querySelector('#messages');
const conversationEl = document.querySelector('#conversation');
const composerWrap = document.querySelector('#composerWrap');
const composerForm = document.querySelector('#composerForm');
const messageInput = document.querySelector('#messageInput');
const sendButton = document.querySelector('#sendButton');
const selectedModeEl = document.querySelector('#selectedMode');
const modal = document.querySelector('#modeModal');
const closeModalButton = document.querySelector('#closeModal');
const mobileScrim = document.querySelector('#mobileScrim');
const providerStatus = document.querySelector('#providerStatus');
const providerLabel = document.querySelector('#agentProviderLabel');
const composerDisclaimer = document.querySelector('#composerDisclaimer');

const deleteModal = document.querySelector('#deleteModal');
const cancelDeleteButton = document.querySelector('#cancelDelete');
const confirmDeleteButton = document.querySelector('#confirmDelete');
const deleteChatTitle = document.querySelector('#deleteChatTitle');
const closeDeleteModalButton = document.querySelector('#closeDeleteModal');

let chatPendingDeletion = null;


// App state lives in this page. Chat content is also saved in localStorage so
// it survives a page refresh on this browser, but there is no server database.
let chats = readChats();
let activeChatId = null;
let returnFocusTo = null;
// A set supports an in-flight request per chat and lets the UI show its
// "Thinking…" state without adding that temporary text to the real history.
const sendingChatIds = new Set();

function readChats() {
  // localStorage can be empty, malformed, or unavailable (for example in
  // some private/file contexts). Fall back to an empty list in those cases.
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((chat) => chat && MODES[chat.mode] && Array.isArray(chat.messages)) : [];
  } catch {
    return [];
  }
}

function persistChats() {
  // Save only in this browser. The backend receives history with each request
  // but does not persist it between app/server runs.
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
  } catch {
    showNotice('This browser could not save chat history. You can keep using this page until it is closed.');
  }
}

function showNotice(message) {
  // Display short-lived notices for storage or network errors without
  // replacing the user's conversation.
  let notice = document.querySelector('.temporary-notice');
  if (!notice) {
    notice = document.createElement('div');
    notice.className = 'temporary-notice';
    notice.setAttribute('role', 'status');
    document.body.append(notice);
  }
  notice.textContent = message;
  window.clearTimeout(showNotice.timeoutId);
  showNotice.timeoutId = window.setTimeout(() => notice.remove(), 4200);
}

function makeId() {
  // Prefer the browser's UUID generator; use a timestamp/random fallback for
  // browsers that do not provide crypto.randomUUID().
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function openModePicker(trigger) {
  // Remember the button that opened the modal so keyboard focus can return to
  // it after the user chooses a mode or closes the dialog.
  returnFocusTo = trigger || document.activeElement;
  modal.hidden = false;
  document.body.classList.add('modal-open');
  closeModalButton.focus();
}

function closeModePicker() {
  if (modal.hidden) return;
  modal.hidden = true;
  document.body.classList.remove('modal-open');
  returnFocusTo?.focus?.();
}

function updateProviderLabels(provider) {
  // Keep the visible status consistent with the provider configured on the
  // backend; OpenAI requests leave the local computer, while Ollama stays local.
  const label = provider === 'openai' ? 'OpenAI cloud' : 'Ollama local';
  providerStatus.lastChild.textContent = ` ${label}`;
  providerLabel.textContent = label;
  composerDisclaimer.textContent = provider === 'openai'
    ? 'Replies use the configured OpenAI model and may incur API charges.'
    : 'Replies are generated by Ollama running on your computer.';
}

async function fetchSettingsData() {
  const response = await fetch('/api/settings');
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || `Settings request failed (${response.status}).`);
  return data;
}

function createChat(mode) {
  // Create a conversation with no assistant text written in JavaScript. An
  // empty message history tells the backend this is the opening turn; it loads
  // the selected mode's prompt and asks the configured agent to begin naturally.
  const chat = {
    id: makeId(),
    mode,
    title: MODES[mode].label,
    createdAt: Date.now(),
    messages: [],
    pinned: false
  };
  chats.unshift(chat);
  activeChatId = chat.id;
  persistChats();
  render();
  closeModePicker();
  closeMobileSidebar();
  messageInput.focus();

  // Start the assistant turn immediately after a mode is selected. The
  // request contains no user turns yet; the prompt supplies the coaching
  // behavior and tells the model what to ask first.
  requestAssistantReply(chat);
}

// Resolve the selected conversation by ID each time instead of retaining an
// object reference that could become stale after history is re-rendered.
function getActiveChat() {
  return chats.find((chat) => chat.id === activeChatId) || null;
}

function updateChatTitle(chat) {
  // Use the first user message as a compact sidebar title; this is display
  // text only and does not alter the message sent to the model.
  // Do not overwrite a title that the user has manually renamed.
  if (chat.titleManuallyEdited) return;
  const firstUserMessage = chat.messages.find((message) => message.role === 'user');
  if (!firstUserMessage) return;
  const plain = firstUserMessage.content.replace(/\s+/g, ' ').trim();
  chat.title = plain.length > 30 ? `${plain.slice(0, 30).trimEnd()}…` : plain;
}

function openDeleteDialog(chat) {
  chatPendingDeletion = chat;
  deleteChatTitle.textContent = chat.title || 'Untitled chat';
  deleteModal.hidden = false;
}

function closeDeleteDialog() {
  deleteModal.hidden = true;
  chatPendingDeletion = null;
}


cancelDeleteButton.addEventListener('click', () => {
  closeDeleteDialog();
});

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

  chats = chats.filter(chat => chat.id !== chatId);

  persistChats();
  renderHistory();

  closeDeleteDialog();
});


closeDeleteModalButton.addEventListener('click', () => {
  closeDeleteDialog();
});


function startChatRename(chat, titleButton) {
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
        persistChats();
      }
    }

    // Refresh the sidebar to display the updated title.
    renderHistory();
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

function appendMessage(role, content) {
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

function renderMessages(chat) {
  // Redraw the active conversation from its saved message array. Thinking is
  // transient UI feedback, so it is rendered separately from chat.messages.
  messagesEl.replaceChildren();
  for (const message of chat.messages) appendMessage(message.role, message.content);

  if (sendingChatIds.has(chat.id)) appendMessage('assistant', 'Thinking…');
  conversationEl.scrollTop = conversationEl.scrollHeight;
}

function renderHistory() {
  // Recreate the sidebar buttons from current chat state. Each button switches
  // the active conversation without deleting or changing other chats.
  historyEl.replaceChildren();
  const searchTerm = chatSearchInput.value.trim().toLowerCase();

  const visibleChats = chats.filter((chat) => {
    const title = chat.title || MODES[chat.mode].label;
    return title.toLowerCase().includes(searchTerm);
  });

  if (visibleChats.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'history-empty';
    empty.textContent = searchTerm
  ? 'No matching conversations found.'
  : 'Your new conversations will appear here.';
    historyEl.append(empty);
    return;
  }

  let currentSection = null;

  const sortedChats = [...visibleChats].sort((a, b) => {
    return Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
  });

  for (const chat of sortedChats) {

    const section = chat.pinned ? 'Pinned' : 'Recent';

    // Add a heading whenever we move into a different section.
    if (section !== currentSection) {
      const heading = document.createElement('div');
      heading.className = 'history-heading';
      heading.textContent = section;

      historyEl.append(heading);
      currentSection = section;
    }
    // Create a container for the chat and its menu.
    const chatRow = document.createElement('div');
    chatRow.className = 'history-row';

    // Create the conversation title button.
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `history-item${chat.id === activeChatId ? ' active' : ''}`;
    button.title = `${MODES[chat.mode].label}: ${chat.title}`;
    button.setAttribute('aria-current', chat.id === activeChatId ? 'page' : 'false');

    const label = document.createElement('span');
    label.textContent = chat.title || MODES[chat.mode].label;

    button.append(label);

    // Keep the existing conversation selection behavior.
    button.addEventListener('click', () => {
      activeChatId = chat.id;
      render();
      closeMobileSidebar();
      messageInput.focus();
    });

    // Create the three-dot menu button.
    const menuButton = document.createElement('button');
    menuButton.type = 'button';
    menuButton.className = 'chat-menu-button';
    menuButton.textContent = '⋯';
    menuButton.setAttribute('aria-label', `Options for ${chat.title}`);
    menuButton.setAttribute('aria-expanded', 'false');

    // Create the dropdown menu.
    const dropdown = document.createElement('div');
    dropdown.className = 'chat-dropdown';
    dropdown.hidden = true;

    const menuItems = [
    {
      action: 'pin',
      label: chat.pinned ? 'Unpin chat' : 'Pin chat',
      icon: '<svg viewBox="0 0 24 24"><path d="M16 3.5 20.5 8l-4 1-4 4-1 4-4-4 4-1 4-4 1-4.5Z"/><path d="m10 14-6 6"/></svg>'
    },
    {
      action: 'rename',
      label: 'Rename',
      icon: '<svg viewBox="0 0 24 24"><path d="m14 5 5 5M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4z"/></svg>'
    },
    {
      action: 'archive',
      label: 'Archive',
      icon: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M10 13h4"/></svg>'
    },
    {
      action: 'delete',
      label: 'Delete',
      icon: '<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v7m6-7v7"/></svg>'
    }
  ];

    menuItems.forEach((item) => {
      const menuItem = document.createElement('button');
      menuItem.type = 'button';
      menuItem.className = `chat-dropdown-item${item.action === 'delete' ? ' delete-item' : ''}`;
      menuItem.innerHTML = `${item.icon}<span>${item.label}</span>`;
      menuItem.dataset.action = item.action;

      menuItem.addEventListener('click', () => {

        if (item.action === 'rename') {
          dropdown.hidden = true;
          menuButton.setAttribute('aria-expanded', 'false');

          startChatRename(chat, button);
        }

        else if (item.action === 'pin') {
          chat.pinned = !chat.pinned;

          persistChats();
          renderHistory();
        }

        else if (item.action === 'delete') {
          dropdown.hidden = true;
          menuButton.setAttribute('aria-expanded', 'false');

          openDeleteDialog(chat);
        }

      });
      dropdown.append(menuItem);
    });

    // Toggle the dropdown when the three dots are clicked.
    menuButton.addEventListener('click', (event) => {
      event.stopPropagation();

      const isOpening = dropdown.hidden;

      // Close any other open dropdown.
      document.querySelectorAll('.chat-dropdown').forEach((menu) => {
        menu.hidden = true;
      });

      document.querySelectorAll('.chat-menu-button').forEach((menu) => {
        menu.setAttribute('aria-expanded', 'false');
      });

      if (isOpening) {
        const rect = menuButton.getBoundingClientRect();

        dropdown.hidden = false;

        const menuWidth = 165;
        const menuHeight = dropdown.offsetHeight;

        const left = Math.min(
          rect.right + 8,
          window.innerWidth - menuWidth - 10
        );

        const top = Math.max(
          10,
          Math.min(rect.top, window.innerHeight - menuHeight - 10)
        );

        dropdown.style.left = `${left}px`;
        dropdown.style.top = `${top}px`;

      } else {
        dropdown.hidden = true;
      }

      menuButton.setAttribute('aria-expanded', String(isOpening));
    });

    // Prevent menu clicks from selecting the conversation.
    dropdown.addEventListener('click', (event) => {
      event.stopPropagation();
    });

    // Assemble the row.
    chatRow.append(button, menuButton, dropdown);
    historyEl.append(chatRow);
  }
}

function render() {
  // The welcome screen is shown when there is no selected chat; a selected chat
  // shows its transcript and composer instead.
  const chat = getActiveChat();
  const hasChat = Boolean(chat);
  welcome.hidden = hasChat;
  messagesEl.hidden = !hasChat;
  composerWrap.hidden = !hasChat;

  if (chat) {
    selectedModeEl.textContent = MODES[chat.mode].label;
    renderMessages(chat);
  } else {
    selectedModeEl.textContent = '';
    messagesEl.replaceChildren();
  }
  renderHistory();
}

async function requestAssistantReply(chat) {
  // This shared request function handles both the prompt-guided opening
  // (messages may be empty) and later replies (messages contain chat history).
  // Keeping one path ensures every assistant turn uses the selected mode's
  // prompt and the same loading/error handling.
  if (sendingChatIds.has(chat.id)) return;

  sendingChatIds.add(chat.id);
  render();

  // Send only the fields accepted by ChatMessage. Internal UI fields such as
  // chat title and creation time are not part of the model conversation.
  const requestMessages = chat.messages.map(({ role, content: messageContent }) => ({
    role,
    content: messageContent,
  }));

  try {
    // Same-origin POST avoids separate CORS configuration. An empty messages
    // array starts a prompt-only opening; otherwise it carries full context.
    const response = await fetch(CHAT_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: chat.mode,
        chat_id: chat.id,
        messages: requestMessages,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.detail || `The backend returned HTTP ${response.status}.`);
    }
    if (typeof data.reply !== 'string' || !data.reply.trim()) {
      throw new Error('The backend returned an empty reply.');
    }

    chat.chatId = data.chat_id || chat.id;
    chat.messages.push({ role: 'assistant', content: data.reply });
    persistChats();
  } catch (error) {
    // Keep the conversation available if the backend or selected provider fails.
    // The temporary notice explains why no assistant response was added.
    const message = error instanceof Error ? error.message : 'The chat request failed.';
    showNotice(`Could not get a reply: ${message}`);
  } finally {
    sendingChatIds.delete(chat.id);
    updateSendButton();
    render();
    if (activeChatId === chat.id) messageInput.focus();
  }
}

function sendMessage() {
  // Add the user's text locally and then ask the shared reply function to send
  // the selected mode and complete conversation history to FastAPI.
  const chat = getActiveChat();
  const content = messageInput.value.trim();
  if (!chat || !content || sendingChatIds.has(chat.id)) return;

  chat.messages.push({ role: 'user', content });
  updateChatTitle(chat);
  messageInput.value = '';
  resizeInput();
  updateSendButton();
  persistChats();
  render();

  requestAssistantReply(chat);
}

function updateSendButton() {
  // Prevent an empty submission and a second simultaneous request in the same
  // conversation. Sending in another chat remains possible.
  sendButton.disabled = messageInput.value.trim().length === 0 || sendingChatIds.has(activeChatId);
}

function resizeInput() {
  // Grow the textarea with typed content up to the CSS maximum height.
  messageInput.style.height = 'auto';
  messageInput.style.height = `${Math.min(messageInput.scrollHeight, 170)}px`;
}

function openMobileSidebar() {
  // On small screens the sidebar slides over the chat and a scrim closes it.
  sidebar.classList.add('open');
  mobileScrim.hidden = false;
}

function closeMobileSidebar() {
  sidebar.classList.remove('open');
  mobileScrim.hidden = true;
}

// Wire the page controls to their behaviors. Mode buttons pass their
// data-mode value (blog_post/facebook/instagram/linkedin) to createChat().

// Close chat dropdowns when clicking outside the chat menu.
document.addEventListener('click', (event) => {
  if (!event.target.closest('.history-row')) {
    document.querySelectorAll('.chat-dropdown').forEach((menu) => {
      menu.hidden = true;
    });

    document.querySelectorAll('.chat-menu-button').forEach((button) => {
      button.setAttribute('aria-expanded', 'false');
    });
  }
});

chatSearchInput.addEventListener('input', renderHistory);
document.querySelector('#newChatButton').addEventListener('click', (event) => openModePicker(event.currentTarget));
document.querySelector('#welcomeStart').addEventListener('click', (event) => openModePicker(event.currentTarget));
document.querySelectorAll('[data-mode]').forEach((button) => {
  button.addEventListener('click', () => createChat(button.dataset.mode));
});
closeModalButton.addEventListener('click', closeModePicker);
modal.addEventListener('click', (event) => {
  if (event.target === modal) closeModePicker();
});
document.addEventListener('keydown', (event) => {
  // Escape closes overlays; Tab is kept inside the mode-picker dialog so
  // keyboard users do not tab into the obscured page behind it.
  if (event.key === 'Escape') {
    closeModePicker();
    closeMobileSidebar();
    document.querySelectorAll('.chat-dropdown').forEach((menu) => {
      menu.hidden = true;
    });
    document.querySelectorAll('.chat-menu-button').forEach((button) => {
      button.setAttribute('aria-expanded', 'false');
    });
  }
  const activeDialog = !modal.hidden ? modal : null;
  if (event.key === 'Tab' && activeDialog) {
    const focusables = [...activeDialog.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary')]
      .filter((element) => element.offsetParent !== null);
    const first = focusables[0];
    const last = focusables.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
});
document.querySelector('#openSidebar').addEventListener('click', openMobileSidebar);
document.querySelector('#closeSidebar').addEventListener('click', closeMobileSidebar);
mobileScrim.addEventListener('click', closeMobileSidebar);
composerForm.addEventListener('submit', (event) => {
  event.preventDefault();
  sendMessage();
});
messageInput.addEventListener('input', () => {
  resizeInput();
  updateSendButton();
});
messageInput.addEventListener('keydown', (event) => {
  // Enter submits; Shift+Enter inserts a line break. Ignore IME composition
  // so typing with an input method does not accidentally submit mid-entry.
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    sendMessage();
  }
});

// Draw the initial welcome screen and any saved recent chats on page load.
render();
fetchSettingsData()
  .then((data) => updateProviderLabels(data.settings.provider))
  .catch(() => showNotice('Agent settings are unavailable. Start or restart the backend and refresh this page.'));
