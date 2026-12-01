/// <reference lib="dom" />
export function mountShell(doc, app) {
    const status = doc.querySelector('[data-shell-status]');
    if (!status || doc.documentElement.dataset.app !== app)
        throw new Error('Shell mismatch');
    status.textContent = 'Interface loaded. Gameplay and authoring are not available yet.';
    status.dataset.ready = 'true';
}
