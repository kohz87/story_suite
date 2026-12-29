// How the reader's character starts, on the real host: the greeting's line gives their look, age, lasting note and purse once, before the first reply; what the
// reader set first stays; the note is the reader's alone; and swipes, deletes, Re-read, rebuild and reload keep it all.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createCoreModule } from '../../../../modules/scene/domains/index.js';
import { validateScene } from '../../../../modules/scene/index.js';
import { createModule } from '../../../../modules/director/module.js';
import { createHost } from '../../../../testkit/index.js';
import { selectNow } from '../../../../ui/select/now.js';
import { PROSE, codes, greetingOf, lined, pack, receipts, reply, say, snapshot, sound, startHost } from './start.helpers.js';

const OWN = 'age: 35 | body: an old scar | always: does not age | outfit: filthy rags | money: 7';
const LINE = `<!-- ~ start 599-10-01 07:00 | place: Hulkrow | ${OWN} -->`;
const GAME = { id: 'rules', version: '1.0.0', name: 'Rules', format: 4, kind: 'game', requires: { suite: '^0.1' }, content: { start: { money: 40, items: [{ name: 'Rope', qty: 1 }] } } };
const RICHER = { ...GAME, version: '1.0.1', content: { start: { money: 90 } } };
const YOU = ['scene.startYou', 'inventory.startPurse'];
const you = h => h.head().domains.scene.you;
const purse = h => h.sdk.query('inventory.wallet').coin;
const told = h => /^(?:\{\{user\}\}|You|User): .*$/m.exec(h.st.requests.at(-1).chat.map(message => message.content).join('\n'))?.[0];
const look = body => ({ rank: '', wearing: '', condition: '', body, always: 'does not age', outfit: 'filthy rags', born: [{ year: 564, month: 10, day: 1, said: 1 }] });

async function open(greetings = [lined(LINE)]) {
    const h = await startHost({ greetings: null });
    assert.equal((await h.packs.packs.install(JSON.stringify(GAME), { origin: 'game.json' })).ok, true);
    await h.st.loadChat([greetingOf(...greetings)]);
    return h;
}

test('the first reply starts with the line\'s look, age and purse; nothing is stored before it, and the game\'s items stay', async () => {
    const h = await open();
    assert.equal(purse(h), 40);
    assert.equal(you(h), undefined);
    await say(h);
    assert.deepEqual(codes(h), []);
    assert.deepEqual(you(h), look('an old scar'));
    assert.equal(purse(h), 7);
    assert.equal(told(h), 'You: age 35; body an old scar; always does not age; wears filthy rags');
    assert.deepEqual(Object.values(h.head().domains.inventory.stacks).map(stack => h.head().domains.inventory.defs[stack.def].name), ['Rope']);
    const order = h.sdk.receipts().map(entry => entry.receipt.type);
    assert.ok(order.indexOf('director.seed') < order.indexOf('scene.startYou'), 'after the clock');
    assert.deepEqual(YOU.map(type => receipts(h, type).map(entry => entry.index)), [[0], [0]]);
    assert.equal(selectNow({ 'scene.you': h.sdk.query('scene.you') }).you.look, 'filthy rags', 'Home\'s Wearing');
    await sound(h, 'first reply');
    h.done();
});

test('swipe, regenerate, Re-read, deletes, rebuild and reload keep the start, given once', async () => {
    const h = await open([lined(LINE), PROSE]);
    await say(h, ['+ coin 5']);
    const kept = label => {
        assert.deepEqual(you(h), look('an old scar'), label);
        for (const type of YOU) assert.equal(receipts(h, type).length, 1, label);
    };
    await h.swipe(reply('Again.', ['+ coin 3']));
    kept('swipe');
    assert.equal(purse(h), 10);
    assert.equal((await h.sdk.reread(2)).ok, true);
    assert.equal(purse(h), 10, 'Re-read');
    await h.sdk.reread(0);
    kept('Re-read of the greeting');
    await say(h, ['~ you body: a burnt hand', '- coin 4']);
    assert.deepEqual([you(h).body, you(h).always, purse(h)], ['a burnt hand', 'does not age', 6]);
    await sound(h, 'before the delete');
    const before = snapshot(h);
    await h.st.loadChat(structuredClone(h.ctx.chat));
    assert.equal(snapshot(h), before, 'reload');
    await h.st.deleteMessage(2);
    await h.st.deleteMessage(1);
    assert.deepEqual([you(h).body, you(h).always, purse(h)], ['a burnt hand', 'does not age', 3], 'the first reply deleted: its 3 coins go');
    await h.st.deleteMessage(2);
    await h.st.deleteMessage(1);
    kept('back to the greeting');
    assert.equal(purse(h), 7);
    await h.st.swipeTo(0, 1);
    assert.deepEqual([you(h), purse(h)], [undefined, 40], 'another greeting starts as the game says');
    await h.st.swipeTo(0, 0);
    kept('swiped back');
    await sound(h, 'after the deletes');
    h.done();
});

