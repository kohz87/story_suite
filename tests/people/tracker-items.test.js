// The tracking model keeps items and mounts too (host setting `trackerItems`; owner, 30 Dec), on the real host with made-up things: who is taught what, what it is
// shown, what lands and what never does (coins), a failed call, a late answer, and replay == live also after the switch is turned off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { assistSections } from '../../core/capture.js';
import { staticParts } from '../../core/prompt-parts/static.js';
import { thingsPrompt } from '../../modules/assist/tracker-parts/things.js';
import { bindTracker } from '../../core/tracker/switch.js';
import { ersveilLines } from './helpers/ersveil-lines.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';

const until = async (check, why) => { for (let i = 0; i < 200; i += 1) { if (check()) return; await new Promise(resolve => setTimeout(resolve, 10)); } assert.fail(why); };
const block = lines => `<Changes>\n${lines.join('\n')}\n</Changes>`;
const START = ['~ place Bluewatch Village', '+ present Torka', '+ coin 100', '+ item Rope | qty: 2', '+ item Oat cakes | qty: 6 | kind: supply', '+ item Deep Sack | kind: bag', '+ mount Ash handcart | kind: cart | where: with the party'];

async function rig(t, answer, core = {}) {
    t.mock.method(console, 'warn', () => {});
    const calls = [];
    const s = await ersveilLines({ core: { trackerOn: true, trackerItems: true, ...core }, callModel: async (...args) => { calls.push(JSON.stringify(args)); return answer(calls.length); } });
    bindTracker({ people: () => ({ rules: 'RULES', context: 'CONTEXT', dossiers: 'DOSSIERS' }) });
    t.after(() => { bindTracker({ people: null }); s.close(); });
    return { s, calls };
}
const stored = (s, at) => assistSections(s.host.ctx.chat[at].mes).now;
const taught = s => staticParts(s.host.registry).map(part => part.text).join('\n');
const inv = s => s.host.head().domains.inventory;
const picture = s => JSON.stringify([inv(s), s.host.head().domains.scene.mounts]);
const have = (s, name) => { const { defs, stacks } = inv(s); return Object.values(stacks).filter(stack => defs[stack.def].name === name).map(stack => [stack.qty, stack.in ? defs[stacks[stack.in].def].name : stack.on ?? stack.place ?? 'carried']).sort(); };

test('the narrator is told to write no item or mount line and keeps its coins; without the switch, or without the first one, nothing changes', async t => {
    const { s } = await rig(t, () => block([]));
    const text = taught(s);
    for (const gone of [/\+ item Name/, /\+ mount Name/]) assert.doesNotMatch(text, gone);
    assert.match(text, /\+ coin 30/);
    assert.match(text, /Items and mounts are recorded for you after each reply: write no item or mount lines\./);
    for (const core of [{ trackerItems: false }, { trackerOn: false }]) {
        const { s: other } = await rig(t, () => block([]), core);
        assert.match(taught(other), /\+ item Name[\s\S]*\+ mount Name/);
        assert.doesNotMatch(taught(other), /are recorded for you/);
    }
});

