import { makeId } from './shared/utilities.js';
import { showNotice } from './shared/notifications.js';
import {
  readChats,
  persistChats
} from './features/chat/chat-history.js';
import { renderMessages } from './features/chat/chat-messages.js';
import {
  openMobileSidebar,
  closeMobileSidebar,
  setupMobileSidebar
} from './features/navigation/mobile-sidebar.js';
import { fetchSettingsData } from './shared/api.js';
import {
  getSelectedProvider,
  updateProviderLabels
} from './features/providers/provider-labels.js';
import {
  getSelectedModel,
  updateModelLabel
} from './features/models/model-labels.js';
import {
  renderChatHistory,
  setupChatHistoryDismissal
} from './features/chat/chat-history-view.js';
import {
  startChatRename as startChatRenameModule,
  setupDeleteDialog,
  updateChatTitle,
  toggleChatPin as toggleChatPinModule,
  toggleChatArchive as toggleChatArchiveModule
} from './features/chat/chat-actions.js';
import {
  requestAssistantReply as requestAssistantReplyModule
} from './features/chat/chat-api.js';
import {
  sendMessage as sendMessageModule
} from './features/chat/message-handler.js';
import {
  updateSendButton as updateSendButtonModule,
  resizeInput as resizeInputModule,
  setupChatComposer
} from './features/chat/chat-composer.js';
import {
  openModePicker as openModePickerModule,
  closeModePicker as closeModePickerModule,
  trapModePickerFocus
} from './features/writing-coach/mode-picker.js';
import {
  createChat as createChatModule,
  getActiveChat as getActiveChatModule
} from './features/chat/chat-manager.js';
import { MODES } from './features/writing-coach/modes.js';
import { STORAGE_KEY, CHAT_API_URL } from './shared/config.js';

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
const modelLabel = document.querySelector('#modelLabel');
const providerStatus = document.querySelector('#providerStatus');
const providerLabel = document.querySelector('#agentProviderLabel');
const composerDisclaimer = document.querySelector('#composerDisclaimer');

const deleteModal = document.querySelector('#deleteModal');
const cancelDeleteButton = document.querySelector('#cancelDelete');
const confirmDeleteButton = document.querySelector('#confirmDelete');
const deleteChatTitle = document.querySelector('#deleteChatTitle');
const closeDeleteModalButton = document.querySelector('#closeDeleteModal');

// App state lives in this page. Chat content is also saved in localStorage so
// it survives a page refresh on this browser, but there is no server database.
let chats = readChats(STORAGE_KEY, MODES);
let activeChatId = null;
let showArchivedChats = false;
let returnFocusTo = null;
// A set supports an in-flight request per chat and lets the UI show its
// "Thinking…" state without adding that temporary text to the real history.
const sendingChatIds = new Set();

function openModePicker(trigger) {
  returnFocusTo = openModePickerModule(trigger, {
    modal,
    closeModalButton
  });
}

function closeModePicker() {
  closeModePickerModule({
    modal,
    returnFocusTo
  });
}

function createChat(mode) {
  createChatModule(mode, {
    makeId,
    MODES,
    getChats: () => chats,
    setActiveChatId: (chatId) => {
      activeChatId = chatId;
    },
    persistChats,
    STORAGE_KEY,
    render,
    closeModePicker,
    closeMobileSidebar,
    sidebar,
    mobileScrim,
    messageInput,
    requestAssistantReply
  });
}

function getActiveChat() {
  return getActiveChatModule(chats, activeChatId);
}

const {
  openDeleteDialog,
  closeDeleteDialog
} = setupDeleteDialog({
  deleteModal,
  deleteChatTitle,
  cancelDeleteButton,
  confirmDeleteButton,
  closeDeleteModalButton,
  getChats: () => chats,
  setChats: (updatedChats) => {
    chats = updatedChats;
  },
  persistChats,
  STORAGE_KEY,
  refreshHistory: renderHistory
});

