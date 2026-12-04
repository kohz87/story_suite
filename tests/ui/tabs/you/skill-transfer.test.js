import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { skillsExport } from '../../../../ui/tabs/you/skills-export.js';
import { skillsImport } from '../../../../ui/tabs/you/skills-import.js';

const archery = { id: 'sk_aaaaaaaa', name: 'Archery', rank: 'Expert', progress: 62, cost: 'straining', description: 'bow and sling' };
const flush = () => new Promise(resolve => setImmediate(resolve));

test('Export saves the .json file and Copy as text copies one line a skill', async () => {
  installFakeDom();
  const saved = [];
  const copied = [];
  const el = skillsExport([archery], { save: (name, text) => saved.push([name, JSON.parse(text).skills[0].name]), copy: async text => { copied.push(text); return true; } });
  el.querySelector('.you-xfile').click();
  el.querySelector('.you-xtext').click();
  await flush();
  assert.deepEqual(saved, [['story-suite-skills.json', 'Archery']]);
  assert.deepEqual(copied, ['Archery — Expert 62/100 — straining — bow and sling']);
  assert.match(el.querySelector('.you-note').textContent, /Copied/);
});

test('Import previews first and writes only on Apply, as one skills.apply', async () => {
  installFakeDom();
  const sent = [];
  let done = 0;
  const el = skillsImport([archery], { command: async (type, payload) => { sent.push([type, payload]); return { ok: true }; }, done: () => { done += 1; } });
  const apply = el.querySelector('.you-iapply');
  assert.equal(apply.disabled, true);
  el.querySelector('.you-paste').value = 'archery — Expert 70/100 — straining — bow and sling\nSailing — Adept 10/100';
  el.querySelector('.you-ipreview').click();
  assert.deepEqual(el.querySelectorAll('.you-preview li').map(li => li.textContent), ['Add: Sailing', 'Update: Archery (practice)']);
  assert.equal(sent.length, 0, 'preview writes nothing');
  assert.equal(apply.disabled, false);
  apply.click();
  await flush();
  assert.equal(sent.length, 1);
  assert.equal(sent[0][0], 'skills.apply');
  assert.deepEqual(sent[0][1].skills, [{ id: 'sk_aaaaaaaa', progress: 70 }, { name: 'Sailing', rank: 'Adept', progress: 10, cost: 'free', description: '' }]);
  assert.equal(done, 1);
});

test('Import: a chosen file is read into the box; bad text shows what is wrong and cannot be applied', async () => {
  installFakeDom();
  const el = skillsImport([archery], { readFile: async () => 'Sailing — Admiral' });
  const input = el.querySelector('input');
  input.files = [{}];
  input.dispatchEvent(new globalThis.Event('change'));
  await flush();
  assert.equal(el.querySelector('.you-paste').value, 'Sailing — Admiral');
  assert.match(el.querySelector('.you-msg').textContent, /not a rank/);
  assert.equal(el.querySelector('.you-iapply').disabled, true);
});

test('changing the pasted text after Preview turns Apply off; Import is held while the rows above have unsaved changes', async () => {
  installFakeDom();
  const sent = [];
  let held = '';
  const el = skillsImport([archery], { command: async (type, payload) => { sent.push([type, payload]); return { ok: true }; }, blocked: () => held });
  const text = el.querySelector('.you-paste');
  const apply = el.querySelector('.you-iapply');
  text.value = 'Sailing — Novice';
  el.querySelector('.you-ipreview').click();
  assert.equal(apply.disabled, false);
  text.value = 'Diving — Novice';
  text.dispatchEvent({ type: 'input' });
  assert.equal(apply.disabled, true);
  assert.equal(el.querySelectorAll('.you-preview li').length, 0);
  el.querySelector('.you-ipreview').click();
  held = 'Save or cancel the changes above first, then import.';
  apply.click();
  await flush();
  assert.equal(sent.length, 0);
  assert.equal(el.querySelector('.you-msg').textContent, held);
});
