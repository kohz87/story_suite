// One animal or cart is one entry (rule mark oneMount, made-up people and animals): a reply that writes both "+ item … | mount" and "+ mount …" makes one mount
// with its load and counts it once, in either order and over several replies; item lines that name it are the mount's; a deleted header in the Bag's Edit takes
// the mount away; an older reply keeps both; replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { reply, writePeople } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { saveBagText } from '../../../ui/tabs/bag/bag-text-save.js';
import { MOUNTS_FEATURE } from '../../../modules/scene/mounts.js';

const WREN = { id: 'npc_wren0001', name: 'Wren', withYou: true };
const ITEMS = ['+ item Dun mule | mount', '+ item Reed cart | mount'];
const MOUNTS = ['+ mount Dun mule | kind: mule | where: hitched to Reed cart', '+ mount Reed cart | kind: cart | where: driven by Marlow'];
const LOAD = ['+ item Billhook | qty: 1 | on: Reed cart', '+ item Wool cloaks | qty: 2 | on: Reed cart'];

async function story(t, ...replies) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [] });
    t.after(() => host.close());
    await host.send('Hello.', reply('The yard.', ['~ place Tollhouse | kind: house']));
    await writePeople(host, [WREN]);
    for (const lines of replies) await host.send('Go.', reply('On.', lines));
    return host;
}
const inv = host => host.head().domains.inventory;
const items = host => Object.values(inv(host).stacks).map(stack => inv(host).defs[stack.def].name).sort();
const on = host => Object.values(inv(host).stacks).filter(stack => stack.on).map(stack => [inv(host).defs[stack.def].name, stack.on]).sort();
const mounts = host => Object.values(host.head().domains.scene.mounts ?? {}).map(row => [row.name, row.where]);
const yours = host => host.sdk.query('inventory.loads')[0];
const carriers = host => yours(host).carriers.map(row => row.name).sort();
async function same(t, host, label) {
    const picture = from => JSON.stringify([from.head().domains.scene.mounts, from.head().domains.inventory]);
    const live = picture(host);
    host.store.rebuild();
    assert.equal(picture(host), live, `${label}: a rebuild equals live`);
    const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
    t.after(() => cold.close());
    assert.equal(picture(cold), live, `${label}: a reload equals live`);
}
const drop = re => text => text.split('\n').filter(line => !re.test(line)).join('\n');
function planned(host, change) {
    const model = host.sdk.query('inventory.bagEdit', { people: [{ id: WREN.id, name: WREN.name }] });
    const start = bagText(model, { reader: 'Marlow' });
    return planBagText(model, start, change(start.text), { reader: 'Marlow', people: model.people });
}
async function save(host, change) {
    const plan = planned(host, change);
    assert.deepEqual(plan.errors, []);
    const answer = await saveBagText({ command: (type, payload) => host.sdk.command(type, payload) }, plan.payload, plan.mounts);
    assert.notEqual(answer?.ok, false, answer?.message);
}
// Both copies, as a reply before the rule made them.
async function doubled(t) {
    const host = await story(t, [...MOUNTS, ...LOAD]);
    const done = await host.sdk.command('inventory.bagEdit', { containers: { add: [{ ref: 'c1', name: 'Dun mule', carry: 50, mount: true }, { ref: 'c2', name: 'Reed cart', carry: 60, mount: true }] } });
    assert.equal(done.ok, true, done.message);
    assert.equal(yours(host).limit, 250);
    return host;
}

test('a reply that writes both lines makes one mount and one cart, with the load, in either order', async t => {
    const orders = { 'items first': [...ITEMS, ...MOUNTS, ...LOAD], 'mounts first': [...MOUNTS, ...ITEMS, ...LOAD], 'loaded between': [...ITEMS, ...LOAD, ...MOUNTS] };
    for (const [label, lines] of Object.entries(orders)) {
        const host = await story(t, lines);
        assert.deepEqual(mounts(host).map(([name]) => name).sort(), ['Dun mule', 'Reed cart'], label);
        assert.deepEqual(items(host), ['Billhook', 'Wool cloaks', 'Wool cloaks'], label);
        assert.deepEqual(on(host).map(([, key]) => key), ['m:reed cart', 'm:reed cart', 'm:reed cart'], label);
        assert.deepEqual([carriers(host), yours(host).limit], [['Dun mule', 'Reed cart'], 140], `${label}: counted once`);
        await same(t, host, label);
    }
});

test('over several replies: the item you had becomes the mount with its load; naming it again adds nothing; a swipe and a deleted reply hold', async t => {
    const host = await story(t, [...ITEMS, ...LOAD], ITEMS);
    assert.deepEqual([items(host).filter(name => name === 'Dun mule').length, yours(host).limit], [1, 140], 'named again');
    await host.send('Go.', reply('On.', ['~ mount Reed cart | condition: creaking', MOUNTS[0]]));
    assert.deepEqual([items(host), yours(host).limit], [['Billhook', 'Wool cloaks', 'Wool cloaks'], 140]);
    await host.send('Go.', reply('On.', ITEMS));
    assert.deepEqual([items(host).length, yours(host).limit], [3, 140]);
    await same(t, host, 'joined');
    await host.swipe(reply('On.', ['+ item Rope | qty: 1']));
    await host.st.deleteMessage(3);
    await same(t, host, 'deleted');
});