function startChatRename(chat, titleButton) {
  startChatRenameModule(chat, titleButton, {
    MODES,
    chats,
    persistChats,
    STORAGE_KEY,
    refreshHistory: renderHistory
  });
}

function toggleChatPin(chat) {
  toggleChatPinModule(chat, {
    chats,
    persistChats,
    STORAGE_KEY,
    refreshHistory: renderHistory
  });
}

function toggleChatArchive(chat) {
  toggleChatArchiveModule(chat, {
    chats,
    persistChats,
    STORAGE_KEY,
    refreshHistory: renderHistory,
    isActive: (chatId) => activeChatId === chatId,
    clearActiveChat: () => {
      activeChatId = null;
      render();
    }
  });
}

function renderHistory() {
  renderChatHistory({
    chats,
    MODES,
    activeChatId,
    historyEl,
    chatSearchInput,
    closeMobileSidebar,
    sidebar,
    mobileScrim,
    messageInput,
    render,
    startChatRename,
    openDeleteDialog,
    onToggleChatPin: toggleChatPin,
    onToggleChatArchive: toggleChatArchive,
    showArchived: showArchivedChats,
    onShowArchived: (show) => {
      showArchivedChats = show;
      renderHistory();
    },
    onSelectChat: (chatId) => {
      activeChatId = chatId;
      render();
      closeMobileSidebar(sidebar, mobileScrim);
      messageInput.focus();
    }
  });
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
    renderMessages(chat, {
      messagesEl,
      conversationEl,
      sendingChatIds,
      marked,
      DOMPurify,
      showNotice
    });
  } else {
    selectedModeEl.textContent = '';
    messagesEl.replaceChildren();
  }
  renderHistory();
}

function requestAssistantReply(chat) {
  requestAssistantReplyModule(chat, {
    CHAT_API_URL,
    sendingChatIds,
    render,
    persistChats,
    getChats: () => chats,
    STORAGE_KEY,
    showNotice,
    updateSendButton,
    getActiveChatId: () => activeChatId,
    messageInput
  });
}

function sendMessage() {
  sendMessageModule({
    getActiveChat,
    messageInput,
    sendingChatIds,
    updateChatTitle,
    resizeInput,
    updateSendButton,
    persistChats,
    getChats: () => chats,
    STORAGE_KEY,
    render,
    requestAssistantReply
  });
}

function updateSendButton() {
  updateSendButtonModule({
    sendButton,
    messageInput,
    sendingChatIds,
    getActiveChatId: () => activeChatId
  });
}

function resizeInput() {
  resizeInputModule(messageInput);
}

// Wire the page controls to their behaviors. Mode buttons pass their
// data-mode value (blog_post/facebook/instagram/linkedin) to createChat().

// Set up dismissal of conversation action menus.
setupChatHistoryDismissal();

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
    closeMobileSidebar(sidebar, mobileScrim);
    document.querySelectorAll('.chat-dropdown').forEach((menu) => {
      menu.hidden = true;
    });
    document.querySelectorAll('.chat-menu-button').forEach((button) => {
      button.setAttribute('aria-expanded', 'false');
    });
  }
  trapModePickerFocus(event, modal);
});

setupMobileSidebar({
  openButton: document.querySelector('#openSidebar'),
  closeButton: document.querySelector('#closeSidebar'),
  sidebar,
  mobileScrim
});

setupChatComposer({
  composerForm,
  messageInput,
  sendMessage,
  resizeInput,
  updateSendButton
});

// Draw the initial welcome screen and any saved recent chats on page load.
render();
fetchSettingsData()
  .then((data) => {
    const settings = data.settings;

    const selectedModel = getSelectedModel(settings);

    updateModelLabel(selectedModel, modelLabel);

    const selectedProvider = getSelectedProvider(settings);

    updateProviderLabels(selectedProvider, {
      providerStatus,
      providerLabel,
      composerDisclaimer
    });
  })
  .catch(() => showNotice('Agent settings are unavailable. Start or restart the backend and refresh this page.'));
