// Rule (k), a conditional block (SPEC §2.2, ctx.whileSame): replayed when what its command found is no longer so, the whole block is passed over,
// every change of it in every domain, with its rev kept and no Problem. A live command is never passed over.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rebaseOps } from '../../core/ops.js';
import { createHost } from '../../testkit/index.js';

const reply = (text, lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;

// `+ note open` makes the box; `+ note take` takes it once, writing the log and a tally beside it while the box is as it was found.
const boxModule = () => ({
    id: 'boxes',
    name: 'Boxes',
    domains: { boxes: { initial: () => ({ items: {}, log: {}, tally: 0 }) } },
    capture: {
        kinds: { note: { grammar: '+ note open|take|mark' } },
        apply(ctx, line) {
            const boxes = ctx.draft('boxes');
            if (line.name === 'open') boxes.items.box = { owner: 'none' };
            else if (line.name === 'mark') boxes.items.box.owner = 'marked';
            else {
                ctx.whileSame('boxes', '/items/box');
                boxes.items.box = { ...boxes.items.box, taken: true };
                boxes.log[ctx.receiptId] = 'taken';
                boxes.tally += 1;
            }
            return { summary: line.name, narrate: false };
        },
    },
});

test('ctx.whileSame: deleting the reply that changed what the command found passes over its whole block', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [boxModule()] });
    t.after(() => host.close());
    await host.send('1', reply('Start.', ['+ note open']));
    await host.send('2', reply('A.', ['+ note mark']));
    const marked = host.ctx.chat.length - 1;
    await host.send('3', reply('B.', ['+ note take']));
    const taking = host.ctx.chat.length - 1;
    const ops = host.store.opsAt(taking);
    assert.deepEqual(ops.filter(op => op.while).map(op => op.while), [[{ path: '/domains/boxes/items/box', is: { owner: 'marked' } }]]);
    const rev = host.head().meta.rev;
    host.store.rebuild();
    assert.equal(host.head().domains.boxes.tally, 1, 'it still holds: the block applies');

    await host.st.deleteMessage(marked);
    await host.st.deleteMessage(marked - 1);
    assert.deepEqual(host.store.problems(), []);
    assert.deepEqual(host.head().domains.boxes, { items: { box: { owner: 'none' } }, log: {}, tally: 0 });
    assert.equal(host.head().meta.rev, rev, 'the passed-over block keeps its rev');
    const live = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live, 'rebuild == live');
});

test('rebaseOps rule k: asked once for the whole block, only on replay; "nothing there" is a condition too', () => {
    const state = { meta: { rev: 1 }, domains: { boxes: { items: {}, tally: 0 } } };
    const at = '/domains/boxes/items/box';
    const ops = [
        { op: 'add', path: at, value: { taken: true }, while: [{ path: at }] },
        { op: 'replace', path: '/domains/boxes/tally', value: 1 },
        { op: 'replace', path: '/meta/rev', value: 2 },
    ];
    assert.deepEqual(rebaseOps(state, ops, { replayed: true }).ops, ops, 'its own first change does not lapse the rest');
    const there = { meta: { rev: 1 }, domains: { boxes: { items: { box: {} }, tally: 0 } } };
    const out = rebaseOps(there, ops, { replayed: true });
    assert.deepEqual([out.ops, out.lapsed], [[ops[2]], true]);
    assert.deepEqual(rebaseOps(there, ops).ops, ops, 'a live command is never passed over');
});
