// The Prompts and card section as a page uses it: what is open and typed, kept between redraws, and each action sent to the port with its answer shown.
import { renderPromptBlocksSection } from './page.js';

/** `ctx`: { view(name), onAction(key, value), repaint() }. Returns `() => node | null`, to call each time the page is drawn. */
export function createPromptBlocksSection(ctx) {
  const local = { open: null, draft: {}, scope: {}, showing: {}, notes: {}, busy: false, error: '', form: null };
  const redraw = () => ctx.repaint?.();

  // One action: `done()` after it worked; a failure's words go to `say(text)`.
  function write(key, value, done, say) {
    Object.assign(local, { busy: true });
    say('');
    redraw();
    Promise.resolve(ctx.onAction?.(key, value))
      .then(answer => { if (answer?.ok === false) say(`Not saved: ${answer.message ?? '?'}`); else done(); }, error => say(`Not saved: ${error?.message ?? error}`))
      .finally(() => { local.busy = false; redraw(); });
  }
  const forget = id => { delete local.draft[id]; delete local.scope[id]; delete local.showing[id]; if (local.open === id) local.open = null; };
  const onBlock = (key, id, value, words) => write(key, value, () => { forget(id); local.notes[id] = words; }, text => { local.notes[id] = text; });
  const onCard = (key, value, closes = false) => write(key, value, () => { if (closes) local.form = null; }, text => { local.error = text; });

  const rowOf = id => ctx.view?.('promptBlocks')?.groups?.flatMap(group => group.rows).find(row => row.id === id) ?? null;
  // What is sent after a reset, in words (read from the row as it was before the reset).
  const afterReset = (row, scope) => {
    if (scope === 'chat' && row?.source === 'chat' && row.hasGlobal) return 'This chat now uses your all-chats text.';
    if (scope === 'chat' && row?.source === 'global') return 'This chat uses the built-in text; other chats keep your all-chats text.';
    return 'The built-in text is back.';
  };
  const reset = (id, scope) => onBlock('tools.prompt.reset', id, { id, scope }, afterReset(rowOf(id), scope));
  // Use new, for a text of this chat over an all-chats one: removing it would send that one, so this chat is set to the built-in text.
  const useNew = (id, scope) => {
    const row = rowOf(id);
    if (scope !== 'chat' || !row?.hasGlobal) return reset(id, scope);
    return onBlock('tools.prompt.save', id, { id, text: row.defaultRaw, scope }, 'This chat uses the new built-in text.');
  };

  const actions = {
    setOpen: id => { if (local.open) forget(local.open); local.open = id; redraw(); },
    type: (id, text) => { local.draft[id] = text; },
    setScope: (id, scope) => { local.scope[id] = scope; redraw(); },
    toggleDefault: id => { local.showing[id] = !local.showing[id]; redraw(); },
    save: (id, scope) => onBlock('tools.prompt.save', id, { id, text: local.draft[id], scope }, 'Saved. It applies from the next reply.'),
    reset,
    useNew,
    keep: (id, scope) => onBlock('tools.prompt.keep', id, { id, scope }, 'Your text is kept.'),
    card: {
      toggle: (id, on) => onCard('tools.card.toggle', { id, on }),
      move: (id, to) => onCard('tools.card.move', { id, to }),
      openForm: field => { Object.assign(local, { error: '', form: { id: field?.id ?? null, name: field?.label ?? '', keep: field?.keep ?? '' } }); redraw(); },
      closeForm: () => { Object.assign(local, { error: '', form: null }); redraw(); },
      add: value => onCard('tools.card.add', value, true),
      edit: (id, value) => onCard('tools.card.edit', { id, ...value }, true),
      remove: id => onCard('tools.card.remove', { id }, true),
    },
  };

  return () => {
    const view = ctx.view?.('promptBlocks') ?? null;
    // A box the reader has not typed in follows the stored text.
    for (const row of view?.groups?.flatMap(group => group.rows) ?? []) if (local.draft[row.id] === row.raw) delete local.draft[row.id];
    return renderPromptBlocksSection(view, { ...local, ...actions });
  };
}
