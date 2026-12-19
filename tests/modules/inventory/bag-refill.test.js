// A refill in the Bag's Edit outlives the replies before it (owner, 14 Dec: deleting an old reply undid the whole Save, and nothing said so): what is new stands on its
// own, a thing brought back keeps its definition, what did stand on the deleted reply is left off and told; replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { reply, writePeople } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { saveBagText } from '../../../ui/tabs/bag/bag-text-save.js';

const WREN = { id: 'npc_wren0001', name: 'Wren', withYou: true };
const holds = host => { const { defs, stacks } = host.head().domains.inventory; return Object.values(stacks).map(stack => `${defs[stack.def].name} x${stack.qty}${stacks[stack.in] ? ` in ${defs[stacks[stack.in].def].name}` : ''}${stack.owner === 'party' ? '' : ' Wren'}${stack.place ? ` at ${stack.place}` : ''}`).sort(); };
const drop = name => text => text.split('\n').filter(line => !line.startsWith(`${name} |`)).join('\n');
const under = (header, ...lines) => text => text.replace(new RegExp(`^(\\[${header}(?: \\| \\d+)?\\])$`, 'm'), `$1\n${lines.join('\n')}`);
async function save(host, change) {
    const model = host.sdk.query('inventory.bagEdit', { people: [{ id: WREN.id, name: WREN.name }] });
    const start = bagText(model, { reader: 'Marlow' });
    const plan = planBagText(model, start, change(start.text), { reader: 'Marlow', people: model.people });
    assert.deepEqual(plan.errors, []);
    const answer = await saveBagText({ command: (type, payload) => host.sdk.command(type, payload) }, plan.payload, plan.mounts);
    assert.notEqual(answer?.ok, false, answer?.message);
}
// The reply that gave `first`, then `edits`, then that reply deleted.
async function story(t, first, ...edits) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [] });
    t.after(() => host.close());
    await host.send('Hello.', reply('The yard.', ['~ place Tollhouse | kind: house']));
    await writePeople(host, [WREN]);
    await host.send('Go.', reply('On.', first));
    const at = host.ctx.chat.length - 1;
    await host.send('Go.', reply('On.', ['+ item Rope']));
    for (const edit of edits) { await save(host, edit); await host.send('Go.', reply('On.', [])); }
    const told = host.st.notices.length;
    await host.st.deleteMessage(at);
    const live = JSON.stringify(host.head().domains.inventory);
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head().domains.inventory), live, 'a rebuild equals live');
    const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
    t.after(() => cold.close());
    assert.equal(JSON.stringify(cold.head().domains.inventory), live, 'a reload equals live');
    return { host, told: JSON.stringify(host.st.notices.slice(told)) };
}

test('deleted things written back with new ones all stay when the reply that first gave one is deleted', async t => {
    const { host } = await story(t, ['+ item Pear | qty: 2 | desc: green'], drop('Pear'), under('Inventory > Marlow', 'Pear | 2 |', 'Lantern | 1 |', 'Tinder | 3 |'));
    assert.deepEqual(holds(host), ['Lantern x1', 'Pear x2', 'Rope x1', 'Tinder x3']);
    const pear = Object.values(host.head().domains.inventory.defs).find(def => def.name === 'Pear');
    assert.equal(pear.desc, 'green');
    await host.send('Go.', reply('On.', ['+ item Pear | qty: 1']));
    assert.ok(holds(host).includes('Pear x3'), 'the story still finds it by its name');
});

test('a raised count is the number the reader wrote, with its other lines, though the reply that gave the thing is gone', async t => {
    const { host, told } = await story(t, ['+ item Pear | qty: 2'], text => under('Inventory > Marlow', 'Lantern | 1 |')(text.replace('Pear | 2 |', 'Pear | 5 |')) + '\n\n[Place > Tollhouse]\nSaddle | 1 |');
    assert.deepEqual(holds(host), ['Lantern x1', 'Pear x5', 'Rope x1', 'Saddle x1 at Tollhouse']);
    assert.equal(told, '[]');
});

