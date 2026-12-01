import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayWorld } from '../../../ui/wizard/play-world.js';

test('the window reads a query, the persona name and the chat id', () => {
    const seen = [];
    const world = createPlayWorld({
        sdk: { query: (name, args) => { seen.push([name, args]); return { ok: name }; } },
        ctx: () => ({ name1: '  Mira   Vale ', getCurrentChatId: () => 'chat-7' }),
    });
    assert.deepEqual(world.query('skills.list', {}), { ok: 'skills.list' });
    assert.deepEqual(seen, [['skills.list', {}]]);
    assert.equal(world.readerName(), 'Mira Vale');
    assert.equal(world.chatId(), 'chat-7');
});

test('a missing engine or context answers the fallbacks and throws nothing', () => {
    const world = createPlayWorld({ sdk: null, ctx: () => { throw new Error('gone'); } });
    assert.equal(world.query('skills.list', {}), null);
    assert.equal(world.readerName(), '');
    assert.equal(world.chatId(), '');
    assert.equal(createPlayWorld().readerName(), '');
});

test('the chat id falls back to the context chatId when there is no getter', () => {
    const world = createPlayWorld({ ctx: () => ({ chatId: 'chat-2' }) });
    assert.equal(world.chatId(), 'chat-2');
});
