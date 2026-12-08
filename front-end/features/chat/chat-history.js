
/**
 * Chat history storage.
 *
 * Handles loading and saving conversations using browser localStorage.
 */

import { showNotice } from '../../shared/notifications.js';

/**
 * Loads saved conversations from localStorage.
 *
 * @param {string} storageKey - The localStorage key.
 * @param {Object} modes - Supported writing modes.
 * @returns {Array} Valid saved conversations.
 */
export function readChats(storageKey, modes) {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) || '[]');

    return Array.isArray(parsed)
      ? parsed.filter(
          (chat) =>
            chat &&
            modes[chat.mode] &&
            Array.isArray(chat.messages)
        )
      : [];
  } catch {
    return [];
  }
}

/**
 * Saves conversations to localStorage.
 *
 * @param {Array} chats - Conversations to save.
 * @param {string} storageKey - The localStorage key.
 */
export function persistChats(chats, storageKey) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(chats));
  } catch {
    showNotice(
      'This browser could not save chat history. You can keep using this page until it is closed.'
    );
  }
}