test('a thing of that reply only reworded, lowered or put in a bag goes with it; the other lines stay', async t => {
    const { host, told } = await story(t, ['+ item Pear | qty: 4', '+ item Sack'], text => under('Inventory > Marlow', 'Lantern | 1 |')(text.replace('Pear | 4 |', 'Pear | 3 | bruised').replace('Rope | 1 |', 'Rope | 6 | hemp')));
    assert.deepEqual(holds(host), ['Lantern x1', 'Rope x6']);
    assert.equal(told, '[]');
});

test('new things in a bag you had: still there when a reply that put something in it, or gave the bag, is deleted', async t => {
    const bag = async (host, name) => Object.values(host.head().domains.inventory.stacks).some(stack => host.head().domains.inventory.defs[stack.def].name === name);
    const one = await story(t, ['+ item Quiver', '+ item Iron arrows | qty: 5 | in: Quiver'], under('Inventory > Marlow > Quiver', 'Fire arrows | 20 |'));
    assert.ok(await bag(one.host, 'Fire arrows'));
    assert.ok(holds(one.host).some(line => line.startsWith('Fire arrows x20')));
    assert.equal(one.told, '[]');
});

test('a Save that renames a thing of that reply is judged whole: it is left off, and that is told', async t => {
    const { host, told } = await story(t, ['+ item Pear | qty: 2'], text => under('Inventory > Marlow', 'Lantern | 1 |')(text.replace('Pear | 2 |', 'Plum | 2 |')));
    assert.deepEqual(holds(host), ['Rope x1']);
    assert.match(told, /Deleting that also undid a change you made yourself: You reorganise the Bag\. Make it again/);
});

test('deleting the very reply a Save is stored on undoes it, and that is told; the next delete says nothing', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [] });
    t.after(() => host.close());
    await host.send('Hello.', reply('The yard.', ['+ item Rope']));
    await host.send('Go.', reply('On.', []));
    const at = host.ctx.chat.length - 1;
    await save(host, under('Inventory > Marlow', 'Lantern | 1 |'));
    await host.send('Go.', reply('On.', []));
    await host.send('Go.', reply('On.', []));
    const before = host.st.notices.length;
    await host.st.deleteMessage(at);
    assert.deepEqual(holds(host), ['Rope x1']);
    assert.match(JSON.stringify(host.st.notices.slice(before)), /undid a change you made yourself/);
    const after = host.st.notices.length;
    // (what a module stores by itself is no change of the reader's)
    await writePeople(host, [WREN]);
    await host.st.deleteMessage(host.ctx.chat.length - 1);
    assert.equal(host.st.notices.length, after);
});

test('one more for somebody else, and a new bag with things in it, stay; nothing is told when nothing was undone', async t => {
    const { host, told } = await story(t, ['+ item Pear | qty: 2'], text => under('Inventory > Wren', 'Pear | 1 |')(text) + '\n\n[Inventory > Marlow > Satchel | 10]\nTinder | 1 |\nSalt | 2 |');
    assert.deepEqual(holds(host), ['Pear x1 Wren', 'Rope x1', 'Salt x2 in Satchel', 'Satchel x1', 'Tinder x1 in Satchel']);
    assert.equal(told, '[]');
});

test('a keepsake taken back and a new one given in one Save: a rebuild and a reload give the same', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [] });
    t.after(() => host.close());
    await host.send('Hello.', reply('The yard.', ['+ item Rope']));
    await writePeople(host, [{ ...WREN, keepsakes: [{ name: 'Ribbon', description: 'red' }] }]);
    await host.send('Go.', reply('On.', []));
    await save(host, text => {
        const line = text.split('\n').find(each => each.startsWith('Ribbon |'));
        return under('Inventory > Marlow', line)(text.replace(line, 'Dagger | 1 |'));
    });
    const picture = from => JSON.stringify([from.head().domains.inventory, from.head().domains.people]);
    const live = picture(host);
    assert.match(live, /Dagger/);
    host.store.rebuild();
    assert.equal(picture(host), live);
    const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
    t.after(() => cold.close());
    assert.equal(picture(cold), live);
});
