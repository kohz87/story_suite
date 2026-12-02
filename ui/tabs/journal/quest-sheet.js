// Builds the Edit quest form's fields (title, what it is, step, due date, reward, difficulty, and the Put in focus / Give up / Delete buttons) for the edit window; its Save reads the patch back with `patch()`.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { editField, editInput, editSelect, editArea } from '../../kit/edit-field.js';

const DIFFICULTIES = ['easy', 'normal', 'hard'];

/** Returns only the fields that differ from the quest; a blank title or summary keeps the old text. */
export function questPatch(quest, values) {
  const patch = {};
  const title = (values.title ?? '').trim();
  const summary = (values.summary ?? '').trim();
  if (title && title !== quest.title) patch.title = title;
  if (summary && summary !== quest.summary) patch.summary = summary;
  const step = values.stepIndex === '' || values.stepIndex == null ? NaN : Number(values.stepIndex);
  if (Number.isInteger(step) && step >= 0 && step < quest.steps.length && step !== quest.stepIndex) patch.stepIndex = step;
  if ('due' in values) {
    const due = (values.due ?? '').trim();
    if ((due || null) !== (quest.due?.date ?? null)) patch.due = due || null;
  }
  if ('reward' in values) {
    const reward = (values.reward ?? '').trim();
    const was = quest.reward ?? '';
    if (reward !== was) patch.reward = reward || null;
  }
  if (values.difficulty && values.difficulty !== quest.difficulty) patch.difficulty = values.difficulty;
  return patch;
}

/**
 * Builds the form's fields: `onGiveUp()`, `onDelete()` and `onFocus()` (Put in focus, shown when given) are called by its buttons. Reward and difficulty show only when rpg.
 * → the fields' root, with `patch()` (the changed fields, for the window's Save) and `title` (the window's title: Edit quest, or Edit task).
 */
export function questSheet(quest, { rpg = true, onGiveUp, onDelete, onFocus = null, allow = {} } = {}) {
  const kind = rpg ? 'quest' : 'task';
  const title = editInput({ value: quest.title });
  const summary = editArea({ value: quest.summary, rows: 3 });
  const step = editSelect({ value: String(quest.stepIndex), options: quest.steps.map((s, i) => [String(i), `${i + 1} of ${quest.steps.length} · ${s}`]) });
  const due = editInput({ value: quest.due?.date ?? '', placeholder: 'No due date' });
  const reward = rpg ? editInput({ value: quest.reward ?? '', placeholder: 'None' }) : null;
  const difficulty = rpg ? editSelect({ value: quest.difficulty ?? 'normal', options: DIFFICULTIES }) : null;
  const more = [
    onFocus ? button({ label: 'Put in focus', className: 'qfocus', onClick: () => onFocus() }) : null,
    allow.giveUp === false ? null : button({ label: `Give up this ${kind}`, className: 'giveup', onClick: () => onGiveUp?.() }),
    allow.del === false ? null : button({ label: 'Delete', tone: 'danger', className: 'delete', onClick: () => onDelete?.() }),
  ].filter(Boolean);
  const root = h(
    'div',
    { class: 'qsheet', dataset: { quest: quest.id } },
    editField('Title', title),
    editField('What it is', summary),
    quest.steps.length ? editField('Current step', step) : null,
    editField('Due (a date, no time)', due),
    reward ? editField('Reward', reward) : null,
    difficulty ? editField('Difficulty', difficulty) : null,
    h('p', { class: 'ew-hint' }, 'Changes are kept as written by you. The narrator is told the quest as it now stands.'),
    more.length ? h('div', { class: 'qmore' }, more) : null,
  );
  root.title = `Edit ${kind}`;
  root.patch = () => {
    const values = { title: title.value, summary: summary.value, stepIndex: step.value, due: due.value };
    if (reward) values.reward = reward.value;
    if (difficulty) values.difficulty = difficulty.value;
    return questPatch(quest, values);
  };
  return root;
}
