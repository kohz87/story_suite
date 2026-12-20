// "Same skill as…" in the Skills Edit window: it lists the other skills, reads "Joins X when you save." once chosen, can be undone, and goes out with the
// rest of the Save as one skills.apply merge row; a skill that joins another is not also removed, and a join into a removed or joining skill is refused.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { skillDraftRow, savedChanges } from '../../../../ui/tabs/you/skill-draft-row.js';
import { skillsEditor } from '../../../../ui/tabs/you/skills-editor.js';
import { mergeProblem } from '../../../../ui/tabs/you/skill-merge.js';

const horse = { id: 'sk_aaaaaaaa', name: 'Animal handling', rank: 'Novice', progress: 60, cost: 'free', description: '' };
const riding = { ...horse, id: 'sk_bbbbbbbb', name: 'Riding', progress: 40 };
const bow = { ...horse, id: 'sk_cccccccc', name: 'Archery' };
const saved = [horse, riding, bow];
const flush = () => new Promise(resolve => setImmediate(resolve));
const others = of => saved.filter(each => each.id !== of.id).map(each => ({ id: each.id, name: each.name }));
const choose = (el, id) => { const select = el.querySelector('[data-field="merge"]'); select.value = id; select.dispatchEvent({ type: 'change' }); };

test('a saved row offers the other skills; choosing one reads "Joins X when you save." and Undo takes it back', () => {
  installFakeDom();
  const el = skillDraftRow(riding, { others: others(riding) });
  const options = [...el.querySelector('[data-field="merge"]').querySelectorAll('option')].map(option => option.textContent);
  assert.deepEqual(options, ['Not the same as another', 'Animal handling', 'Archery']);
  assert.equal(el.querySelector('.you-joins').hidden, true);
  assert.deepEqual(savedChanges([el], saved), { skills: [], remove: [] });
  choose(el, horse.id);
  assert.equal(el.querySelector('.you-joins-text').textContent, 'Joins Animal handling when you save.');
  assert.equal(el.querySelector('.you-joins').hidden, false);
  assert.equal(el.querySelector('.you-join-pick').hidden, true);
  assert.equal(el.querySelector('.you-remove').disabled, true, 'a joining skill is not also removed');
  assert.deepEqual(savedChanges([el], saved), { skills: [], remove: [], merge: [{ from: riding.id, into: horse.id }] });
  el.querySelector('.you-join-undo').click();
  assert.equal(el.querySelector('.you-joins').hidden, true);
  assert.equal(el.querySelector('.you-remove').disabled, false);
  assert.deepEqual(savedChanges([el], saved), { skills: [], remove: [] });
});

test('a new row and a window with one skill have no such choice', () => {
  installFakeDom();
  assert.equal(skillDraftRow(null, { others: others(riding) }).querySelector('[data-field="merge"]'), null);
  assert.equal(skillDraftRow(horse, { others: [] }).querySelector('[data-field="merge"]'), null);
});

test('Save sends new rows, edits, removals and joins in one skills.apply, or none of them', async () => {
  installFakeDom();
  const sent = [];
  let fail = false;
  const el = skillsEditor(saved, { command: async (type, payload) => { sent.push([type, payload]); return fail ? { ok: false, message: 'That name is taken.' } : { ok: true }; } });
  const rows = [...el.querySelectorAll('.you-edit-row')];
  choose(rows[1], horse.id);
  rows[2].querySelector('.you-remove').click();
  el.querySelector('.you-add-go').click();
  const fresh = el.querySelectorAll('.you-edit-row').at(-1);
  fresh.querySelector('[data-field="name"]').value = 'Swimming';
  fail = true;
  el.querySelector('.you-save').click();
  await flush();
  assert.equal(sent.length, 1);
  assert.equal(el.querySelector('.you-msg').textContent, 'That name is taken.');
  assert.deepEqual([sent[0][1].merge, sent[0][1].remove, sent[0][1].skills.map(entry => entry.name)], [[{ from: riding.id, into: horse.id }], [bow.id], ['Swimming']]);
  assert.equal(el.querySelectorAll('.you-edit-row').length, 4, 'the window keeps every row and choice after a refused Save');
  assert.equal(rows[1].dataset.merge, horse.id);
});

test('a join into a removed skill, or into one that joins another, is refused before anything is sent', async () => {
  installFakeDom();
  const sent = [];
  const el = skillsEditor(saved, { command: async (type, payload) => { sent.push(payload); return { ok: true }; } });
  const rows = [...el.querySelectorAll('.you-edit-row')];
  choose(rows[1], horse.id);
  rows[0].querySelector('.you-remove').click();
  assert.match(mergeProblem(rows), /Riding joins Animal handling, which is being removed/);
  el.querySelector('.you-save').click();
  await flush();
  assert.equal(sent.length, 0);
  assert.match(el.querySelector('.you-msg').textContent, /being removed/);
  rows[0].querySelector('.you-remove').click();
  choose(rows[0], bow.id);
  assert.match(mergeProblem(rows), /Riding joins Animal handling, which joins another skill itself/);
});
