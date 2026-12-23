// The `mountWhole` rule mark in a chat (owner, 23 Dec: food on the wagon was refused; made-up names): the whole `where` of a mount says where it stands, one kept
// cut inside the scene's place's name names it, and an item line whose `on:` names the mount the item lies on changes that load wherever the mount is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { reply, notUsed, stacksNamed } from './bag-flow.helpers.js';
import { standing } from '../../../modules/inventory/mount-stand.js';
import { knownSpots } from '../../../modules/inventory/known-spots.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';

const LONG = 'packed to the hoops with charcoal, rations, barley, lamp oil and the medicine crates outside Quillmoor Watch';
const BANK = 'rolling northeast onto the dry Tarnsford road along the eastern bank of Otterbridge Crossing';
const START = ['+ mount Ash wagon | kind: wagon | where: with the party', '+ mount Dun cob | kind: horse | where: with the party', '+ item Rations | qty: 13 | on: Ash wagon', '+ item Oat sack | qty: 3 | on: Ash wagon'];
const say = (host, ...lines) => host.send('Go on.', reply('On.', lines));
const wagon = host => Object.values(host.head().domains.scene.mounts).find(row => row.name === 'Ash wagon');
// What the last reply's lines were refused for (`notUsed` keeps every reply's).
const refused = async (host, ...lines) => { const before = notUsed(host).length; await say(host, ...lines); return notUsed(host).slice(before); };
const count = (host, name) => stacksNamed(host, name).map(stack => stack.qty);
const modelOf = host => host.sdk.query('inventory.bagEdit', { people: [] });
const last = host => host.st.requests.at(-1).chat.map(message => message.content).join('\n');

async function story(t, place, { old = false } = {}) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [createModule()] });
  t.after(() => host.close());
  const { setRuleMarks } = host.store;
  host.old = old;
  // (a reply older than `mountWhole` has not the newer `mountTown` and `townLoad` either)
  host.store.setRuleMarks = (index, names) => { if (host.old) for (const mark of ['mountWhole', 'mountTown', 'townLoad']) if (names.includes(mark)) names.splice(names.indexOf(mark), 1); return setRuleMarks(index, names); };
  await say(host, `~ place ${place}`, ...START);
  return host;
}
async function same(t, host) {
  const picture = from => JSON.stringify([from.head().domains.scene, from.head().domains.inventory, from.sdk.query('inventory.loads'), modelOf(from)]);
  const live = picture(host);
  assert.equal((await host.sdk.reread(host.store.headIndex())).ok, true);
  assert.equal(picture(host), live, 'a Re-read equals live');
  host.store.rebuild();
  assert.equal(picture(host), live, 'a rebuild equals live');
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [createModule()], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, 'a reload equals live');
}

test('the whole where is kept and says where the wagon stands; what is shown stays short; an unchanged Save sends nothing', async t => {
  for (const [place, where] of [['Quillmoor Watch', LONG], ['Otterbridge Crossing', BANK]]) {
    const host = await story(t, place);
    await say(host, `~ mount Ash wagon | where: ${where}`);
    assert.equal(wagon(host).where, where);
    assert.equal(host.sdk.query('inventory.loads')[0].limit, 30 + 150 + 40, 'the wagon is with the party');
    await say(host, '- item Oat sack | qty: 1', '~ item Rations | qty: 12 | on: Ash wagon', '+ item Lantern | on: Ash wagon');
    assert.deepEqual([notUsed(host), count(host, 'Oat sack'), count(host, 'Rations'), typeof stacksNamed(host, 'Lantern')[0].on], [[], [2], [12], 'string']);
    const told = /Mounts:.*/.exec(last(host))[0];
    assert.ok(told.includes(where.slice(0, 70)) && !told.includes(place), told);
    const model = modelOf(host);
    const start = bagText(model, { reader: 'Marlow' });
    const plan = planBagText(model, start, start.text, { reader: 'Marlow', people: [] });
    assert.deepEqual([plan.payload, plan.errors, plan.mounts], [null, [], []]);
    await host.sdk.command('mounts.edit', { mount: 'Ash wagon', where, condition: 'muddy' });
    assert.equal(wagon(host).where, where, 'the pencil keeps the whole of it');
    await same(t, host);
  }
});

