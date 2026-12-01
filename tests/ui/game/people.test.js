import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { GAME_PEOPLE_FILTERS, selectGamePeople } from '../../../ui/game/people/people-filter.js';
import { portraitCard, initialOf } from '../../../ui/game/people/portrait-card.js';
import { buildPeoplePage } from '../../../ui/game/people/people-page.js';

const VM = {
  here: [{ id: 'sai', name: 'Sai', role: 'scout', inParty: true }, { id: 'bernd', name: 'Bernd', aliases: ['the miller'] }],
  elsewhere: [{ id: 'clover', name: 'Clover Inkwell', role: 'clerk' }, { id: 'sai', name: 'Sai', role: 'scout', inParty: true }],
  deceased: [{ id: 'old', name: 'Old Tam' }],
  dormant: [{ id: 'mira', name: 'Mira' }],
};

test('the filters are Here, With you and Everyone met', () => {
  assert.deepEqual(GAME_PEOPLE_FILTERS.map(f => f[0]), ['here', 'with-you', 'all']);
});

test('Everyone met lists each met person once, with where they are', () => {
  const all = selectGamePeople(VM, 'all', '');
  assert.deepEqual(all.map(p => p.id), ['sai', 'bernd', 'clover', 'old', 'mira']);
  assert.equal(all.find(p => p.id === 'sai').state, 'with-you');
  assert.equal(all.find(p => p.id === 'bernd').state, 'here');
  assert.equal(all.find(p => p.id === 'clover').state, 'elsewhere');
});

test('Here keeps the people in the scene, With you only the companions', () => {
  assert.deepEqual(selectGamePeople(VM, 'here', '').map(p => p.id), ['sai', 'bernd']);
  assert.deepEqual(selectGamePeople(VM, 'with-you', '').map(p => p.id), ['sai']);
});

test('search matches name, role and aliases, ignoring case', () => {
  assert.deepEqual(selectGamePeople(VM, 'all', 'INKWELL').map(p => p.id), ['clover']);
  assert.deepEqual(selectGamePeople(VM, 'all', 'miller').map(p => p.id), ['bernd']);
  assert.deepEqual(selectGamePeople(VM, 'here', 'clerk'), []);
});

test('a missing list or a bad entry does not break the selection', () => {
  assert.deepEqual(selectGamePeople({}, 'all', ''), []);
  assert.deepEqual(selectGamePeople({ here: [null, { id: 'x', name: 'X' }] }, 'all', '').map(p => p.id), ['x']);
});

test('the portrait card shows the first letter without a safe picture, and a tap opens the person', () => {
  installFakeDom();
  assert.equal(initialOf('Captain Vey'), 'V');
  let opened = null;
  const card = portraitCard({ id: 'bernd', name: 'Bernd', state: 'here', where: 'the yard' }, { onOpen: p => { opened = p.id; } });
  assert.equal(card.querySelector('.pc-ini').textContent, 'B');
  assert.equal(card.querySelector('.pc-good').textContent, 'here');
  card.click();
  assert.equal(opened, 'bernd');
});

test('a safe portrait URL becomes the background, and an unsafe one is not used', () => {
  installFakeDom();
  const safe = portraitCard({ id: 'a', name: 'A', state: 'with-you', portrait: 'img/a.webp' });
  assert.equal(safe.querySelector('.pc-art').style.getPropertyValue('background-image'), 'url("img/a.webp")');
  const unsafe = portraitCard({ id: 'b', name: 'B', state: 'elsewhere', portrait: 'x") evil(' });
  assert.equal(unsafe.querySelector('.pc-ini').textContent, 'B');
});

test('the page draws the grid, counts, and opens the dossier by the person id', () => {
  installFakeDom();
  const opened = [];
  const page = buildPeoplePage(VM, { openPerson: id => opened.push(id) });
  assert.equal(page.dataset.page, 'people');
  assert.equal(page.querySelector('.grow').querySelectorAll('.gseg button').length, 3);
  assert.equal(page.querySelectorAll('[data-person-id]').length, 5);
  page.querySelector('[data-person-id="mira"]').click();
  assert.deepEqual(opened, ['mira']);
});

test('the page with no one met says so', () => {
  installFakeDom();
  const page = buildPeoplePage({}, { query: 'nobody' });
  assert.equal(page.querySelector('.pgrid').textContent, 'No one met matches that search.');
});
