// The Prompts and card section as a page uses it: what is kept between redraws, and each action sent to the port with its answer shown (a block's text is edited in the edit window).
import { renderPromptBlocksSection } from './page.js';

/** `ctx`: { view(name), onAction(key, value), repaint() }. Returns `() => node | null`, to call each time the page is drawn. */
export function createPromptBlocksSection(ctx) {
  const local = { notes: {}, busy: false, error: '' };
  const redraw = () => ctx.repaint?.();

  // One action: `done()` after it worked; a failure's words go to `say(text)`. → a promise of the failure's words, or null when it worked (the edit window shows them).
  function write(key, value, done, say) {
    Object.assign(local, { busy: true });
    say('');
    redraw();
    let failed = null;
    const fail = text => { failed = text; say(text); };
    return Promise.resolve(ctx.onAction?.(key, value))
      .then(answer => { if (answer?.ok === false) fail(`Not saved: ${answer.message ?? '?'}`); else done(); }, error => fail(`Not saved: ${error?.message ?? error}`))
      .finally(() => { local.busy = false; redraw(); })
      .then(() => failed);
  }
  const onBlock = (key, id, value, words) => write(key, value, () => { local.notes[id] = words; }, text => { local.notes[id] = text; });
  const onCard = (key, value) => write(key, value, () => { local.error = ''; }, text => { local.error = text; });
  // (an own field's add, edit and remove answer in their window: the failure's words come back to it, not to the page)
  const inWindow = (key, value) => write(key, value, () => {}, () => {});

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
    window: ctx,
    rowOf,
    save: (id, scope, text) => onBlock('tools.prompt.save', id, { id, text, scope }, 'Saved. It applies from the next reply.'),
    reset,
    useNew,
    keep: (id, scope) => onBlock('tools.prompt.keep', id, { id, scope }, 'Your text is kept.'),
    card: {
      toggle: (id, on) => onCard('tools.card.toggle', { id, on }),
      move: (id, to) => onCard('tools.card.move', { id, to }),
      add: value => inWindow('tools.card.add', value),
      edit: (id, value) => inWindow('tools.card.edit', { id, ...value }),
      remove: id => inWindow('tools.card.remove', { id }),
    },
  };

  return () => {
    const view = ctx.view?.('promptBlocks') ?? null;
    return renderPromptBlocksSection(view, { ...local, ...actions });
  };
}
