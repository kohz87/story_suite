// The budget bar in the game screen: shown on Settings and Diagnostics only, hidden on the PLAY pages and while an editor is open, its figures, and a tap opening Diagnostics › This reply.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createGameScreen } from '../../../ui/game/game-screen.js';
import { budgetBar } from '../../../ui/select/budget-bar.js';
import { h } from '../../../ui/kit/dom.js';

const limits = { tailBudget: 2000, contextShare: 40, maxChangeLines: 12, peopleBlockBudget: 4000 };
const withReply = () => budgetBar({ sent: { used: 1600, total: 1600, room: 4000, people: 400 }, reply: { changeLines: { read: 6, of: 12 }, helpers: [] }, limits });
const none = () => budgetBar({ sent: null, reply: null, limits });

function make(budget = withReply) {
  installFakeDom();
  let reads = 0;
  const pages = {
    people: () => h('p', 'people'), calendar: () => h('p', 'calendar'), story: () => h('p', 'story'), pulse: () => h('p', 'pulse'),
    settings: memo => { memo.n = (memo.n ?? 0) + 1; return h('div', null, h('p', 'settings'), memo.editor ? h('button', { dataset: { dismiss: 'x' } }, '‹') : null); },
    diagnostics: () => h('div', null, h('div', { dataset: { card: 'needs' } }), h('div', { dataset: { card: 'reply' } })),
    packs: () => h('p', 'packs'),
  };
  const screen = createGameScreen({ pages, budget: () => { reads += 1; return budget(); }, initial: 'people' });
  return { screen, bar: () => screen.el.querySelector('[data-card="budget-bar"]'), reads: () => reads };
}

test('the bar is hidden on home and on each PLAY page, and the view is not read there', () => {
  const { screen, bar, reads } = make();
  for (const page of ['home', 'people', 'calendar', 'story', 'pulse']) {
    screen.show(page);
    assert.equal(bar().hasAttribute('hidden'), true, page);
  }
  assert.equal(reads(), 0);
});

test('the bar shows on Settings and Diagnostics, and is the last child of the frame', () => {
  const { screen, bar } = make();
  for (const page of ['settings', 'diagnostics']) {
    screen.show(page);
    assert.equal(bar().hasAttribute('hidden'), false, page);
    assert.equal(screen.barShown(), true);
  }
  assert.equal(screen.el.childNodes[screen.el.childNodes.length - 1], bar());
});

test('the bar shows the figures of the view, and "No reply yet" with no reply', () => {
  const a = make();
  a.screen.show('settings');
  assert.deepEqual(a.bar().querySelectorAll('.bb-item').map(i => i.querySelector('.bb-name').textContent), ['Notes', 'Context', 'Changes', 'People']);
  assert.deepEqual(a.bar().querySelectorAll('.bb-item').map(i => i.querySelector('.bb-val').textContent), withReply().items.map(i => i.text));
  const b = make(none);
  b.screen.show('diagnostics');
  assert.equal(b.bar().querySelector('.bb-empty').textContent, 'No reply yet');
});

test('refreshBar draws a newer view without redrawing the page', () => {
  let view = none();
  const { screen, bar } = make(() => view);
  screen.show('settings');
  assert.ok(bar().querySelector('.bb-empty'));
  view = withReply();
  screen.refreshBar();
  assert.equal(bar().querySelectorAll('.bb-item').length, 4);
});

test('the bar is hidden while an editor is open on the page', () => {
  installFakeDom();
  const open = createGameScreen({ pages: { settings: () => h('div', null, h('button', { dataset: { dismiss: 'x' } }, '‹')) }, initial: 'settings', budget: withReply });
  assert.equal(open.el.querySelector('[data-card="budget-bar"]').hasAttribute('hidden'), true);
  assert.equal(open.barShown(), false);
});

test('a tap on the bar opens Diagnostics and scrolls to This reply', () => {
  installFakeDom();
  let scrolled = 0;
  const card = () => { const el = h('div', { dataset: { card: 'reply' } }); el.scrollIntoView = () => { scrolled += 1; }; return el; };
  const screen = createGameScreen({ pages: { settings: () => h('p', 'settings'), diagnostics: card }, initial: 'settings', budget: withReply });
  screen.el.querySelector('[data-card="budget-bar"]').click();
  assert.equal(screen.current(), 'diagnostics');
  assert.equal(screen.el.dataset.page, 'diagnostics');
  assert.equal(scrolled, 1);
});
