import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { portraitCard, initialOf } from '../../../ui/game/people/portrait-card.js';
import { buildPeoplePage } from '../../../ui/game/people/people-page.js';

const VM = {
  here: [{ personId: 'sai', name: 'Sai', role: 'scout', inParty: true }, { personId: 'bernd', name: 'Bernd', aliases: ['the miller'] }],
  elsewhere: [{ personId: 'clover', name: 'Clover Inkwell', role: 'clerk' }, { personId: 'sai', name: 'Sai', role: 'scout', inParty: true }],
  deceased: [{ personId: 'old', name: 'Old Tam' }],
  dormant: [{ personId: 'mira', name: 'Mira' }],
};

test('the portrait card shows the first letter without a safe picture, a star when followed, and a tap opens the person', () => {
  installFakeDom();
  assert.equal(initialOf('Captain Vey'), 'V');
  let opened = null;
  const card = portraitCard({ personId: 'bernd', name: 'Bernd', state: 'here', followed: true }, { onOpen: p => { opened = p.personId; } });
  assert.equal(card.querySelector('.pc-ini').textContent, 'B');
  assert.equal(card.querySelector('.pc-good').textContent, '● Here');
  assert.ok(card.querySelector('.pc-star'));
  card.click();
  assert.equal(opened, 'bernd');
  assert.equal(portraitCard({ personId: 'c', name: 'C', state: 'elsewhere', lastPlace: 'the gate' }).querySelector('.pc-soft').textContent, '● the gate');
});

test('a safe portrait URL becomes the background, and an unsafe one is not used', () => {
  installFakeDom();
  const safe = portraitCard({ personId: 'a', name: 'A', state: 'with-you', portrait: 'img/a.webp' });
  assert.equal(safe.querySelector('.pc-art').style.getPropertyValue('background-image'), 'url("img/a.webp")');
  const unsafe = portraitCard({ personId: 'b', name: 'B', state: 'elsewhere', portrait: 'x") evil(' });
  assert.equal(unsafe.querySelector('.pc-ini').textContent, 'B');
});

const ids = page => [...page.querySelectorAll('[data-person-id]')].map(n => n.dataset.personId);
const titles = page => [...page.querySelectorAll('.su-fold-title')].map(n => n.textContent);

test('the page has sections in order with counts, and opens the dossier by the person id', () => {
  installFakeDom();
  const opened = [];
  const page = buildPeoplePage(VM, { openPerson: id => opened.push(id), memo: {} });
  assert.equal(page.dataset.page, 'people');
  assert.deepEqual(titles(page), ['With you', 'Here', 'Met elsewhere', 'Dead']);
  assert.deepEqual([...page.querySelectorAll('.su-fold-count')].map(n => n.textContent), ['1', '1', '2', '1']);
  assert.equal(page.querySelectorAll('.gfind .gseg button').length, 5);
  page.querySelector('[data-person-id="mira"]').click();
  assert.deepEqual(opened, ['mira']);
});

test('Dead is folded by default and open under the Dead filter; a filter shows one section', () => {
  installFakeDom();
  const memo = {};
  const page = buildPeoplePage(VM, { memo });
  assert.equal(page.querySelector('[data-fold="people-dead"]').getAttribute('open') !== null, false);
  assert.equal(page.querySelector('[data-fold="people-here"]').getAttribute('open') !== null, true);
  page.querySelector('.gseg button[data-value="dead"]').click();
  assert.equal(memo.filter, 'dead');
  assert.deepEqual(titles(page), ['Dead']);
  assert.equal(page.querySelector('[data-fold="people-dead"]').getAttribute('open') !== null, true);
  assert.ok(page.querySelector('[data-person-id="old"]').classList.contains('pc-dead'));
});

test('search runs across all sections and the sort select changes the order', () => {
  installFakeDom();
  const memo = { query: 'tam' };
  assert.deepEqual(ids(buildPeoplePage(VM, { memo })).sort(), ['old']);
  const vm = { here: [{ personId: 'b', name: 'Bo' }, { personId: 'a', name: 'Al' }], elsewhere: [], deceased: [], dormant: [] };
  const page = buildPeoplePage(vm, { memo: { sort: 'name' } });
  assert.deepEqual(ids(page), ['a', 'b']);
  assert.equal(page.querySelector('.gsort').value, 'name');
});

test('the page with no one met says so', () => {
  installFakeDom();
  assert.equal(buildPeoplePage({}, { memo: { query: 'nobody' } }).querySelector('.gsections').textContent, 'No one met matches that search.');
  assert.equal(buildPeoplePage({}).querySelector('.gsections').textContent, 'You have not met anyone yet.');
});
