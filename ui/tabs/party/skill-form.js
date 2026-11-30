// The add, edit and remove form of one skill, for a plug-in sheet that describes it (`skillForm`): it sends the sheet's own skill command and shows why it was refused.
import { h } from '../../kit/dom.js';

const STATS = ['STR', 'DEX', 'AGI', 'VIT', 'INT', 'WIS', 'CHA'];
const POOLS = [['', 'No cost'], ['sp', 'Stamina'], ['mp', 'Mana']];
const POOL_OF = { stamina: 'sp', mana: 'mp' };

const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const keyOf = v => clean(v).normalize('NFKC').toLowerCase();
const title = v => v.charAt(0).toUpperCase() + v.slice(1);

// (the value is set after the options are in: a select ignores a value it has no option for yet)
function choice(field, pairs, value) {
  const el = h('select', { dataset: { field } }, pairs.map(([v, label]) => h('option', { value: v }, label)));
  el.value = value;
  return el;
}
const labelled = (label, control) => h('label', null, h('span', null, label), control);

/** Builds the form for `skill` (null adds a new one). `command` is the sheet's skill command; `done()` runs after a save or a removal, `cancel()` on Cancel. */
export function skillForm(member, skill, { port, command, done, cancel }) {
  const spec = member.skillForm;
  const had = skill && skill.cost > 0 ? skill.cost : 0;
  const costMax = Math.max(spec.costMax, had);
  const name = skill ? null : h('input', { type: 'text', maxlength: spec.nameMax, autocomplete: 'off', dataset: { field: 'name' } });
  const about = h('textarea', { rows: '3', maxlength: spec.aboutMax, dataset: { field: 'about' } });
  about.value = skill?.about ?? '';
  const stat = choice('stat', [...(skill ? [] : [['', 'Choose a stat']]), ...STATS.map(s => [s.toLowerCase(), s])], skill ? String(skill.stat).toLowerCase() : '');
  const type = choice('type', spec.types.map(t => [t, title(t)]), skill?.type ?? (spec.types.includes('utility') ? 'utility' : spec.types[0]));
  const pool = choice('cost-pool', POOLS, had ? POOL_OF[skill.resource] ?? 'sp' : '');
  const amount = h('input', { type: 'number', min: '1', max: costMax, step: '1', inputmode: 'numeric', dataset: { field: 'cost-n' } });
  amount.value = String(had || 1);
  const amountRow = labelled('Amount', amount);
  const showAmount = () => { amountRow.hidden = !pool.value; };
  pool.addEventListener('change', showAmount);
  showAmount();

  const error = h('p', { class: 'ps-p ps-err', role: 'alert' });
  let busy = false;
  async function send(payload) {
    if (busy) return;
    busy = true;
    error.textContent = '';
    let answer;
    try { answer = await port?.command(command, payload); } catch (thrown) { answer = { ok: false, message: String(thrown?.message ?? '') }; }
    busy = false;
    disarm();
    if (!answer || answer.ok === false) { error.textContent = answer?.message || 'Not saved.'; return; }
    done();
  }
  const refuse = text => { error.textContent = text; };

  function save() {
    const called = skill ? skill.name : clean(name.value);
    if (!called) return refuse('A skill needs a name.');
    // (the command would change the skill of that name, so a second one is refused here)
    if (!skill && (member.skills ?? []).some(s => keyOf(s.name) === keyOf(called))) return refuse(`${member.name} already has a skill called ${called}.`);
    if (!stat.value) return refuse('Choose a stat.');
    const n = Number(amount.value);
    // (the command turns a cost it cannot read into no cost, so it is checked here)
    if (pool.value && !(Number.isInteger(n) && n >= 1 && n <= costMax)) return refuse(`The cost is a whole number from 1 to ${costMax}.`);
    return send({ member: member.id, name: called, about: clean(about.value), stat: stat.value, type: type.value, cost: pool.value ? { pool: pool.value, n } : null });
  }

  let sure = false;
  const remove = skill ? h('button', {
    type: 'button',
    class: 'ps-b bad',
    dataset: { remove: '1' },
    onClick: () => {
      if (!sure) {
        sure = true;
        remove.textContent = 'Confirm remove';
        error.textContent = `Press again to remove ${skill.name}. Its practice is lost.`;
        return undefined;
      }
      return send({ member: member.id, name: skill.name, remove: true });
    },
  }, 'Remove') : null;

  // (a Remove that was sent, or a Save, takes the second press back)
  function disarm() {
    if (!sure) return;
    sure = false;
    remove.textContent = 'Remove';
  }

  return h(
    'div',
    { class: 'ps-form', dataset: { form: skill ? 'skill-edit' : 'skill-add' } },
    name ? labelled('Name', name) : h('p', { class: 'ps-p' }, 'The name stays: to rename a skill, remove it and add a new one, which starts without its practice.'),
    labelled('About', about),
    h('div', { class: 'two' }, labelled('Stat', stat), labelled('Type', type)),
    h('div', { class: 'two' }, labelled('Cost', pool), amountRow),
    error,
    h('div', { class: 'ps-row' }, remove,
      h('button', { type: 'button', class: 'ps-b', dataset: { cancel: '1' }, onClick: cancel }, 'Cancel'),
      h('button', { type: 'button', class: 'ps-b pri', dataset: { save: '1' }, onClick: save }, 'Save')),
  );
}
