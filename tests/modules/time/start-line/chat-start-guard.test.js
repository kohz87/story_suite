// The two start-line commands belong to the chatStart step alone: the bus marks what runChatStart sends (ctx.chatStart), every other system caller is refused,
// and the step commits the clock before the place, which is dropped when the clock is refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { greetingStartOf } from '../../../../core/start-line.js';
import { runChatStart } from '../../../../core/turn/chat-start.js';
import { createHost } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';
import { PROSE, date, greetingOf, pack, place, receipts, reply, say } from './start.helpers.js';

const SEED = { type: 'director.seed', payload: { greeting: { year: 599, month: 10, day: 1, hour: 7, minute: 0 } } };
const PLACE = { type: 'scene.startPlace', payload: { name: 'Hulkrow', kind: 'town', region: '' } };

// A host whose clock is unset and whose scene stands at the pack's start place, so only the guard can refuse either command.
async function open(modules = []) {
    const h = await createHost({ modules: [createModule(), ...modules] });
    assert.equal((await h.packs.packs.install(pack({ date: null }), { origin: 'pack.json' })).ok, true);
    await h.st.loadChat([greetingOf(PROSE)]);
    return h;
}

test('a system command without the chatStart marker is refused; the marker counts with cause system only', async () => {
    const h = await open();
    for (const { type, payload } of [SEED, PLACE]) {
        for (const options of [{ cause: 'system' }, { cause: 'story', chatStart: true }, { cause: 'ui', chatStart: true }]) {
            const out = await h.bus.command(type, payload, options);
            assert.deepEqual([out.ok, out.code], [false, 'REFUSED'], `${type} ${JSON.stringify(options)}`);
        }
        const screen = await h.sdk.command(type, payload, { chatStart: true });
        assert.deepEqual([screen.ok, screen.code], [false, 'REFUSED'], `${type} from a screen`);
        const marked = await h.bus.command(type, payload, { cause: 'system', chatStart: true });
        assert.equal(marked.ok, true, `${type}: ${marked.message}`);
    }
    h.close();
});

for (const hook of ['beforeGenerate', 'afterCapture']) {
    test(`a module's ${hook} cannot send either command`, async () => {
        let asked = 0;
        const send = () => { asked += 1; return { commands: [SEED, PLACE] }; };
        const h = await open([{ id: 'probe', version: '1.0.0', hooks: { [hook]: Object.assign(send, { always: true }) } }]);
        await say(h);
        assert.ok(asked > 0, 'the hook ran');
        assert.equal(date(h), null);
        assert.equal(place(h), 'Bluewatch');
        assert.equal(receipts(h, SEED.type).length + receipts(h, PLACE.type).length, 0);
        const told = h.turn.problems().filter(item => item.code === 'REFUSED').map(item => item.message).join('\n');
        for (const type of [SEED.type, PLACE.type]) assert.ok(told.includes(`"${type}"`), `${type} refused: ${told}`);
        await h.swipe(reply('Again.'));
        assert.equal(date(h), null);
        h.close();
    });
}

// runChatStart over made-up hooks that answer in module order (the scene before the Director). → what the bus was sent.
async function step(answers, { refuse = [] } = {}) {
    const sent = [];
    const problems = [];
    const bus = { command: (type, payload, options) => { sent.push([type, options]); return refuse.includes(type) ? { ok: false, code: 'INVALID', message: 'no' } : { ok: true, receipt: { type } }; } };
    const registry = { hookEntries: () => answers.map((commands, index) => ({ moduleId: `m${index}`, fn: () => ({ commands }) })) };
    const committed = await runChatStart({ registry, view: () => ({}), bus, problem: item => problems.push(item), hookTimeout: () => 1000, chat: [] }, { type: 'normal', commit: true });
    return { sent, problems, committed, types: sent.map(([type]) => type) };
}

test('the clock is committed first, and every command carries the marker', async () => {
    const out = await step([[PLACE], [SEED]]);
    assert.deepEqual(out.sent, [[SEED.type, { cause: 'system', chatStart: true }], [PLACE.type, { cause: 'system', chatStart: true }]]);
    assert.equal(out.committed, true);
});

test('a refused clock drops the place, so a start is never half applied', async () => {
    const out = await step([[PLACE], [SEED]], { refuse: [SEED.type] });
    assert.deepEqual(out.types, [SEED.type]);
    assert.equal(out.committed, false);
    assert.deepEqual(out.problems.map(item => [item.module, item.code]), [['m1', 'INVALID']]);
});

test('with no Director to answer, the place is committed on its own', async () => {
    const out = await step([[PLACE]]);
    assert.deepEqual(out.types, [PLACE.type]);
    assert.equal(out.committed, true);
});

test('a reader who wrote twice is past the line, a retried reply too; only a start being made again reads it', () => {
    const view = { chat: { greeting: '<!-- ~ start 599-10-01 -->', readers: 2 }, rule: () => true, state: {}, query: () => null };
    assert.equal(greetingStartOf(view, { commit: true }), null);
    assert.equal(greetingStartOf(view, { commit: true, again: true }), null);
    assert.ok(greetingStartOf(view, { commit: true, restart: true }));
});
