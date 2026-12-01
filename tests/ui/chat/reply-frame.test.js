// The new reply frame (ui/chat/reply-frame.js with closed-card.js and card-tabs.js): the closed card and its tab row on the newest reply only, the
// section order, What next on the newest reply only, the folds' per-user map, and the corner button and the card's tap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../helpers/dom.js';
import { h } from '../../../ui/kit/dom.js';
import { replyFrame } from '../../../ui/chat/reply-frame.js';
import { closedCard } from '../../../ui/chat/closed-card.js';
import { cardTabs, CARD_TABS } from '../../../ui/chat/card-tabs.js';
import { rollsOf } from '../../../ui/select/rolls.js';
import { newestTopOf } from '../../../ui/select/newest-top.js';

const TOP = newestTopOf({
  'director.time': { text: 'CY 611, October 1, 10:00 am' },
  'scene.place': { name: 'Bluewatch Village' },
  'scene.weather': { text: 'wet snow' },
  'scene.you': { condition: 'bandaged arm' },
  'inventory.wallet': { coin: 3 },
  'inventory.currency': { name: 'mark', plural: 'marks' },
}, { persona: 'Rav', rank: 'Expert', here: [{ personId: 'np_p', name: 'Pella', portrait: null }] });
const CARD = {
  index: 7,
  rolls: rollsOf([{ who: 'Rav', skill: 'Persuade', difficulty: 10, die: 12, parts: [], total: 12, band: 'success' }]),
  changes: [{ glyph: 'coin', line: '+2 gold', detail: null, applied: true, assist: false, held: false }],
  choices: ['Ask Pella where the infirmary is', 'Sell the pelts'],
};

test('the closed card: the date and time, the place, the faces, the reader’s name and rank, the purse, the weather and the tags', () => {
  installFakeDom();
  const el = closedCard(TOP, {});
  assert.equal(el.dataset.closed, '1');
  assert.equal(el.querySelector('.cc-when').textContent, 'CY 611, October 1 · 10:00 am');
  assert.equal(el.querySelector('.cc-place').textContent, 'Bluewatch Village');
  assert.equal(el.querySelector('.cc-wx').textContent, 'wet snow');
  assert.equal(el.querySelector('.cc-faces').querySelectorAll('.ph').length, 1);
  assert.equal(el.querySelector('.cc-name').textContent, 'Rav');
  assert.equal(el.querySelector('.cc-rank').textContent, 'Expert');
  assert.equal(el.querySelector('.cc-purse').textContent, '3 marks');
  assert.equal(el.querySelector('.cc-tag').dataset.tone, 'blue');
});

test('the closed card: no rank tag while none is earned; more than five faces show a count', () => {
  installFakeDom();
  const plain = closedCard({ ...TOP, you: { name: 'Rav', portrait: null, rank: null } }, {});
  assert.equal(plain.querySelector('.cc-rank'), null);
  const many = closedCard({ ...TOP, faces: Array.from({ length: 7 }, (_, at) => ({ personId: `p${at}`, name: `N${at}`, portrait: null })) }, {});
  // (the faces are drawn at the top and again beside the weather; the stylesheet shows one of the two by the card's width)
  const [top, low] = many.querySelectorAll('.cc-faces');
  assert.equal(top.querySelectorAll('.ph').length, 5);
  assert.equal(low.querySelectorAll('.ph').length, 5);
  assert.equal(top.querySelector('.cc-more').textContent, '+2');
});

test('the game-screen button opens the game screen and does not also count as a tap on the card', () => {
  installFakeDom();
  const taps = [];
  let suite = 0;
  const el = closedCard(TOP, { onOpenSuite: () => { suite += 1; }, onTap: () => taps.push('tap') });
  el.querySelector('.cnr').click();
  assert.equal(suite, 1);
  assert.deepEqual(taps, []);
  el.querySelector('.cc-you').click();
  assert.deepEqual(taps, ['tap']);
});

