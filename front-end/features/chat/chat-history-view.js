/**
 * Chat history view.
 *
 * Handles displaying conversations in the sidebar, including search,
 * pinned and recent sections, and conversation action menus.
 */

/**
 * Renders the conversation list in the sidebar.
 *
 * @param {Object} dependencies - State, DOM elements, and functions
 * required to render and manage the conversation list.
 */
export function renderChatHistory({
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
    onToggleChatPin,
    onToggleChatArchive,
    showArchived,
    onShowArchived,
    onSelectChat
}) {
    // Recreate the sidebar buttons from current chat state. Each button switches
    // the active conversation without deleting or changing other chats.
    historyEl.replaceChildren();
    const searchTerm = chatSearchInput.value.trim().toLowerCase();

    const archivedChatCount = chats.filter((chat) => chat.archived).length;
    if (showArchived || archivedChatCount > 0) {
        const viewButton = document.createElement('button');
        viewButton.type = 'button';
        viewButton.className = 'history-view-toggle';
        viewButton.setAttribute('aria-pressed', String(showArchived));
        viewButton.addEventListener('click', () => onShowArchived(!showArchived));

        if (showArchived) {
            viewButton.textContent = '← All chats';
        } else {
            const archiveIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            archiveIcon.setAttribute('viewBox', '0 0 24 24');
            archiveIcon.setAttribute('aria-hidden', 'true');
            archiveIcon.innerHTML = '<rect x="3" y="4" width="18" height="5" rx="1"></rect><path d="M5 9v10h14V9M10 13h4"></path>';

            const label = document.createElement('span');
            label.textContent = 'Archived chats';
            viewButton.append(archiveIcon, label);
        }

        historyEl.append(viewButton);
    }

    const visibleChats = chats.filter((chat) => Boolean(chat.archived) === showArchived).filter((chat) => {
        const title = chat.title || MODES[chat.mode].label;
        return title.toLowerCase().includes(searchTerm);
    });

    if (visibleChats.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'history-empty';
        empty.textContent = searchTerm
            ? 'No matching conversations found.'
            : (showArchived ? 'No archived conversations.' : 'Your new conversations will appear here.');
        historyEl.append(empty);
        return;
    }

    let currentSection = null;

    const sortedChats = [...visibleChats].sort((a, b) => {
        return Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    });

    for (const chat of sortedChats) {

        const section = showArchived ? 'Archived' : (chat.pinned ? 'Pinned' : 'Recent');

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
            onSelectChat(chat.id);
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
            ...(!showArchived ? [{
                action: 'pin',
                label: chat.pinned ? 'Unpin chat' : 'Pin chat',
                icon: '<svg viewBox="0 0 24 24"><path d="M16 3.5 20.5 8l-4 1-4 4-1 4-4-4 4-1 4-4 1-4.5Z"/><path d="m10 14-6 6"/></svg>'
            }] : []),
            {
                action: 'rename',
                label: 'Rename',
                icon: '<svg viewBox="0 0 24 24"><path d="m14 5 5 5M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4z"/></svg>'
            },
            {
                action: 'archive',
                label: showArchived ? 'Unarchive' : 'Archive',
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
                    dropdown.hidden = true;
                    menuButton.setAttribute('aria-expanded', 'false');

                    onToggleChatPin(chat);
                }

                else if (item.action === 'archive') {
                    dropdown.hidden = true;
                    menuButton.setAttribute('aria-expanded', 'false');
                    onToggleChatArchive(chat);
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


/**
 * Sets up dismissal of conversation action menus.
 *
 * Closes open dropdown menus when the user clicks outside
 * a conversation row and resets their accessibility state.
 */
export function setupChatHistoryDismissal() {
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
}
