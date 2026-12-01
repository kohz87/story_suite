// A keepsake given and taken back, with a reply between them deleted (B2 fix): the take-back removes only its own keepsake, so rebuilding
// after a middle delete equals a fresh run of the replies that are left; and the condition a keepsake says comes only from its own word.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, reply, same, indexOf, kept, stacksNamed, writePeople } from './bag-flow.helpers.js';

async function story(t, intro) {
    const host = await fresh(t);
    await host.send('Gear.', reply('Gear.', intro));
    await writePeople(host, [{ id: 'npc_sai00001', name: 'Sai' }]);
    return host;
}
const GEAR = ['+ item Yew bow | rarity: rare | desc: a long hunting bow', '+ item Bread | qty: 3'];

test('deleting a later gift keeps an earlier take-back, and the gift does not come back as a keepsake', async t => {
    const host = await story(t, GEAR);
    await host.send('Bow.', reply('Gave the bow.', ['- item Yew bow | to: Sai']));
    await host.send('Bread.', reply('Gave the bread.', ['- item Bread | to: Sai']));
    await host.send('Back.', reply('Took the bow.', ['+ item Yew bow | from: Sai']));
    await host.st.deleteMessage(indexOf(host, 'Gave the bread.'));
    await same(t, host, 'the bread gift deleted');
    assert.deepEqual([stacksNamed(host, 'Yew bow')[0].qty, stacksNamed(host, 'Bread')[0].qty, kept(host, 'Sai')], [1, 3, []]);
});

test('deleting an earlier gift keeps a later take-back of another', async t => {
    const host = await story(t, GEAR);
    await host.send('Bow.', reply('Gave the bow.', ['- item Yew bow | to: Sai']));
    await host.send('Bread.', reply('Gave the bread.', ['- item Bread | to: Sai']));
    await host.send('Back.', reply('Took the bread.', ['+ item Bread | from: Sai']));
    await host.st.deleteMessage(indexOf(host, 'Gave the bow.'));
    await same(t, host, 'the bow gift deleted');
    assert.deepEqual([stacksNamed(host, 'Yew bow')[0].qty, stacksNamed(host, 'Bread')[0].qty, kept(host, 'Sai')], [1, 3, []]);
});

test('a worn word in the item\'s own description is not its condition', async t => {
    const host = await story(t, ['+ item Satchel | desc: a worn leather satchel', '+ item Sea chart | desc: a torn chart of the coast']);
    await host.send('Give.', reply('Gave.', ['- item Satchel | to: Sai', '- item Sea chart | to: Sai']));
    await host.send('Back.', reply('Back.', ['+ item Satchel | from: Sai', '+ item Sea chart | from: Sai']));
    for (const name of ['Satchel', 'Sea chart']) assert.notEqual(stacksNamed(host, name)[0].cond, 40);
    assert.ok(stacksNamed(host, 'Satchel')[0].cond === undefined || stacksNamed(host, 'Satchel')[0].cond === 100);
    assert.ok(stacksNamed(host, 'Sea chart')[0].cond === undefined || stacksNamed(host, 'Sea chart')[0].cond === 100);
    await same(t, host, 'taken back');
});
