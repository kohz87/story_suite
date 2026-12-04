// The dossier library: its order, search, previous / next, the folded bar and the open cards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../../helpers/ui-fake-dom.js';
import { dossierPage } from '../../../../../ui/tabs/people/dossier/dossier.js';
import { libraryPeople, searchPeople, stepPerson } from '../../../../../ui/tabs/people/dossier/library-sets.js';
import { createFakePort } from '../../../../../ui/port/fake-port.js';
import { fixture } from '../../../../../ui/fixtures/index.js';
import { dossier } from './helpers.js';

const person = (id, extra = {}) => ({
  ...dossier('temiwa'), id, name: id[0].toUpperCase() + id.slice(1), life: 'alive', inParty: false, here: false, following: false, dormant: false, seenTurn: 1,
  profile: { ...dossier('temiwa').profile, aliases: null }, ...extra,
});

// (given out of order on purpose)
const CAST = [
  person('gone', { dormant: true, seenTurn: 3 }),
  person('ghost', { life: 'deceased', seenTurn: 99 }),
  person('old', { seenTurn: 10 }),
  person('fan', { following: true, seenTurn: 2 }),
  person('near', { here: true, seenTurn: 50 }),
  person('never', { seenTurn: undefined }),
  person('mate', { inParty: true, seenTurn: 5, profile: { aliases: 'Shorty, The Axe' } }),
  person('fresh', { seenTurn: 30 }),
  person('lost', { life: 'presumed', inParty: true, following: true, seenTurn: 4 }),
  person('buddy', { inParty: true, here: true, seenTurn: 50 }),
];
// The port's view holds everyone under the id and the lower-case name.
const viewOf = list => ({ ...Object.fromEntries(list.map(p => [`name:${p.id}`, p])), ...Object.fromEntries(list.map(p => [p.id, p])) });
const ids = list => list.map(p => p.id);
const ORDER = ['buddy', 'mate', 'near', 'fan', 'fresh', 'old', 'gone', 'never', 'ghost', 'lost'];
const AROUND = ['buddy', 'mate', 'near', 'fan', 'fresh', 'old', 'never'];

test('order: party, here, followed, then the last seen first (never seen after them), the dead last whatever else they are', () => {
  assert.deepEqual(ids(libraryPeople(viewOf(CAST))), ORDER);
});

test('search matches names, other names, the role and the place in any case, within the list given', () => {
  const people = libraryPeople(viewOf(CAST));
  assert.deepEqual(ids(searchPeople(people, '  FRE ')), ['fresh']);
  assert.deepEqual(ids(searchPeople(people, 'axe')), ['mate']);
  assert.deepEqual(ids(searchPeople([person('clerk', { profile: { role: 'Guild clerk' } })], 'guild')), ['clerk']);
  assert.deepEqual(ids(searchPeople(people, '')), ORDER);
});

test('previous and next wrap at the ends; someone outside the set steps from their place; nobody else gives null', () => {
  const people = libraryPeople(viewOf(CAST));
  const some = people.filter(p => ['buddy', 'near', 'fan', 'never'].includes(p.id));
  assert.equal(stepPerson(people, some, 'buddy', -1), 'never');
  assert.equal(stepPerson(people, some, 'never', 1), 'buddy');
  assert.equal(stepPerson(people, some, 'near', 1), 'fan');
  assert.equal(stepPerson(people, some, 'gone', 1), 'never');
  assert.equal(stepPerson(people, some, 'gone', -1), 'fan');
  assert.equal(stepPerson(people, [], 'near', 1), null);
  assert.equal(stepPerson(people, [people[0]], people[0].id, 1), null);
});

function mount(currentId = 'buddy', cast = CAST) {
  const doc = installFakeDom();
  const base = createFakePort({ views: fixture('default') });
  const view = viewOf(cast);
  const port = { ...base, view: (name, args) => (name === 'dossierList' ? Object.values(view) : name === 'dossier' && args?.personId ? view[args.personId] ?? null : base.view(name, args)), command: base.command.bind(base) };
  const root = dossierPage(view[currentId], { port });
  doc.body.append(root);
  const strip = () => root.querySelector('.dlib');
  const click = sel => strip().querySelector(sel).click();
  const listed = sel => strip().querySelectorAll(sel).map(b => b.dataset.personId);
  return { doc, root, strip, click, listed };
}
const press = (el, key, extra = {}) => el.dispatch('keydown', { key, ...extra });

