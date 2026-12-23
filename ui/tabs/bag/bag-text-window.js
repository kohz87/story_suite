// Opens the Bag's Edit (H20; H22 Bag v4): the whole Bag as Inventory Block text in the shared edit window ("Edit the Bag"), the format's
// help line with Copy / Paste / Undo all, the text on the left (bag-text-editor.js) and the Bag as it will look on the right, each person's
// load first (bag-text-preview.js); on a phone Text | Preview switch between them. Save sends the whole edit as one inventory.bagEdit
// (planBagText; the purse line's change too, H25; a story mount's moved header goes with it) and waits while a line cannot be read; Cancel drops it. Styles: ui/css/bag-text-edit.css.

import { h } from '../../kit/dom.js';
import { openEditWindow } from '../../kit/edit-window.js';
import { editField, editInput } from '../../kit/edit-field.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { bagTextEditor } from './bag-text-editor.js';
import { paintLine } from './bag-text-paint.js';
import { bagTextPreview } from './bag-text-preview.js';
import { bagTextChips } from './bag-text-chips.js';
import { bagTextStatus } from './bag-text-status.js';
import { textLoads } from '../../../modules/inventory/bag-tree-loads.js';
import { weighText } from '../../../modules/inventory/bag-weigh.js';
import { purseWords } from '../../../modules/inventory/bag-text-purse.js';

const code = text => h('code', null, text);
// (as many letters as the outfit keeps: YOU_SHORT_CHARS of modules/scene)
const OUTFIT_MOST = 120;
const OUTFIT_HINT = 'How your clothes look, besides the gear listed below. The narrator is told it every reply and may change it as the story goes; left empty, the narrator writes a new one.';

/**
 * Opens the window for `model` (the `inventory.bagEdit` answer). ctx = the edit window's (`doc`, `backStack`, `sheetHost`, `lift`). `reader`
 * names your Equipment group; `outfit` (the worn row's words, or null: no field) fills the Outfit field; `onSave(payload, mounts, outfit)` sends the edit
 * (`payload` null when only mounts moved; `mounts` planBagText's; `outfit` the new words, or null when unchanged) and
 * answers the engine's result (`{ ok: false, message }` keeps the window open with the message; with `stale` Save stays off: part of it was
 * saved). Returns the window handle with `text()` and `set(text)`.
 */
export function openBagText(ctx, model, { reader = '', outfit = null, onSave = null, clipboard } = {}) {
  const start = bagText(model, { reader });
  const people = { reader, people: model?.people ?? [] };
  let plan = planBagText(model, start, start.text, people);
  let win = null;
  let stale = false;
  const preview = bagTextPreview({ ...people, here: model?.here ?? '' });
  const editor = bagTextEditor({ text: start.text, onInput: () => update(), paint: raw => paintLine(raw, (model?.people ?? []).map(person => person.name)) });
  const set = text => { editor.box.value = text; update(); };
  const dress = typeof outfit === 'string' ? editInput({ value: outfit, maxLength: OUTFIT_MOST, name: 'outfit' }) : null;
  const dressed = () => (dress && dress.value.trim() !== outfit.trim() ? dress.value.trim() : null);
  const { chips, ask } = bagTextChips({ text: () => editor.box.value, set, start: start.text, clipboard });
  const root = h('div', { class: 'bt-root', dataset: { show: 'text' } });
  const tab = (label, show) => h('button', { type: 'button', class: show === 'text' ? 'on' : '', 'aria-pressed': String(show === 'text'), dataset: { show }, onClick: () => {
    root.dataset.show = show;
    for (const other of root.querySelectorAll('.bt-seg button')) {
      other.classList.toggle('on', other.dataset.show === show);
      other.setAttribute('aria-pressed', String(other.dataset.show === show));
    }
  } }, label);
  root.append(
    h('div', { class: 'bt-bar' },
      h('span', { class: 'bt-how' }, code('[Group > Sub]'), ' starts a group · ', code('Item | Qty | Note'), ' is an item · ', code('(rare)'), ' after a name sets its rarity · ', code('| weight: 6'), ' at the end sets what one weighs · roots: Inventory > person (> Equipment: what they wear or wield), Place > place · ', code('| 10'), ' on a sub-group makes a bag or mount · ', code('| 40 | dapple-grey filly | age: 4 years'), ' describes a mount of the story · ', code('| base'), ' on a place marks it as your base'),
      chips,
      h('div', { class: 'bt-seg', role: 'group', 'aria-label': 'Show' }, tab('Text', 'text'), tab('Preview', 'preview'))),
    ask,
    ...(dress ? [h('div', { class: 'bt-outfit' }, editField('Outfit', dress, { hint: OUTFIT_HINT }))] : []),
    h('div', { class: 'bt-split' }, editor.el, preview.el));
  const status = h('span', { class: 'bt-status' });

  function update() {
    plan = planBagText(model, start, editor.box.value, people);
    editor.paint(editor.box.value, plan.errors);
    const loads = textLoads(plan.parsed, model, reader);
    preview.draw(plan.parsed, plan.fresh, loads, Number.isFinite(plan.purse) ? purseWords(plan.purse, model?.currency) : '', weighText(plan.parsed, model));
    const next = bagTextStatus(plan, loads);
    status.replaceChildren(next.el);
    // (after a Save that only partly worked the window's text is no longer the Bag: its message stays and Save stays off)
    if (!stale) win?.setError('');
    win?.setSaveEnabled(next.ok && !stale);
  }

  function save() {
    if (plan.errors.length || stale) return false;
    const words = dressed();
    if (!plan.payload && !plan.mounts.length && words === null) return true;
    return Promise.resolve(onSave?.(plan.payload, plan.mounts, words)).then(answer => {
      if (answer?.ok === false) {
        // (the shared window turns Save back on when a save ends: turned off again after it)
        if (answer.stale) { stale = true; win.setSaveEnabled(false); setTimeout(() => win.setSaveEnabled(false), 0); }
        win.setError(answer.message || 'The Bag could not be changed.');
        return false;
      }
      return true;
    });
  }

  // (the focus stays on the window, not in the text: on a phone a focused text box would put the keyboard over the Bag at once)
  win = openEditWindow(ctx, { id: 'bag-edit', title: 'Edit the Bag', content: root, onSave: save, focus: false });
  win.el.classList.add('bt-win');
  win.el.querySelector('.ew-foot')?.prepend(status);
  update();
  return { ...win, text: () => editor.box.value, set };
}
