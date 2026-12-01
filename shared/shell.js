/// <reference lib="dom" />
export function mountShell(doc, app) {
    const status = doc.querySelector('[data-shell-status]');
    if (!status || doc.documentElement.dataset.app !== app)
        throw new Error('Shell mismatch');
    status.textContent = 'Interface loaded. Gameplay and authoring are not available yet.';
    status.dataset.ready = 'true';
    const offline = doc.querySelector('[data-offline-status]');
    if (offline && offline !== status)
        void prepareOffline(doc, app, offline);
}
/** Install only the worker belonging to this interface. Never register at the site root. */
export async function prepareOffline(doc, app, status) {
    const win = doc.defaultView;
    const show = (state, message) => { status.dataset.offlineState = state; status.textContent = message; };
    let scope;
    try {
        scope = new URL('./', doc.URL);
    }
    catch {
        show('unavailable', 'Offline setup unavailable. The online interface remains usable.');
        return;
    }
    const script = new URL('sw.js', scope);
    let sw;
    try {
        sw = win?.navigator.serviceWorker;
    }
    catch { /* Browser policy denied access. */ }
    if (!win?.isSecureContext || !sw || !scope.pathname.endsWith('/' + app + '/')) {
        show('unavailable', 'Offline setup unavailable. The online interface remains usable.');
        return;
    }
    const controlled = () => sw.controller?.scriptURL === script.href;
    const render = (registration) => {
        if (controlled())
            show('controlled', 'Offline shell controller active. Open both interfaces online once before going offline.');
        else if (registration?.active)
            show('installed', 'Offline shell installed. Reload this interface once while online.');
        else if (registration?.installing || registration?.waiting)
            show('preparing', 'Preparing offline shell. Keep this page open while online.');
        else
            show('unavailable', 'Offline setup unavailable. Reconnect and reload to retry.');
    };
    if (controlled())
        render();
    else
        show('preparing', 'Preparing offline shell. Keep this page open while online.');
    try {
        const registration = await sw.register(script.href, { scope: scope.href, updateViaCache: 'none' });
        if (registration.scope !== scope.href)
            throw Error('Unexpected offline scope');
        const observe = () => {
            render(registration);
            registration.installing?.addEventListener('statechange', () => render(registration));
        };
        sw.addEventListener('controllerchange', () => render(registration));
        registration.addEventListener('updatefound', observe);
        observe();
    }
    catch {
        render();
    }
}
