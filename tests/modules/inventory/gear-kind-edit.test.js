// The reader's correction of a story item's kind: goods to equipment and back, Common with no bonus, the refusals, and replay equal to live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { fresh, reply, FIGHT } from './gear-inventory.helpers.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { STRINGS, fill } from '../../../core/strings.js';

const E = STRINGS.editMessages;
const SETTINGS = { settings: { features: { 'story-block.gear': true, 'story-block.rpg': true } } };
const COAT = "Dead Man's Coat";
const SWORD = 'Captain Sword';
const inv = host => host.head().domains.inventory;
const stackOf = (host, name) => host.sdk.query('inventory.items').find(item => item.name === name)?.stack;
const defOf = (host, name) => Object.values(inv(host).defs).find(def => def.name === name);
const piecesOf = (host, name) => Object.values(inv(host).stacks).filter(stack => stack.def === defOf(host, name).id);
const row = (host, name) => host.sdk.query('gear.view', {}).rows[stackOf(host, name)];
const edit = (host, name, payload) => host.sdk.command('inventory.edit', { stack: stackOf(host, name), ...payload });
const record = host => {
    const view = host.sdk.query('gear.view', {});
    return JSON.stringify([inv(host), view.rows, view.slots, host.sdk.query('gear.carry', {}).load]);
};

async function story(t, lines = [`+ item ${COAT} | rarity: rare`, `+ item ${SWORD} | rarity: rare | STR: 3 | equipped: weapon`]) {
    const host = await fresh(t);
    await host.send('Loot.', reply('Gear one.', lines));
    return host;
}

async function same(t, host, label, problems = []) {
    const live = record(host);
    host.store.rebuild();
    assert.equal(record(host), live, `${label}: a rebuild equals live`);
    const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [FIGHT], SETTINGS);
    t.after(() => cold.close());
    assert.equal(record(cold), live, `${label}: a reload equals live`);
    assert.deepEqual(host.store.problems().map(problem => problem.code), problems, label);
}

test('story goods made equipment: Common with no bonus, in the chosen slot, wearable, soak held to its cap', async t => {
    const host = await story(t);
    assert.equal(defOf(host, COAT).kind, 'goods');
    assert.equal(row(host, COAT).kindEdit, true);
    const out = await edit(host, COAT, { kind: 'equipment', slot: 'body' });
    assert.equal(out.ok, true, out.message);
    const def = defOf(host, COAT);
    assert.deepEqual([def.kind, def.rarity, def.slot, def.stats, def.stack, def.soak], ['equipment', 'common', 'body', {}, false, undefined]);
    assert.deepEqual([row(host, COAT).bonus, row(host, COAT).repoint, row(host, COAT).kindEdit], ['', undefined, true]);
    const worn = await host.sdk.command('item.equip', { stack: stackOf(host, COAT), owner: 'party' });
    assert.equal(worn.ok, true, worn.message);
    assert.equal(piecesOf(host, COAT)[0].equipped, 'body');
    assert.equal((await edit(host, COAT, { soak: 3 })).ok, false, 'over the body cap');
    assert.equal((await edit(host, COAT, { soak: 2 })).ok, true);
    assert.equal((await edit(host, COAT, { slot: 'head' })).ok, true);
    assert.deepEqual([defOf(host, COAT).soak, piecesOf(host, COAT)[0].equipped], [1, null]);
    await same(t, host, 'made equipment');
});

test('with no slot sent the name\'s own is taken; a name that says none asks for one', async t => {
    // (an older definition: the story's boots written while gear was off stay goods)
    const host = await story(t, [`+ item ${COAT}`]);
    const refused = await edit(host, COAT, { kind: 'equipment' });
    assert.equal(refused.message, fill(E.kitNoSlot, { name: COAT }));
    assert.equal((await edit(host, COAT, { kind: 'equipment', slot: '' })).message, fill(E.kitNoSlot, { name: COAT }));
    assert.equal(defOf(host, COAT).kind, 'goods');
    await same(t, host, 'refused');
});

test('story equipment made goods gives up its slot and is taken off; made equipment again it is Common with no bonus', async t => {
    const host = await story(t);
    assert.equal(piecesOf(host, SWORD)[0].equipped, 'weapon');
    const out = await edit(host, SWORD, { kind: 'goods' });
    assert.equal(out.ok, true, out.message);
    let def = defOf(host, SWORD);
    assert.deepEqual([def.kind, def.slot, def.stats, def.stack, def.soak, def.rarity], ['goods', null, {}, true, undefined, 'rare']);
    assert.equal(piecesOf(host, SWORD)[0].equipped, null);
    await same(t, host, 'made goods');
    assert.equal((await edit(host, SWORD, { kind: 'equipment' })).ok, true, 'the name says weapon');
    def = defOf(host, SWORD);
    assert.deepEqual([def.slot, def.rarity, row(host, SWORD).bonus], ['weapon', 'common', '']);
    await same(t, host, 'and back');
});

