import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../../helpers/ui-fake-dom.js';
import { h } from '../../../../../ui/kit/dom.js';
import { dossierSheet } from '../../../../../ui/tabs/people/dossier-view/sheet.js';

const base = (extra = {}) => ({
  id: 'sai', name: 'Sai', portrait: null, idLine: 'Companion · thunderbird', life: 'alive', genderUnknown: false, following: true, inParty: false, here: true,
  meters: { trust: 82, affection: 74, desire: 20, tension: 12 }, changes: [], mood: 'fired up', moodBars: { feeling: 2, energy: -1, control: 1 },
  now: { where: 'Bernd’s yard', doing: 'grinning', wearing: null, thought: null },
  profile: { personality: 'eager, fierce', goal: 'a real fight', speech: 'quick', background: 'Hatched in the plague year.', looks: 'dark-violet hair', keepsakes: [['Shard', 'storm-blue eggshell']], aliases: 'Storm-chick', age: '3 years', home: 'with you' },
  ties: [{ name: 'Rav', line: 'devoted', personId: 'rav' }], past: [{ date: '1 Oct 611', reply: 66, text: 'Put the ash stick in the mud', value: 'Trust +2' }],
  secrets: { opened: 1, total: 2, items: [{ open: true, title: 'Storm-sense', rule: 'Trust 60', text: 'Hears storms.' }, { open: false, title: null, rule: 'Trust 90', text: null }] },
  ...extra,
});

test('the sheet has the portrait column first and the sections in the design order', () => {
  installFakeDom();
  const root = dossierSheet(base(), {});
  assert.equal(root.className, 'dsheet');
  assert.equal(root.dataset.personId, 'sai');
  const [left, right] = root.childNodes;
  assert.equal(left.dataset.part, 'portrait');
  assert.equal(right.className, 'dcol-right');
  const order = right.childNodes.map(n => n.dataset?.section).filter(Boolean);
  assert.deepEqual(order, ['now', 'with', 'who', 'looks', 'ties', 'story', 'secrets', 'more']);
});

test('a dossier with nothing for a section leaves that section out', () => {
  installFakeDom();
  const bare = base({ mood: null, moodBars: undefined, now: { lastPlace: null }, profile: {}, ties: [], past: [], secrets: { opened: 0, total: 0, items: [] } });
  const root = dossierSheet(bare, {});
  const order = root.childNodes[1].childNodes.map(n => n.dataset?.section).filter(Boolean);
  assert.deepEqual(order, ['with']);
});

test('a dead person leads with the given section and shows no Right now or With you', () => {
  installFakeDom();
  const lead = h('section', { dataset: { section: 'death' } });
  const order = dossierSheet(base({ life: 'deceased' }), { lead }).childNodes[1].childNodes.map(n => n.dataset?.section).filter(Boolean);
  assert.deepEqual(order, ['death', 'who', 'looks', 'ties', 'story', 'secrets', 'more']);
});

test('a dead person keeps the portrait column but shows no Following chip', () => {
  installFakeDom();
  const root = dossierSheet(base({ life: 'deceased' }), {});
  assert.doesNotMatch(root.textContent, /Following/);
  assert.match(root.textContent, /Deceased/);
});
