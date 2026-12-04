// The Journal folds: Quests, Leads, News, Past news and Done (Done and Past news folded by default); empty blocks left out; open state kept per device.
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
  const root = journalSections({ ...journal, news }, {});
  const folds = root.querySelectorAll('.su-fold');
  assert.deepEqual(folds.map(f => f.dataset.fold), ['quests', 'leads', 'done', 'news']);
  assert.deepEqual(folds.map(f => f.querySelector('.su-fold-title').textContent), ['Quests', 'Leads', 'Done', 'News']);
  assert.deepEqual(folds.map(f => f.querySelector('.su-fold-count').textContent), ['1', '1', '1', '1']);
});

test('Done starts folded; the others start open', () => {
  installFakeDom();
  const folds = journalSections({ ...journal, news }, {}).querySelectorAll('.su-fold');
  assert.deepEqual(folds.map(f => f.getAttribute('open') !== null), [true, true, false, true]);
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
  const root = journalSections({ ...journal, news }, { prefs });
  const quests = root.querySelector('[data-fold="quests"]');
  quests.open = false;
  quests.dispatch('toggle');
  assert.equal(prefs.getFold('journal.fold.quests', false), true);
});

test('empty blocks are left out, and an empty journal says so', () => {
  installFakeDom();
  const root = journalSections({ quests: [], leads: [], closed: [] }, {});
  assert.equal(root.querySelectorAll('.su-fold').length, 0);
  assert.equal(root.querySelector('.fine').textContent, 'Nothing in the journal yet.');
});

test('News rows show the title and the day heard', () => {
  installFakeDom();
  const rows = journalSections({ ...journal, news }, {}).querySelectorAll('[data-fold="news"] .jnl-nrow');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].querySelector('.jnl-ntitle').textContent, 'Two mules lost');
  assert.equal(rows[0].querySelector('.jnl-nwhen').textContent, 'today');
});

test('Quests: the focused quest stands above its rows and a tap opens it; a lead row shows its detail on a tap', () => {
  installFakeDom();
  const opened = [];
  const other = { ...journal.quests[0], id: 'mules', title: 'Lost mules', summary: '', reward: '4 g' };
  const root = journalSections({ ...journal, quests: [journal.quests[0], other], focusId: 'mules' }, { editQuest: quest => opened.push(quest.id) });
  assert.equal(root.querySelector('.jnl-focus b').textContent, 'Lost mules');
  assert.deepEqual(root.querySelectorAll('[data-fold="quests"] .jnl-ntitle').map(e => e.textContent), ['Kingfisher Post escort']);
  root.querySelector('.jnl-focus').dispatch('click');
  root.querySelector('[data-fold="quests"] .jnl-nrow').dispatch('click');
  assert.deepEqual(opened, ['mules', 'escort']);
  const lead = root.querySelector('[data-fold="leads"] .jnl-nrow');
  assert.equal(root.querySelector('[data-fold="leads"] .jnl-more').hasAttribute('hidden'), true);
  lead.dispatch('click');
  assert.equal(root.querySelector('[data-fold="leads"] .jnl-more').hasAttribute('hidden'), false);
  assert.equal(lead.getAttribute('aria-expanded'), 'true');
});

test('with no quest in focus every quest is a row, and none is drawn as the focus', () => {
  installFakeDom();
  const root = journalSections(journal, {});
  assert.equal(root.querySelector('.jnl-focus'), null);
  assert.deepEqual(root.querySelectorAll('[data-fold="quests"] .jnl-ntitle').map(e => e.textContent), ['Kingfisher Post escort']);
});

test('a lead shows its pay, else when it lapses, else open; without the RPG the pay is left out', () => {
  installFakeDom();
  const leads = [{ title: 'A', from: '', where: '', lapses: 'June 4', reward: '18 g' }, { title: 'B', from: '', where: '', lapses: 'June 4' }, { title: 'C', from: '', where: '', lapses: '' }];
  const values = rpg => journalSections({ rpg, quests: [], closed: [], leads }, {}).querySelectorAll('[data-fold="leads"] .jnl-nwhen').map(e => e.textContent);
  assert.deepEqual(values(true), ['18 g', 'lapses June 4', 'open']);
  assert.deepEqual(values(false), ['lapses June 4', 'lapses June 4', 'open']);
});

test('a news row\'s Edit hands the item on; stale news is left out', () => {
  installFakeDom();
  const asked = [];
  const root = journalSections({ ...journal, news: [...news, { id: 'old', title: 'Old', stale: true, heard: [] }] }, { editNews: item => asked.push(item.id) });
  assert.equal(root.querySelectorAll('[data-fold="news"] .jnl-nrow').length, 1);
  root.querySelector('[data-fold="news"] .jnl-act').dispatch('click');
  assert.deepEqual(asked, ['n1']);
});

const ended = count => Array.from({ length: count }, (_, i) => ({ id: `e${i}`, title: `Ended ${i}`, state: 'resolved', heard: [] }));

test('left column: Quests, Leads, Done; right column: News then Past news (folded, the last ten ended, a Calendar link past them)', () => {
  installFakeDom();
  const root = journalSections({ ...journal, news: [...news, ...ended(12)] }, {});
  const cols = root.querySelectorAll('.journal-col');
  assert.deepEqual(cols[0].querySelectorAll('.su-fold').map(f => f.dataset.fold), ['quests', 'leads', 'done']);
  assert.deepEqual(cols[1].querySelectorAll('.su-fold').map(f => f.dataset.fold), ['news', 'news-ended']);
  const past = root.querySelector('[data-fold="news-ended"]');
  assert.equal(past.querySelector('.su-fold-title').textContent, 'Past news');
  assert.equal(past.getAttribute('open') !== null, false);
  assert.equal(past.querySelector('.su-fold-count').textContent, '10');
  assert.equal(past.querySelectorAll('.jnl-nrow').length, 10);
  assert.ok(past.querySelector('.jnl-older'));
  assert.equal(root.querySelector('[data-fold="news"] .su-fold-count').textContent, '1');
  assert.equal(root.querySelectorAll('[data-fold="news"] .jnl-nrow').length, 1);
});

test('only ended news: no News box, the Past news box stands', () => {
  installFakeDom();
  const root = journalSections({ ...journal, news: ended(2) }, {});
  assert.equal(root.querySelector('[data-fold="news"]'), null);
  assert.equal(root.querySelector('[data-fold="news-ended"] .su-fold-count').textContent, '2');
  assert.equal(root.querySelector('.jnl-older'), null);
});
