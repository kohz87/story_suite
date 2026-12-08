// Equipment without slots (H26) through the real pipeline: the owner's two lines under [Inventory > Rav > Equipment] save with no slot, anything and any
// number is worn, a rarity written in brackets sets the item's rarity and a check gets its bonus, armour is read by name, the narrator's
// Equipped line has no slot tags; each equal to a rebuild and a reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { reply, stacksNamed } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';

const picture = host => JSON.stringify(host.head().domains.inventory);

async function same(t, host, label) {
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live, `${label}: a rebuild equals live`);
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [checksModule, skillsModule], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, `${label}: a reload equals live`);
}

async function begin(t) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [checksModule, skillsModule] });
  t.after(() => host.close());
  await host.send('Hello.', 'The road.');
  const made = await host.sdk.command('skills.apply', { write: 'wr_h26skill', skills: [{ name: 'Archery', rank: 'Adept', cost: 'free' }] }, { cause: 'ui' });
  assert.equal(made.ok, true, made.message);
  return host;
}

// The window's Save: the Bag as text, the edit the reader types, and the one payload it makes.
function plan(host, change) {
  const model = host.sdk.query('inventory.bagEdit', { people: [] });
  const start = bagText(model, { reader: 'Rav' });
  return planBagText(model, start, change(start.text), { reader: 'Rav', people: model.people });
}
async function save(host, change) {
  const made = plan(host, change);
  assert.deepEqual(made.errors, []);
  const result = await host.sdk.command('inventory.bagEdit', made.payload);
  assert.equal(result.ok, true, result.message);
  return result;
}
const tail = async host => (await host.send('Go on.', 'You go on.')).request.chat.map(entry => entry.content ?? '').join('\n');
const equippedLine = text => text.split('\n').find(line => line.startsWith('Equipped:')) ?? '';

test('the owner\'s two lines under [Inventory > Rav > Equipment] save with no slot; new lines under Equipment are worn too, any number', async t => {
  const host = await begin(t);
  await host.send('Kit.', reply('Packed.', ['+ item Worn Linen Clothes', '+ item Tattered Linen Shoes', '+ item Horn-nocked yew bow', '+ item Skinning knife']));
  await save(host, text => text
    .replace(/Worn Linen Clothes \| 1 \|\n?/, '').replace(/Tattered Linen Shoes \| 1 \|\n?/, '')
    .replace('[Inventory > Rav > Equipment]', '[Inventory > Rav > Equipment]\nWorn Linen Clothes | 1 | Old, tattered\nTattered Linen Shoes | 1 | Old, tattered'));
  const worn = name => stacksNamed(host, name)[0]?.equipped ?? null;
  assert.notEqual(worn('Worn Linen Clothes'), null);
  assert.notEqual(worn('Tattered Linen Shoes'), null);
  await save(host, text => text.replace(/(Horn-nocked yew bow|Skinning knife) \| 1 \|\n?/g, '')
    .replace('Tattered Linen Shoes | 1 | Old, tattered', 'Tattered Linen Shoes | 1 | Old, tattered\nHorn-nocked yew bow | 1 | on the back\nBoiled leather armour | 1 | scuffed\nSkinning knife | 1 | belt'));
  for (const name of ['Horn-nocked yew bow', 'Boiled leather armour', 'Skinning knife']) assert.notEqual(worn(name), null, name);
  const line = equippedLine(await tail(host));
  assert.match(line, /^Equipped: [^[\]]+$/, 'the approved wording: no slot tags');
  assert.deepEqual(line.slice('Equipped: '.length).split(', ').sort(), ['Boiled leather armour', 'Horn-nocked yew bow', 'Skinning knife', 'Tattered Linen Shoes', 'Worn Linen Clothes']);
  assert.equal(host.sdk.query('inventory.armour', {}).armourItem, 'Boiled leather armour', 'armour by its name');
  await same(t, host, 'saved');
});

test('"(uncommon)" at the end of a name sets the rarity, the text writes it back, and a check made with the piece gets the bonus', async t => {
  const host = await begin(t);
  await host.send('Kit.', reply('Packed.', ['+ item Horn-nocked yew bow']));
  await save(host, text => text.replace(/Horn-nocked yew bow \| 1 \|\n?/, '').replace('[Inventory > Rav > Equipment]', '[Inventory > Rav > Equipment]\nHorn-nocked yew bow (Uncommon) | 1 | on the back'));
  const [bow] = stacksNamed(host, 'Horn-nocked yew bow');
  assert.equal(host.head().domains.inventory.defs[bow.def].rarity, 'uncommon');
  const text = bagText(host.sdk.query('inventory.bagEdit', { people: [] }), { reader: 'Rav' }).text;
  assert.match(text, /\[Inventory > Rav > Equipment\]\nHorn-nocked yew bow \(uncommon\) \| 1 \| on the back/);
  assert.equal(plan(host, now => now.replace(' (uncommon)', '')).payload, null, 'no bracket keeps the rarity it has');
  await host.send('I shoot.', reply('You draw.', ['? check Archery — the far mark with the bow | dc: hard']));
  const row = host.sdk.query('checks.recent', {}).at(-1);
  assert.deepEqual(row.parts.map(part => [part.reason, part.amount]), [['Archery (Adept)', 6], ['Horn-nocked yew bow (uncommon)', 1]]);
  await save(host, now => now.replace('Horn-nocked yew bow (uncommon)', 'Horn-nocked yew bow (common)'));
  assert.equal(host.head().domains.inventory.defs[bow.def].rarity, 'common', '"(common)" sets common');
  await same(t, host, 'rarity');
});

test('a new line with a rarity adds the item with it; a bracket that is no rarity stays part of the name', async t => {
  const host = await begin(t);
  await save(host, text => text.replace('[Inventory > Rav]', '[Inventory > Rav]\nCloak (of the night) | 1 |\nSilver ring (Rare) | 1 | on a cord'));
  const inv = host.head().domains.inventory;
  const defOf = name => inv.defs[stacksNamed(host, name)[0].def];
  assert.equal(defOf('Cloak (of the night)').rarity ?? 'common', 'common');
  assert.equal(defOf('Silver ring').rarity, 'rare');
  await same(t, host, 'added');
});
