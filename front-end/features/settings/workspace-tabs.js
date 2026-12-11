
/**
 * Sets up navigation between workspace tabs.
 *
 * @param {object} elements - Workspace tab and panel elements.
 */
export function setupWorkspaceTabs({
  workspaceTabs,
  workspacePanels,
}) {
  workspaceTabs.forEach(button => {
    button.addEventListener('click', () => {
      const target = button.dataset.workspaceTarget;

      workspaceTabs.forEach(tab => {
        const isActive = tab === button;

        tab.classList.toggle('active', isActive);

        if (isActive) {
          tab.setAttribute('aria-current', 'page');
        } else {
          tab.removeAttribute('aria-current');
        }
      });

      workspacePanels.forEach(panel => {
        panel.hidden = panel.dataset.workspacePanel !== target;
      });
    });
  });
}
