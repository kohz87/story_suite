// An item line that moves a stack with no number moves all of it (rule mark `itemWhole`): put down at a place, picked up again, or given to someone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, reply, shape, same, notUsed, stacksNamed, writePeople } from './bag-flow.helpers.js';

const say = (host, ...lines) => host.send('Go on.', reply('On.', lines));
const where = (host, name) => stacksNamed(host, name).map(stack => [stack.place ?? (stack.owner === 'party' ? 'mine' : stack.owner), stack.qty]).sort((a, b) => (`${a}` < `${b}` ? -1 : 1));

async function kit(t, old = false) {
    const host = await fresh(t);
    const { setRuleMarks } = host.store;
    if (old) host.store.setRuleMarks = (index, names) => { if (names.includes('itemWhole')) names.splice(names.indexOf('itemWhole'), 1); return setRuleMarks(index, names); };
    await say(host, '~ place Auvoth | kind: town', '+ item Pack', '+ item Road provisions | qty: 70 | in: Pack', '+ item Steel billets | qty: 3', '+ item Smith kit');
    return host;
}

test('a stack put down with no number is all put down, in or out of a bag; a number is kept to; picked up with none, all that lies there', async t => {
    const host = await kit(t);
    await say(host, '~ place Auvoth / Yard | kind: yard', '- item Road provisions | left at: Auvoth / Yard', '- item Steel billets | qty: 1 | left at: Auvoth / Yard', '- item Smith kit | left at: Auvoth / Yard');
    assert.deepEqual([where(host, 'Road provisions'), where(host, 'Steel billets'), where(host, 'Smith kit')], [[['Auvoth / Yard', 70]], [['Auvoth / Yard', 1], ['mine', 2]], [['Auvoth / Yard', 1]]]);
    await same(t, host, 'put down');
    await say(host, '+ item Road provisions | from: Auvoth / Yard | in: Pack');
    assert.deepEqual([where(host, 'Road provisions'), shape(host).carried.includes('Pack[Road provisions x70]')], [[['mine', 70]], true]);
    assert.deepEqual(notUsed(host), []);
    await same(t, host, 'picked up');
});

test('used up or lost with no number is one, as before', async t => {
    const host = await kit(t);
    await say(host, '- item Road provisions');
    assert.deepEqual(where(host, 'Road provisions'), [['mine', 69]]);
});

test('the lot the line names is the one put down', async t => {
    const host = await kit(t);
    await say(host, '+ item Road provisions | qty: 5');
    await say(host, '- item Road provisions | in: Pack | left at: Auvoth');
    assert.deepEqual(where(host, 'Road provisions'), [['Auvoth', 70], ['mine', 5]]);
});

test('given with no number: all of a thing named as several, one of any other; what a companion has stays theirs when yours is put down', async t => {
    const host = await kit(t);
    await writePeople(host, [{ id: 'npc_wren', name: 'Wren', withYou: true }]);
    await say(host, '+ item Bandage-rolls | qty: 12', '+ item Torch | qty: 4', '+ item Iron helmets | qty: 1');
    await say(host, '- item Bandage-rolls | to: Wren', '- item Torch | to: Wren', '- item Iron helmets | to: Wren');
    assert.deepEqual([where(host, 'Bandage-rolls'), where(host, 'Torch')], [[['npc_wren', 12]], [['mine', 3], ['npc_wren', 1]]]);
    await say(host, '- item Torch | left at: Auvoth');
    assert.deepEqual(where(host, 'Torch'), [['Auvoth', 3], ['npc_wren', 1]]);
    assert.deepEqual(notUsed(host), []);
    await same(t, host, 'given');
});

test('a reply made before the rule moves one, also on a Re-read', async t => {
    const host = await kit(t, true);
    await say(host, '- item Road provisions | left at: Auvoth');
    assert.deepEqual(where(host, 'Road provisions'), [['Auvoth', 1], ['mine', 69]]);
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.deepEqual(where(host, 'Road provisions'), [['Auvoth', 1], ['mine', 69]]);
});
