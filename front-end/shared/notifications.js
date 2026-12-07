/**
 * Shared notification functions used across frontend features.
 */

/**
 * Displays a temporary notification message.
 *
 * Creates the notification element if one does not already exist.
 * Removes the notification automatically after 4.2 seconds.
 *
 * @param {string} message - The message to display.
 */
export function showNotice(message) {
  let notice = document.querySelector('.temporary-notice');

  if (!notice) {
    notice = document.createElement('div');
    notice.className = 'temporary-notice';
    notice.setAttribute('role', 'status');
    document.body.append(notice);
  }

  notice.textContent = message;

  window.clearTimeout(showNotice.timeoutId);

  showNotice.timeoutId = window.setTimeout(() => {
    notice.remove();
  }, 4200);
}
