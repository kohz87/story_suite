// The random chats' own tools (helpers/random/): the same seed draws the same chat, the shrinker leaves only what a failure needs, and the ledger
// notices a count or a purse no line explains.
import test from 'node:test';
import assert from 'node:assert/strict';
import { unexplained } from './helpers/random/ledger.js';
import { written } from './helpers/random/lines.js';
import { shrink } from './helpers/random/shrink.js';
import { drawSteps } from './helpers/random/steps.js';

const line = (op, kind, name, ...labels) => ({ op, kind, name, text: '', labels });
const state = (rope, coin, more = {}) => ({ domains: { inventory: { defs: { r: { name: 'Rope' } }, stacks: rope ? { a: { def: 'r', qty: rope, ...more } } : {}, wallets: { party: { coin } } } } });
const told = (before, after, lines, refused = []) => unexplained(before, after, lines, refused, written);

test('a seed draws the same chat every time, another seed another', () => {
    assert.deepEqual(drawSteps(5, 30), drawSteps(5, 30));
    assert.notDeepEqual(drawSteps(5, 30), drawSteps(6, 30));
    assert.ok(drawSteps(5, 60, { story: true }).every(step => !['bag', 'place', 'setting', 'skill', 'purse'].includes(step.do)));
});

test('the shrinker drops the steps, lines and labels a failure does not need', async () => {
    const chat = [{ do: 'reply', lines: [line('+', 'coin', '3')] }, { do: 'rebuild' }, { do: 'reply', lines: [line('+', 'item', 'Rope', ['qty', 2], ['weight', 1]), line('+', 'item', 'Lamp')] }, { do: 'reload' }, { do: 'reply', lines: [] }];
    const fails = steps => (steps.some(step => step.lines?.some(each => each.name === 'Rope' && each.labels.some(([label]) => label === 'qty'))) && steps.some(step => step.do === 'reload') ? 'rule' : null);
    assert.deepEqual(await shrink(chat, 'rule', async steps => fails(steps)), [{ do: 'reply', lines: [line('+', 'item', 'Rope', ['qty', 2])] }, { do: 'reload' }]);
});

test('the ledger takes what the lines explain and names what they do not', () => {
    const gain = line('+', 'item', 'ropes', ['qty', 2]), pay = line('-', 'coin', '1 silver 2 copper', ['to', 'Mara']);
    assert.equal(told(state(1, 20), state(3, 8), [gain, pay]), '', 'a plural is the same item, coins are added up');
    assert.match(told(state(1, 20), state(4, 8), [gain, pay]), /Rope went from 1 to 4; its lines say 2/);
    assert.match(told(state(1, 20), state(3, 20), [gain, pay]), /purse went from 20 to 20; its lines say -12/);
    assert.equal(told(state(1, 5), state(3, 5), [gain, pay], [written(pay)]), '', 'a refused line does nothing');
    assert.match(told(state(1, 0), state(0, 0), []), /Rope went from 1 to 0/, 'gone without a line');
    assert.equal(told(state(1, 0), state(1, 0, { place: 'Weir' }), [line('-', 'item', 'Rope', ['left at', 'Weir'])]), '', 'put down, not lost');
});

test('the ledger: several given to someone nowhere in the reply may not leave; to someone it tells of, they may', () => {
    const with_ = (rope, present = []) => { const out = state(rope, 0); out.domains.people = { npcs: { j: { name: 'Joost', withYou: false } } }; out.domains.scene = { present }; return out; };
    const give = line('-', 'item', 'Rope', ['qty', 2], ['to', 'Joost']);
    assert.match(told(with_(5), with_(3), [give]), /Rope went from 5 to 3; its lines say 0/);
    assert.equal(told(with_(5), with_(5), [give], [written(give)]), '');
    assert.equal(told(with_(5, ['Joost']), with_(3), [give]), '');
    assert.equal(told(with_(5), with_(3), [give, line('+', 'present', 'Joost')]), '');
});
