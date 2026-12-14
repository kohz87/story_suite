// A refill in the Bag's Edit outlives the replies before it (owner, 14 Dec: deleting an old reply undid the whole Save, and nothing said so): what is new stands on its
// own, a thing brought back keeps its definition, what did stand on the deleted reply is left off and told; replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { reply, writePeople } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { splitSave } from '../../../modules/inventory/bag-save-split.js';
import { saveBagText } from '../../../ui/tabs/bag/bag-text-save.js';

const WREN = { id: 'npc_wren0001', name: 'Wren', withYou: true };
const holds = host => { const { defs, stacks } = host.head().domains.inventory; return Object.values(stacks).map(stack => `${defs[stack.def].name} x${stack.qty}${stack.in ? ` in ${defs[stacks[stack.in].def].name}` : ''}${stack.owner === 'party' ? '' : ' Wren'}${stack.place ? ` at ${stack.place}` : ''}`).sort(); };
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

test('a Save that also changed a thing of that reply: the change is left off and told, the new things stay', async t => {
    const { host, told } = await story(t, ['+ item Pear | qty: 2'], text => under('Inventory > Marlow', 'Lantern | 1 |')(text.replace('Pear | 2 |', 'Pear | 5 |')) + '\n\n[Place > Tollhouse]\nSaddle | 1 |');
    assert.deepEqual(holds(host), ['Lantern x1', 'Rope x1', 'Saddle x1 at Tollhouse']);
    assert.match(told, /Deleting that also undid an edit you made later/);
});

test('one more for somebody else, and a new bag with things in it, stay; nothing is told when nothing was undone', async t => {
    const { host, told } = await story(t, ['+ item Pear | qty: 2'], text => under('Inventory > Wren', 'Pear | 1 |')(text) + '\n\n[Inventory > Marlow > Satchel | 10]\nTinder | 1 |\nSalt | 2 |');
    assert.deepEqual(holds(host), ['Pear x1 Wren', 'Rope x1', 'Salt x2 in Satchel', 'Satchel x1', 'Tinder x1 in Satchel']);
    assert.equal(told, '[]');
});

test('a Save is split only where its parts stand alone', () => {
    const add = (ref, name) => ({ ref, name, qty: 1, desc: '', path: [] });
    const one = { table: { add: [add('r1', 'Pear')], edit: [], delete: [] } };
    assert.deepEqual(splitSave(one), [one]);
    assert.deepEqual(splitSave({ limits: [{ owner: 'party', value: 40 }] }), [{ limits: [{ owner: 'party', value: 40 }] }]);
    const parts = splitSave({
        containers: { add: [{ ref: 'c1', name: 'Satchel' }] }, purse: { amount: 5 },
        table: { add: [add('r1', 'Pear'), add('r2', 'Salt'), add('r3', 'Pear'), add('r4', 'Rug')], edit: [], delete: ['old'] },
        moves: [{ stack: 'new:r2', to: 'carried', container: 'new:c1' }, { stack: 'new:r3', to: 'carried', container: '', owner: 'npc_w' }, { stack: 'tin', to: 'carried', container: 'box' }, { stack: 'new:r4', to: 'carried', container: 'box' }],
    });
    assert.deepEqual(parts.map(part => [(part.containers?.add ?? []).map(row => row.ref), (part.table?.add ?? []).map(row => row.ref + (row.more ? '+' : '')), (part.moves ?? []).length, part.purse !== undefined, part.table?.delete ?? []]), [
        [[], ['r4'], 2, true, ['old']],
        [['c1'], ['r2'], 1, false, []],
        [[], ['r1'], 0, false, []],
        [[], ['r3+'], 1, false, []],
    ]);
});