test('the tab row: You, Bag, Here, World, Journal in that order; a tap on the open tab shuts it; the panel shows only while open', () => {
  installFakeDom();
  assert.deepEqual(CARD_TABS.map(tab => tab.id), ['you', 'bag', 'here', 'world', 'journal']);
  const taps = [];
  const shut = cardTabs({ open: null, onTab: id => taps.push(id), panel: 'panel' });
  assert.deepEqual(shut.querySelectorAll('.tb').map(tab => tab.textContent), ['You', 'Bag', 'Here', 'World', 'Journal']);
  assert.equal(shut.querySelector('.tp'), null);
  shut.querySelector('[data-tab="bag"]').click();
  const open = cardTabs({ open: 'bag', onTab: id => taps.push(id), panel: 'the bag' });
  assert.equal(open.querySelector('.tp').textContent, 'the bag');
  assert.equal(open.querySelector('[data-tab="bag"]').getAttribute('aria-selected'), 'true');
  open.querySelector('[data-tab="bag"]').click();
  assert.deepEqual(taps, ['bag', null]);
});

test('the newest reply: the closed card, then the sections Rolls, Changes, What next, and the action line last', () => {
  installFakeDom();
  const actions = h('div', { class: 'act-line' }, 'action');
  const el = replyFrame(CARD, { newest: true, closed: TOP, actions, tabs: { open: false }, folds: { prefs: null } });
  assert.equal(el.dataset.newest, '1');
  assert.ok(el.querySelector('[data-closed="1"]'));
  assert.equal(el.querySelector('.ctabs'), null, 'the tab row waits for a tap');
  const order = el.querySelectorAll('.rfold').map(section => section.dataset.section);
  assert.deepEqual(order, ['rolls', 'changes', 'next']);
  assert.equal(el.children.at(-1), actions, 'the action line ends the reply');
});

test('an older reply: no card, no tab row, and only Rolls and Changes', () => {
  installFakeDom();
  const el = replyFrame(CARD, { newest: false, closed: TOP, folds: { prefs: null } });
  assert.equal(el.dataset.newest, '0');
  assert.equal(el.querySelector('[data-closed="1"]'), null);
  assert.deepEqual(el.querySelectorAll('.rfold').map(section => section.dataset.section), ['rolls', 'changes']);
  assert.equal(el.querySelector('.chs'), null);
});

test('a tapped card opens the tab row, and the open tab shows the panel from tabPanel', () => {
  installFakeDom();
  const el = replyFrame(CARD, {
    newest: true,
    closed: TOP,
    tabs: { open: true, tab: 'here', onOpen: () => {}, onTab: () => {} },
    tabPanel: id => `panel:${id}`,
  });
  assert.ok(el.querySelector('.ctabs'));
  assert.equal(el.querySelector('.tp').textContent, 'panel:here');
});

test('a tap on the closed card asks to open the row; a choice and the corner button reach their handlers', () => {
  installFakeDom();
  const asked = [];
  const picked = [];
  let suite = 0;
  const el = replyFrame(CARD, {
    newest: true,
    closed: TOP,
    tabs: { open: false, onOpen: value => asked.push(value) },
    handlers: { onOpenSuite: () => { suite += 1; }, onChoice: text => picked.push(text) },
    folds: { prefs: { next: true } },
  });
  el.querySelector('.cc-you').click();
  el.querySelector('.cnr').click();
  assert.deepEqual(asked, [true]);
  assert.equal(suite, 1);
  assert.equal(el.querySelectorAll('.cho').length, 2, 'What next is open from the stored map, so its choices show');
  el.querySelectorAll('.cho')[0].click();
  assert.deepEqual(picked, ['Ask Pella where the infirmary is']);
});

test('a fold tap reports the whole map to the caller, with the other sections kept', () => {
  installFakeDom();
  const stored = [];
  const el = replyFrame(CARD, { newest: false, closed: TOP, folds: { prefs: { rolls: true }, onFold: prefs => stored.push(prefs) } });
  el.querySelector('[data-fold="changes"]').click();
  assert.deepEqual(stored, [{ rolls: true, changes: true, next: true }]);
});
