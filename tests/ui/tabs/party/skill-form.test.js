// A plug-in sheet's skill form: what Edit and the heading's Edit open, what Save and Remove send, and what is shown when they are refused.
import test from 'node:test';
import assert from 'node:assert/strict';
import { skillsCard, skillSheet } from '../../../../ui/tabs/party/skills.js';
import { selectParty } from '../../../../ui/select/party.js';
import { checkShape } from '../../../../ui/contract/shapes.js';
import { PARTY_SHAPE } from '../../../../ui/contract/party.js';
import { makeCtx, flush, commands, sheetEl } from './helpers.js';

const FORM = { slots: 3, types: ['attack', 'defence', 'utility'], nameMax: 60, aboutMax: 160, costMax: 9 };
const SKILL = { glyph: 'stance', name: 'Obscure', about: 'melts into shadow', type: 'defence', kind: 'stance', stat: 'AGI', resource: 'stamina', cost: 2, rank: 'Novice', mastery: 1 };
const FREE = { ...SKILL, name: 'Lore', about: '', type: 'utility', stat: 'INT', cost: 0 };
const memberOf = (extra = {}) => ({ id: 'ac_a', name: 'Astra', commands: { skillEdit: 'x.skillEdit' }, skillForm: FORM, skills: [SKILL, FREE], ...extra });

const field = name => sheetEl().querySelector(`[data-field="${name}"]`);
const press = async selector => { sheetEl().querySelector(selector).click(); await flush(); };
const alertText = () => sheetEl().querySelector('[role="alert"]').textContent;
const fill = (name, value) => { field(name).value = value; };
const pickPool = value => { fill('cost-pool', value); field('cost-pool').dispatchEvent({ type: 'change' }); };

async function editSkill(ctx, member = memberOf(), skill = member.skills[0]) {
  skillSheet(member, skill, ctx);
  await press('.ps-row .ps-b');
}
function openAdd(ctx, member = memberOf()) {
  skillsCard(member, ctx).querySelector('.edit').click();
}

test('Edit skill sends nothing yet: it opens the form in the sheet, filled in, with no name field', async () => {
  const ctx = makeCtx();
  await editSkill(ctx);
  assert.deepEqual(commands(ctx.port), []);
  assert.equal(sheetEl().querySelector('[data-form="skill-edit"]') !== null, true);
  assert.equal(field('name'), null);
  assert.deepEqual(['about', 'stat', 'type', 'cost-pool', 'cost-n'].map(name => field(name).value), ['melts into shadow', 'agi', 'defence', 'sp', '2']);
  assert.deepEqual(field('type').querySelectorAll('option').map(o => o.textContent), ['Attack', 'Defence', 'Utility']);
  assert.equal(field('stat').querySelectorAll('option').length, 7);
});

test('Save sends the skill with the form\'s fields and closes the sheet', async () => {
  const ctx = makeCtx();
  await editSkill(ctx);
  fill('about', '  gone from sight  ');
  fill('stat', 'wis');
  fill('type', 'utility');
  pickPool('mp');
  fill('cost-n', '3');
  await press('[data-save]');
  assert.deepEqual(commands(ctx.port), [['x.skillEdit', { member: 'ac_a', name: 'Obscure', about: 'gone from sight', stat: 'wis', type: 'utility', cost: { pool: 'mp', n: 3 } }]]);
  assert.equal(sheetEl(), null);
});

test('No cost hides the amount and sends cost null; a skill without a cost starts that way', async () => {
  const ctx = makeCtx();
  await editSkill(ctx);
  pickPool('');
  assert.equal(field('cost-n').parentNode.hidden, true);
  await press('[data-save]');
  assert.equal(commands(ctx.port)[0][1].cost, null);
  await editSkill(ctx, memberOf(), FREE);
  assert.equal(field('cost-pool').value, '');
});

test('a cost the command would drop is refused in the form; a larger cost the skill already has is kept', async () => {
  const ctx = makeCtx();
  await editSkill(ctx);
  for (const bad of ['0', '1.5', '', '10']) {
    fill('cost-n', bad);
    await press('[data-save]');
    assert.equal(alertText(), 'The cost is a whole number from 1 to 9.', bad);
  }
  assert.deepEqual(commands(ctx.port), []);
  sheetEl().querySelector('[data-close]').click();
  await editSkill(ctx, memberOf(), { ...SKILL, cost: 12 });
  await press('[data-save]');
  assert.deepEqual(commands(ctx.port)[0][1].cost, { pool: 'sp', n: 12 });
});

test('Remove asks once more, then sends remove', async () => {
  const ctx = makeCtx();
  await editSkill(ctx);
  await press('[data-remove]');
  assert.deepEqual(commands(ctx.port), []);
  assert.equal(sheetEl().querySelector('[data-remove]').textContent, 'Confirm remove');
  assert.equal(alertText(), 'Press again to remove Obscure. Its practice is lost.');
  await press('[data-remove]');
  assert.deepEqual(commands(ctx.port), [['x.skillEdit', { member: 'ac_a', name: 'Obscure', remove: true }]]);
  assert.equal(sheetEl(), null);
});

