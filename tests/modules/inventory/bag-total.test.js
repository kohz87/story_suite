// The bag's total line and room (inventory for a new game, step 7): told only when something is left out of the note, right after the bag's guaranteed
// lines, with the real counts; the reader's own Equipped line goes first when room is short while the "Your look" line lists what is worn; a big bag at a
// big note size keeps its lines and the preview and the sent note agree.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { TAIL_KEY } from '../../../core/turn.js';
import { inventoryTail } from '../../../modules/inventory/index.js';
import { totalLine } from '../../../modules/inventory/prompt-parts/bag-total.js';
import { reply } from './bag-flow.helpers.js';

const CURRENCY = { name: 'gold', plural: 'gold', short: '' };
const NAMES = ['Anvil', 'Bellows', 'Chisel', 'Dowel', 'Eyelet', 'Ferrule', 'Gimlet', 'Hasp', 'Inkwell', 'Jig', 'Kettle', 'Lathe', 'Mallet', 'Nutmeg tin', 'Oilstone', 'Plane', 'Quoin', 'Rasp', 'Sieve', 'Tongs'];
const things = (n, make) => Array.from({ length: n }, (_, i) => make(i));
function state(items) {
    return { domains: { scene: { place: { name: 'Mill' } }, inventory: { wallets: {},
        defs: Object.fromEntries(items.map((item, i) => [`d${i}`, { id: `d${i}`, name: item.name, kind: item.kind ?? 'goods', stack: true }])),
        stacks: Object.fromEntries(items.map((item, i) => [`s${i}`, { id: `s${i}`, def: `d${i}`, qty: item.qty ?? 1, owner: item.owner ?? 'party', equipped: item.equipped ?? null, note: '' }])) } } };
}
const tailOf = (items, more = {}) => inventoryTail(state(items), { currency: CURRENCY, chars: 600, optionalChars: 300, ...more });
const bagItems = () => [...things(6, i => ({ name: `Hard Cheese ${'abcdef'[i]}`, kind: 'supply' })), ...NAMES.map(name => ({ name })), { name: 'Frieze cloak', kind: 'equipment', equipped: 'cloak' }];

test('the total line: real counts, singular words, a part left out when it is none', () => {
    assert.equal(totalLine(18, 40), 'In all: 18 supplies and 40 other things with the party; any not named here are still there.');
    assert.equal(totalLine(1, 1), 'In all: 1 supply and 1 other thing with the party; any not named here are still there.');
    assert.equal(totalLine(0, 7), 'In all: 7 other things with the party; any not named here are still there.');
});

test('nothing is left out: no total line; something is: it follows the bag\'s lines and equals what exists', () => {
    assert.equal(tailOf(bagItems()).lines.some(line => line.startsWith('In all')), false, 'everything told');
    const roomy = tailOf(bagItems(), { chars: 300 });
    assert.equal(roomy.lines.some(line => line.startsWith('In all')), false, 'the optional lines name the rest: nothing is left out');
    const tight = tailOf(bagItems(), { chars: 200, optionalChars: 60 });
    const at = tight.lines.findIndex(line => line.startsWith('In all'));
    assert.equal(tight.lines[at], totalLine(6, 20), 'six supplies and twenty other things; the cloak is worn, not counted');
    assert.match(tight.lines[at - 1], /^(Supplies|Carried)/, 'right after the bag\'s lines');
    assert.ok(!tight.optional.some(line => /^…and \d+ more/.test(line)));
    assert.equal(tight.lines.at(-1).startsWith('Wallet'), true, 'the wallet stays');
});

test('a bag that holds something is not counted, and same-named things are joined; a companion\'s things count', () => {
    const items = [{ name: 'Pack', kind: 'goods' }, { name: 'Rope' }, { name: 'Rope' }, { name: 'Awl', owner: 'npc_ys' }, ...things(30, i => ({ name: `Widget ${i} of brass` }))];
    const s = state(items);
    s.domains.inventory.stacks.s1.in = 's0';
    const out = inventoryTail(s, { currency: CURRENCY, chars: 200, optionalChars: 100, loads: [{ owner: 'party', name: 'Rav', load: 1, limit: 9 }, { owner: 'npc_ys', name: 'Ys', load: 1, limit: 9 }] });
    assert.ok(out.lines.includes(totalLine(0, 32)), out.lines.join('\n'));
});

test('short of room, your own Equipped line goes first, only while the Your look line lists the worn things', () => {
    const items = bagItems();
    const tight = { chars: 312, optionalChars: 0 };
    const kept = tailOf(items, { ...tight });
    assert.ok(kept.lines.some(line => line.startsWith('Equipped')) && kept.lines.some(line => line.startsWith('In all')), 'the look does not list them: the line stays, the bag is cut');
    const told = tailOf(items, { ...tight, lookTellsWorn: true });
    assert.equal(told.lines.some(line => line.startsWith('Equipped:')), false, 'the Your look line lists them: the Equipped line went first');
    assert.equal(told.lines.some(line => line.startsWith('In all')), false, 'and that was room enough: nothing is left out');
    const roomy = tailOf(items, { chars: 2000, lookTellsWorn: true });
    assert.ok(roomy.lines.some(line => line.startsWith('Equipped:')), 'with room it stays');
    const pair = [...items, { name: 'Wool shawl', kind: 'equipment', equipped: 'worn', owner: 'npc_ys' }];
    assert.ok(tailOf(pair, { ...tight, lookTellsWorn: true, loads: [{ owner: 'party', name: 'Rav', load: 1, limit: 9 }, { owner: 'npc_ys', name: 'Ys', load: 1, limit: 9 }] }).lines.some(line => line.startsWith('Equipped (')), 'a companion\'s Equipped line is not dropped');
});

const sentTail = host => host.st.promptLog.filter(entry => entry.key === TAIL_KEY && entry.value).at(-1)?.value ?? '';

test('a big bag at a big note size keeps its lines and the wallet; the preview and the sent note agree', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [], settings: { core: { tailBudget: 5000 } } });
    t.after(() => host.close());
    await host.send('Go.', reply('Kit.', ['~ place Mill Road', ...things(80, i => `+ item Brass ${NAMES[i % 20]} number ${i}`), '+ coin 5']));
    await host.send('On.', 'Walking.');
    const sent = sentTail(host);
    const shown = host.turn.previewFit().parts.filter(part => part.place === 'tail').map(part => part.text).join('\n');
    assert.equal(shown, sent, 'the preview is the sent note');
    assert.match(sent, /^Wallet \(before this reply\): /m);
    assert.ok((sent.match(/Brass /g) ?? []).length > 40, 'the extra room told many more');
});
