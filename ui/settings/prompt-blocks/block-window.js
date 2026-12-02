// The prompt block's edit window: its text in a roomy box, the built-in text on request, a "This chat only" choice, Reset to default, and Save / Cancel at the bottom.
import { h } from '../../kit/dom.js';
import { openEditWindow } from '../../kit/edit-window.js';
import { editArea } from '../../kit/edit-field.js';

// What Reset does in the chosen scope, as its label and tooltip: what is sent next is not always the built-in text.
function resetWords(row, scope) {
  if (scope === 'chat' && row.source === 'chat' && row.hasGlobal) return ['Use all-chats text', 'Remove this chat\'s text; your all-chats text applies'];
  if (scope === 'chat' && row.source === 'global') return ['Reset to default', 'Use the built-in text in this chat only'];
  return ['Reset to default', 'Put the built-in text back'];
}

/**
 * Opens the window for `row` (a row of promptBlocksView) titled `title`; `values` is the tokens line. `state` = the section's actions (save, reset) and `state.window` (the window's { doc, backStack }).
 * Save sends the text in the chosen scope; Reset sends the reset; each closes the window when it worked and shows the failure's words in it when not. → the window handle.
 */
export function openBlockWindow(row, state, title, values) {
  let scope = row.source === 'chat' ? 'chat' : 'global';
  let win = null;
  const box = editArea({ value: row.raw, rows: 12 });
  box.setAttribute('aria-label', title);
  if (values) box.title = values;
  const chatOnly = h('input', { type: 'checkbox', checked: scope === 'chat', 'aria-label': 'This chat only' });
  const reset = h('button', { type: 'button', class: 'ew-btn', dataset: { act: 'reset' }, onClick: () => runReset() });
  const showDefault = h('button', { type: 'button', class: 'ew-btn', dataset: { act: 'show-default' }, 'aria-expanded': 'false', onClick: () => toggleDefault() }, 'Show default');
  const builtIn = h('div', { class: 'ew-note', dataset: { builtIn: '' }, hidden: true }, h('small', 'Built-in text'), h('div', null, row.defaultRaw), values ? h('small', null, values) : null);
  const words = () => {
    const [label, tip] = resetWords(row, scope);
    reset.textContent = label;
    reset.title = tip;
    reset.disabled = state.busy === true || row.source === 'default';
  };
  const toggleDefault = () => {
    const on = builtIn.hasAttribute('hidden');
    if (on) builtIn.removeAttribute('hidden'); else builtIn.setAttribute('hidden', '');
    showDefault.setAttribute('aria-expanded', String(on));
  };
  chatOnly.addEventListener('change', () => { scope = chatOnly.checked ? 'chat' : 'global'; words(); });
  async function runReset() {
    const failed = await state.reset(row.id, scope);
    if (failed) win.setError(failed); else win.close();
  }
  words();
  win = openEditWindow(state.window ?? {}, {
    id: 'prompt-block',
    title,
    content: [
      box,
      h('div', { class: 'ew-row' }, reset, showDefault, h('label', { class: 'ew-check' }, chatOnly, h('span', 'This chat only'))),
      builtIn,
      row.format ? h('div', { class: 'ew-note' }, h('small', 'Format the code reads (fixed)'), h('code', row.format)) : null,
    ],
    onSave: async ({ setError }) => {
      const failed = await state.save(row.id, scope, box.value);
      if (failed) { setError(failed); return false; }
      return true;
    },
  });
  return win;
}
