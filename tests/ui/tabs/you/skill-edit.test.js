import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { skillEditRow } from '../../../../ui/tabs/you/skill-edit-row.js';
import { skillAddForm } from '../../../../ui/tabs/you/skill-add-form.js';
import { skillsEditSheet } from '../../../../ui/tabs/you/skills-edit-sheet.js';
import { writeId } from '../../../../ui/tabs/you/write-id.js';

const skill = { id: 'sk_aaaaaaaa', name: 'Archery', rank: 'Expert', progress: 62, cost: 'straining', description: 'bow and sling' };
const flush = () => new Promise(resolve => setImmediate(resolve));

test('writeId is two letters, an underscore and eight base-36 characters', () => {
  assert.equal(writeId(() => 0), 'wr_00000000');
  assert.match(writeId(), /^wr_[0-9a-z]{8}$/);
});

test('an Edit row shows the skill as it stands, and Save sends skills.edit with a write id', async () => {
  installFakeDom();
  const sent = [];
  let done = 0;
  const el = skillEditRow(skill, { command: async (type, payload) => { sent.push([type, payload]); return { ok: true }; }, done: () => { done += 1; } });
  assert.equal(el.querySelector('[data-field="name"]').value, 'Archery');
  assert.equal(el.querySelector('[data-field="rank"]').value, 'Expert');
  assert.equal(el.querySelector('[data-field="progress"]').value, '62');
  assert.equal(el.querySelector('[data-field="cost"]').value, 'straining');
  el.querySelector('[data-field="description"]').value = 'bow, sling and thrown spear';
  el.querySelector('.you-save').click();
  await flush();
  assert.equal(sent.length, 1);
  const [type, payload] = sent[0];
  assert.equal(type, 'skills.edit');
  assert.match(payload.write, /^wr_[0-9a-z]{8}$/);
  assert.deepEqual({ ...payload, write: null }, { write: null, id: 'sk_aaaaaaaa', description: 'bow, sling and thrown spear' }, 'only what changed: rank and practice stay out, so a middle delete still takes the gain');
  assert.equal(done, 1);
  el.querySelector('[data-field="progress"]').value = '70';
  el.querySelector('.you-save').click();
  await flush();
  assert.equal(sent[1][1].progress, 70);
  assert.equal('rank' in sent[1][1], false);
});

test('Save with nothing changed sends nothing and closes', async () => {
  installFakeDom();
  let sent = 0;
  let done = 0;
  const el = skillEditRow(skill, { command: async () => { sent += 1; return { ok: true }; }, done: () => { done += 1; } });
  el.querySelector('.you-save').click();
  await flush();
  assert.deepEqual([sent, done], [0, 1]);
});

test('Remove sends remove: true; a refused save keeps the row and shows the reason', async () => {
  installFakeDom();
  const sent = [];
  const el = skillEditRow(skill, { command: async (type, payload) => { sent.push(payload); return sent.length === 1 ? { ok: false, message: 'That name is taken.' } : { ok: true }; } });
  el.querySelector('[data-field="name"]').value = 'Bowcraft';
  el.querySelector('.you-save').click();
  await flush();
  assert.equal(el.querySelector('.you-msg').textContent, 'That name is taken.');
  el.querySelector('.you-remove').click();
  await flush();
  assert.equal(sent[1].remove, true);
  assert.equal(sent[1].id, 'sk_aaaaaaaa');
});

test('the Add form needs a name, sends skills.learn, and clears on success', async () => {
  installFakeDom();
  const sent = [];
  let done = 0;
  const el = skillAddForm({ command: async (type, payload) => { sent.push([type, payload]); return { ok: true }; }, done: () => { done += 1; } });
  el.querySelector('.you-add-go').click();
  await flush();
  assert.equal(sent.length, 0);
  assert.equal(el.querySelector('.you-msg').textContent, 'A skill needs a name.');
  el.querySelector('[data-field="name"]').value = 'Swimming';
  el.querySelector('[data-field="cost"]').value = 'free';
  el.querySelector('.you-add-go').click();
  await flush();
  assert.deepEqual([sent[0][0], sent[0][1].name, sent[0][1].rank, sent[0][1].cost], ['skills.learn', 'Swimming', 'Novice', 'free']);
  assert.equal(el.querySelector('[data-field="name"]').value, '');
  assert.equal(done, 1);
});

test('the Edit sheet has one row per skill and the Add form under them', () => {
  installFakeDom();
  const el = skillsEditSheet([skill, { ...skill, id: 'sk_bbbbbbbb', name: 'Tracking' }], {});
  assert.equal(el.dataset.part, 'skills-edit');
  assert.equal(el.querySelectorAll('.you-edit-row').length, 2);
  assert.equal(el.querySelector('[data-part="skill-add"]').querySelector('.you-sct').textContent, 'Add a skill');
  assert.equal(skillsEditSheet(null, {}).querySelectorAll('.you-edit-row').length, 0);
});
