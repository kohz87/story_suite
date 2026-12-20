import test from 'node:test';
import assert from 'node:assert/strict';
import { readySuite, people, OREN, RITE, VEIL } from './helpers/ready-suite.js';
import { applyCastEntry, normalizeCast } from '../../modules/people/dossier/cast-dossier.js';
import { normalizeSecrets } from '../../modules/people/meters/npc-meters.js';
import { createNpcRecord, normalizeNpcRecord } from '../../modules/people/core/core.js';

// The Director asking in a whole small story with made-up secrets: every way a reader can go back or write again gives the state that writing it once gives.
const reveal = (name, id, quote = 'The story goes on') => `~ reveal ${name} | opened: ${id} | quote: "${quote}"`;
const held = name => `~ held ${name} | why: danger`;
const TRUST = '~ npc Oren | trust: +1';
const live = s => JSON.stringify(s.host.head().domains);
const same = (s, why) => { const was = live(s); s.host.store.rebuild(); assert.equal(live(s), was, why); };
const bare = s => JSON.stringify(s.ready()).replace(/rd_\w+/g, 'rd').replace(/sw_\w+/g, 'sw');
const newest = s => s.host.ctx.chat.length - 1;

test('a fresh story: nobody is asked before the seventh reply they are in', async () => {
    const s = await readySuite({ records: people({ oren: { seenCount: 5 }, temiwa: { present: false } }) });
    await s.say([]);
    assert.deepEqual([s.now().why, s.out().length], ['none', 0]);
    assert.doesNotMatch(s.tail(), /\[Director\]/);
    const ready = await readySuite({ records: people({ oren: { seenCount: 6 }, temiwa: { present: false } }) });
    await ready.say([]);
    assert.deepEqual(ready.out(), [['oren', 1, null]]);
});

test('swipe, edit, Re-read on and off, Continue, middle deletes, a rewind: all equal live', async () => {
    const s = await readySuite();
    await s.say([TRUST]);
    await s.say([held('Sister Temiwa')]);
    await s.say([TRUST]);
    assert.deepEqual(s.out(), [['oren', 1, 'missed'], ['temiwa', 2, 'held:danger'], ['temiwa', 3, 'missed']], 'the held one is asked again first');
    same(s, 'three replies');

    await s.swipe([reveal('Sister Temiwa', VEIL, 'Another way')]);
    assert.deepEqual(s.out().at(-1), ['temiwa', 3, 'told']);
    same(s, 'swipe');

    const at = newest(s);
    const before = bare(s);
    assert.equal((await s.host.turn.reread(at)).ok, true);
    assert.equal(bare(s), before, 'Re-read while on');
    s.set('ready.on', false);
    assert.equal((await s.host.turn.reread(at)).ok, true);
    assert.equal(bare(s), before, 'Re-read while off');
    s.set('ready.on', true);
    same(s, 'Re-reads');

    await s.say([]);
    assert.equal(s.now().why, 'wait');
    await s.cont(' A door bangs.');
    assert.doesNotMatch(s.tail(), /\[Director\]/);
    same(s, 'Continue');

    await s.host.st.deleteMessage(4);   // the second asked reply, in the middle (0 greeting, 2 the first)
    assert.deepEqual(s.out(), [['oren', 1, 'missed'], ['temiwa', 3, 'told']]);
    same(s, 'middle delete');
    await s.host.st.deleteMessage(2);   // the first asked reply: the rows after it stand
    assert.deepEqual(s.out(), [['temiwa', 3, 'told']]);
    same(s, 'first asked reply deleted');

    while (newest(s) > 3) await s.host.st.deleteMessage(newest(s));
    same(s, 'rewind');
    assert.deepEqual(s.out(), []);
    await s.say([]);
    assert.equal(s.rows().length, 1, 'and it goes on from there');
});

test('a story of replies without any change line: each secret rests after three, so the asking stops by itself', async () => {
    const s = await readySuite();
    for (let i = 0; i < 9; i += 1) await s.say([]);
    assert.equal(s.out().length, 6, 'three for each of the two people');
    assert.deepEqual([s.now().row, s.now().why], [null, 'none']);
    same(s, 'nine empty replies');
});

