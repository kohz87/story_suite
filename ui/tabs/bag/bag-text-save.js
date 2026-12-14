// Sends one Save of the Bag's Edit: the Bag's own changes as `inventory.bagEdit` (the new things that stand alone in ones of their own, bag-save-split.js), then each story mount whose header was deleted or
// moved as the reader's `mounts.remove` or `mounts.edit` (their own commands, the reader's only, so the Bag Edit cannot send them). A refusal stops there.

import { splitSave } from '../../../modules/inventory/bag-save-split.js';

const PART = 'The rest of the Bag was saved: close this window and open Edit again.';

/**
 * `payload` (planBagText's, or null) and `mounts` (its `[{ mount, where }]` or `[{ mount, remove }]`) → the engine's result; `refresh()` runs after anything was
 * saved. A refusal after something was saved answers `{ ok: false, message, stale: true }`: the window's start text is no longer the Bag.
 */
export async function saveBagText(port, payload, mounts = [], refresh = () => {}) {
  let answer = null;
  let saved = false;
  for (const [type, args] of [...(payload ? splitSave(payload).map(each => ['inventory.bagEdit', each]) : []), ...mounts.map(({ remove, ...move }) => [remove ? 'mounts.remove' : 'mounts.edit', move])]) {
    answer = await port.command(type, args);
    if (answer?.ok === false) {
      if (!saved) return answer;
      refresh();
      return { ok: false, message: `${answer.message ?? ''} ${PART}`.trim(), stale: true };
    }
    saved = true;
  }
  if (saved) refresh();
  return answer;
}