test('a refused removal asks twice again', async () => {
  const ctx = makeCtx();
  let calls = 0;
  ctx.port.command = async () => { calls += 1; return { ok: false, message: 'Astra has no skill called Obscure.' }; };
  await editSkill(ctx);
  await press('[data-remove]');
  await press('[data-remove]');
  assert.equal(sheetEl().querySelector('[data-remove]').textContent, 'Remove');
  assert.equal(alertText(), 'Astra has no skill called Obscure.');
  await press('[data-remove]');
  assert.equal(calls, 1);
});

test('Cancel goes back to the skill\'s sheet and sends nothing', async () => {
  const ctx = makeCtx();
  await editSkill(ctx);
  await press('[data-cancel]');
  assert.equal(sheetEl().querySelector('[data-form]'), null);
  assert.match(sheetEl().querySelector('.ps-row .ps-b').textContent, /Edit skill/);
  assert.deepEqual(commands(ctx.port), []);
});

test('a refused or failed command is shown, keeps the sheet and can be sent again', async () => {
  const ctx = makeCtx();
  const answers = [() => ({ ok: false, message: 'Astra has no free skill slot.' }), () => { throw new Error('The store is busy.'); }, () => ({ ok: false }), () => ({ ok: true })];
  let calls = 0;
  ctx.port.command = async () => answers[calls++]();
  await editSkill(ctx);
  for (const shown of ['Astra has no free skill slot.', 'The store is busy.', 'Not saved.']) {
    await press('[data-save]');
    assert.equal(alertText(), shown);
    assert.notEqual(sheetEl(), null);
  }
  await press('[data-save]');
  assert.equal(sheetEl(), null);
});

test('a second press while the first is being saved sends nothing more', async () => {
  const ctx = makeCtx();
  let calls = 0;
  ctx.port.command = () => { calls += 1; return new Promise(() => {}); };
  await editSkill(ctx);
  await press('[data-save]');
  await press('[data-save]');
  assert.equal(calls, 1);
});

test('the heading\'s Edit opens Add skill while a slot is free, and Save sends the new skill', async () => {
  const ctx = makeCtx();
  openAdd(ctx);
  assert.equal(sheetEl().querySelector('.ps-n').textContent, 'Add skill');
  assert.match(sheetEl().querySelector('.ps-s').textContent, /2 of 3 slots used/);
  assert.equal(sheetEl().querySelector('[data-remove]'), null);
  assert.deepEqual(['stat', 'type', 'cost-pool'].map(name => field(name).value), ['', 'utility', '']);
  await press('[data-save]');
  assert.equal(alertText(), 'A skill needs a name.');
  fill('name', '  Rope   Knots ');
  await press('[data-save]');
  assert.equal(alertText(), 'Choose a stat.');
  fill('stat', 'dex');
  await press('[data-save]');
  assert.deepEqual(commands(ctx.port), [['x.skillEdit', { member: 'ac_a', name: 'Rope Knots', about: '', stat: 'dex', type: 'utility', cost: null }]]);
  assert.equal(sheetEl(), null);
});

test('Add skill refuses a name already held, which the command would change instead', async () => {
  const ctx = makeCtx();
  openAdd(ctx);
  fill('name', 'obscure');
  fill('stat', 'dex');
  await press('[data-save]');
  assert.equal(alertText(), 'Astra already has a skill called obscure.');
  assert.deepEqual(commands(ctx.port), []);
});

test('with no free slot the heading\'s Edit says so and offers no form', () => {
  const ctx = makeCtx();
  openAdd(ctx, memberOf({ skillForm: { ...FORM, slots: 2 } }));
  assert.match(sheetEl().querySelector('[data-note="no-slot"]').textContent, /No free skill slot: Astra has 2 skills and 2 slots/);
  assert.equal(sheetEl().querySelector('[data-form]'), null);
});

test('a member with no skills left keeps the heading so one can be added; skillForm null offers no Edit', () => {
  const ctx = makeCtx();
  const empty = skillsCard(memberOf({ skills: [] }), ctx);
  assert.equal(empty.querySelector('.secl').textContent, 'Skills · 0Edit');
  assert.equal(skillsCard(memberOf({ skills: [], skillForm: null }), ctx), null);
  const locked = memberOf({ skillForm: null });
  assert.equal(skillsCard(locked, ctx).querySelector('.edit'), null);
  skillSheet(locked, SKILL, ctx);
  assert.equal(sheetEl().querySelector('.ps-row'), null);
});

test('the view-model passes a sound skillForm and a null one through, and drops a broken one', () => {
  const pick = row => selectParty({ actors: [{ id: 'a', name: 'A' }], sheet: [{ id: 'a', ...row }] }).members[0];
  assert.deepEqual(pick({ skillForm: { ...FORM, other: 1 } }).skillForm, FORM);
  assert.equal(pick({ skillForm: null }).skillForm, null);
  for (const row of [{}, { skillForm: { ...FORM, types: [] } }, { skillForm: { ...FORM, slots: '3' } }, { skillForm: 'yes' }]) assert.equal('skillForm' in pick(row), false);
});

test('the party fixture with a skill form and skill types fits the contract', () => {
  const { party } = makeCtx();
  Object.assign(party.members[0], { skillForm: FORM });
  party.members[0].skills[0].type = 'attack';
  party.members[1].skillForm = null;
  assert.deepEqual(checkShape(party, PARTY_SHAPE), []);
});