test('a where already kept cut inside the place\'s name names it; one cut before the name leaves the load to its `on:`', async t => {
  for (const [place, where, limit] of [['Otterbridge Crossing', BANK, 220], ['Quillmoor Watch', LONG, 70]]) {
    const host = await story(t, place, { old: true });
    await say(host, `~ mount Ash wagon | where: ${where}`);
    assert.equal(wagon(host).where.length <= 80 && wagon(host).where.endsWith('…'), true);
    host.old = false;
    await say(host, 'Nothing.');
    assert.equal(host.sdk.query('inventory.loads')[0].limit, limit, wagon(host).where);
    await say(host, '~ place Farrowgate', '- item Oat sack | qty: 1 | on: Ash wagon', '- item Rations | qty: 10 | on: Ash wagon');
    assert.deepEqual([notUsed(host), count(host, 'Oat sack'), count(host, 'Rations')], [[], [2], [3]]);
    await same(t, host);
  }
});

test('an older reply keeps 80 characters and finds no load that is away, live and on Re-read', async t => {
  const host = await story(t, 'Quillmoor Watch', { old: true });
  await say(host, `~ mount Ash wagon | where: ${LONG}`);
  await say(host, '- item Oat sack | qty: 1 | on: Ash wagon', '~ item Rations | qty: 12 | on: Ash wagon');
  assert.deepEqual([notUsed(host).length, count(host, 'Oat sack'), count(host, 'Rations')], [2, [3], [13]]);
  await same(t, host);
  const bank = await story(t, 'Otterbridge Crossing', { old: true });
  await say(bank, `~ mount Ash wagon | where: ${BANK}`);
  await say(bank, '+ item Lantern | on: Ash wagon');
  assert.equal(stacksNamed(bank, 'Lantern')[0].on, undefined);
  await same(t, bank);
});

test('a stabled wagon far away: only a line that names it reaches its load, which changes there', async t => {
  const host = await story(t, 'Quillmoor');
  await say(host, '~ place Farrowgate');
  await say(host, '~ mount Ash wagon | where: stabled at the Tin Sledge in Quillmoor', '~ place Otterbridge Crossing', '+ item Rations | qty: 2');
  const on = () => stacksNamed(host, 'Rations').map(stack => [stack.qty, typeof stack.on]).sort();
  await say(host, '- item Oat sack | qty: 1');
  assert.deepEqual([notUsed(host).length, count(host, 'Oat sack')], [1, [3]], 'without on: it is out of reach');
  const far = await refused(host, '~ item Rations | qty: 400 | note: restocked | on: Ash wagon');
  assert.deepEqual([far, on()], [[], [[2, 'undefined'], [400, 'string']]], 'nothing moves, and no carry limit');
  assert.equal(host.sdk.query('inventory.encumbrance').encumbered, false);
  await say(host, '- item Rations | qty: 5 | on: ash wagon', '+ item Rope | on: Ash wagon');
  assert.deepEqual([on(), stacksNamed(host, 'Rope')[0].on], [[[2, 'undefined'], [395, 'string']], undefined], 'a gain is not loaded far away');
  assert.equal((await refused(host, '~ item Oat sack | on: Ash wagon')).length, 1, 'with no count or note it is a move, as before');
  await same(t, host);
});

test('not for somebody else\'s animal, nor a sold one', async t => {
  const host = await story(t, 'Farrowgate');
  await say(host, '+ present Brock', '+ mount Brock\'s mule | kind: mule | where: with the party', '+ item Tallow | qty: 4 | on: Brock\'s mule');
  await say(host, '~ mount Brock\'s mule | where: stabled at Quillmoor', '~ mount Ash wagon | where: sold to a carter in Quillmoor');
  await say(host, '- item Tallow | on: Brock\'s mule', '- item Oat sack | on: Ash wagon');
  assert.deepEqual([notUsed(host).length, count(host, 'Tallow'), count(host, 'Oat sack')], [2, [4], [3]]);
});

test('standing: a cut name of the scene\'s place, of its spot and of its town only; no other word\'s start; not for an older reply', () => {
  const at = (here, where, more = {}) => standing(where, { here, spots: { ...knownSpots({ scene: { place: { name: here } } }), ...more } });
  assert.equal(at('Otterbridge Crossing', 'by the bank of Otterbri…').withParty, true);
  assert.equal(at('Otterbridge Crossing', 'by the bank of Otterbri…', { cuts: false }).withParty, false);
  assert.equal(at('Otterbridge Crossing', 'by the bank of Ot…').withParty, false);
  assert.equal(at('Otterbridge Crossing', 'by the den of an otter…').withParty, false);
  assert.equal(at('Otterbridge Crossing', 'by the bank of Otterbri').withParty, false, 'only a cut one');
  assert.equal(at('Tarn / Lower Meadows', 'grazing in the Lower Mea…').withParty, true);
  assert.deepEqual(at('Tarnsford / Lower Meadows', 'grazing outside Tarns…'), { withParty: false, place: 'Tarnsford' });
});
