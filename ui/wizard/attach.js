// Puts the screens a plug-in module declares on the new view: built once the suite is mounted, answering the port's `open(id, payload)` for
// those screens itself (the page event is then never sent), and closing them when the chat changes.

import { createPluginScreens } from './plugin-screen.js';

const OFF = 'That window is not available now.';

/**
 * `attachScreens({ doc, ctx, sdk, suite, screens })`: `ctx()` SillyTavern's live context, `sdk` Story Block's, `suite` mountSuite's handle ({ root, backStack,
 * open, close, isOpen }). → { open(id, payload, { onEnd }) → true (opened), a refusal, or false (not this view's window), destroy() }.
 */
export function attachScreens({ doc, ctx = () => null, sdk, suite, screens = null }) {
  const sheetCtx = () => ({ doc, backStack: suite?.backStack ?? null, sheetHost: suite?.root ?? null });
  const plugin = createPluginScreens({ screens, sdk, sheetCtx });
  const types = ctx()?.eventTypes ?? ctx()?.event_types ?? {};
  if (types.CHAT_CHANGED) ctx()?.eventSource?.on?.(types.CHAT_CHANGED, plugin.close);

  // A screen a registered module declares, drawn from its widget: true when it opened, a refusal the port hands back without the page event, or false for any other id.
  function open(id, payload, { onEnd = null } = {}) {
    if (!screens?.find?.(id)) return false;
    if (!suite?.isOpen?.()) suite?.open?.('now');
    return plugin.open(id, payload, { onEnd }) || { ok: false, code: 'FAILED', message: OFF };
  }

  return {
    open,
    destroy() {
      if (types.CHAT_CHANGED) ctx()?.eventSource?.removeListener?.(types.CHAT_CHANGED, plugin.close);
      plugin.close();
    },
  };
}