test('a counted stack becomes one piece each, keeping the story mark, note, origin and condition', async t => {
    const host = await story(t, ['+ item Barrow Trophy | qty: 3 | note: from the barrow | kind: goods']);
    const NAME = 'Barrow Trophy';
    // (a name with no slot noun stays goods, so the three are one stack)
    assert.equal(piecesOf(host, NAME).length, 1);
    await host.send('Rain.', reply('Wet.', [`~ item ${NAME} | wear: tear`]));
    const before = piecesOf(host, NAME)[0];
    const cond = host.sdk.query('gear.view', {}).rows[before.id].cond;
    assert.ok(cond < 100);
    const out = await edit(host, NAME, { kind: 'equipment', slot: 'accessory' });
    assert.equal(out.ok, true, out.message);
    const pieces = piecesOf(host, NAME);
    assert.equal(pieces.length, 3);
    for (const piece of pieces) {
        assert.deepEqual([piece.qty, piece.story, piece.note, piece.from], [1, true, 'from the barrow', before.from]);
        assert.equal(host.sdk.query('gear.view', {}).rows[piece.id].cond, cond);
    }
    await same(t, host, 'split');
});

test('rarity, bonus, a new count and other kinds are still refused, and nothing changes', async t => {
    const host = await story(t, [`+ item ${COAT}`, '+ item Trail Bread | kind: food']);
    const before = record(host);
    for (const payload of [{ kind: 'equipment', slot: 'body', rarity: 'common' }, { kind: 'equipment', slot: 'body', stats: { VIT: 1 } }, { kind: 'quest' }, { kind: 'material' }]) {
        assert.equal((await edit(host, COAT, payload)).message, E.kitStory, JSON.stringify(payload));
    }
    assert.equal((await edit(host, COAT, { kind: 'equipment', slot: 'body', qty: 2, group: true })).message, E.kindCount);
    assert.equal((await edit(host, 'Trail Bread', { kind: 'equipment', slot: 'body' })).message, E.kitStory);
    assert.equal(row(host, 'Trail Bread').kindEdit, undefined);
    assert.equal((await edit(host, COAT, { kind: 'equipment', slot: 'elbow' })).ok, false);
    assert.equal(record(host), before);
});

test('later story lines never flip the correction back, and swipe, rebuild and reload agree', async t => {
    const host = await story(t);
    assert.equal((await edit(host, COAT, { kind: 'equipment', slot: 'body' })).ok, true);
    assert.equal((await edit(host, SWORD, { kind: 'goods' })).ok, true);
    await host.send('More.', reply('Again.', [`+ item ${SWORD} | kind: weapon | equipped: weapon`, `+ item ${COAT} | kind: cloak`]));
    assert.deepEqual([defOf(host, SWORD).kind, defOf(host, COAT).slot], ['goods', 'body']);
    await same(t, host, 'later lines');
    const last = host.ctx.chat.length - 1;
    await host.swipe(reply('Coins.', ['+ coin 2']));
    await same(t, host, 'swiped');
    await host.st.swipeTo(last, 0);
    await same(t, host, 'swiped back');
});

for (const [label, change] of [
    ['a new count', mes => mes.replace('qty: 2', 'qty: 3')],
    ['a new rarity', mes => mes.replace('rarity: rare', 'rarity: epic')],
]) {
    test(`Re-read of the giving reply with ${label} leaves the correction off, lists it, and replays the same`, async t => {
        const host = await story(t, ['+ item Grave Token | qty: 2 | rarity: rare']);
        const out = await edit(host, 'Grave Token', { kind: 'equipment', slot: 'accessory' });
        assert.equal(out.ok, true, out.message);
        const at = host.ctx.chat.findIndex(message => message.mes.includes('Grave Token'));
        host.ctx.chat[at].mes = change(host.ctx.chat[at].mes);
        const read = await host.turn.reread(at);
        assert.equal(read.ok, true, read.message);
        assert.equal(defOf(host, 'Grave Token').kind, 'goods');
        const codes = host.store.problems().map(problem => problem.code);
        assert.ok(codes.length > 0, 'the edit left off is listed');
        await same(t, host, label, codes);
    });
}

