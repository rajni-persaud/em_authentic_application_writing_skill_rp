
/**
 * Mobile sidebar controls.
 *
 * Handles opening and closing the navigation sidebar on smaller screens.
 */

/**
 * Opens the mobile sidebar and displays its background scrim.
 *
 * @param {HTMLElement} sidebar - The navigation sidebar.
 * @param {HTMLElement} mobileScrim - The overlay behind the sidebar.
 */
export function openMobileSidebar(sidebar, mobileScrim) {
  sidebar.classList.add('open');
  mobileScrim.hidden = false;
}

/**
 * Closes the mobile sidebar and hides its background scrim.
 *
 * @param {HTMLElement} sidebar - The navigation sidebar.
 * @param {HTMLElement} mobileScrim - The overlay behind the sidebar.
 */
export function closeMobileSidebar(sidebar, mobileScrim) {
  sidebar.classList.remove('open');
  mobileScrim.hidden = true;
}
