// The prompt editor's own state on Settings › Prompts and card: which prompt is open, what is typed, and what Save or Reset answered.
import { renderPrompts } from './prompts.js';

/** `ctx` = the overlay's { onAction, view(name), repaint() }. Returns `() => nodes` (none while the host has no prompts to show). */
export function createPromptsCard(ctx) {
  const state = { open: null, draft: {}, busy: false, notes: {} };
  const redraw = () => ctx.repaint?.();
  const ask = (key, value) => Promise.resolve(ctx.onAction?.(key, value));
  // A prompt's Save or Reset: the answer's words on its row; a saved prompt closes its box, and the row is drawn again from the stored text.
  function write(key, id, value, done) {
    Object.assign(state, { busy: true, notes: { ...state.notes, [id]: '' } });
    redraw();
    ask(key, value).then(answer => {
      if (answer?.ok === false) { state.notes[id] = `Not saved: ${answer.message ?? '?'}`; return; }
      state.notes[id] = done;
      delete state.draft[id];
      if (state.open === id) state.open = null;
    }, error => { state.notes[id] = `Not saved: ${error?.message ?? error}`; }).finally(() => { state.busy = false; redraw(); });
  }
  const actions = {
    setOpen: id => { if (state.open) delete state.draft[state.open]; state.open = id; redraw(); },
    type: (id, text) => { state.draft[id] = text; },
    save: id => write('tools.prompt.save', id, { id, text: state.draft[id] }, 'Saved.'),
    reset: id => write('tools.prompt.reset', id, { id }, 'The built-in text is back.'),
  };
  return () => [renderPrompts(ctx.view?.('prompts') ?? null, { ...state, ...actions })].filter(Boolean);
}