test('the folded bar says how many people there are, with a few faces, and a tap opens every card in play order', () => {
  const { strip, click, listed } = mount();
  assert.equal(strip().querySelector('.ln').textContent, '10');
  assert.equal(strip().querySelectorAll('.faces .face').length, 5);
  assert.equal(strip().querySelector('.lp'), null);
  click('[data-act="library"]');
  assert.ok(strip().classList.contains('open'));
  assert.deepEqual(listed('.lp'), ORDER);
});

test('a card shows the name, the presence and the open person outlined', () => {
  const { strip, click } = mount();
  click('[data-act="library"]');
  const card = id => strip().querySelector(`.lp[data-person-id="${id}"]`);
  assert.equal(card('buddy').getAttribute('aria-current'), 'true');
  assert.match(card('near').querySelector('em').textContent, /Present/);
  assert.match(card('old').querySelector('em').textContent, /Off-screen/);
  assert.match(card('ghost').querySelector('em').textContent, /Deceased/);
});

test('the search filters the cards, keeps its box and its words, and says when nobody fits', () => {
  const { strip, click, listed } = mount();
  click('[data-act="library"]');
  const box = strip().querySelector('.lsearch');
  const type = (el, value) => { el.value = value; el.dispatch('input'); };
  type(box, 'axe');
  assert.equal(strip().querySelector('.lsearch'), box, 'typing redraws only the cards');
  assert.deepEqual(listed('.lp'), ['mate']);
  type(box, 'zzz');
  assert.equal(strip().querySelector('.lrow .fine').textContent, 'Nobody found.');
});

test('‹ › step through everyone in place, wrapping at both ends', () => {
  const { root, strip, click } = mount();
  click('[data-act="library"]');
  click('[data-act="libprev"]');
  assert.equal(root.dataset.personId, 'lost');
  assert.ok(strip().classList.contains('open'));
  click('[data-act="libnext"]');
  assert.equal(root.dataset.personId, 'buddy');
  click('[data-act="libnext"]');
  assert.equal(root.dataset.personId, 'mate');
});

test('‹ › are off when there is nobody else', () => {
  const { strip, click } = mount('solo', [person('solo')]);
  click('[data-act="library"]');
  assert.equal(strip().querySelector('[data-act="libnext"]').hasAttribute('disabled'), true);
});

test('the arrow keys step while the focus is in the library, and stop there; the search box and modified keys are left alone', () => {
  const { root, strip, click } = mount();
  const right = press(strip().querySelector('[data-act="library"]'), 'ArrowRight');
  assert.equal(root.dataset.personId, 'mate');
  assert.deepEqual([right.defaultPrevented, right.stopped], [true, true]);
  press(strip(), 'ArrowLeft');
  assert.equal(root.dataset.personId, 'buddy');
  press(strip(), 'ArrowRight', { altKey: true });
  assert.equal(root.dataset.personId, 'buddy');
  click('[data-act="library"]');
  const typing = press(strip().querySelector('.lsearch'), 'ArrowRight');
  assert.equal(root.dataset.personId, 'buddy');
  assert.equal(typing.defaultPrevented, false);
});

test('the focus stays in the library through opening it and stepping, so the arrow keys keep working', () => {
  const { doc, root, strip, click } = mount();
  const act = () => doc.activeElement;
  strip().querySelector('[data-act="library"]').focus();
  click('[data-act="library"]');
  assert.equal(act(), strip().querySelector('[data-act="library"]'));
  strip().querySelector('.lp[data-person-id="buddy"]').focus();
  press(act(), 'ArrowRight');
  assert.equal(root.dataset.personId, 'mate');
  assert.equal(act(), strip().querySelector('.lp[data-person-id="mate"]'), 'a focused card follows the open person');
});
