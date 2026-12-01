// Keeps the reply sections' open or shut choice with the user's SillyTavern settings (extensionSettings.storySuite.ui.replyFolds), so it follows
// the user to another browser; the suite's other folds stay on the device (ui/runtime/prefs.js).

const OWN = /^reply\./u;
const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/** `ctx` (the live context, as a function) → the `{ get(), set(key, folded) }` store ui/port/sb-port.js takes as `prefs.device`; other keys are ignored. */
export function userFolds(ctx) {
  const live = () => { try { return ctx?.() ?? null; } catch { return null; } };
  return {
    get() {
      const saved = live()?.extensionSettings?.storySuite?.ui?.replyFolds;
      return isRec(saved) ? Object.fromEntries(Object.entries(saved).filter(([key, value]) => OWN.test(key) && typeof value === 'boolean')) : {};
    },
    set(key, folded) {
      const c = live();
      if (!isRec(c?.extensionSettings) || !OWN.test(String(key))) return false;
      const suite = (c.extensionSettings.storySuite ??= {});
      const ui = (suite.ui ??= {});
      ui.replyFolds = { ...(isRec(ui.replyFolds) ? ui.replyFolds : {}), [key]: folded === true };
      try { c.saveSettingsDebounced?.(); } catch { /* the choice lasts this page only */ }
      return true;
    },
  };
}
