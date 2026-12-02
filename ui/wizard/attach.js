// Puts the New character window on the new view: built once the suite is mounted, answering the port's
// `open('story-block/new-character', payload)` itself (the page event is then never sent), closing the window when the chat changes.
// It is the name-and-skills window (play-wizard.js), available while Skills is on.

import { createPlayWorld } from './play-world.js';
import { createPlayWizard } from './play-wizard.js';
import { createPluginScreens } from './plugin-screen.js';

const WIZARD_ID = 'story-block/new-character';
const BUSY = 'The New character window is open already.';
const OFF = 'That window is not available now.';

/**
 * `attachWizard({ doc, ctx, sdk, suite })`: `ctx()` SillyTavern's live context, `sdk` Story Block's, `suite` mountSuite's handle ({ root, backStack,
 * open, close, isOpen }). → { open(id, payload, { onEnd }) → true (opened), a refusal, or false (not this view's window), destroy() }.
 */
export function attachWizard({ doc, ctx = () => null, sdk, suite, screens = null }) {
  const world = createPlayWorld({ sdk, ctx });
  const sheetCtx = () => ({ doc, backStack: suite?.backStack ?? null, sheetHost: suite?.root ?? null });
  // (the window's command, which the screen renderer sends with `{ cause: 'ui' }`, packs/template/render/view.js run)
  const command = (type, payload) => sdk.command(type, payload, { cause: 'ui' });
  const skillsOn = () => { try { return sdk?.view?.()?.feature?.('skills.enabled') === true; } catch { return false; } };
  const play = createPlayWizard({ query: world.query, command, readerName: world.readerName, chatId: world.chatId, sheetCtx });
  const plugin = createPluginScreens({ screens, sdk, sheetCtx });
  const closeAll = () => { play.close(); plugin.close(); };
  const types = ctx()?.eventTypes ?? ctx()?.event_types ?? {};
  if (types.CHAT_CHANGED) ctx()?.eventSource?.on?.(types.CHAT_CHANGED, closeAll);

  // The window is this view's to draw: true when it opened, or a refusal ({ ok: false, message }) the port hands back without the
  // page event (a second open while one is up, or Skills off); false for any other window.
  function open(id, _payload, { onEnd = null } = {}) {
    if (id !== WIZARD_ID) {
      // (any other id: a screen a registered module declares, drawn from its widget; false when none does)
      if (!screens?.find?.(id)) return false;
      if (!suite?.isOpen?.()) suite?.open?.('game');
      return plugin.open(id, _payload, { onEnd }) || { ok: false, code: 'FAILED', message: OFF };
    }
    if (play.isOpen()) return { ok: false, code: 'FAILED', message: BUSY };
    if (!skillsOn()) return { ok: false, code: 'FAILED', message: OFF };
    if (!suite?.isOpen?.()) suite?.open?.('game');
    return play.open() || { ok: false, code: 'FAILED', message: OFF };
  }

  return {
    open,
    destroy() {
      if (types.CHAT_CHANGED) ctx()?.eventSource?.removeListener?.(types.CHAT_CHANGED, closeAll);
      play.close();
      plugin.close();
    },
  };
}
