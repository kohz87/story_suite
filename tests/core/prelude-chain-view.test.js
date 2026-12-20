// What a before-reply step with `data.chain: true` writes is what every tail reads in the same reply: a new one, a swipe and a Continue (the reply's own
// stored step). What's sent runs no hooks, so it still holds the last reply's: the view says so (`view.preview`), and a tail must not read it as the next one's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../testkit/index.js';

const asker = {
    id: 'aa-asker', name: 'Asker',
    domains: { asked: { initial: () => ({ now: null }), deferred: true, snapshot: 'when-present', validate: () => [] } },
    commands: { 'asker.ask': Object.assign((ctx, { n, at }) => { ctx.draft('asked').now = [{ n, at }]; return { summary: 'asked', narrate: false, data: { chain: true } }; }, { prelude: true }) },
    hooks: {
        beforeGenerate: (view, info) => (info.commit === false ? undefined : { commands: [{ type: 'asker.ask', payload: { n: (view.state.domains.asked?.now?.[0]?.n ?? 0) + 1, at: view.chat.length - (info.type === 'swipe' ? 1 : 0) } }] }),
    },
};

test('a chained before-reply step: seen by another module\'s tail in the reply, its swipe and its Continue; a preview is marked as one', async () => {
    const seen = [];
    const reader = {
        id: 'zz-reader', name: 'Reader',
        context: { static: () => '', tail: view => { seen.push({ now: view.state.domains.asked?.now?.[0] ?? null, length: view.chat.length, preview: view.preview, continued: Boolean(view.continued) }); return { lines: [], optional: [] }; }, budget: 10 },
    };
    const host = await createHost({ modules: [asker, reader] });
    const last = () => seen.splice(0).at(-1);
    try {
        await host.send('One.', 'Reply one.');
        const first = last();
        assert.deepEqual([first.now.n, first.now.at === first.length, first.preview, first.continued], [1, true, false, false], 'a new reply reads its own step');
        host.turn.preview();
        const shown = last();
        assert.equal(shown.preview, true, 'What\'s sent is marked');
        assert.deepEqual(shown.now, first.now, 'and holds the last reply\'s step, not the next one\'s');
        await host.send('Two.', 'Reply two.');
        assert.equal(last().now.n, 2);
        await host.swipe('Reply two again.');
        const swiped = last();
        assert.deepEqual([swiped.now.n, swiped.now.at === swiped.length - 1, swiped.preview], [2, true, false], 'a swipe reads its own step, made from the state before the reply');
        await host.cont(' And on.');
        const went = last();
        assert.deepEqual([went.now, went.continued, went.preview], [swiped.now, true, false], 'a Continue makes no step: it reads the reply\'s stored one');
        const live = JSON.stringify(host.head().domains.asked);
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head().domains.asked), live, 'replay equals live');
    } finally { host.close(); }
});