test('what the reader set before the first message stays, also a part set and cleared; the rest comes from the line', async () => {
    const h = await open();
    for (const payload of [{ body: 'tall' }, { always: 'x' }, { always: '' }]) assert.equal((await h.sdk.command('scene.you', payload)).ok, true);
    await say(h);
    assert.deepEqual([you(h).body, you(h).always, you(h).outfit, you(h).born.length], ['tall', '', 'filthy rags', 1]);
    await sound(h, 'own parts');
    h.done();
    const worn = await open();
    await worn.sdk.command('scene.you', { wearing: 'a fine coat' });
    await say(worn);
    assert.deepEqual([you(worn).wearing, you(worn).outfit], ['a fine coat', undefined], 'their own clothes, and no rags over them');
    worn.done();
});

test('a purse the reader changed stays, also one set to the amount it had, and one set in the Bag', async () => {
    for (const [type, payload, amount] of [['wallet.set', { amount: 12 }, 12], ['wallet.set', { amount: 40 }, 40], ['inventory.bagEdit', { purse: { amount: 40 } }, 40]]) {
        const h = await open();
        const out = await h.sdk.command(type, payload);
        assert.equal(out.ok, true, out.message);
        await say(h);
        assert.equal(purse(h), amount, type);
        assert.equal(you(h).outfit, 'filthy rags');
        assert.deepEqual(h.turn.problems().filter(item => ['REFUSED', 'CLAIMED', 'FAILED'].includes(item.code)), []);
        await sound(h, type);
        h.done();
    }
});

test('with a field it cannot read, nothing of the line is used, and one Problem says why', async () => {
    const h = await open([lined(LINE.replace('age: 35', 'age: old'))]);
    await say(h);
    assert.deepEqual([you(h), purse(h), codes(h)], [undefined, 40, ['START_UNREADABLE']]);
    h.done();
});

