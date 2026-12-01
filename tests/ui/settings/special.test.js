import test from 'node:test';
import assert from 'node:assert/strict';
import { mountSettings } from './sections/mount.js';

const press = (el, label) => el.querySelectorAll('.btn2').find(b => b.textContent === label).click();

test('Models draws three connection cards with the read-only Story one, the order note and the call rows', () => {
  const { page, sec } = mountSettings();
  const el = page('models');
  assert.equal(el.querySelectorAll('.cn').length, 3);
  assert.match(el.querySelector('.cn .sel2').textContent, /read-only/);
  assert.ok(el.querySelector('.scope').textContent.includes('Who goes first'));
  assert.ok(el.querySelectorAll('.sgrp .srow').length >= sec('models').rows.length);
});

test('Test on a connection reports models.test and shows the answer; no connections hides the grid', () => {
  const { page, calls } = mountSettings();
  page('models').querySelector('.cn .tst2 button').click();
  assert.equal(calls.at(-1)[1], 'models.test');
  assert.ok(page('models').querySelector('.cn .tst2 small').textContent.startsWith('answered'));
  const none = mountSettings({ connections: [] });
  assert.equal(none.page('models').querySelectorAll('.cn').length, 0);
});

test('Packs draws one box per pack and the Custom data trackers; Remove asks first and Keep it cancels', () => {
  const { packsPage, calls, settings } = mountSettings();
  let el = packsPage();
  assert.deepEqual(el.querySelectorAll('.gsh').map(g => g.textContent), ['World and rules packs', 'Custom data (trackers this chat keeps)']);
  assert.equal(el.querySelectorAll('.pkbox[data-pack]').length, settings.packs.rows.length);
  assert.equal(el.querySelectorAll('.pkbox[data-tracker]').length, settings.packs.trackers.rows.length);
  assert.equal(el.querySelectorAll('.cfm').length, 0);
  press(el, 'Remove');
  assert.equal(packsPage().querySelectorAll('.cfm').length, 1);
  press(packsPage().querySelector('.cfm'), 'Keep it');
  assert.equal(packsPage().querySelectorAll('.cfm').length, 0);
  press(packsPage(), 'Remove');
  press(packsPage().querySelector('.cfm'), 'Remove');
  assert.equal(calls.at(-1)[1], 'packs.remove');
});

test('the tracker switch, Migrate, Edit, + New tracker and the import line emit their keys', () => {
  const { packsPage, calls } = mountSettings();
  packsPage().querySelector('[data-tracker="holding"] .sw').click();
  assert.deepEqual(calls.at(-1), ['c', 'packs.module.holding', true]);
  packsPage().querySelector('[data-migrate="fame"]').click();
  assert.deepEqual(calls.at(-1).slice(1), ['packs.migrate', 'fame']);
  packsPage().querySelector('[data-edit="ships-stores"]').click();
  assert.deepEqual(calls.at(-1).slice(1), ['trackers.open', { edit: 'ships-stores' }]);
  packsPage().querySelector('.pknew').click();
  assert.deepEqual(calls.at(-1).slice(1), ['trackers.open', { template: true }]);
  const file = packsPage().querySelectorAll('input').find(i => i.getAttribute('type') === 'file');
  assert.ok(file && file.getAttribute('multiple') !== null, 'Import opens the same picker: pack.json with images, or a .zip');
  packsPage().querySelectorAll('.lnk').find(b => b.textContent === 'Read from the character’s lorebook').click();
  assert.equal(calls.at(-1)[1], 'packs.lorebook');
});

test('Show what’s sent draws the budget bars and the text, and has nothing to reset', () => {
  const { tool } = mountSettings();
  const el = tool('sent');
  assert.equal(el.querySelectorAll('.brow2').length, 5);
  assert.ok(el.querySelector('pre.sent').textContent.includes('Quest in focus'));
  assert.equal(el.querySelectorAll('.btn2').some(b => /^Reset /.test(b.textContent)), false);
});

test('with no chat or pack data the cards are not drawn', () => {
  const { tool, page } = mountSettings({ sent: null, packs: { rows: [], trackers: { rows: [], count: 0, cap: 8, canAdd: true } } });
  const el = tool('sent');
  assert.equal(el.querySelector('.brow2'), null);
  assert.match(el.textContent, /There is no chat open/);
  assert.equal(page('packs').querySelector('.cfm'), null);
  assert.match(page('packs').textContent, /No packs yet/);
});

test('Models: each card\'s select holds its profiles with the stored one chosen; a pick is sent as models.<id> and kept; the note shows', () => {
  const connections = [
    { id: 'story', name: 'Story', desc: '', choice: 'The chat’s own', value: '', options: [], readOnly: true, usedFor: [] },
    { id: 'quick', name: 'Quick helpers', desc: '', choice: 'Big', value: 'Big', options: [{ value: '', label: 'Same as chat' }, { value: 'Big', label: 'Big' }], note: 'A note.', readOnly: false, usedFor: [] },
    { id: 'background', name: 'Background', desc: '', choice: 'Same as chat', value: '', options: [{ value: '', label: 'Same as chat' }, { value: 'Big', label: 'Big' }], readOnly: false, usedFor: [] },
  ];
  const { page, calls } = mountSettings({ connections });
  const el = page('models');
  const quick = el.querySelectorAll('select')[0];
  assert.deepEqual(quick.querySelectorAll('option').map(o => [o.value, o.textContent]), [['', 'Same as chat'], ['Big', 'Big']]);
  assert.equal(quick.value, 'Big');
  assert.equal(el.querySelector('.cnote').textContent, 'A note.');
  quick.value = '';
  quick.dispatch('change');
  assert.deepEqual(calls.at(-1).slice(1), ['models.quick', '']);
  assert.equal(page('models').querySelectorAll('select')[0].value, '', 'the pick is kept when the page is drawn again');
});

test('Test shows the host\'s answer: the seconds, or why it failed', async () => {
  const answers = [{ ok: true, seconds: 2.5 }, { ok: false, message: 'no key' }];
  const { page } = mountSettings({}, { onAction: () => Promise.resolve(answers.shift()) });
  page('models').querySelector('.cn .tst2 button').click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(page('models').querySelector('.cn .tst2 small').textContent, 'answered in 2.5 s');
  page('models').querySelectorAll('.cn .tst2 button')[1].click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(page('models').querySelectorAll('.cn .tst2 small')[1].textContent, 'failed: no key');
});
