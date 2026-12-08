// The state at an earlier reply (store.at, memo.js memoAt) through the prefix memo: every answer equals a replay that never saw a memo,
// asked in any order, and the cards of replies in a row step one record each instead of each replaying from its checkpoint.
import test from 'node:test';
import assert from 'node:assert/strict';
import { story } from './store.helpers.js';
import { fullReplay } from './helpers/store-chat.js';
import { createHost } from '../../testkit/index.js';
import { clone, nativeModule, reload, rulesModule } from './helpers/timeline.js';

// A module whose capture lines each store a guarded block (hasMeta): a reply holding one is never stepped from the reply before.
const guardOwner = () => ({
    id: 'ma-owner', name: 'Guard owner', version: '1.0.0',
    domains: { mas: { initial: () => ({}) } },
    capture: { kinds: { mag: { grammar: '! mag <name>' } }, apply: ctx => {
        ctx.draft('mas')[ctx.source] = true;
        ctx.replayGuard({ owner: 'ma-owner', version: 2, epoch: 'ep_00000000', rulesHash: null, inputHash: ctx.hash({ one: 1 }), predicate: { kind: 'one' } });
        return { summary: 'Recorded.', narrate: false };
    } },
    hooks: { replayGuard: () => ({ ok: true }) },
});

const shuffled = (list, seed) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; const j = seed % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
};

test('store.at equals a full replay at every message, asked in any order across several checkpoints', () => {
    for (const seed of [1, 7, 42]) {
        const { ctx, store } = story(70);     // (a fresh store per order: nothing kept from the order before)
        const indexes = ctx.chat.map((_, i) => i).slice(0, -1);
        for (const i of shuffled(indexes, seed)) assert.deepEqual(store.at(i), fullReplay(ctx.chat, i), `message ${i} (seed ${seed})`);
    }
});

test('the states of replies in a row read each record about once (a reply with a checkpoint starts from it), not a replay each', () => {
    const { ctx, store } = story(70);
    store.head();
    const before = store.work();
    const indexes = ctx.chat.map((_, i) => i).filter(i => i > 60 && i < ctx.chat.length - 1);
    for (const i of indexes) store.at(i);
    const spent = store.work();
    // (checkpoints every 20 carriers: the 40 replies here cross two; before the prefix memo this was 79 replays and 829 records read)
    assert.ok(spent.replays - before.replays <= 3, `${spent.replays - before.replays} replays for ${indexes.length} messages`);
    assert.ok(spent.recordsRead - before.recordsRead <= indexes.length, `${spent.recordsRead - before.recordsRead} records read for ${indexes.length} messages`);
});

test('fuzz: store.at equals a cold host cut at that message, over send, swipe, delete, edit, rewind and Re-read', async t => {
    const modules = [rulesModule(), nativeModule().def];
    const host = await createHost({ modules, storeOptions: { checkpointEvery: 4 } });     // (checkpoints every 4 replies: lookups cross them)
    t.after(() => host.close());
    let seed = 911;
    const random = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % n; };
    await host.send('Start.', 'The start.');
    let checked = 0;
    for (let step = 0; step < 30; step++) {
        const carriers = host.ctx.chat.map((m, i) => (m.is_user ? -1 : i)).filter(i => i >= 0);
        const pick = random(8);
        if (pick <= 2) await host.send(`Go ${step}.`, `Reply ${step}.\n\n<Changes>\n+ coin ${1 + (step % 3)}\n</Changes>`);
        else if (pick === 3) await host.swipe(`Alternative ${step}.`);
        else if (pick === 4 && host.ctx.chat.length > 4) await host.st.deleteMessage(1 + random(host.ctx.chat.length - 2));
        else if (pick === 5) { const at = carriers[random(carriers.length)]; await host.st.editMessage(at, `${host.ctx.chat[at].mes} (edited)`); }
        else if (pick === 6) {
            const entry = host.sdk.receipts().find(each => each.receipt.rev !== undefined);
            if (entry) await host.sdk.rewind({ index: entry.index, beforeRev: entry.receipt.rev });
        } else await host.turn.reread(carriers[random(carriers.length)]);
        const last = host.ctx.chat.length - 1;
        const warm = new Map(shuffled(host.ctx.chat.map((_, i) => i), step + 3).map(i => [i, JSON.stringify(host.store.at(i))]));
        if (step % 5 !== 4) continue;
        for (let i = 0; i < last; i++) {
            const cold = await reload(createHost, { chat: clone(host.ctx.chat.slice(0, i + 1)), metadata: clone(host.ctx.chatMetadata) }, modules, { storeOptions: { checkpointEvery: 4 } });
            const truth = JSON.stringify(cold.store.head());
            await cold.close();
            assert.equal(warm.get(i), truth, `step ${step}: message ${i}`);
            checked++;
        }
    }
    assert.ok(checked > 20, `${checked} messages checked`);
    assert.ok(host.store.work().prefixSteps > 0, 'the run stepped through the prefix memo');
    assert.ok(host.ctx.chat.some(message => message.extra?.storySuite?.checkpoint), 'the chat holds a checkpoint after its first');
});

test('guarded replies before the newest checkpoint: one replay keeps the states it passed, each equal to a cold host cut there', async t => {
    const modules = [rulesModule(), nativeModule().def, guardOwner()];
    const options = { storeOptions: { checkpointEvery: 6 } };
    const host = await createHost({ modules, ...options });
    t.after(() => host.close());
    for (let i = 0; i < 15; i++) await host.send(`Go ${i}.`, `Reply ${i}.\n\n<Changes>\n! mag g${i}\n+ coin 1\n</Changes>`);
    host.store.rebuild();     // (as an edit does: the memos go, the head is replayed from its own checkpoint)
    const carriers = host.ctx.chat.map((m, i) => (m.is_user ? -1 : i)).filter(i => i >= 0 && i < host.ctx.chat.length - 1);
    const before = host.store.work();
    const warm = new Map([...carriers].reverse().map(i => [i, JSON.stringify(host.store.at(i))]));
    const spent = host.store.work();
    assert.ok(host.ctx.chat.filter(message => message.extra?.storySuite?.checkpoint).length >= 2, 'the chat holds checkpoints after its first');
    // (newest first, as the cards above an edit ask: one replay per checkpoint window, not one per reply)
    assert.ok(spent.replays - before.replays <= 4, `${spent.replays - before.replays} replays for ${carriers.length} replies`);
    for (const i of carriers) {
        const cold = await reload(createHost, { chat: clone(host.ctx.chat.slice(0, i + 1)), metadata: clone(host.ctx.chatMetadata) }, modules, options);
        const truth = JSON.stringify(cold.store.head());
        await cold.close();
        assert.equal(warm.get(i), truth, `message ${i}`);
    }
});
