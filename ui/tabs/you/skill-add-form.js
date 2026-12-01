// The "Add a skill" form at the foot of the Skills Edit sheet: name, rank, Strain cost and what it does, sent as skills.learn (the reader's own
// write). A refused add shows the engine's reason; a saved one clears the form and calls done().
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { textField, rankField, costField } from './skill-fields.js';
import { writeId } from './write-id.js';

/** ctx = { command(type, payload) → result, done() }. */
export function skillAddForm(ctx = {}) {
  const el = h('div', { class: 'you-add', dataset: { part: 'skill-add' } },
    h('h4', { class: 'you-sct' }, 'Add a skill'),
    textField('Name', 'name', '', { required: true }),
    h('div', { class: 'you-f-row' }, rankField('Novice'), costField('free')),
    textField('What it does', 'description', '', { max: 120 }));
  const msg = h('p', { class: 'you-msg', role: 'alert' });
  const add = button({
    label: 'Add', tone: 'primary', className: 'you-add-go',
    onClick: async () => {
      const val = field => el.querySelector(`[data-field="${field}"]`)?.value ?? '';
      const name = val('name').trim();
      if (!name) { msg.textContent = 'A skill needs a name.'; return; }
      const result = await ctx.command?.('skills.learn', { write: writeId(), name, rank: val('rank'), cost: val('cost'), description: val('description').trim() });
      if (result?.ok === false) { msg.textContent = result.message ?? 'That skill was not added.'; return; }
      el.querySelectorAll('input').forEach(input => { input.value = ''; });
      msg.textContent = '';
      ctx.done?.();
    },
  });
  return h('div', null, el, msg, h('div', { class: 'you-acts' }, add));
}
