// Which words of a mount's `where` fit a place and which do not (mount-spot.js, mount-stand.js; rule mark `mountWhole`), over made-up places: another spot that shares
// a word, a spot outside a longer town name, brackets that say who has the animal, a place typed by the reader, no place without a letter; without the mark as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { deepFreeze } from '../../../core/ops/freeze.js';
import { knownSpots } from '../../../modules/inventory/known-spots.js';
import { standing } from '../../../modules/inventory/mount-stand.js';

const MAP = ['Tarn', 'Tarn / Red Mill', 'Tarn / The Brass Eel', 'Tarn / Watchhouse Kitchen', 'Tarn / East-Wall Meadows', 'Tarn / The Tin Sledge', 'Hallow', 'Low Barley Croft'];
const atlas = deepFreeze({ places: Object.fromEntries(MAP.map((name, n) => [`pl_${n}`, { name }])) });
const at = (here, where, { old = false, placed = false } = {}) => {
  const { withParty, place } = standing(where, { here, placed, crew: ['You', 'Wren'], spots: { ...knownSpots({ atlas, scene: { place: { name: here } } }), ...(old ? { cuts: false } : {}) } });
  return withParty ? 'with' : place;
};

test('one shared word is not the spot: another inn, a trade\'s shop, another building; an older reply reads it as it did', () => {
  for (const [here, where] of [
    ['Tarn / Red Mill', 'parked in the Red Lion yard in Tarn'],
    ['Tarn / Red Mill', 'parked in the red barn in Tarn'],
    ['Tarn / The Brass Eel', 'tied behind the brass-founder\'s shop in Tarn'],
    ['Tarn / Watchhouse Kitchen', 'rested in the Watchhouse paddock in Tarn'],
  ]) assert.deepEqual([at(here, where), at(here, where, { old: true })], ['Tarn', 'with'], where);
  assert.equal(at('Tarn / Red Mill', 'parked in the red mill-yard in Tarn'), 'with');
  assert.equal(at('Tarn / Red Mill', 'left in the red one in Tarn'), 'with', 'its one telling word, and no other kind of place');
  assert.equal(at('Tarn / East-Wall Meadows', 'rested inside the east-wall grass-pen with Brock\'s mules in Tarn'), 'with');
});

test('"outside" a longer name of the town: the spot is where it stands, whether that name is known or not', () => {
  const where = 'stabled on fresh straw at The Tin Sledge outside Tarn West Lock';
  assert.deepEqual([at('Tarn / The Tin Sledge', where), at('Hallow', where), at('Hallow', where, { old: true })], ['with', 'Tarn / The Tin Sledge', 'Tarn West Lock']);
  assert.equal(at('Hallow', 'stabled at The Tin Sledge outside Oxmoor'), 'Oxmoor', 'another town\'s');
});

test('a bracket that says who of the party has it counts; one about the animal or a stranger does not', () => {
  for (const said of ['You riding', 'You leading', 'You driving', 'You pulling', 'You holding the reins', 'with You', 'lame, with Wren']) assert.equal(at('Hallow', `at Low Barley Croft (${said})`), 'with', said);
  assert.equal(at('Hallow', 'resting close by (Wren\'s mount)'), 'with', 'no place named');
  // (whose it is does not bring it here from a named place)
  for (const said of ['Wren\'s mount', 'Brock riding', 'with Brock', 'Brock\'s mount', 'with Wren\'s saddle', 'named Asta, bonded to Wren', 'Wren\'s mare, Clover']) assert.equal(at('Hallow', `at Low Barley Croft (${said})`), 'Low Barley Croft', said);
  assert.equal(at('Hallow', 'at Low Barley Croft (You riding)', { old: true }), 'Low Barley Croft');
});

test('a place the reader typed keeps its own words, a known one its name; the scene\'s place is with the party', () => {
  for (const typed of ['Shed in Tarn', 'Red barn at Tarn', 'The Tin Sledge, upper yard']) assert.deepEqual([at('Hallow', typed, { placed: true }), at('Hallow', typed) === typed], [typed, false]);
  assert.equal(at('Hallow', 'low barley croft', { placed: true }), 'Low Barley Croft');
  assert.equal(at('Hallow', 'stabled at Travellers\' Rest', { placed: true }), 'Travellers\' Rest');
  assert.equal(at('Hallow', 'Hallow', { placed: true }), 'with');
});

test('no place without a letter in its name', () => {
  for (const where of ['packed with lamp oil and medical stores outside …', 'packed with lamp oil at 12', '…, tired', '... (tired)']) assert.match(at('Hallow', where), /\p{L}/u, where);
  assert.equal(at('Hallow', 'packed with medical stores outside …', { old: true }), '...');
});
