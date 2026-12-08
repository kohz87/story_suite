// The same new item for two people in one Bag Save (owner, 3 Dec: a shawl for each twin), and the story's "+ item X | to: <person>" (a gift on gain).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, reply, writePeople } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';

const YS = { id: 'npc_ys000001', name: 'Ys', withYou: true };
const SAI = { id: 'npc_sai00001', name: 'Sai', withYou: true };
const people = [YS, SAI].map(({ id, name }) => ({ id, name }));
const keeps = (host, id) => (host.head().domains.people?.npcs?.[id]?.keepsakes ?? []).map(entry => entry.name);

test('the same new item under two people is one line each, not a clash, and each keeps theirs', async t => {
    const host = await fresh(t);
    await host.send('Kit.', reply('Packed.', ['+ item Rope']));
    await writePeople(host, [YS, SAI]);
    const model = host.sdk.query('inventory.bagEdit', { people });
    const start = bagText(model, { reader: 'Rav' });
    const text = `${start.text}\n\n[Equipment > Ys]\nHooded grey shawl | 1 |\n\n[Equipment > Sai]\nHooded grey shawl | 1 |`;
    const plan = planBagText(model, start, text, { reader: 'Rav', people: model.people });
    assert.deepEqual(plan.errors, []);
    const saved = await host.sdk.command('inventory.bagEdit', plan.payload, { cause: 'ui' });
    assert.equal(saved.ok, true, saved.message);
    assert.deepEqual([keeps(host, YS.id), keeps(host, SAI.id)], [['Hooded grey shawl'], ['Hooded grey shawl']]);
});

test('two lines of the same name in one group are still one item', async t => {
    const host = await fresh(t);
    await host.send('Kit.', reply('Packed.', ['+ item Rope']));
    const model = host.sdk.query('inventory.bagEdit', { people: [] });
    const start = bagText(model, { reader: 'Rav' });
    const plan = planBagText(model, start, `${start.text}\nShawl | 1 |\nShawl | 1 |`, { reader: 'Rav', people: [] });
    assert.match(plan.errors.map(error => error.message).join(' '), /already on line/);
});

test('the story\'s "+ item X | to: Ys": armour goes in Ys\'s Equipment, clothes in Ys\'s Inventory; an unknown name leaves it with you', async t => {
    const host = await fresh(t);
    await host.send('Hello.', 'Quiet.');
    await writePeople(host, [YS]);
    await host.send('Buy.', reply('You buy clothes.', ['+ item Calfskin boots | to: Ys', '+ item Iron helm | to: Ys', '+ item Wool cap | to: Nobody']));
    assert.deepEqual(keeps(host, YS.id), ['Iron helm']);
    const mine = host.sdk.query('inventory.items', {}).map(item => item.name);
    assert.ok(mine.includes('Wool cap') && !mine.includes('Iron helm'), mine.join(', '));
    const boots = Object.values(host.head().domains.inventory.stacks).find(stack => /calfskin boots/i.test(host.head().domains.inventory.defs[stack.def]?.name ?? ''));
    assert.equal(boots?.owner, YS.id, 'the boots are Ys\'s, loose');
    await host.send('Dress.', reply('You lace them on.', ['+ item Wool trousers | equipped']));
    const trousers = host.sdk.query('inventory.items', {}).find(item => item.name === 'Wool trousers');
    assert.ok(trousers && trousers.equipped, 'a bare "| equipped" puts it on');
    const live = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live, 'rebuild == live');
});
