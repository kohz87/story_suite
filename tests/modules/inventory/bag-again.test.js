// A deleted item written back in the Bag's Edit (made-up people): the same item again, with its description when none is written; a bag, a mount and gear too;
// one more of a thing somebody else still has; a name in use in the same group stays refused; replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { reply, writePeople, stacksNamed } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { saveBagText } from '../../../ui/tabs/bag/bag-text-save.js';

const PEOPLE = [{ id: 'npc_wren0001', name: 'Wren', withYou: true }, { id: 'npc_tam00001', name: 'Tam', withYou: true }];
const LINES = ['+ item Billhook | qty: 1 | desc: a short ash handle', '+ item Oat cakes | qty: 4', '+ item Iron sword | kind: weapon | rarity: rare', '+ item Canvas sack | kind: bag', '+ item Calf boots | to: Wren | desc: laced with rawhide', '+ item Calf boots | to: Tam'];

async function story(t) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [] });
    t.after(() => host.close());
    await host.send('Hello.', reply('The yard.', ['~ place Tollhouse | kind: house']));
    await writePeople(host, PEOPLE);
    await host.send('Go.', reply('On.', LINES));
    return host;
}
const defs = host => host.head().domains.inventory.defs;
const all = (host, name) => stacksNamed(host, name).map(stack => [stack.owner, stack.qty, defs(host)[stack.def].desc ?? '']).sort();
function planned(host, change) {
    const model = host.sdk.query('inventory.bagEdit', { people: PEOPLE.map(({ id, name }) => ({ id, name })) });
    const start = bagText(model, { reader: 'Marlow' });
    return planBagText(model, start, change(start.text), { reader: 'Marlow', people: model.people });
}
async function save(host, change) {
    const plan = planned(host, change);
    assert.deepEqual(plan.errors, []);
    const answer = await saveBagText({ command: (type, payload) => host.sdk.command(type, payload) }, plan.payload, plan.mounts);
    assert.notEqual(answer?.ok, false, answer?.message);
}
async function same(t, host, label) {
    const live = JSON.stringify(host.head().domains.inventory);
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head().domains.inventory), live, `${label}: a rebuild equals live`);
    const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
    t.after(() => cold.close());
    assert.equal(JSON.stringify(cold.head().domains.inventory), live, `${label}: a reload equals live`);
}
const drop = name => text => text.split('\n').filter(line => !line.startsWith(`${name} `) && !line.startsWith(`${name} |`)).join('\n');
const under = (header, line) => text => text.replace(new RegExp(`^(\\[${header}(?: \\| \\d+)?\\])$`, 'm'), `$1\n${line}`);

test('a deleted item written back is that item again, with its words unless you write others', async t => {
    const host = await story(t);
    await save(host, drop('Billhook'));
    assert.equal(stacksNamed(host, 'Billhook').length, 0);
    await save(host, under('Inventory > Marlow', 'Billhook | 1 |'));
    assert.deepEqual(all(host, 'Billhook'), [['party', 1, 'a short ash handle']]);
    await save(host, drop('Billhook'));
    await save(host, under('Inventory > Marlow', 'billhook | 3 | new and sharp'));
    assert.deepEqual(all(host, 'billhook'), [['party', 3, 'new and sharp']]);
    await save(host, drop('billhook'));
    await host.send('Go.', reply('On.', ['+ item Billhook | qty: 1']));
    assert.equal(stacksNamed(host, 'billhook').length + stacksNamed(host, 'Billhook').length, 1, 'the story finds it as ever');
    await same(t, host, 'back');
});

test('gear, a bag and a mount come back too; a bag renamed to a name nothing has', async t => {
    const host = await story(t);
    await save(host, text => drop('Iron sword')(text).replace(/^\[Inventory > Marlow > Canvas sack[^\n]*\n?/m, ''));
    assert.deepEqual([stacksNamed(host, 'Iron sword').length, stacksNamed(host, 'Canvas sack').length], [0, 0]);
    await save(host, text => `${under('Inventory > Marlow', 'Iron sword | 2 |')(text)}\n\n[Inventory > Marlow > Canvas sack | 10]\nSalt | 1 |`);
    assert.deepEqual([stacksNamed(host, 'Iron sword').map(stack => stack.qty), stacksNamed(host, 'Canvas sack').length], [[1, 1], 1]);
    assert.equal(stacksNamed(host, 'Salt')[0].in, stacksNamed(host, 'Canvas sack')[0].id);
    await save(host, drop('Billhook'));
    await save(host, text => text.replace('> Canvas sack |', '> Billhook |'));
    assert.equal(stacksNamed(host, 'Billhook')[0].id, stacksNamed(host, 'Salt')[0].in);
    await same(t, host, 'kinds');
});

test('one more of a thing somebody else has; not twice in one group, nor with other words', async t => {
    const host = await story(t);
    const boots = all(host, 'Calf boots');
    assert.equal(boots.length, 2);
    const wren = text => text.replace(/(\[Inventory > Wren[^\]]*\]\n(?:[^\[\n].*\n)*?)Calf boots[^\n]*\n/, '$1');
    await save(host, wren);
    assert.deepEqual(all(host, 'Calf boots'), boots.filter(([owner]) => owner === 'npc_tam00001'));
    await save(host, under('Inventory > Wren', 'Calf boots | 1 |'));
    assert.deepEqual(all(host, 'Calf boots'), boots);
    assert.match(planned(host, under('Inventory > Wren', 'Calf boots | 1 |')).errors[0].message, /already on line \d+; one line per item/);
    assert.match(planned(host, under('Inventory > Marlow', 'Calf boots | 1 | far too big')).errors[0].message, /one item has one note/);
    assert.match(planned(host, under('Inventory > Marlow', 'Calf boots (epic) | 1 |')).errors[0].message, /one item has one rarity/);
    assert.match(planned(host, text => `${text}\n\n[Inventory > Marlow > Food]\nOat cakes | 7 |`).errors[0].message, /already on line \d+; one line per item/, 'a category is not another place');
    await same(t, host, 'more');
});

test('what was a bag last is a plain item again when more than one is written', async t => {
    const host = await story(t);
    await save(host, drop('Oat cakes'));
    await save(host, text => `${text}\n\n[Inventory > Marlow > Oat cakes | 10]`);
    await save(host, text => text.replace(/^\[Inventory > Marlow > Oat cakes[^\n]*$/m, ''));
    await save(host, under('Inventory > Marlow', 'Oat cakes | 6 |'));
    assert.deepEqual(stacksNamed(host, 'Oat cakes').map(stack => stack.qty), [6]);
    await save(host, drop('Iron sword'));
    await save(host, text => `${text}\n\n[Inventory > Marlow > Iron sword | 10]`);
    await save(host, text => text.replace(/^\[Inventory > Marlow > Iron sword[^\n]*$/m, ''));
    await save(host, under('Inventory > Marlow', 'Iron sword | 2 |'));
    assert.deepEqual(stacksNamed(host, 'Iron sword').map(stack => stack.qty), [1, 1], 'gear is still one piece each');
    await same(t, host, 'plain');
});

test('deleting the reply that first gave an item written back: replay equals live', async t => {
    const host = await story(t);
    const at = host.ctx.chat.length - 1;
    await host.send('Go.', reply('On.', []));
    await save(host, drop('Billhook'));
    await host.send('Go.', reply('On.', []));
    await save(host, under('Inventory > Marlow', 'Billhook | 1 |'));
    await host.st.deleteMessage(at);
    await same(t, host, 'deleted');
});
