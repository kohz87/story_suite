import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { skillDraftRow, savedChanges } from '../../../../ui/tabs/you/skill-draft-row.js';
import { skillsEditor } from '../../../../ui/tabs/you/skills-editor.js';
import { writeId } from '../../../../ui/tabs/you/write-id.js';

const skill = { id: 'sk_aaaaaaaa', name: 'Archery', rank: 'Expert', progress: 62, cost: 'straining', description: 'bow and sling' };
const other = { ...skill, id: 'sk_bbbbbbbb', name: 'Tracking' };
const flush = () => new Promise(resolve => setImmediate(resolve));
const set = (el, field, value) => { el.querySelector(`[data-field="${field}"]`).value = value; };

test('writeId is two letters, an underscore and eight base-36 characters', () => {
  assert.equal(writeId(() => 0), 'wr_00000000');
  assert.match(writeId(), /^wr_[0-9a-z]{8}$/);
});

test('a row shows the skill as it stands; Save sends only the fields the reader changed', () => {
  installFakeDom();
  const el = skillDraftRow(skill);
  assert.deepEqual(['name', 'rank', 'progress', 'description'].map(f => el.querySelector(`[data-field="${f}"]`).value), ['Archery', 'Expert', '62', 'bow and sling']);
  assert.equal(el.querySelector('[data-field="cost"]'), null, 'no Strain cost field');
  assert.deepEqual(savedChanges([el], [skill]), { skills: [], remove: [] });
  set(el, 'description', 'bow, sling and spear');
  assert.deepEqual(savedChanges([el], [skill]), { skills: [{ id: 'sk_aaaaaaaa', description: 'bow, sling and spear' }], remove: [] }, 'rank and practice stay out, so a middle delete still takes the gain');
  set(el, 'progress', '70');
  assert.equal(savedChanges([el], [skill]).skills[0].progress, 70);
});

test('Remove marks an old row (Undo brings it back); a new row is dropped; a new row with a name is added, one without is ignored', () => {
  installFakeDom();
  const old = skillDraftRow(skill);
  old.querySelector('.you-remove').click();
  assert.deepEqual(savedChanges([old], [skill]), { skills: [], remove: ['sk_aaaaaaaa'] });
  old.querySelector('.you-remove').click();
  assert.deepEqual(savedChanges([old], [skill]), { skills: [], remove: [] });
  const fresh = skillDraftRow(null);
  const blank = skillDraftRow(null);
  set(fresh, 'name', ' Swimming ');
  assert.deepEqual(savedChanges([fresh, blank], []), { skills: [{ name: 'Swimming', rank: 'Novice', progress: 0, description: '', fresh: true }], remove: [] });
});

test('the Edit window has one box per skill, export and import, Add a skill, and Save / Cancel', () => {
  installFakeDom();
  const el = skillsEditor([skill, other], {});
  assert.equal(el.dataset.part, 'skills-edit');
  assert.equal(el.querySelectorAll('.you-edit-row').length, 2);
  assert.ok(el.querySelector('[data-part="skills-export"]') && el.querySelector('[data-part="skills-import"]'));
  assert.deepEqual(['.you-add-go', '.you-cancel', '.you-save'].map(c => Boolean(el.querySelector(c))), [true, true, true]);
});

test('with no skills a blank box is ready, so Edit can add the first skill with one skills.apply', async () => {
  installFakeDom();
  const sent = [];
  let done = 0;
  const el = skillsEditor(null, { command: async (type, payload) => { sent.push([type, payload]); return { ok: true }; }, done: () => { done += 1; } });
  assert.equal(el.querySelectorAll('.you-edit-row').length, 1);
  el.querySelector('.you-save').click();
  await flush();
  assert.equal(sent.length, 0, 'a blank box asks for nothing');
  set(el, 'name', 'Swimming');
  el.querySelector('.you-save').click();
  await flush();
  assert.equal(sent[0][0], 'skills.apply');
  assert.match(sent[0][1].write, /^wr_[0-9a-z]{8}$/);
  assert.deepEqual(sent[0][1].skills, [{ name: 'Swimming', rank: 'Novice', progress: 0, description: '', fresh: true }]);
  assert.equal(done, 1);
});

test('Cancel sends nothing; a refused Save keeps the window and shows the reason', async () => {
  installFakeDom();
  let cancelled = 0;
  let sent = 0;
  const el = skillsEditor([skill], { cancel: () => { cancelled += 1; }, command: async () => { sent += 1; return { ok: false, message: 'That name is taken.' }; } });
  el.querySelector('.you-cancel').click();
  assert.deepEqual([cancelled, sent], [1, 0]);
  set(el, 'name', 'Bowcraft');
  el.querySelector('.you-save').click();
  await flush();
  assert.equal(el.querySelector('.you-msg').textContent, 'That name is taken.');
  assert.equal(cancelled, 1);
});

test('Save sends the persona name along (once) so a line naming the reader finds them, and a new row never overwrites a held name', async () => {
  installFakeDom();
  const sent = [];
  const el = skillsEditor([skill], { persona: 'Astra', reader: '', command: async (type, payload) => { sent.push(payload); return { ok: true }; } });
  el.querySelector('.you-save').click();
  await flush();
  assert.equal(sent[0].reader, 'Astra');
  assert.deepEqual([sent[0].skills, sent[0].remove], [[], []]);
  const named = skillsEditor([skill], { persona: 'Astra', reader: 'Astra', command: async () => { sent.push('no'); return { ok: true }; } });
  named.querySelector('.you-save').click();
  await flush();
  assert.equal(sent.length, 1, 'already stored: a save with no change asks for nothing');
});
