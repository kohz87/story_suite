// Sends one Save of the Bag's Edit: the Bag's own changes as one `inventory.bagEdit`, then each story mount whose header was deleted or
// moved as the reader's `mounts.remove` or `mounts.edit` (their own commands, the reader's only, so the Bag Edit cannot send them), and a changed Outfit
// as the reader's `scene.you` (the outfit, an older `wearing` cleared so the worn row is exactly what was typed). A refusal stops there.

const PART = 'The rest of the Bag was saved: close this window and open Edit again.';

/**
 * `payload` (planBagText's, or null), `mounts` (its `[{ mount, where }]` or `[{ mount, remove }]`) and `outfit` (the new words, '' to clear, null: unchanged)
 * → the engine's result; `refresh()` runs after anything was
 * saved. A refusal after something was saved answers `{ ok: false, message, stale: true }`: the window's start text is no longer the Bag.
 */
export async function saveBagText(port, payload, mounts = [], refresh = () => {}, outfit = null) {
  let answer = null;
  let saved = false;
  for (const [type, args] of [...(payload ? [['inventory.bagEdit', payload]] : []), ...mounts.map(({ remove, ...move }) => [remove ? 'mounts.remove' : 'mounts.edit', move]), ...(typeof outfit === 'string' ? [['scene.you', { outfit, wearing: '' }]] : [])]) {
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
