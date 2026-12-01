import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../../helpers/ui-fake-dom.js';
import { secretsSection } from '../../../../../ui/tabs/people/dossier-view/secrets-section.js';
import { storyRow, storyTogetherSection } from '../../../../../ui/tabs/people/dossier-view/story-together.js';

test('a locked secret shows only its rule, never its title or text', () => {
  installFakeDom();
  const sec = secretsSection({ secrets: { opened: 0, total: 1, items: [{ open: false, title: 'Hidden name', rule: 'Trust 90', text: 'The real secret.' }] } });
  assert.equal(sec.querySelector('.dsc-bar').getAttribute('aria-label'), 'Locked');
  assert.match(sec.textContent, /Trust 90/);
  assert.doesNotMatch(sec.textContent, /Hidden name/);
  assert.doesNotMatch(sec.textContent, /real secret/);
  assert.match(sec.textContent, /0 opened · 1 hidden/);
});

test('an opened secret shows its title and text', () => {
  installFakeDom();
  const sec = secretsSection({ secrets: { opened: 1, total: 1, items: [{ open: true, title: 'Storm-sense', rule: 'Trust 60', text: 'Hears storms.' }] } });
  assert.match(sec.textContent, /Storm-sense/);
  assert.match(sec.textContent, /Hears storms/);
});

test('a story row keeps the columns date, dash, #msg, reason, dash and value', () => {
  installFakeDom();
  const row = storyRow({ date: '1 Oct 611', reply: 66, text: 'Put the ash stick in the mud', value: 'Trust +2' });
  const kids = row.childNodes.map(c => c.className);
  assert.deepEqual(kids, ['dsd', 'dsx', 'dsn', 'dsr', 'dsv']);
  assert.equal(row.childNodes[0].textContent, '1 Oct 611');
  assert.equal(row.childNodes[2].textContent, '#66');
  assert.equal(row.childNodes[3].textContent, 'Put the ash stick in the mud');
  assert.equal(row.childNodes[4].textContent, '-Trust +2');
});

test('a memory with no reply shows no #msg and no value when it has none', () => {
  installFakeDom();
  const row = storyRow({ date: '', text: 'Met at the ford' });
  assert.equal(row.childNodes[2].textContent, '');
  assert.equal(row.childNodes[4].textContent, '');
});

test('the story section lists rows newest first and adds the Add button when given', () => {
  installFakeDom();
  let added = 0;
  const sec = storyTogetherSection({ past: [{ date: 'b', reply: 2, text: 'second' }, { date: 'a', reply: 1, text: 'first' }] }, { onAdd: () => { added += 1; } });
  assert.equal(sec.dataset.section, 'story');
  assert.match(sec.textContent, /second.*first/s);
  sec.querySelector('[data-act="add-memory"]').click();
  assert.equal(added, 1);
  assert.equal(storyTogetherSection({ past: [] }), null);
});
