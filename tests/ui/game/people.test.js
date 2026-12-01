import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { GAME_PEOPLE_FILTERS, selectGamePeople } from '../../../ui/game/people/people-filter.js';
import { portraitCard, initialOf } from '../../../ui/game/people/portrait-card.js';
import { buildPeoplePage } from '../../../ui/game/people/people-page.js';

const VM = {
  here: [{ personId: 'sai', name: 'Sai', role: 'scout', inParty: true }, { personId: 'bernd', name: 'Bernd', aliases: ['the miller'] }],
  elsewhere: [{ personId: 'clover', name: 'Clover Inkwell', role: 'clerk' }, { personId: 'sai', name: 'Sai', role: 'scout', inParty: true }],
  deceased: [{ personId: 'old', name: 'Old Tam' }],
  dormant: [{ personId: 'mira', name: 'Mira' }],
};

test('the filters are Here, With you and Everyone met', () => {
  assert.deepEqual(GAME_PEOPLE_FILTERS.map(f => f[0]), ['here', 'with-you', 'all']);
});

test('Everyone met lists each met person once, with where they are', () => {
  const all = selectGamePeople(VM, 'all', '');
  assert.deepEqual(all.map(p => p.personId), ['sai', 'bernd', 'clover', 'mira', 'old']);
  assert.equal(all.find(p => p.personId === 'sai').state, 'with-you');
  assert.equal(all.find(p => p.personId === 'bernd').state, 'here');
  assert.equal(all.find(p => p.personId === 'clover').state, 'elsewhere');
  assert.equal(all.find(p => p.personId === 'old').state, 'deceased');
});

test('Here keeps the people in the scene, With you only the companions', () => {
  assert.deepEqual(selectGamePeople(VM, 'here', '').map(p => p.personId), ['sai', 'bernd']);
  assert.deepEqual(selectGamePeople(VM, 'with-you', '').map(p => p.personId), ['sai']);
});

test('search matches name, role and aliases, ignoring case', () => {
  assert.deepEqual(selectGamePeople(VM, 'all', 'INKWELL').map(p => p.personId), ['clover']);
  assert.deepEqual(selectGamePeople(VM, 'all', 'miller').map(p => p.personId), ['bernd']);
  assert.deepEqual(selectGamePeople(VM, 'here', 'clerk'), []);
});

test('a missing list or a bad entry does not break the selection', () => {
  assert.deepEqual(selectGamePeople({}, 'all', ''), []);
  assert.deepEqual(selectGamePeople({ here: [null, { personId: 'x', name: 'X' }] }, 'all', '').map(p => p.personId), ['x']);
});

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

test('the page draws the grid and opens the dossier by the person id; the filter is kept in its memo', () => {
  installFakeDom();
  const opened = [];
  const memo = {};
  const page = buildPeoplePage(VM, { openPerson: id => opened.push(id), memo });
  assert.equal(page.dataset.page, 'people');
  assert.equal(page.querySelector('.gfind').querySelectorAll('.gseg button').length, 3);
  assert.equal(page.querySelectorAll('[data-person-id]').length, 5);
  page.querySelector('[data-person-id="mira"]').click();
  assert.deepEqual(opened, ['mira']);
  page.querySelector('.gseg button[data-value="with-you"]').click();
  assert.equal(memo.filter, 'with-you');
  assert.equal(buildPeoplePage(VM, { memo }).querySelectorAll('[data-person-id]').length, 1);
});

test('the page with no one met says so', () => {
  installFakeDom();
  assert.equal(buildPeoplePage({}, { memo: { query: 'nobody' } }).querySelector('.pgrid').textContent, 'No one met matches that search.');
  assert.equal(buildPeoplePage({}).querySelector('.pgrid').textContent, 'You have not met anyone yet.');
});
