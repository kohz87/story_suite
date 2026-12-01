// The closed card's view-model (ui/select/newest-top.js): the date and time, place, weather, faces, the reader's name and rank, the purse and tags.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newestTopOf } from '../../../ui/select/newest-top.js';

const ANSWERS = {
  'director.time': { text: 'CY 611, October 1, 10:00 am' },
  'scene.place': { name: 'Bluewatch Village · Guild Office' },
  'scene.weather': { text: 'wet snow' },
  'scene.you': { condition: 'bandaged hound bite on the left forearm' },
  'inventory.wallet': { coin: 3 },
  'inventory.currency': { name: 'mark', plural: 'marks' },
};
const HERE = [{ personId: 'np_p', name: 'Pella', portrait: '/img/pella.png' }, { personId: 'np_b', name: 'Bernd', portrait: null }];

test('the top: date and time, the place and the weather, from the state at the reply', () => {
  const top = newestTopOf(ANSWERS, { persona: 'Rav', here: HERE });
  assert.equal(top.date, 'CY 611, October 1');
  assert.equal(top.time, '10:00 am');
  assert.equal(top.place, 'Bluewatch Village · Guild Office');
  assert.equal(top.weather, 'wet snow');
});

test('the faces are the people here, each with its id, name and portrait (or none)', () => {
  const top = newestTopOf(ANSWERS, { here: HERE });
  assert.deepEqual(top.faces, [
    { personId: 'np_p', name: 'Pella', portrait: '/img/pella.png' },
    { personId: 'np_b', name: 'Bernd', portrait: null },
  ]);
  assert.deepEqual(newestTopOf(ANSWERS, {}).faces, []);
});

test('the reader: the name from the persona, the rank tag only when one is given, the portrait as given', () => {
  const earned = newestTopOf(ANSWERS, { persona: 'Rav', rank: 'Expert', portrait: '/img/rav.png' });
  assert.deepEqual(earned.you, { name: 'Rav', portrait: '/img/rav.png', rank: 'Expert' });
  const green = newestTopOf(ANSWERS, { persona: 'Rav' });
  assert.equal(green.you.rank, null, 'no rank tag before one is earned');
  assert.equal(newestTopOf({ ...ANSWERS, 'scene.you': { rank: 'F-rank', rankLabel: 'Rank' } }, {}).you.rank, 'F-rank', 'the rank the story stated');
});

test('the purse is the coin in words, from the chat’s currency; none when the wallet does not answer', () => {
  assert.equal(newestTopOf(ANSWERS, {}).purse, '3 marks');
  assert.equal(newestTopOf({ ...ANSWERS, 'inventory.wallet': null }, {}).purse, null);
});

test('on the card, coins whose first letters differ are said by them; else by their names', () => {
  const coins = names => ({ coins: names.map((name, at) => ({ name, value: 100 ** at })) });
  const purse = currency => newestTopOf({ 'inventory.wallet': { coin: 102 }, 'inventory.currency': currency }, {}).purse;
  assert.equal(purse(coins(['silver', 'gold'])), '1 g 2 s');
  assert.equal(purse(coins(['copper', 'crown'])), '1 crown 2 coppers');
});

test('the condition is cut into blue tags unless the state gives tags: amber, red, blue or grey, anything else grey', () => {
  assert.deepEqual(newestTopOf({ ...ANSWERS, 'scene.you': { condition: 'tired; left boot soaked, ' } }, {}).tags, [{ tone: 'blue', text: 'tired' }, { tone: 'blue', text: 'left boot soaked' }]);
  const given = newestTopOf({ ...ANSWERS, 'scene.you': { tags: [{ tone: 'amber', text: 'Strain 2' }, { tone: 'purple', text: 'Cold' }, { tone: 'red', text: '' }] } }, {});
  assert.deepEqual(given.tags, [{ tone: 'amber', text: 'Strain 2' }, { tone: 'grey', text: 'Cold' }]);
});

test('no state gives empty text, no tags and no purse, never a throw', () => {
  const top = newestTopOf({}, {});
  assert.equal(top.purse, null);
  assert.deepEqual(top.tags, []);
  assert.deepEqual(top.faces, []);
});