test('item lines that name the story\'s mount are the mount\'s: stabled, fetched, given, lost', async t => {
    const host = await story(t, [...MOUNTS, ...LOAD], ['- item Reed cart | left at: Low Ford']);
    assert.deepEqual(mounts(host)[1], ['Reed cart', 'Low Ford']);
    assert.equal(yours(host).limit, 80);
    await host.send('Go.', reply('On.', ['+ item Reed cart | from: Low Ford']));
    assert.deepEqual([mounts(host)[1][1], yours(host).limit, on(host).length], ['with the party', 140, 3]);
    await host.send('Go.', reply('On.', ['- item Dun mule | to: Wren']));
    assert.equal(mounts(host)[0][1], 'led by Wren');
    await host.send('Go.', reply('On.', ['- item Dun mule', '- item Reed cart | to: a tinker']));
    assert.deepEqual([mounts(host), items(host).length, on(host)], [[], 3, []], 'what was on the cart is carried');
    await same(t, host, 'lines');
});

test('a string of mules, a herb with the pony\'s name left somewhere, a mule stabled as an item', async t => {
    const string = await story(t, ['+ mount Pack mule | kind: mule | count: 3'], ['- item Pack mule | qty: 1']);
    assert.equal(string.sdk.query('mounts.list')[0].count, 2);
    const herb = await story(t, ['+ mount Nettle | kind: pony', '+ item Nettle | qty: 2'], ['- item Nettle | qty: 2 | left at: Tollhouse'], ['- item Nettle | qty: 1']);
    assert.deepEqual([mounts(herb).length, Object.values(inv(herb).stacks)[0].qty], [1, 1]);
    await herb.send('Go.', reply('On.', ['- item Nettle | qty: 1']));
    await herb.send('Go.', reply('On.', ['- item Nettle | qty: 1']));
    assert.equal(mounts(herb).length, 1, 'the herb is gone, the pony stays');
    const stabled = await story(t, [...ITEMS, ...LOAD], ['- item Reed cart | left at: Low Ford'], ['~ mount Reed cart | condition: creaking']);
    assert.deepEqual([mounts(stabled), items(stabled).includes('Reed cart'), yours(stabled).limit], [[['Reed cart', 'stabled at Low Ford']], false, 80]);
    await stabled.send('Go.', reply('On.', ['+ mount Reed cart | where: with the party']));
    const plain = await story(t, [...MOUNTS, ...LOAD]);
    await plain.send('Go.', reply('On.', ['- mount Dun mule']));
    const mule = yours(stabled).carriers.some(row => row.name === 'Dun mule');
    assert.deepEqual([yours(stabled).limit, mule, on(stabled).length], [140, true, on(plain).length], 'fetched with its load');
    await same(t, stabled, 'stabled');
});

test('an animal with a name of its own is one entry in every order', async t => {
    const item = '+ item Burr | mount';
    const mount = '+ mount Burr | kind: horse';
    for (const replies of [[[item, mount], [mount, item]], [[mount, item], [item, mount]], [[item], [mount], [item]]]) {
        const host = await story(t, ...replies);
        assert.deepEqual([mounts(host).length, items(host), yours(host).limit], [1, [], 70]);
        await same(t, host, 'Burr');
    }
});

test('left alone: a thing of the same name, a companion\'s, a mount lost that only the Bag has, Transport off', async t => {
    const herb = await story(t, ['+ mount Nettle | kind: pony', '+ item Nettle | qty: 3'], ['- item Nettle | qty: 1']);
    assert.deepEqual([mounts(herb).length, Object.values(inv(herb).stacks)[0].qty], [1, 2]);
    const lost = await story(t, [...ITEMS, ...LOAD], ['- mount Reed cart']);
    assert.deepEqual([items(lost), yours(lost).limit], [['Billhook', 'Dun mule', 'Wool cloaks', 'Wool cloaks'], 80]);
    await same(t, lost, 'lost');
    const off = await story(t);
    off.features.set(MOUNTS_FEATURE, false);
    await off.send('Go.', reply('On.', ITEMS));
    assert.deepEqual([items(off), yours(off).limit], [['Dun mule', 'Reed cart'], 140]);
});

test('the Bag\'s Edit: deleting either copy leaves the other; deleting a loaded header alone is a line error; a deleted header with its lines goes', async t => {
    const second = await doubled(t);
    await save(second, drop(/> (?:Dun mule|Reed cart) \|/));
    assert.deepEqual([carriers(second), yours(second).limit, items(second).length], [['Dun mule', 'Reed cart'], 140, 3]);
    const first = await doubled(t);
    await save(first, drop(/\(2\) \||Billhook|Wool cloaks/));
    assert.deepEqual([mounts(first), items(first), yours(first).limit], [[], ['Dun mule', 'Reed cart'], 140]);
    await same(t, first, 'removed');
    const host = await story(t, [...MOUNTS, ...LOAD]);
    assert.match(planned(host, drop(/> Reed cart \|/)).errors[0]?.message ?? '', /Reed cart's header is gone but .* was in it: move what is in it first/);
    assert.match(planned(host, drop(/> (?:Dun mule|Reed cart) \|/)).errors[0]?.message ?? '', /move what is in it first/, 'both headers gone, the lines kept');
    const old = planned(host, () => '[Carried]\nBillhook | 1 |\nWool cloaks | 2 |\n\n[Equipment > Marlow]');
    assert.deepEqual(old.mounts, [], 'text of the old layout takes no mount away');
    await save(host, drop(/Dun mule|Reed cart|Billhook|Wool cloaks/));
    assert.deepEqual([mounts(host), items(host), yours(host).limit], [[], [], 30]);
    await same(t, host, 'all gone');
});
