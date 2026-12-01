// The Journal folds: Quests, Leads, News and Done (Done folded by default); empty blocks left out; open state kept per device.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { createPrefs } from '../../../../ui/runtime/prefs.js';
import { journalSections, startsOpen } from '../../../../ui/tabs/journal/journal-sections.js';

const journal = {
  rpg: true,
  quests: [{ id: 'escort', title: 'Kingfisher Post escort', summary: 'leave at dawn', step: 'Wait at the gate', stepIndex: 0, stepCount: 1, steps: ['Wait at the gate'], giver: { personId: null, name: 'Clover' }, due: null, place: null, reward: '9 g', difficulty: null }],
  focusId: null,
  leads: [{ title: 'Split-Creek trappers', from: 'Oyla', where: 'Split-Creek', lapses: '' }],
  closed: [{ title: 'Bernd\'s yard test', outcome: 'done', detail: 'passed', paid: null }],
};
const news = [{ id: 'n1', title: 'Two mules lost', state: 'ongoing', heard: [{ when: 'today' }] }];

test('four folding blocks in order, each with its title and count', () => {
  installFakeDom();
  const root = journalSections(journal, news, {});
  const folds = root.querySelectorAll('.jnl-fold');
  assert.deepEqual(folds.map(f => f.dataset.fold), ['quests', 'leads', 'news', 'done']);
  assert.deepEqual(folds.map(f => f.querySelector('.jnl-fold-title').textContent), ['Quests', 'Leads', 'News', 'Done']);
  assert.deepEqual(folds.map(f => f.querySelector('.jnl-fold-count').textContent), ['1', '1', '1', '1']);
});

test('Done starts folded; the others start open', () => {
  installFakeDom();
  const folds = journalSections(journal, news, {}).querySelectorAll('.jnl-fold');
  assert.deepEqual(folds.map(f => f.getAttribute('open') !== null), [true, true, true, false]);
  assert.equal(startsOpen('done', null), false);
  assert.equal(startsOpen('quests', null), true);
});

test('a saved open state wins over the default, and a toggle saves it', () => {
  installFakeDom();
  const prefs = createPrefs({ chatId: 'j' });
  prefs.setFold('journal.fold.done', false);
  assert.equal(startsOpen('done', prefs), true);
  prefs.setFold('journal.fold.quests', true);
  assert.equal(startsOpen('quests', prefs), false);
  const root = journalSections(journal, news, { prefs });
  const quests = root.querySelector('[data-fold="quests"]');
  quests.open = false;
  quests.dispatch('toggle');
  assert.equal(prefs.getFold('journal.fold.quests', false), true);
});

test('empty blocks are left out, and an empty journal says so', () => {
  installFakeDom();
  const root = journalSections({ quests: [], leads: [], closed: [] }, [], {});
  assert.equal(root.querySelectorAll('.jnl-fold').length, 0);
  assert.equal(root.querySelector('.fine').textContent, 'Nothing in the journal yet.');
});

test('News rows show the title and the day heard', () => {
  installFakeDom();
  const rows = journalSections(journal, news, {}).querySelectorAll('.jnl-nrow');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].querySelector('.jnl-ntitle').textContent, 'Two mules lost');
  assert.equal(rows[0].querySelector('.jnl-nwhen').textContent, 'today');
});
