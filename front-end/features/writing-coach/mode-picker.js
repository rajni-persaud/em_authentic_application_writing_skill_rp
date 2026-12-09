
/**
 * Writing mode picker.
 *
 * Handles opening and closing the writing mode selection modal,
 * including keyboard focus management.
 */

/**
 * Opens the writing mode picker.
 *
 * @param {HTMLElement} trigger - The element that opened the modal.
 * @param {Object} elements - Required modal elements.
 * @returns {HTMLElement} The element to restore focus to when closing.
 */
export function openModePicker(trigger, { modal, closeModalButton }) {
  const returnFocusTo = trigger || document.activeElement;

  modal.hidden = false;
  document.body.classList.add('modal-open');
  closeModalButton.focus();

  return returnFocusTo;
}

/**
 * Closes the writing mode picker and restores keyboard focus.
 *
 * @param {Object} elements - Required modal elements and focus target.
 */
export function closeModePicker({
  modal,
  returnFocusTo
}) {
  if (modal.hidden) return;

  modal.hidden = true;
  document.body.classList.remove('modal-open');
  returnFocusTo?.focus?.();
}


/**
 * Keeps keyboard focus inside the mode picker while it is open.
 *
 * @param {KeyboardEvent} event - The keyboard event.
 * @param {HTMLElement} modal - The mode picker modal.
 */
export function trapModePickerFocus(event, modal) {
  if (event.key !== 'Tab' || modal.hidden) return;

  const focusables = [
    ...modal.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary'
    )
  ].filter((element) => element.offsetParent !== null);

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