test('Re-read of the giving reply as it was keeps the correction', async t => {
    const host = await story(t);
    assert.equal((await edit(host, COAT, { kind: 'equipment', slot: 'body' })).ok, true);
    const live = record(host);
    const read = await host.turn.reread(host.ctx.chat.findIndex(message => message.mes.includes(COAT)));
    assert.equal(read.ok, true, read.message);
    assert.equal(record(host), live);
    await same(t, host, 're-read');
});

test('a Re-read that adds a stack the saved ops never touch leaves the correction off: no counted stack of equipment', async t => {
    const host = await story(t, ['+ item Grave Token | note: from the barrow']);
    await host.send('Mid.', reply('Gear two.', ['+ coin 1']));
    assert.equal((await edit(host, 'Grave Token', { kind: 'equipment', slot: 'accessory' })).ok, true);
    await host.send('Later.', reply('Later reply.', ['+ coin 5']));
    const at = host.ctx.chat.findIndex(message => message.mes.includes('Gear two.'));
    host.ctx.chat[at].mes = host.ctx.chat[at].mes.replace('+ coin 1', '+ item Grave Token | qty: 2 | note: from the well');
    const read = await host.turn.reread(at);
    assert.equal(read.ok, true, read.message);
    assert.equal(defOf(host, 'Grave Token').kind, 'goods');
    assert.deepEqual(piecesOf(host, 'Grave Token').map(piece => piece.qty).sort(), [1, 2]);
    const problems = host.store.problems();
    assert.equal(problems.length, 1, JSON.stringify(problems));
    assert.ok(problems[0].message.includes(E.itemPiecesChanged), problems[0].message);
    await same(t, host, 'left off', problems.map(problem => problem.code));
});

test('the same with no slot sent (gear to goods): a piece the Re-read adds and wears leaves the correction off', async t => {
    const host = await story(t, [`+ item ${SWORD}`]);
    await host.send('Mid.', reply('Gear two.', ['+ coin 1']));
    assert.equal((await edit(host, SWORD, { kind: 'goods' })).ok, true);
    await host.send('Later.', reply('Later reply.', ['+ coin 5']));
    const at = host.ctx.chat.findIndex(message => message.mes.includes('Gear two.'));
    host.ctx.chat[at].mes = host.ctx.chat[at].mes.replace('+ coin 1', `+ item ${SWORD} | equipped: weapon`);
    const read = await host.turn.reread(at);
    assert.equal(read.ok, true, read.message);
    assert.equal(defOf(host, SWORD).kind, 'equipment');
    assert.equal(piecesOf(host, SWORD).filter(piece => piece.equipped === 'weapon').length, 1);
    const problems = host.store.problems();
    assert.equal(problems.length, 1, JSON.stringify(problems));
    assert.ok(problems[0].message.includes(E.itemPiecesChanged), problems[0].message);
    await same(t, host, 'left off', problems.map(problem => problem.code));
});

test('a rewind past a split correction gives the one counted stack back; a middle delete of the wear it copied leaves the correction off', async t => {
    const NAME = 'Barrow Trophy';
    const host = await story(t, [`+ item ${NAME} | qty: 3`]);
    await host.send('Rain.', reply('Wet.', [`~ item ${NAME} | wear: tear`]));
    await host.send('On.', reply('The road on.', ['+ coin 1']));
    const conds = () => piecesOf(host, NAME).map(piece => host.sdk.query('gear.view', {}).rows[piece.id].cond);
    const before = record(host);
    assert.equal((await edit(host, NAME, { kind: 'equipment', slot: 'accessory' })).ok, true);
    const entry = host.sdk.receipts().find(each => each.receipt.type === 'inventory.edit');
    await host.sdk.rewind({ index: entry.index, beforeRev: entry.receipt.rev });
    assert.equal(record(host), before);
    await same(t, host, 'rewound');
    assert.equal((await edit(host, NAME, { kind: 'equipment', slot: 'accessory' })).ok, true);
    await host.send('Later.', reply('Later reply.', ['+ coin 5']));
    await host.st.deleteMessage(host.ctx.chat.findIndex(message => message.mes.includes('Wet.')));
    assert.deepEqual([defOf(host, NAME).kind, piecesOf(host, NAME).map(piece => piece.qty), conds()], ['goods', [3], [100]]);
    const problems = host.store.problems();
    assert.ok(problems.some(problem => problem.message.includes(E.itemPiecesChanged)), JSON.stringify(problems));
    await same(t, host, 'wear deleted', problems.map(problem => problem.code));
});
