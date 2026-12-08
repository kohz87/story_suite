// Sends one Save of the Bag's Edit: the Bag's own changes as one `inventory.bagEdit`, then each story mount whose header moved as the
// reader's `mounts.edit` (its own command, the reader's only, so the Bag Edit cannot send it). A refusal stops there.

const PART = 'The rest of the Bag was saved: close this window and open Edit again.';

/**
 * `payload` (planBagText's, or null) and `mounts` (its `[{ mount, where }]`) → the engine's result; `refresh()` runs after anything was
 * saved. A refusal after something was saved answers `{ ok: false, message, stale: true }`: the window's start text is no longer the Bag.
 */
export async function saveBagText(port, payload, mounts = [], refresh = () => {}) {
  let answer = null;
  let saved = false;
  for (const [type, args] of [...(payload ? [['inventory.bagEdit', payload]] : []), ...mounts.map(move => ['mounts.edit', move])]) {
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
