// A companion's roll under the rule mark `companionMatch`: +2 for a meaningful word shared with a strength or an NPC State ability, +1 per 10 levels; unmarked rolls as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newMember } from '../src/domain/shape.js';
import { bonusFor, companionRows } from '../src/module-parts/bonus.js';
import { sharesWord } from '../src/module-parts/companion-match.js';
import { diceNote } from '../src/dice/note.js';
import { reply, slice, tries, withAstra } from './helpers/host.js';

const nasai = (level = 3, strengths = ['tree-leaping pounce'], xp = 0) => ({ ...newMember({ name: 'Nasai', id: 'ac_nasai001' }), xp, companion: { level, strengths } });
// A ctx with the mark: `people` are dossiers `{ id, name, aliases?, abilities? }`.
const marked = (people = [], rules = ['companionMatch']) => ({
    carrier: { rules },
    query: (name, args) => ({ 'people.list': () => people, 'people.dossier': () => people.find(person => person.id === args.id) ?? null, 'packs.content': () => [] })[name](),
});
const bonus = (member, target, ctx) => bonusFor(member, target, ctx).bonus;

test('"Pounce from Above" shares a word with "tree-leaping pounce": +2 under the mark, +0 without it', () => {
    assert.equal(bonus(nasai(), 'Pounce from Above', marked()), 2);
    assert.equal(bonus(nasai(), 'Pounce from Above', marked([], [])), 0);
    assert.equal(bonus(nasai(), 'Pounce from Above'), 0);
    assert.equal(bonus(nasai(), 'pounce', marked([], [])), 2, 'the whole target in a strength still counts');
    assert.equal(bonus(nasai(), 'pounce', marked()), 2);
});

test('only meaningful words count: four letters or more, plurals folded, no stop words', () => {
    assert.equal(sharesWord('Pounces', ['a pounce']), true);
    assert.equal(sharesWord('strike from above', ['leap from above']), false);
    assert.equal(sharesWord('axe cut', ['axe']), false);
    assert.equal(sharesWord('', ['pounce']), false);
});

test('NPC State abilities count; with no dossier, or two people of the name, only the strengths do', () => {
    const ash = (id, abilities) => ({ id, name: 'Nasai', aliases: [], abilities });
    const rage = [{ name: 'Red Rage', description: 'sees only the enemy' }];
    assert.equal(bonus(nasai(), 'raging swing', marked([ash('a', rage)])), 0, 'another word form is another word');
    assert.equal(bonus(nasai(), 'a rage', marked([ash('a', rage)])), 2);
    assert.equal(bonus(nasai(), 'a rage', marked()), 0);
    assert.equal(bonus(nasai(), 'a rage', marked([ash('a', rage), ash('b', rage)])), 0);
    assert.equal(bonus(nasai(), 'enemy sight', marked([ash('a', rage)])), 0, 'an ability\'s description names nothing');
});

test('+1 per 10 whole levels, earned levels too, on top of the match; unmarked as before', () => {
    for (const [level, step] of [[7, 0], [10, 1], [15, 1], [25, 2]]) {
        assert.equal(bonus(nasai(level), 'juggling', marked()), step, `level ${level}`);
        assert.equal(bonus(nasai(level), 'pounce', marked()), step + 2);
        assert.equal(bonus(nasai(level), 'pounce', marked([], [])), 2);
    }
    assert.equal(bonus(nasai(9, [], 100), 'juggling', marked()), 1);
});

test('the dice note\'s numbers agree with the roll', () => {
    const member = nasai(15);
    const people = [{ id: 'a', name: 'Nasai', abilities: [{ name: 'Red Rage' }] }];
    const rows = companionRows([member], marked(people).query);
    assert.match(diceNote({ list: [1, 2, 3], floor: 0, companions: rows }), / Companions: Nasai \+1 \(\+3 for a roll sharing a word with: tree-leaping pounce; Red Rage\)\./);
    assert.deepEqual([bonus(member, 'juggling', marked(people)), bonus(member, 'Pounce from Above', marked(people))], [1, 3]);
    assert.doesNotMatch(diceNote({ list: [1, 2, 3], floor: 0, companions: [] }), /Companions:/);
});

test('host: a marked try adds the bonus, the same after a rebuild and a Re-read', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await withAstra();
    t.after(() => host.close());
    await host.send('Come.', reply('Nasai joins.', ['+ companion Nasai | level: 15 | strengths: tree-leaping pounce']));
    await host.send('Go.', reply('She leaps.', ['? try Nasai | Pounce from Above | ordinary']));
    assert.equal(tries(host).at(-1).data.bonus, 3);
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(tries(host).at(-1).data.bonus, 3);
    const live = JSON.stringify(slice(host));
    host.store.rebuild();
    assert.equal(JSON.stringify(slice(host)), live);
});
