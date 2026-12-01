// Encumbered (`story-block.encumbrance`, on by default): what the story gives past the carry limit
// (`items.carry`, RPG Battle's) is kept, and the party is encumbered: a check penalty other modules read
// from `inventory.encumbrance`, and one tail line. Derived from the load, never stored, so it lifts once
// something is put down. The reader's own takes and hand-overs are still refused. Off: the story's line
// is refused with the carry module's reason (F39).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENCUMBERED_PENALTY, encumbrance, encumbranceTail } from '../../modules/inventory/index.js';
import { createHost } from '../../testkit/index.js';
import { createHarness, line } from '../modules/inventory/helpers/fake-ctx.js';
import { core, stocked } from '../modules/inventory/fixtures.js';

const reply = (text, lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const qty = (host, name) => host.sdk.query('inventory.items').filter(item => item.name === name).reduce((sum, item) => sum + item.qty, 0);
const tail = host => host.st.promptLog.filter(entry => entry.key === 'story_suite_tail_1' && entry.value).at(-1)?.value ?? '';

// Every thing weighs 1; the party (the shared bag) carries 5.
const CAPACITY = 5;
const loadOf = state => Object.values(state?.domains?.inventory?.stacks ?? {}).reduce((sum, stack) => sum + stack.qty, 0);
const carry = {
    id: 'zz-carry', name: 'Carry',
    queries: {
        'items.carry': (state, args = {}) => {
            const load = loadOf(state);
            if (!Array.isArray(args.add)) return { on: true, people: [], bag: load, load, capacity: CAPACITY };
            const weight = args.add.reduce((sum, entry) => sum + entry.qty, 0);
            return load + weight > CAPACITY ? { ok: false, message: `The party cannot carry that: ${load} of ${CAPACITY} carried.` } : { ok: true };
        },
    },
};

async function fresh(t, modules = [carry]) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules });
    t.after(() => host.close());
    await host.send('Hello.', 'The road.');
    return host;
}

test('a story + item past the limit is kept, and the party is encumbered until something is put down', async t => {
    const host = await fresh(t);
    await host.send('Loot.', reply('A pile of stones.', ['+ item Stone | qty: 4', '+ item Brick | qty: 3']));
    assert.deepEqual([qty(host, 'Stone'), qty(host, 'Brick')], [4, 3], 'nothing the story gave is lost');
    assert.deepEqual(host.turn.problems().filter(item => item.code !== 'NO_CHANGES'), []);
    const last = host.sdk.receipts().at(-1).receipt;
    assert.match(last.summary, /^The party gains Brick ×3\. That is past what you can carry: you are encumbered/);
    assert.equal(last.data.encumbered, true);
    assert.equal(host.sdk.receipts().at(-2).receipt.data.encumbered, undefined, 'the first line still fit');
    const found = host.sdk.query('inventory.encumbrance');
    assert.deepEqual(found, { on: true, encumbered: true, load: 7, capacity: 5, penalty: ENCUMBERED_PENALTY, stats: ['AGI', 'DEX'] });
    await host.send('Onward.', reply('Heavy steps.', ['+ coin 1']));
    assert.match(tail(host), /^Encumbered \(carrying more than they can\): .+ \(7\/5\); AGI and DEX checks -2 until something is put down\.$/m);


    // Putting things down lifts it by itself.
    await host.send('Drop the bricks.', reply('Lighter.', ['- item Brick | qty: 3']));
    assert.equal(host.sdk.query('inventory.encumbrance').encumbered, false);
    await host.send('On.', reply('The road.', ['+ coin 1']));
    assert.doesNotMatch(tail(host), /Encumbered/);
});

test('without a carry module Story Block\'s own load limit counts: under it there is no line', async t => {
    const host = await fresh(t, []);
    await host.send('Loot.', reply('Stones.', ['+ item Stone | qty: 20']));
    assert.equal(host.sdk.query('inventory.encumbrance').encumbered, false, '20 of 30');
    assert.equal(host.sdk.receipts().at(-1).receipt.data.encumbered, undefined);
});

test('encumbered at or over the capacity; the line is one short sentence', () => {
    const view = { on: true, load: 8, capacity: 8 };
    const found = encumbrance({}, { query: () => view });
    assert.equal(found.encumbered, true, 'at the limit');
    assert.equal(encumbrance({}, { query: () => ({ ...view, load: 7 }) }).encumbered, false);
    assert.deepEqual(encumbranceTail(found), ['Encumbered (carrying more than they can): {{user}} (8/8); AGI and DEX checks -2 until something is put down.']);
    assert.deepEqual(encumbranceTail(encumbrance({}, { query: () => ({ ...view, on: false }) })), []);
    assert.deepEqual(encumbranceTail(encumbrance({}, { query: () => { throw new Error('none'); } })), []);
});

test('with the feature off the story\'s line past the limit is refused with the module\'s reason (F39)', () => {
    const module = core();
    // (the carry module first: the test harness takes the first module's query, as the real registry puts an owner before Story Block's fallback)
    const h = createHarness([{ id: 'zz-carry', ...carry }, module], { state: stocked(module) });
    const off = { extra: { feature: id => id !== 'story-block.encumbrance' } };
    const refused = h.capture(line('+', 'item', 'Stone', { qty: '4' }), off);
    assert.deepEqual([refused.ok, refused.code], [false, 'REFUSED']);
    assert.match(refused.message, /cannot carry that/);
    assert.equal(h.capture(line('~', 'item', 'Rope', { qty: '9' }), off).code, 'REFUSED');
    const on = h.capture(line('+', 'item', 'Stone', { qty: '4' }));
    assert.deepEqual([on.ok, on.result.data.encumbered], [true, true]);
    // The tail is left out with the feature off, even while the load is over.
    const tailOf = feature => module.context.tail({ state: h.state, query: (name, args) => h.query(name, args), feature }).lines;
    assert.ok(tailOf(undefined).some(text => text.startsWith('Encumbered')));
    assert.ok(!tailOf(() => false).some(text => text.startsWith('Encumbered')));
});

test('a host with Features: encumbrance off, the story\'s line past the limit is refused; no line, no condition', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [carry], settings: { features: { 'story-block.encumbrance': false } } });
    t.after(() => host.close());
    await host.send('Hello.', 'The road.');
    await host.send('Loot.', reply('Stones.', ['+ item Stone | qty: 4', '+ item Brick | qty: 3']));
    assert.deepEqual([qty(host, 'Stone'), qty(host, 'Brick')], [4, 0]);
    assert.deepEqual(host.turn.problems().filter(item => item.code !== 'NO_CHANGES').map(problem => problem.code), ['REFUSED']);
    assert.match(host.turn.problems().filter(item => item.code !== 'NO_CHANGES')[0].message, /The party cannot carry that: 4 of 5 carried/);
    assert.equal(host.sdk.query('inventory.encumbrance'), null, 'the query answers nothing while the feature is off');
});
