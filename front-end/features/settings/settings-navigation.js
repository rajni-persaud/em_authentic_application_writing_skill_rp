
/**
 * Sets up navigation between the main settings sections.
 *
 * @param {object} elements - Settings navigation elements.
 */
export function setupSettingsNavigation({
  settingsNavItems,
  settingsPanels,
}) {
  settingsNavItems.forEach(button => {
    button.addEventListener('click', () => {
      const target = button.dataset.settingsTarget;

      settingsNavItems.forEach(item => {
        const isActive = item === button;

        item.classList.toggle('active', isActive);

        if (isActive) {
          item.setAttribute('aria-current', 'page');
        } else {
          item.removeAttribute('aria-current');
        }
      });

      settingsPanels.forEach(panel => {
        panel.hidden = panel.dataset.settingsPanel !== target;
      });
    });
  });
}
