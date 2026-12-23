// A mount whose `where` names a rider travels with the party; the narrator's mount lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ridersOf } from '../../../modules/scene/mounts-parts/riders.js';
import { mountsTail } from '../../../modules/scene/mounts.js';
import { travelsWith } from '../../../modules/inventory/gear.js';
import { CORE_KINDS } from '../../../modules/scene/domains/index.js';

const CREW = ['Rav', 'Torka', 'Rika', 'Vessa', 'Sister Temiwa'];

test('with the party by a rider\'s name: full or first name, whole words; a stranger is not; places and the old words still work', () => {
    for (const where of ['Rav, Torka, Rika, Vessa, Sister Temiwa', 'one ridden by Rav, one led by Torka', 'beside Temiwa on the wharf', 'Rav\'s', 'TORKA']) {
        assert.equal(travelsWith(where, 'Mill Road', CREW), true, where);
    }
    for (const where of ['Corporal Stenn', 'stabled at the Ravenna Arms', 'the Sisters yard', 'penned at the corral']) assert.equal(travelsWith(where, 'Mill Road', CREW), false, where);
    assert.equal(travelsWith('stabled at Mill Road', 'Mill Road', CREW), true, 'the place still works');
    assert.equal(travelsWith('', 'Mill Road', CREW), true);
    assert.equal(travelsWith('led by a boy', 'Mill Road', CREW), true);
    assert.equal(travelsWith('Rav, Torka', 'Mill Road'), false, 'without names it reads as before');
    assert.equal(travelsWith('stabled at the Ætna yard', 'Mill Road', ['Æ']), false);
});

test('riders: "ridden by" as written; a bare list of names gives the members in it, each as the party calls them', () => {
    assert.deepEqual(ridersOf('Rav, Torka, Rika, Vessa, Sister Temiwa', CREW), CREW);
    assert.deepEqual(ridersOf('Torka and Temiwa', CREW), ['Torka', 'Sister Temiwa']);
    assert.deepEqual(ridersOf('Torka & Torka', CREW), ['Torka']);
    assert.deepEqual(ridersOf('Torka, Corporal Stenn', CREW), ['Torka']);
    const noVessa = CREW.filter(name => name !== 'Vessa');
    assert.deepEqual(ridersOf('Rav, Torka, Rika, Vessa, Sister Temiwa', noVessa), noVessa);
    assert.equal(travelsWith('Rav, Torka, Rika, Vessa, Sister Temiwa', 'Mill Road', noVessa), true);
    assert.deepEqual(ridersOf('Corporal Stenn, Vessa', noVessa), [], 'no member named');
    assert.equal(travelsWith('Corporal Stenn, Vessa', 'Mill Road', noVessa), false);
    for (const where of ['stabled at the inn, Torka', 'Torka, penned', 'one ridden by Rav, one led by Torka']) assert.deepEqual(ridersOf(where, CREW), [], `no bare list: ${where}`);
    assert.deepEqual(ridersOf('Rav, Torka'), [], 'without names a bare list names nobody');
    assert.deepEqual(ridersOf('ridden by Wessel and Tam', CREW), ['Wessel', 'Tam']);
    assert.deepEqual(ridersOf('with the party', CREW), []);
    assert.deepEqual(ridersOf('', CREW), []);
});

test('the narrator\'s line says rows of one kind, pace and with-you state once, keeping every name and what only it says', () => {
    const row = (name, more = {}) => [`m:${name}`, { name, kind: 'horse', count: 1, pace: 55, condition: '', where: '', ...more }];
    const tailOfRows = rows => mountsTail({ domains: { scene: { place: { name: 'Mill Road' }, mounts: Object.fromEntries(rows) } } }, CREW);
    assert.equal(tailOfRows([row('Bay Gelding', { where: 'ridden by Rav' }), row('Roan', { where: 'Torka, Rika' }), row('Dun', { where: 'ridden by Sister Temiwa' }), row('Black', { where: 'with the party' }), row('Colt')]),
        'Mounts: horse ×5 (55 km/day) with the party (Rav, Torka, Rika, Sister Temiwa): Bay Gelding, Roan, Dun, Black, Colt');
    assert.equal(tailOfRows([row('Bay', { where: 'ridden by Rav' }), row('Grey', { condition: 'lame' }), row('Roan', { where: 'led by Tam' }), row('Pia', { where: 'Rika, Corporal Stenn' }), row('Filly', { count: 2, where: 'at Mill Road' }), row('Nag', { pace: 35 })]),
        'Mounts: horse ×6 (55 km/day) with the party (Rav): Bay, Grey (lame), Roan (led by Tam), Pia (Rika, Corporal Stenn), Filly ×2 (at Mill Road); Nag (horse, 35 km/day)');
    assert.equal(tailOfRows([row('Burr', { kind: 'mule', pace: 25, where: 'stabled at the Stray Oar' }), row('Colt'), row('Tib', { kind: 'Mule', pace: 25, count: 2, condition: 'tired', where: 'stabled at the Stray Oar' }), row('Old Pia', { kind: 'mule', pace: 25, where: 'penned at the Weir' })]),
        'Mounts: mule ×3 (25 km/day) stabled at the Stray Oar: Burr, Tib ×2 (tired); Colt (horse, 55 km/day); Old Pia (mule, 25 km/day, penned at the Weir)');
});

test('the grammar asks for one line per animal or cart, count only for a string never split', () => {
    const grammar = CORE_KINDS.mount.grammar();
    assert.match(grammar, /^\+ mount Name \| kind: horse\|mule\|cart\|… \| pace: km\/day \| where: /);
    assert.match(grammar, /one line per animal, cart or boat, named by what sets it apart/);
    assert.match(grammar, /count: only for pack animals never split/);
    assert.match(grammar, /or the place name alone \|.*condition: how it is/, 'how it is has its own label');
});
