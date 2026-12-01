// The Prompts and card page's commands for the port: a block's text saved, reset or kept, and the play card's fields, through the prompt actions.

const FAILED = { ok: false, code: 'FAILED' };

// Each key under `settings.action` → the prompt action it calls with its value.
const ACTIONS = Object.freeze({
  'tools.prompt.save': (a, v) => a.set(v.id, v.text, v.scope),
  'tools.prompt.reset': (a, v) => a.reset(v.id, v.scope),
  'tools.prompt.keep': (a, v) => a.keep(v.id, v.scope),
  'tools.card.toggle': (a, v) => a.cardToggle(v.id, v.on),
  'tools.card.move': (a, v) => a.cardMove(v.id, v.to),
  'tools.card.add': (a, v) => a.cardAdd({ name: v.name, keep: v.keep }),
  'tools.card.edit': (a, v) => a.cardEdit(v.id, { name: v.name, keep: v.keep }),
  'tools.card.remove': (a, v) => a.cardRemove(v.id),
});

/**
 * `settings.action` with a key above runs it on `writes.prompts`. → { ok: true } or a failure with the words the page shows. Any other command is not
 * ours: null.
 */
export function promptsCommand(type, payload, writes) {
  const key = String(payload?.key ?? '');
  if (type !== 'settings.action' || !Object.hasOwn(ACTIONS, key)) return null;
  if (!writes?.prompts) return { ...FAILED, message: 'The prompts cannot be changed here.' };
  const answer = ACTIONS[key](writes.prompts, payload.value ?? {});
  return answer?.ok === false ? { ...FAILED, message: answer.message } : { ok: true };
}
