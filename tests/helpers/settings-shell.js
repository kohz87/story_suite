// Test helper: the Setup pages as the old Settings overlay's tests drive them (open, show, setQuery, close), built on the game screen's controller and pages.
import { createSetupController } from '../../ui/game/setup-controller.js';
import { setupPageBuilders } from '../../ui/game/setup-pages.js';
import { createGameScreen } from '../../ui/game/game-screen.js';

/**
 * Options as the removed overlay took them: `doc`, `host`, `settings`, `backStack`, `prefs`, `renderSection`, `onChange`, `onAction`, `onView`, `onClose`.
 * Returns { el, open(id?), close(), show(id), setQuery(text), isOpen(), destroy() }; `el` is the game screen, so `.spage`, `.sbar` and the rest are found in it.
 */
export function createSettingsOverlay(options = {}) {
  const { doc = globalThis.document, host = doc.body, settings = {}, backStack = null, prefs = null, renderSection = null, onChange, onAction, onView = null, onClose = null } = options;
  let screen = null;
  let opened = false;
  const setup = createSetupController({ snapshot: () => settings, view: (name, args) => onView?.(name, args) ?? null, actions: { onChange, onAction }, prefs, narrow: () => false, repaint: () => screen?.refresh(), renderSection, doc, backStack });
  const pages = setupPageBuilders(setup, { repaint: () => screen?.refresh() });
  screen = createGameScreen({ pages, setup, initial: 'settings', homeSub: () => ({}), onClose: () => api.close() });
  const api = {
    el: screen.el,
    open(id) {
      if (opened) return false;
      opened = true;
      host.appendChild(screen.el);
      if (id) api.show(id);
      return true;
    },
    close() { if (!opened) return false; opened = false; screen.el.remove(); onClose?.(); return true; },
    show(id) { if (!setup.open(id)) return false; screen.show(setup.state().top); return true; },
    setQuery(text) { setup.setQuery(text); screen.refresh(); },
    isOpen: () => opened,
    destroy() { api.close(); },
  };
  return api;
}
