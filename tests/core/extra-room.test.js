// Extra room (inventory for a new game, step 7): a section's tail is given what the note size allows (half of what the note has above 3,000 tokens, at
// most 1,000) as a second argument and may ask for it; what it took goes back first when the note is over, so it never pushes out another module's lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegistry } from '../../core/registry.js';
import { assemble, estimateTokens } from '../../core/prompt.js';
import { extraRoom } from '../../core/prompt-parts/extra-room.js';

test('half of what the note has above 3,000, at most 1,000, nothing at 3,000 or below', () => {
    assert.deepEqual([0, 1500, 3000, 3001, 3002, 4000, 5000, 7000, 9000, NaN, undefined, '5000'].map(extraRoom), [0, 0, 0, 0, 1, 500, 1000, 1000, 1000, 0, 0, 0]);
});

const line = n => `Row ${n}: ${'x'.repeat(80)}`;
const rows = count => Array.from({ length: count }, (_, i) => line(i));
function world(seen, { ask = true } = {}) {
    const registry = createRegistry();
    registry.register({
        id: 'story-block', name: 'Story Block', domains: { scene: { initial: () => ({}) } },
        context: { static: () => 'Static.', budget: 100, tail: (view, room) => { seen.push(room); return { lines: rows(40), ...(ask && room ? { extra: room.extra } : {}) }; } },
    });
    return registry;
}
const run = (registry, tailBudget) => assemble({ registry, view: Object.freeze({ state: registry.initialState(), query: () => null, settings: () => ({}), chat: { length: 1 } }), settings: { tailBudget } });
const rowsIn = text => text.split('\n').filter(text2 => text2.startsWith('Row ')).length;

test('a tail is told the extra its note size allows, and may take it', () => {
    const seen = [];
    const big = run(world(seen), 5000);
    assert.deepEqual(seen.at(-1), { extra: 1000 });
    const small = run(world(seen), 2000);
    assert.deepEqual(seen.at(-1), { extra: 0 });
    assert.ok(rowsIn(big.tailText) > rowsIn(small.tailText), 'the extra room took more of its lines');
    assert.equal(rowsIn(small.tailText), rowsIn(run(world([], { ask: false }), 2000).tailText), 'at 2000 there is no difference');
    assert.ok(estimateTokens(big.tailText) <= 5000);
});

test('a tail that asks for more than is allowed gets what is allowed; one that ignores the second argument is as before', () => {
    const asked = [];
    const registry = createRegistry();
    registry.register({ id: 'story-block', name: 'Story Block', context: { static: () => 'S.', budget: 100, tail: (view, room) => { asked.push(room?.extra); return { lines: rows(60), extra: 5000 }; } } });
    const out = assemble({ registry, view: Object.freeze({ state: registry.initialState(), query: () => null, settings: () => ({}), chat: { length: 1 } }), settings: { tailBudget: 4000 } });
    assert.deepEqual(asked, [500]);
    assert.ok(estimateTokens(out.tailText) <= 100 + 500 + 10, `${estimateTokens(out.tailText)} tokens`);
    const plain = createRegistry();
    plain.register({ id: 'story-block', name: 'Story Block', context: { static: () => 'S.', budget: 100, tail: () => ({ lines: rows(60) }) } });
    const same = assemble({ registry: plain, view: Object.freeze({ state: plain.initialState(), query: () => null, settings: () => ({}), chat: { length: 1 } }), settings: { tailBudget: 4000 } });
    assert.ok(estimateTokens(same.tailText) <= 110);
});

test('over the note, the extra goes back first: another module\'s lines stay', () => {
    const registry = createRegistry();
    registry.register({ id: 'story-block', name: 'Story Block', context: { static: () => 'S.', budget: 3350, tail: (view, room) => ({ lines: rows(170), extra: room.extra }) } });
    registry.register({ id: 'zz-other', name: 'Other', context: { tail: () => ({ lines: ['[Other] kept one', '[Other] kept two'] }) } });
    const out = run(registry, 3400);
    assert.ok(estimateTokens(out.tailText) <= 3400, `${estimateTokens(out.tailText)} tokens`);
    assert.ok(out.tailText.includes('[Other] kept one') && out.tailText.includes('[Other] kept two'));
    assert.ok(rowsIn(out.tailText) > 100, 'and the section kept its own budget');
});

test('over the note, a section that sized its lines from the extra lays itself out again for its own room: its wallet line and the other module\'s lines stay', () => {
    const registry = createRegistry();
    const laid = [];
    registry.register({ id: 'story-block', name: 'Story Block', context: { static: () => 'S.', budget: 300, tail: (view, room) => {
        laid.push(room?.extra ?? 0);
        return { lines: [...rows(Math.floor(((room?.extra ?? 0) + 300) / 25)), 'Wallet (before this reply): 5 gold'], ...(room?.extra ? { extra: room.extra } : {}) };
    } } });
    registry.register({ id: 'zz-other', name: 'Other', context: { tail: () => ({ lines: [...rows(170), '[Other] last line'] }) } });
    const out = run(registry, 4200);
    assert.deepEqual(laid, [600, 0], 'asked once with the extra, laid out again without it');
    assert.ok(estimateTokens(out.tailText) <= 4200, `${estimateTokens(out.tailText)} tokens`);
    assert.match(out.tailText, /^Wallet \(before this reply\): 5 gold$/m);
    assert.match(out.tailText, /^\[Other\] last line$/m);
    assert.ok(rowsIn(out.tailText) >= 170 + 10, 'the other lines and the bag\'s own room are whole');
});
