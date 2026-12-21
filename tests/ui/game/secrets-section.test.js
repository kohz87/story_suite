// The Story page's Secrets section: no section while the switch is off, a lock line and no words while the plan is hidden, blur until tapped, and the reader's three actions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { selectGameSecrets } from '../../../ui/select/game-secrets.js';
import { buildSecrets } from '../../../ui/game/story/secrets-section.js';
import { buildStoryPage } from '../../../ui/game/story/story-page.js';
import { activeEditWindow, assertInEditWindow, editWindowButton } from '../helpers/edit-window.js';

const tick = () => new Promise(resolve => { setImmediate(resolve); });
const WORDS = 'Mara sold her late mother\'s ring to pay a debt.';
const ROWS = [
  { key: 'nb_aaaaaaaa', person: 'np_1', name: 'Mara', target: 'Mara', kind: 'made', state: 'live', text: WORDS, clues: [{ text: 'Mara hides her left hand.', shown: true }, { text: 'Mara avoids the pawnbroker.', shown: false }] },
  { key: 'sec_pack_1', person: 'np_2', name: 'Oren', target: 'Oren', kind: 'pack', state: 'waiting', text: 'Oren keeps the abbey ledger.', clues: [] },
  { key: 'nb_bbbbbbbb', person: 'np_3', name: 'Tess', target: 'Tess', kind: 'made', state: 'told', text: 'Tess once left a post.', clues: [] },
];
const read = rows => name => (name === 'director.notebook.rows' ? rows : null);

test('the view-model: no section when the switch is off, counts only while the plan is hidden, rows when shown', () => {
  assert.equal(selectGameSecrets(read(null), { planShown: true }), null);
  assert.equal(selectGameSecrets(() => { throw new Error('no such query'); }, { planShown: true }), null);
  const hidden = selectGameSecrets(read(ROWS), { planShown: false });
  assert.deepEqual(hidden, { shown: false, count: 3, live: 1, items: [] });
  assert.equal(JSON.stringify(hidden).includes('Mara'), false);
  const shown = selectGameSecrets(read(ROWS), { planShown: true });
  assert.deepEqual([shown.count, shown.items.map(row => row.state)], [3, ['live', 'waiting', 'told']]);
  assert.deepEqual(shown.items[0].clues, [{ text: 'Mara hides her left hand.', shown: true }, { text: 'Mara avoids the pawnbroker.', shown: false }]);
  assert.equal(selectGameSecrets(read([{ key: 'x', state: 'odd' }, null]), { planShown: true }).count, 0, 'rows that are not rows are left out');
});

test('hidden: a lock line with the count, and no name, secret or clue anywhere in the page', () => {
  installFakeDom();
  const page = buildStoryPage({ plan: { shown: false }, secrets: selectGameSecrets(read(ROWS), { planShown: false }) }, {});
  const box = page.querySelector('[data-card="secrets"]');
  assert.match(box.textContent, /3 items are hidden/);
  for (const word of ['Mara', 'Oren', 'ring', 'ledger', 'pawnbroker']) assert.equal(page.textContent.includes(word), false, word);
  assert.equal(box.querySelector('[data-secret]'), null);
});

test('off: the page has no Secrets heading', () => {
  installFakeDom();
  const page = buildStoryPage({ plan: { shown: true }, secrets: null }, {});
  assert.equal(page.textContent.includes('Secrets'), false);
  assert.equal(page.querySelector('[data-card="secrets"]'), null);
});

test('shown: name, tag, chip, blurred text until tapped, clues ticked once shown', () => {
  installFakeDom();
  const box = buildSecrets(selectGameSecrets(read(ROWS), { planShown: true }), { shown: true });
  const [mara, oren, tess] = [...box.querySelectorAll('[data-secret]')];
  assert.match(mara.textContent, /Mara.*Made up.*Live/s);
  assert.match(oren.textContent, /Oren.*Pack.*Waiting/s);
  assert.match(tess.textContent, /Told/);
  const text = mara.querySelector('.gsecret-text');
  assert.equal(text.dataset.blurred, 'true');
  text.click();
  assert.equal(text.dataset.blurred, 'false');
  text.click();
  assert.equal(text.dataset.blurred, 'true');
  const clues = [...mara.querySelectorAll('li')];
  assert.deepEqual(clues.map(li => [li.dataset.shown, li.textContent.startsWith('✓')]), [['true', true], ['false', false]]);
});

test('Mark revealed and Set aside send the pack secret\'s note to NPC State and a made-up one to the notebook; a told one offers neither', () => {
  installFakeDom();
  const sent = [];
  const box = buildSecrets(selectGameSecrets(read(ROWS), { planShown: true }), { shown: true, command: (name, payload) => { sent.push([name, payload]); return { ok: true }; } });
  const [mara, oren, tess] = [...box.querySelectorAll('[data-secret]')];
  mara.querySelector('[data-act="told"]').click();
  mara.querySelector('[data-act="aside"]').click();
  oren.querySelector('[data-act="told"]').click();
  oren.querySelector('[data-act="aside"]').click();
  assert.deepEqual(sent, [
    ['director.notebook.mark', { key: 'nb_aaaaaaaa', person: 'np_1', s: 'told' }],
    ['director.notebook.mark', { key: 'nb_aaaaaaaa', person: 'np_1', s: 'aside' }],
    ['npc.open', { name: 'Oren', open: ['sec_pack_1'] }],
    ['npc.open', { name: 'Oren', close: ['sec_pack_1'] }],
  ]);
  assert.equal(tess.querySelector('[data-act="told"]').hasAttribute('disabled'), true);
  assert.equal(tess.querySelector('[data-act="aside"]').hasAttribute('disabled'), true);
});

test('Edit opens the secret in the edit window, sends the new words for either kind, and keeps a refusal there', async () => {
  installFakeDom();
  const sent = [];
  let answer = { ok: false, message: 'Too long.' };
  const box = buildSecrets(selectGameSecrets(read(ROWS), { planShown: true }), { shown: true, command: (name, payload) => { sent.push([name, payload]); return answer; } });
  const [mara, oren] = [...box.querySelectorAll('[data-secret]')];
  mara.querySelector('[data-act="edit"]').click();
  const area = activeEditWindow().querySelector('textarea');
  assertInEditWindow(area);
  assert.equal(area.value, WORDS);
  area.value = 'Mara owes the quay master.';
  editWindowButton('save').click();
  await tick();
  assert.deepEqual(sent.at(-1), ['director.notebook.edit', { key: 'nb_aaaaaaaa', person: 'np_1', text: 'Mara owes the quay master.' }]);
  assert.match(activeEditWindow().querySelector('.ew-err').textContent, /Too long/);
  answer = { ok: true };
  editWindowButton('save').click();
  await tick();
  assert.equal(activeEditWindow(), null);
  oren.querySelector('[data-act="edit"]').click();
  activeEditWindow().querySelector('textarea').value = 'Oren burned the ledger.';
  editWindowButton('save').click();
  await tick();
  assert.deepEqual(sent.at(-1), ['director.notebook.edit', { key: 'sec_pack_1', person: 'np_2', text: 'Oren burned the ledger.' }]);
});