test('it is shown what everyone has and the coin lines; its items and mounts land, coins never; one thing may have two lines; replay == live, with the switch off too', async t => {
    const { s, calls } = await rig(t, n => (n === 1 ? block([]) : block(['~ npc Torka | goal: reach the mill', '+ item Salt block | qty: 2 | weight: 2', '- item Oat cakes | qty: 2', '- item Rope | qty: 1 | left at: Bluewatch Village', '- item Rope | qty: 1 | to: Deep Sack', '~ mount Ash handcart | condition: a cracked wheel', '+ coin 50', '- coin 5'])));
    await s.say('The yard.', START);
    await until(() => calls.length === 1, 'asked');
    const had = inv(s).wallets.party.coin;
    const at = await s.say('They buy two salt blocks and eat.', ['- coin 8 | to: chandler']);
    await until(() => stored(s, at).length, 'stored');
    assert.match(calls[1], /\+ item Name/, 'it has the item lines');
    assert.match(calls[1], /Already recorded:[^"]*- coin 8 \| to: chandler/);
    assert.match(calls[1], /Mounts and carts: Ash handcart \(cart; with the party\)\.[\s\S]*Oat cakes x6 \(supply[\s\S]*Rope x2/);
    assert.equal(stored(s, at).some(line => /coin/.test(line)), false);
    assert.deepEqual([have(s, 'Salt block'), have(s, 'Oat cakes'), have(s, 'Rope')], [[[2, 'carried']], [[4, 'carried']], [[1, 'Bluewatch Village'], [1, 'Deep Sack']]]);
    assert.equal(inv(s).wallets.party.coin, had - 8, 'the narrator\'s coin line alone');
    assert.match(JSON.stringify(s.host.head().domains.scene.mounts), /a cracked wheel/);
    const live = picture(s);
    s.host.store.rebuild();
    assert.equal(picture(s), live, 'rebuild');
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(picture(s), live, 'Re-read');
    assert.equal(calls.length, 2, 'and asks nothing again');
    bindTracker({ items: () => false });
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(picture(s), live, 'Re-read with the switch off');
});

test('a failed call is told on the reply with the items named, the coins stay, and a Re-read asks again', async t => {
    const { s, calls } = await rig(t, n => { if (n === 2) throw new Error('no connection'); return block(n === 1 ? [] : ['+ item Salt block | qty: 1']); });
    await s.say('The yard.', START);
    await until(() => calls.length === 1, 'asked');
    const had = inv(s).wallets.party.coin;
    const at = await s.say('They buy a salt block.', ['- coin 4 | to: chandler']);
    const told = () => s.host.turn.problems().filter(problem => /Items, mounts, people notes, chatter, choices and map places/.test(problem.message));
    await until(() => told().length, 'told');
    assert.match(told()[0].message, /Re-read this reply to ask again/);
    assert.equal(inv(s).wallets.party.coin, had - 4);
    await s.host.sdk.reread(at);
    await until(() => stored(s, at).length, 'asked again');
    assert.deepEqual([have(s, 'Salt block'), inv(s).wallets.party.coin], [[[1, 'carried']], had - 4]);
});

test('an item line the narrator writes all the same is used once, not twice', async t => {
    const { s, calls } = await rig(t, () => block(['+ item Salt block | qty: 1']));
    const at = await s.say('They buy a salt block.', [...START, '+ item Salt block | qty: 1']);
    await until(() => calls.length === 1, 'asked');
    await new Promise(resolve => setTimeout(resolve, 60));
    assert.deepEqual(have(s, 'Salt block'), [[1, 'carried']]);
    assert.deepEqual(stored(s, at), []);
});

test('a reply that packs at home and ends in another town is shown what lay at home, and taking it leaves no double; replay == live', async t => {
    const { s, calls } = await rig(t, n => block(n === 3 ? ['+ item Rope | qty: 1 | from: Bluewatch Village | on: Ash handcart', '- item Oat cakes | qty: 1'] : []));
    await s.say('The yard.', START);
    await until(() => calls.length === 1, 'asked');
    await s.say('They unpack.', ['- item Rope | qty: 2 | left at: Bluewatch Village']);
    await until(() => calls.length === 2, 'asked again');
    assert.doesNotMatch(calls[1], /set out from/);
    const at = await s.say('They pack a rope and ride to Auvoth.', ['~ place Auvoth / East Gate']);
    await until(() => stored(s, at).length, 'stored');
    assert.match(calls[2], /The reply set out from Bluewatch Village:/);
    assert.match(calls[2], /Rope x2 \(left at Bluewatch Village/);
    assert.match(calls[2], /50 lb sack is 5/);
    assert.deepEqual(have(s, 'Rope').map(row => row[0]), [1, 1]);
    assert.equal(have(s, 'Rope').filter(row => row[1] === 'Bluewatch Village').length, 1);
    const live = picture(s);
    s.host.store.rebuild();
    assert.equal(picture(s), live, 'rebuild');
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(picture(s), live, 'Re-read');
});

test('what lies on a cart left standing in this town is shown and can be sold off it; one in another town is not; replay == live', async t => {
    const { s, calls } = await rig(t, n => block(n === 2 ? ['- item Oat cakes | qty: 6 | from: Ash handcart'] : []));
    await s.say('The yard.', [...START, '~ item Oat cakes | on: Ash handcart', '~ mount Ash handcart | where: Bluewatch Village']);
    await until(() => calls.length === 1, 'asked');
    const at = await s.say('They sell the oat cakes.', []);
    await until(() => stored(s, at).length, 'stored');
    assert.match(calls[1], /Oat cakes x6 \(on Ash handcart/);
    assert.deepEqual(have(s, 'Oat cakes'), []);
    const live = picture(s);
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(picture(s), live, 'Re-read');
    await s.say('The gate.', ['+ item Tin cup | qty: 1', '~ item Tin cup | on: Ash handcart']);
    await until(() => calls.length === 3, 'asked');
    await s.say('They ride to Auvoth.', ['~ place Auvoth / East Gate']);
    await s.say('They rest there.', []);
    await until(() => calls.length === 5, 'asked');
    assert.doesNotMatch(calls[4], /Tin cup x1/);
});

test('a thing the reply remade gets its new name and description from the tracking model, and stays one thing; an older reply keeps the first description; replay == live', async t => {
    const { s, calls } = await rig(t, n => block(n === 2 ? ['~ item Yew bow | name: Steel-cored bow | desc: A yew bow rebuilt around a steel core.'] : []));
    await s.say('The yard.', [...START, '+ item Yew bow | qty: 1 | desc: A plain yew bow.']);
    await until(() => calls.length === 1, 'asked');
    const at = await s.say('The bow is rebuilt around steel.', []);
    await until(() => stored(s, at).length, 'stored');
    assert.match(calls[1], /When the reply remakes a listed thing/);
    const bows = () => Object.values(inv(s).defs).filter(def => /bow/.test(def.name)).map(def => [def.name, def.desc]);
    assert.deepEqual(bows(), [['Steel-cored bow', 'A yew bow rebuilt around a steel core.']]);
    assert.deepEqual(have(s, 'Steel-cored bow'), [[1, 'carried']]);
    const live = picture(s);
    s.host.store.rebuild();
    assert.equal(picture(s), live, 'rebuild');
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(picture(s), live, 'Re-read');
    const { s: old, calls: asked } = await rig(t, () => block([]));
    unmarked(old.host, 'descNew');
    await old.say('The yard.', [...START, '+ item Yew bow | qty: 1 | desc: A plain yew bow.']);
    await old.say('Rebuilt.', ['~ item Yew bow | desc: A yew bow rebuilt around a steel core.']);
    await until(() => asked.length === 2, 'asked');
    assert.equal(Object.values(inv(old).defs).find(def => def.name === 'Yew bow').desc, 'A plain yew bow.');
});

test('a full Bag is shown whole: a long list shortens its notes before it leaves a thing out', () => {
    const rows = count => Array.from({ length: count }, (_, i) => ({ name: `Thing ${i}`, qty: 1, at: 'place', where: 'Auvoth / Ash-Flue Yard', owner: '', kind: '', note: 'n'.repeat(140) }));
    const list = count => thingsPrompt({ here: 'Auvoth', bags: [], rows: rows(count) }).split('Things:\n')[1];
    assert.equal(list(100).split('\n').length, 100);
    assert.match(list(100), /Thing 99 x1 \(left at Auvoth \/ Ash-Flue Yard; n{140}\)$/);
    assert.match(list(150), /Thing 149 x1 \(left at Auvoth \/ Ash-Flue Yard; n{60}\)$/);
    assert.match(list(300), /Thing 299 x1 \(left at Auvoth \/ Ash-Flue Yard\)$/);
    assert.match(list(900), /more, not shown\)$/);
    assert.ok(list(900).length < 20100);
});
