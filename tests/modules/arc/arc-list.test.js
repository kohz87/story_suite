// The director.arcs query (every kept arc, newest first) and an arc the reader writes by hand (`accept(text, { fresh: true })`) while a planned one waits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFakeModel, createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { createArcController } from '../../../modules/arc/index.js';
import { browserStore, createReveal } from '../../../modules/director/screens/index.js';

const said = (text, lines = []) => (lines.length ? `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>` : text);
const PLAN = '<plan>\nARC: The Drowned Bell — the old bell rings\nBEAT: Bell Rings — it tolls\nBEAT: Diver Missing — gone\n</plan>';

async function setUp(t) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text) } });
    host = await createHost({ callModel: createFakeModel([PLAN]), modules: [module] });
    const memory = new Map();
    const store = browserStore({ getItem: key => (memory.has(key) ? memory.get(key) : null), setItem: (key, value) => memory.set(key, String(value)) });
    const reveal = createReveal({ store, chatId: () => 'chat-1', settings: () => host.sdk.settings('story-director') });
    const arc = createArcController({ sdk: () => host.sdk, chat: () => host.ctx.chat, chatId: () => 'chat-1', store, reveal, notify: () => {} });
    await host.send('Hello.', said('The harbour.', ['~ time June 3, 1200, 08:00 am']));
    return { host, arc };
}

test('director.arcs: none at first; the newest is active with its beats and next beat; a newer arc ends the older one', async t => {
    const { host, arc } = await setUp(t);
    assert.deepEqual(host.sdk.query('director.arcs'), []);
    await arc.plan();
    assert.equal((await arc.accept()).ok, true);
    const [first] = host.sdk.query('director.arcs');
    assert.equal(first.key, 'The Drowned Bell');
    assert.equal(first.active, true);
    assert.deepEqual(first.beats, { done: 0, total: 2 });
    assert.ok(first.next);
    assert.equal((await arc.accept('ARC: Salt Road — carts\nBEAT: Cart — one breaks', { fresh: true })).ok, true);
    const rows = host.sdk.query('director.arcs');
    assert.deepEqual(rows.map(row => [row.key, row.active]), [['Salt Road', true], ['The Drowned Bell', false]]);
    host.close();
});

test('an arc of the reader’s own leaves the waiting plan waiting', async t => {
    const { host, arc } = await setUp(t);
    await arc.plan();
    const waiting = arc.status().draft;
    assert.ok(waiting);
    assert.equal((await arc.accept('ARC: Salt Road — carts\nBEAT: Cart — one breaks', { fresh: true })).ok, true);
    assert.equal(arc.status().draft?.text, waiting.text);
    host.close();
});
