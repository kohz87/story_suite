// A greeting's start line changed after the start was made and before there is a reply (a first reply deleted or never written): the next reply makes the
// start again from the line as it reads now, as a chat that opened with it would; the reader's own actions on the greeting stay.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { LINE, LINE_START, PACK_START, PROSE, anHourOn, date, lined, place, receipts, say, snapshot, sound, startHost } from './start.helpers.js';

const NEXT = '<!-- ~ start 600-03-02 09:30 | place: Hulkrow -->';
const HOME = '<!-- ~ start 600-03-02 09:30 | place: Bluewatch -->';
const NEXT_START = [600, 3, 2, 570];
const discovered = h => h.sdk.query('atlas.places', { discovered: true }).map(entry => entry.name);
const met = h => Object.entries(h.head().domains.cast.people).filter(([, entry]) => entry.met).map(([id]) => id).sort();

// A host whose first reply was written and then deleted, so the greeting's record holds the start.
async function started(line = LINE) {
    const h = await startHost({ greetings: [line ? lined(line) : PROSE] });
    await say(h);
    await h.st.deleteMessage(2);
    return h;
}

for (const [label, from, to, where, when] of [
    ['another date and place', LINE, HOME, 'Bluewatch', NEXT_START],
    ['a line written into a greeting that had none', null, NEXT, 'Hulkrow', NEXT_START],
    ['a line without a place goes back to the pack\'s start place', LINE, '<!-- ~ start 600-03-02 09:30 -->', 'Bluewatch', NEXT_START],
]) {
    test(`before the first reply a changed start line is applied: ${label}`, async () => {
        const h = await started(from);
        await h.st.editMessage(0, lined(to));
        await say(h);
        assert.deepEqual([date(h), place(h)], [anHourOn(when), where]);
        assert.deepEqual(discovered(h), [where], 'nothing of the earlier start is left');
        const fresh = await startHost({ greetings: [lined(to)] });
        await say(fresh);
        assert.deepEqual(met(h), met(fresh));
        assert.equal(receipts(h, 'director.seed').length, 1);
        const live = snapshot(h);
        h.store.rebuild();
        assert.equal(snapshot(h), live);
        await sound(h, label);
        fresh.done();
        h.done();
    });
}

test('a second send with no reply yet still applies the change, and a reload keeps it', async () => {
    const h = await started();
    await h.st.editMessage(0, lined(NEXT));
    await say(h);
    await h.st.deleteMessage(h.ctx.chat.length - 1);
    h.ctx.chat.push({ name: 'You', is_user: true, is_system: false, mes: 'Hello?', extra: {} });
    await h.st.editMessage(0, lined(HOME));
    await say(h);
    assert.deepEqual([date(h), place(h)], [anHourOn(NEXT_START), 'Bluewatch']);
    const saved = structuredClone(h.ctx.chat);
    const live = snapshot(h);
    await h.st.loadChat(saved);
    assert.equal(snapshot(h), live);
    await sound(h, 'reload');
    h.done();
});

test('an unchanged line takes nothing back, and the reader\'s own action on the greeting stays through a change', async () => {
    const h = await started();
    const before = receipts(h, 'director.seed')[0].receipt.id;
    await say(h);
    assert.equal(receipts(h, 'director.seed')[0].receipt.id, before);
    await h.st.deleteMessage(h.ctx.chat.length - 1);
    const bought = await h.sdk.command('inventory.add', { owner: 'party', name: 'Lantern', qty: 1 });
    assert.equal(bought.ok, true, bought.message);
    await h.st.editMessage(0, lined(NEXT));
    await say(h);
    assert.deepEqual(date(h), anHourOn(NEXT_START));
    assert.ok(h.sdk.receipts().some(entry => entry.receipt.id === bought.receipt.id), 'the reader\'s own add is kept');
    assert.match(JSON.stringify(h.head().domains.inventory), /Lantern/);
    await sound(h, 'kept');
    h.done();
});

test('once there is a reply, an edited line changes nothing', async () => {
    const h = await startHost({ greetings: [lined(LINE)] });
    await say(h);
    await h.st.editMessage(0, lined(NEXT));
    await say(h);
    assert.deepEqual(date(h), anHourOn(anHourOn(LINE_START)));
    assert.notDeepEqual(date(h), PACK_START);
    h.done();
});
