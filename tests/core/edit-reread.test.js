// F1: the verdict and the queue of an automatic Re-read (core/turn/edit-reread.js), with fake chat, record and Re-read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEditReread } from '../../core/turn/edit-reread.js';

const BLOCK = '<Changes>\n! tick 30\n</Changes>';
const reply = (story, block = BLOCK) => ({ mes: `${story}\n\n${block}`, is_user: false, record: { receipts: [] } });
const user = text => ({ mes: text, is_user: true });

function setup({ chat, history = { status: 'none' }, rereadResult = { ok: true, receipts: [], problems: [] }, rereadThrows = false } = {}) {
    const calls = [], said = [];
    const ctx = { chat };
    const store = { history: () => history };
    const reread = async index => {
        calls.push(index);
        if (rereadThrows) throw new Error('boom');
        return typeof rereadResult === 'function' ? rereadResult(index) : rereadResult;
    };
    const api = createEditReread({ ctx, isCarrier: message => Boolean(message) && !message.is_user, store, reread, notify: text => said.push(text), recordOf: message => message.record });
    return { api, calls, said, ctx };
}

test('a block edit on a carrier reply is wanted; the verdict compares with the text before the edit', () => {
    const before = `Story.\n\n${BLOCK}`;
    const chat = [user('Go.'), reply('Story.', '<Changes>\n! tick 31\n</Changes>')];
    const { api } = setup({ chat });
    assert.equal(api.wanted(1, before), true);
});

test('a text-only edit is not wanted', () => {
    const before = `Story.\n\n${BLOCK}`;
    const chat = [user('Go.'), reply('Story, told again.')];
    const { api } = setup({ chat });
    assert.equal(api.wanted(1, before), false);
});

test('an edit to the reader\'s own message, or to a missing index, is not wanted', () => {
    const chat = [user('Go.'), reply('Story.')];
    const { api } = setup({ chat });
    assert.equal(api.wanted(0, 'Go.'), false);
    assert.equal(api.wanted(7, `Story.\n\n${BLOCK}`), false);
    assert.equal(api.wanted(-1, `Story.\n\n${BLOCK}`), false);
    assert.equal(api.wanted('1', `Story.\n\n${BLOCK}`), false);
});

test('a reply that keeps no story record is not wanted', () => {
    const plain = { mes: 'Story.', is_user: false, record: null };
    const { api } = setup({ chat: [user('Go.'), plain] });
    assert.equal(api.wanted(1, `Story.\n\n${BLOCK}`), false);
});

test('a sealed reply is not wanted: its story changes are in the chat\'s base', () => {
    const chat = [user('Go.'), reply('Story.', '<Changes>\n! tick 31\n</Changes>'), user('Next.'), reply('Later.', '<Changes>\n! tick 32\n</Changes>')];
    const { api } = setup({ chat, history: { status: 'sealed', from: 2, window: 2 } });
    assert.equal(api.wanted(1, `Story.\n\n${BLOCK}`), false);
    assert.equal(api.wanted(3, `Later.\n\n${BLOCK}`), true, 'a reply in the open part is still wanted');
});

test('run calls the Re-read of that reply and resolves to its result', async () => {
    const { api, calls, said } = setup({ chat: [user('Go.'), reply('Story.')] });
    const result = await api.run(1);
    assert.deepEqual(calls, [1]);
    assert.equal(result.ok, true);
    assert.deepEqual(said, []);
});

test('a refusal is said through notify, its message as given', async () => {
    const { api, said } = setup({ chat: [user('Go.'), reply('Story.')], rereadResult: { ok: false, code: 'REFUSED', message: 'A reply is being written; Re-read once it is done.' } });
    const result = await api.run(1);
    assert.equal(result.ok, false);
    assert.deepEqual(said, ['A reply is being written; Re-read once it is done.']);
});