test('the lasting note is the reader\'s: the story cannot write, change or clear it, and scene.you can', async () => {
    const h = await open();
    await say(h);
    for (const [line, body] of [['~ you always: ages fast', 'an old scar'], ['~ you always:', 'an old scar'], ['~ you body: a new scar | always: ages fast', 'a new scar']]) {
        await say(h, [line]);
        assert.deepEqual([you(h).always, you(h).body], ['does not age', body], line);
        assert.ok(h.turn.problems().some(item => /yours to set, not the story's/.test(item.message)), `${line}: ${JSON.stringify(h.turn.problems())}`);
    }
    await say(h, ['~ place Bluewatch']);
    assert.equal(you(h).always, 'does not age', 'a move keeps it');
    for (const cause of ['story', 'system']) assert.equal((await h.bus.command('scene.you', { always: 'x' }, { cause })).ok, false, cause);
    assert.equal((await h.sdk.command('scene.you', { always: 'ages again' })).ok, true);
    assert.equal(h.sdk.query('scene.you').always, 'ages again');
    assert.equal((await h.sdk.command('scene.you', { always: '' })).ok, true);
    assert.equal(Object.hasOwn(h.sdk.query('scene.you'), 'always'), false);
    await say(h);
    assert.doesNotMatch(told(h), /always/);
    await sound(h, 'the note');
    h.done();
});

test('both commands are the chatStart step\'s alone', async () => {
    const h = await open([PROSE]);
    for (const [type, payload] of [[YOU[0], { body: 'x' }], [YOU[1], { amount: 1 }]]) {
        for (const out of [await h.sdk.command(type, payload), await h.bus.command(type, payload, { cause: 'system' }), await h.bus.command(type, payload, { cause: 'story', chatStart: true })]) assert.deepEqual([out.ok, out.code], [false, 'REFUSED'], type);
    }
    h.done();
});

test('with Story Director off the look and the purse still apply, once, and no age is kept', async () => {
    const h = await createHost({});
    for (const text of [pack(), JSON.stringify(GAME)]) assert.equal((await h.packs.packs.install(text, { origin: 'pack.json' })).ok, true);
    await h.st.loadChat([greetingOf(lined(LINE))]);
    await h.send('Go on.', reply('Hm.'));
    await h.sdk.command('wallet.set', { amount: 3 });
    await h.swipe(reply('Again.'));
    assert.deepEqual([you(h).outfit, you(h).born, h.sdk.query('inventory.wallet').coin], ['filthy rags', undefined, 7]);
    for (const type of YOU) assert.equal(receipts(h, type).length, 1, type);
    assert.deepEqual(h.turn.problems().filter(item => ['REFUSED', 'CLAIMED'].includes(item.code)), []);
    h.close();
});

test('the scene\'s check knows the note and its length', () => {
    const scene = always => ({ place: { name: '', kind: '', region: '' }, present: [], you: { always } });
    assert.deepEqual(validateScene(scene('does not age')), []);
    assert.match(validateScene(scene('x'.repeat(121)))[0], /always is longer than 120/);
});

test('a purchase the reader made first counts as their change; another edit of theirs, or a new starting money in the game, does not', async () => {
    const shop = { id: 'shop', version: '1.0.0', commands: { 'shop.buy': ctx => { ctx.call('wallet.pay', { amount: 5 }); return { summary: 'Bought.' }; } } };
    const start = async () => {
        const h = await createHost({ modules: [createModule(), shop] });
        for (const text of [pack(), JSON.stringify(GAME)]) assert.equal((await h.packs.packs.install(text, { origin: 'pack.json' })).ok, true);
        await h.st.loadChat([greetingOf(lined(LINE))]);
        return h;
    };
    const bought = await start();
    assert.equal((await bought.sdk.command('shop.buy', {})).ok, true);
    await say(bought);
    assert.equal(purse(bought), 35);
    bought.close();
    const other = await start();
    assert.equal((await other.sdk.command('scene.you', { body: 'tall' })).ok, true);
    await say(other);
    assert.equal(purse(other), 7);
    other.close();
    const raised = await start();
    assert.equal((await raised.packs.packs.install(JSON.stringify(RICHER), { origin: 'game.json' })).ok, true);
    assert.equal((await raised.sdk.command('scene.you', { body: 'tall' })).ok, true);
    await say(raised);
    assert.equal(purse(raised), 7, 'both at once');
    raised.close();
});

test('the purse is stored as set, not as money moved, so a replay gives the greeting\'s amount whatever it starts from', async () => {
    const h = await open();
    await say(h, ['+ coin 5']);
    const writes = h.store.opsAt(0).filter(op => op.path === '/domains/inventory/wallets/party/coin');
    assert.deepEqual(writes, [{ op: 'replace', path: '/domains/inventory/wallets/party/coin', value: 7 }], 'no `was`');
    assert.equal(purse(h), 12);
    h.done();
});

test('the note and the body take nothing from the room for what you carry, and stay when the optional lines go', () => {
    const module = createCoreModule();
    const tail = you => {
        const state = { domains: { scene: { place: { name: '', kind: '', region: '' }, present: [], you }, inventory: { defs: {}, stacks: {}, wallets: {}, aliases: {} } } };
        for (let i = 0; i < 120; i += 1) {
            state.domains.inventory.defs[`story/t-${i}`] = { id: `story/t-${i}`, name: `Trinket ${i}`, kind: 'misc', tags: [] };
            state.domains.inventory.stacks[`it_${i}`] = { id: `it_${i}`, def: `story/t-${i}`, qty: 1, owner: 'party', equipped: null, note: '' };
        }
        return module.context.tail({ state, feature: () => true, query: () => null, chat: { readers: 5 } });
    };
    const carried = out => out.lines.filter(line => line.startsWith('Carried'));
    const plain = tail({ condition: 'tired' }), full = tail({ condition: 'tired', body: 'b'.repeat(300), always: 'n'.repeat(120) });
    assert.ok(plain.optional.length > 0 && carried(plain).length > 0);
    assert.deepEqual(carried(full), carried(plain));
    assert.ok(full.lines.includes(`{{user}}: body ${'b'.repeat(300)}; always ${'n'.repeat(120)}; condition tired (as last written: when it no longer fits, write ~ you condition: … anew)`));
});