test('a swipe back to the first telling, and an edit that takes the line out', async () => {
    const s = await readySuite();
    await s.say([reveal('Oren', RITE)]);
    await s.swipe([TRUST]);
    assert.deepEqual([s.out()[0][2], s.told()], ['missed', []]);
    await s.host.st.swipeTo(newest(s), 0);
    assert.deepEqual([s.out()[0][2], s.told()], ['told', [RITE]]);
    same(s, 'swiped back');
    const at = newest(s);
    await s.host.st.editMessage(at, `The story goes on.\n\n<Changes>\n${TRUST}\n</Changes>`);
    assert.deepEqual([s.out()[0][2], s.told()], ['missed', []], 'edited');
    same(s, 'edit');
});

test('the same story written twice asks the same; switched off it stops and stores no more; on again it goes on', async () => {
    const write = async () => { const s = await readySuite(); for (const lines of [[TRUST], [held('Sister Temiwa')], [reveal('Sister Temiwa', VEIL)], [], [], [], []]) await s.say(lines); return s; };
    const [s, again] = [await write(), await write()];
    assert.equal(bare(s), bare(again));
    assert.deepEqual(s.out(), [['oren', 1, 'missed'], ['temiwa', 2, 'held:danger'], ['temiwa', 3, 'told'], ['oren', 7, null]], 'three replies apart');
    s.set('ready.on', false);
    const kept = JSON.stringify(s.ready());
    await s.say([]);
    assert.equal(JSON.stringify(s.ready()), kept);
    assert.doesNotMatch(s.tail(), /\[Director\]/);
    assert.match(s.tail(), /Oren \(may come out, rite\)/);
    s.set('ready.on', true);
    await s.say([]);
    assert.deepEqual([s.now().turn, s.out().at(-1)], [8, ['oren', 8, null]]);
    same(s, 'off and on');
});

test('a branch and a reload carry what was asked and told, and ask the same next', async () => {
    const s = await readySuite();
    for (const lines of [[TRUST], [reveal('Sister Temiwa', VEIL)], [], []]) await s.say(lines);
    const { ctx, st } = s.host;
    const was = live(s);
    await st.loadChat(structuredClone(ctx.chat), ctx.chatId);
    assert.equal(live(s), was, 'reload');
    await ctx.branchChat(4);
    assert.deepEqual(s.out(), [['oren', 1, 'missed'], ['temiwa', 2, 'told']]);
    same(s, 'branch');
    await s.say([]);
    assert.deepEqual([s.now().turn, s.now().why], [3, 'wait']);
    same(s, 'the branch goes on');
});

test('someone made from a pack\'s own cast entry, on the Director\'s clock: one telling a story day, none in a reply after a long jump', async () => {
    const entry = { id: 'oren', name: 'Oren', secrets: [...OREN.slice(0, 1), { packId: 'paid', gate: 'meter trust >= 11', text: OREN[1].text }].map(({ packId, gate, text }) => ({ id: packId, gate, text })) };
    const [made] = normalizeCast([{ key: 'made-up:oren', pack: 'made-up', id: 'oren', name: 'Oren', met: { on: '', where: '' }, entry }]).map(person => normalizeNpcRecord(applyCastEntry(createNpcRecord(person.name, []), person, { gated: true })));
    const oren = { ...made, id: 'npc_oren', present: true, seenCount: 9, aliases: [] };
    assert.deepEqual(oren.secrets.map(note => [note.packId, note.from]), [['rite', 'pack'], ['paid', 'pack']]);
    const s = await readySuite({ records: { npc_oren: oren }, trust: { Oren: 12 } });
    const [first, second] = normalizeSecrets(oren.secrets).map(note => note.id);
    await s.say(['~ time June 3, 1200, 08:00 am']);
    await s.say([reveal('Oren', first)]);
    assert.deepEqual(s.out().at(-1), ['oren', 2, 'told']);
    const why = [];
    for (let i = 0; i < 4; i += 1) { await s.say([]); why.push(s.now().why ?? 'asked'); }
    assert.deepEqual(why, ['wait', 'wait', 'wait', 'wait'], 'the fourth only for the day');
    await s.say(['! time tomorrow 9:00 am']);
    await s.say([]);
    assert.equal(s.now().why, 'jump');
    await s.say([]);
    assert.deepEqual([s.now().why, s.rows().at(-1).note], [undefined, second], 'the next day, the next secret');
    assert.match(s.tail(), /\[Director\] In this reply, Oren lets one true thing slip: The steward paid him for it in silver\. It is meant/);
    same(s, 'on the clock');
});