test('a sealed refusal is not said again (sealedNotice already speaks)', async () => {
    const { api, said } = setup({ chat: [user('Go.'), reply('Story.')], rereadResult: { ok: false, code: 'SEALED', message: 'sealed' } });
    await api.run(1);
    assert.deepEqual(said, []);
});

test('a Re-read that throws resolves to null, says the message, and never rejects', async () => {
    const { api, said } = setup({ chat: [user('Go.'), reply('Story.')], rereadThrows: true });
    assert.equal(await api.run(1), null);
    assert.deepEqual(said, ['boom']);
});

test('runs are serialized: a second edit\'s Re-read starts after the first has finished', async () => {
    const order = [];
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    const chat = [user('Go.'), reply('Story.'), user('Next.'), reply('Later.')];
    const api = createEditReread({
        ctx: { chat }, isCarrier: message => Boolean(message) && !message.is_user, store: { history: () => null }, recordOf: message => message.record,
        reread: async index => { order.push(`start ${index}`); if (index === 1) await gate; order.push(`end ${index}`); return { ok: true }; },
        notify: () => {},
    });
    const first = api.run(1), second = api.run(3);
    await new Promise(resolve => setTimeout(resolve, 5));
    assert.deepEqual(order, ['start 1']);
    release();
    await Promise.all([first, second]);
    assert.deepEqual(order, ['start 1', 'end 1', 'start 3', 'end 3']);
});

test('a later run still goes through after an earlier one threw', async () => {
    let n = 0;
    const api = createEditReread({
        ctx: { chat: [] }, isCarrier: () => true, store: { history: () => null },
        reread: async () => { n += 1; if (n === 1) throw new Error('first'); return { ok: true }; },
        notify: () => {},
    });
    await api.run(1);
    assert.equal((await api.run(1)).ok, true);
});

test('an unread block is still wanted after an edit of the story text alone, until it is read or put back', async () => {
    const original = `Story.\n\n${BLOCK}`;
    const message = reply('Story.', '<Changes>\n! tick 31\n</Changes>');
    const answers = [{ ok: false, code: 'REFUSED', message: 'Not now.' }, { ok: true }];
    const { api } = setup({ chat: [user('Go.'), message], rereadResult: () => answers.shift() });
    assert.equal(api.wanted(1, original), true);
    await api.run(1);
    const edited = message.mes;
    message.mes = `Retold. ${edited}`;
    assert.equal(api.wanted(1, edited), true, 'refused: the block is still unread');
    await api.run(1);
    assert.equal(api.wanted(1, message.mes), false, 'read: nothing is unread');

    message.mes = original;
    assert.equal(api.wanted(1, edited), true);
    message.mes = edited;
    assert.equal(api.wanted(1, original), false, 'the block last read was put back');
});

test('a read told through settle (the button) ends the unread block', () => {
    const message = reply('Story.', '<Changes>\n! tick 31\n</Changes>');
    const { api } = setup({ chat: [user('Go.'), message] });
    assert.equal(api.wanted(1, `Story.\n\n${BLOCK}`), true);
    api.settle(1);
    assert.equal(api.wanted(1, message.mes), false);
});

test('an unread block of one swipe outlives edits and reads of another swipe', () => {
    const original = `Story.\n\n${BLOCK}`;
    const changed = `Story.\n\n<Changes>\n! tick 31\n</Changes>`;
    const message = { ...reply('Story.'), mes: changed, swipe_id: 0 };
    const { api } = setup({ chat: [user('Go.'), message] });
    assert.equal(api.wanted(1, original), true);
    Object.assign(message, { swipe_id: 1, mes: 'Other, retold.' });
    assert.equal(api.wanted(1, 'Other.'), false);
    message.mes = `Other.\n\n${BLOCK}`;
    assert.equal(api.wanted(1, 'Other, retold.'), true);
    api.settle(1);
    Object.assign(message, { swipe_id: 0, mes: `Retold.\n\n<Changes>\n! tick 31\n</Changes>` });
    assert.equal(api.wanted(1, changed), true);
});
