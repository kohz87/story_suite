// The Bag table's Weight column and its bars against the loads at the top (inventory.loads), in a real chat with made-up names: what a person's rows weigh,
// with what their bags and mounts weigh themselves, is their load; a bag, a mount and a cart say what they hold, nested bags included; what is stabled counts to nobody.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reply, stacksNamed, writePeople } from './bag-flow.helpers.js';
import { bagTabTree } from '../../../ui/select/bag-tree-view.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { parseBagText } from '../../../modules/inventory/bag-text-parse.js';
import { textLoads } from '../../../modules/inventory/bag-tree-loads.js';
import { mockModel } from './bag-text.helpers.js';

const WREN = { id: 'npc_wren0001', name: 'Wren', withYou: true, keepsakes: [{ name: 'Tin whistle', description: 'dented' }] };
const people = [{ id: WREN.id, name: WREN.name }];
const rowsOf = node => [...node.rows, ...node.subs.flatMap(rowsOf)];
const subsOf = node => node.subs.flatMap(sub => [sub, ...subsOf(sub)]);
const own = node => Number(node.tags.find(tag => tag.tone === 'own')?.text.replace('weighs ', '') ?? 0);
const total = top => rowsOf(top).reduce((sum, row) => sum + row.weight, 0) + subsOf(top).reduce((sum, sub) => sum + own(sub), 0);
const tagOf = (tree, title) => tree.flatMap(subsOf).find(sub => sub.title === title)?.tags[0];
const rowNamed = (tree, name) => tree.flatMap(rowsOf).find(row => row.name === name);

async function story(t) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [] });
  t.after(() => host.close());
  await host.send('Hello.', reply('The yard.', ['~ place Tollhouse | kind: house']));
  await writePeople(host, [WREN]);
  await host.send('Go.', reply('Loaded.', [
    '+ mount Piebald ox | kind: ox | where: with the party', '+ mount Sleet | kind: horse | where: led by Wren', '+ mount Dun | kind: pony | where: with the party',
    '+ item Canvas pack | kind: bag | weight: 3', '+ item Oilskin pouch | kind: bag | in: Canvas pack', '+ item Sack | weight: 2 | qty: 2', '+ item Pear | qty: 4 | in: Sack', '+ item Tin cup | weight: 6 | qty: 3 | in: Canvas pack', '+ item Sealing wax | qty: 2 | in: Oilskin pouch',
    '+ item Iron Sword | kind: weapon | equipped: weapon', '+ item Throwing knife | kind: weapon', '+ item Throwing knife | kind: weapon', '+ item Travel permit', '+ item Millstone | weight: 9 | on: Piebald ox',
    '+ item Sack of oats | qty: 3 | on: Sleet', '+ item Salt block | weight: 4 | on: Dun']));
  await host.send('Go.', reply('Stabled.', ['~ mount Dun | where: stabled at the Reed Barn']));
  return host;
}
const view = host => {
  const model = host.sdk.query('inventory.bagEdit', { people });
  return { model, tree: bagTabTree(model, { reader: 'Marlow' }), loads: host.sdk.query('inventory.loads') };
};

test('each person\'s rows and bars sum to their load; the preview says the same; what is stabled is nobody\'s', async t => {
  const host = await story(t);
  const { model, tree, loads } = view(host);
  assert.equal(loads.length, 2);
  assert.ok(loads.every(row => row.load > 0));
  assert.deepEqual([tree[0], tree[1]].map(total), loads.map(row => row.load), 'the column agrees with the top');
  const start = bagText(model, { reader: 'Marlow' });
  assert.deepEqual(textLoads(parseBagText(start.text, { reader: 'Marlow', people, mounts: start.mounts }), model, 'Marlow').map(row => row.load), loads.map(row => row.load));
  assert.deepEqual(['Tin cup', 'Travel permit', 'Tin whistle', 'Salt block'].map(name => [rowNamed(tree, name).weight, rowNamed(tree, name).each]), [[18, 6], [0, 0], [1, 1], [4, 4]]);
});

test('a bar says what it holds of its room, a bag in it with its own weight; over the room is only shown', async t => {
  const host = await story(t);
  const { tree, model } = view(host);
  const room = name => (model.items.find(item => item.name === name)?.carrier ?? model.storyMounts.find(mount => mount.name === name)).carry;
  const pouch = model.items.find(item => item.name === 'Oilskin pouch').weight;
  assert.equal(tagOf(tree, 'Oilskin pouch').text, `bag 2 / ${room('Oilskin pouch')}`);
  assert.equal(tagOf(tree, 'Canvas pack').text, `bag ${18 + pouch + 2} / ${room('Canvas pack')}`);
  assert.deepEqual(tree.flatMap(subsOf).find(sub => sub.title === 'Sack').tags.map(tag => tag.text), [`bag 4 / ${room('Sack')}`, 'weighs 4'], 'two sacks as one container both weigh');
  assert.deepEqual(['Piebald ox', 'Sleet', 'Dun'].map(name => tagOf(tree, name).text), [`mount 9 / ${room('Piebald ox')}`, `mount 3 / ${room('Sleet')}`, `mount 4 / ${room('Dun')}, stabled`]);
  const answer = await host.sdk.command('inventory.bagEdit', { carriers: { set: [{ stack: stacksNamed(host, 'Canvas pack')[0].id, carry: 5 }] } });
  assert.equal(answer.ok, true, answer.message);
  assert.deepEqual(tagOf(view(host).tree, 'Canvas pack'), { text: `bag ${20 + pouch} / 5`, tone: 'car', over: true });
});

test('rows folded from several lots add up, and say what one weighs only when they agree', () => {
  const lots = weight => {
    const model = mockModel();
    const salt = model.items.find(item => item.stack === 'salt');
    Object.assign(salt, { pile: 'salt', qty: 2, weight: 3 });
    model.items.push({ ...salt, stack: 'salt2', def: 'story/salt2', qty: 1, weight });
    const row = bagTabTree(model, { reader: 'Rav' })[0].rows.find(item => item.stack === 'salt');
    return [row.qty, row.weight, row.each];
  };
  assert.deepEqual([lots(3), lots(5)], [[3, 9, 3], [3, 11, null]]);
});
