// storyStacks (28 Nov): a story `+ item` of an item the party already holds loose as the story's own joins that stack whatever its note
// (the narrator writes a fresh note almost every time, and same-named things stayed apart). The stack keeps its note; an empty one takes the line's.
// A reply captured without the mark keeps a stack per note, through Re-read and rebuild.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';

const reply = (text, lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const rows = (host, name) => host.sdk.query('inventory.items').filter(item => item.name === name).map(item => [item.qty, item.note]);

async function fresh(t) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost();
    t.after(() => host.close());
    await host.send('Hello.', reply('The road.', ['+ coin 10']));
    return host;
}
function sound(host) {
    assert.deepEqual(host.store.problems(), []);
    const live = JSON.stringify(host.head().domains.inventory);
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head().domains.inventory), live, 'rebuild == live');
}
// An older reply: captured with no rule marks (the mark writer is gone for that one send).
async function older(host, ...args) {
    const { setRuleMarks } = host.store;
    host.store.setRuleMarks = () => { throw new Error('an older reply'); };
    try { await host.send(...args); } finally { host.store.setRuleMarks = setRuleMarks; }
}

test('a story + item joins the story\'s own stack of it whatever its note, and the stack keeps its note', async t => {
    const host = await fresh(t);
    await host.send('Hunt.', reply('Two wolves.', ['+ item Wolf-Meat | qty: 2 | note: two lean haunches']));
    await host.send('Hunt again.', reply('Two more.', ['+ item Wolf-Meat | qty: 2 | note: two more haunches, wrapped in hide']));
    assert.deepEqual(rows(host, 'Wolf-Meat'), [[4, 'two lean haunches']]);
    await host.send('More.', reply('And one.', ['+ item Wolf-Meat']));
    assert.deepEqual(rows(host, 'Wolf-Meat'), [[5, 'two lean haunches']]);
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.deepEqual(rows(host, 'Wolf-Meat'), [[5, 'two lean haunches']], 'a Re-read of a marked reply joins again');
    sound(host);
});

test('a stack with no note takes the line\'s note when the line joins it', async t => {
    const host = await fresh(t);
    await host.send('Buy.', reply('Rope.', ['+ item Rope']));
    await host.send('Buy.', reply('More rope.', ['+ item Rope | qty: 2 | note: tarred hemp']));
    assert.deepEqual(rows(host, 'Rope'), [[3, 'tarred hemp']]);
    sound(host);
});

test('a stack you added yourself stays apart from the story\'s (unless the notes match, as before)', async t => {
    const host = await fresh(t);
    assert.equal((await host.sdk.command('inventory.add', { name: 'Wolf-Meat', qty: 1, kind: 'goods', note: 'my own' })).ok, true);
    await host.send('Hunt.', reply('Two wolves.', ['+ item Wolf-Meat | qty: 2 | note: two lean haunches']));
    await host.send('Hunt again.', reply('Two more.', ['+ item Wolf-Meat | qty: 2 | note: two more haunches']));
    assert.deepEqual(rows(host, 'Wolf-Meat').sort(), [[1, 'my own'], [4, 'two lean haunches']]);
    sound(host);
});

test('an older reply (no mark) keeps a stack per note, through Re-read and rebuild', async t => {
    const host = await fresh(t);
    await host.send('Hunt.', reply('Two wolves.', ['+ item Wolf-Meat | qty: 2 | note: two lean haunches']));
    await older(host, 'Hunt again.', reply('Two more.', ['+ item Wolf-Meat | qty: 2 | note: two more haunches']));
    const index = host.ctx.chat.length - 1;
    assert.deepEqual(rows(host, 'Wolf-Meat').sort(), [[2, 'two lean haunches'], [2, 'two more haunches']]);
    assert.equal((await host.sdk.reread(index)).ok, true);
    assert.deepEqual(rows(host, 'Wolf-Meat').sort(), [[2, 'two lean haunches'], [2, 'two more haunches']]);
    sound(host);
});

test('a swipe of the joining reply and a middle delete take back only its own count', async t => {
    const host = await fresh(t);
    await host.send('Hunt.', reply('Two wolves.', ['+ item Wolf-Meat | qty: 2 | note: two lean haunches']));
    await host.send('Hunt again.', reply('Two more.', ['+ item Wolf-Meat | qty: 2 | note: two more haunches']));
    await host.swipe(reply('Only one.', ['+ item Wolf-Meat | note: one scrawny haunch']));
    assert.deepEqual(rows(host, 'Wolf-Meat'), [[3, 'two lean haunches']]);
    const middle = host.ctx.chat.length - 1;
    await host.send('Rest.', reply('Night.', ['+ item Wolf-Meat | qty: 5 | note: a whole carcass, butchered']));
    assert.deepEqual(rows(host, 'Wolf-Meat'), [[8, 'two lean haunches']]);
    await host.st.deleteMessage(middle);
    await host.st.deleteMessage(middle - 1);
    assert.deepEqual(rows(host, 'Wolf-Meat'), [[7, 'two lean haunches']]);
    sound(host);
});
