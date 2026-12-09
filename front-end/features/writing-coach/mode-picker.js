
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
