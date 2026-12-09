
/**
 * Chat API.
 *
 * Handles sending conversation messages to the backend
 * and processing the assistant's replies.
 */

/**
 * Requests an assistant reply for a conversation.
 *
 * @param {Object} chat - The conversation receiving the reply.
 * @param {Object} dependencies - Required application state and functions.
 */
export async function requestAssistantReply(chat, {
    CHAT_API_URL,
    sendingChatIds,
    render,
    persistChats,
    getChats,
    STORAGE_KEY,
    showNotice,
    updateSendButton,
    getActiveChatId,
    messageInput
}) {
    // Prevent multiple simultaneous requests for the same conversation.
    if (sendingChatIds.has(chat.id)) return;

    sendingChatIds.add(chat.id);
    render();

    // Send only the fields accepted by the backend.
    const requestMessages = chat.messages.map(({ role, content: messageContent }) => ({
        role,
        content: messageContent
    }));

    try {
        const response = await fetch(CHAT_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                mode: chat.mode,
                chat_id: chat.id,
                messages: requestMessages
            })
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

        persistChats(getChats(), STORAGE_KEY);
    } catch (error) {
        const message = error instanceof Error
            ? error.message
            : 'The chat request failed.';

        showNotice(`Could not get a reply: ${message}`);
    } finally {
        sendingChatIds.delete(chat.id);
        updateSendButton();
        render();

        if (getActiveChatId() === chat.id) {
            messageInput.focus();
        }
    }
}
