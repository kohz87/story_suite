// Test helper: opens the Settings overlay with the section hook and returns one page as the user would see it (`tool(key)` opens a Diagnostics tool).
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { buildSettings } from '../../../../ui/fixtures/settings.js';
import { renderSettingsSection } from '../../../../ui/settings/sections/index.js';
import { createSettingsOverlay } from '../../../helpers/settings-shell.js';

/** Returns { el, ov, calls, settings, sec, page(id) } over `buildSettings()` merged with `extra`; `hooks.onAction` replaces the recording one. */
export function mountSettings(extra = {}, hooks = {}) {
  const doc = installFakeDom();
  const settings = { ...buildSettings(), ...extra };
  const calls = [];
  const ov = createSettingsOverlay({
    doc, settings, renderSection: renderSettingsSection,
    onChange: hooks.onChange ?? ((k, v) => calls.push(['c', k, v])), onAction: hooks.onAction ?? ((k, l) => { calls.push(['a', k, l]); }), ...(hooks.onView ? { onView: hooks.onView } : {}),
  });
  ov.open();
  const sec = id => settings.sections.find(s => s.id === id);
  const page = (id) => { ov.show(id); return ov.el.querySelector('.spage'); };
  // A Diagnostics tool, opened from the page (a new draw each call).
  const tool = key => { page('diagnostics').querySelector(`[data-tool="${key}"]`).click(); return ov.el.querySelector('.spage'); };
  // The Packs page with every pack's box open (its actions, lorebook and card rows show then); an open box stays open over redraws.
  const packsPage = () => {
    let el = page('packs');
    for (;;) {
      const closed = el.querySelectorAll('.pkbox[data-pack] button.pkhead').find(b => b.getAttribute('aria-expanded') === 'false');
      if (!closed) return el;
      closed.click();
      el = ov.el.querySelector('.spage');
    }
  };
  return { el: ov.el, ov, calls, settings, sec, page, tool, packsPage };
}
