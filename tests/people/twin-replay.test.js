// The twins' birthday against a real store (Story Block, the real Story Director, the Ersveil pair): through change lines and through NPC State's own
// write for a reply, a delete, swipe, Re-read, Continue and rebuild hold what the live reply stored; a reply without the mark stores what it did.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ersveilLines } from './helpers/ersveil-lines.js';
import { readRecord } from '../../core/persist.js';
import { mergeScanResult, normalizeNpcRecord } from '../../modules/people/core/core.js';
import { setStoryClockSource } from '../../modules/people/calendar/calendar.js';
import { createPeopleSync } from '../../modules/people/adapter/people-sync.js';
import { hashJson } from '../../modules/people/adapter/hash.js';
import { peopleState, peopleView } from '../../modules/people/view.js';
import { replyMarks, shareTwinsInView, TWIN_MARK } from '../../modules/people/twins/reply.js';

const quiet = t => t.mock.method(console, 'warn', () => {});
const stored = s => JSON.stringify(s.host.head().domains.people);
const same = (s, why) => { const live = stored(s); s.host.store.rebuild(); assert.equal(stored(s), live, why); };
const day = (s, name) => { const date = s.person(name)?.birthDate; return date ? `${date.year ?? '?'}-${date.month}-${date.day}` : ''; };
const clockOf = s => ({ minutes: s.host.sdk.query('director.time').minutes, calendar: s.host.sdk.query('director.calendar') });
const steps = (s, at) => s.host.store.receipts().filter(entry => entry.index === at).map(entry => entry.receipt.type).filter(type => type === 'npc.twins');
const LIA = ['+ present Lia', '+ npc Lia | clerk | a braid', '~ npc Lia | age: 19'];
const MARA = ['+ present Mara', "+ npc Mara | Lia's twin sister | a braid"];

async function begun() {
    const s = await ersveilLines();
    await s.say('Rain at Bluewatch Village.', ['~ place Bluewatch Village']);
    return s;
}
// `task` with the store refusing rule marks: its replies are older ones.
async function unmarked(s, task) {
    const { setRuleMarks } = s.host.store;
    s.host.store.setRuleMarks = () => { throw new Error('an older reply'); };
    try { return await task(); } finally { s.host.store.setRuleMarks = setRuleMarks; }
}

test('a twin introduced replies after the other takes their birthday; rebuild, Re-read and Continue hold it, and a swipe takes it back', async t => {
    quiet(t);
    const s = await begun();
    try {
        await s.say('Lia waits.', LIA);
        const own = day(s, 'Lia');
        await s.say('On.', []);
        await s.say('On again.', []);
        const at = await s.say('Mara comes.', MARA);
        assert.ok(readRecord(s.host.ctx.chat[at]).rules.includes(TWIN_MARK));
        assert.deepEqual([day(s, 'Mara'), day(s, 'Lia'), s.person('Lia').age], [own, own, '19']);
        assert.equal(steps(s, at).length, 1);
        same(s, 'rebuild == live');
        assert.equal((await s.host.sdk.reread(at)).ok, true);
        assert.deepEqual([day(s, 'Mara'), day(s, 'Lia'), steps(s, at).length], [own, own, 1], 'Re-read');
        same(s, 'rebuild after the Re-read');
        await s.host.cont(' Mara sits.');
        await s.adapter.ticked();
        assert.deepEqual([day(s, 'Mara'), day(s, 'Lia')], [own, own], 'Continue');
        same(s, 'rebuild after Continue');
        await s.swipe('A stranger comes.', ['+ present Mara', '+ npc Mara | clerk | a braid']);
        assert.deepEqual([day(s, 'Mara'), day(s, 'Lia')], ['', own], 'the other swipe says nothing of twins: her record is as any stub\'s');
        same(s, 'rebuild after the swipe');
        await s.host.st.swipeTo(s.host.ctx.chat.length - 1, 0);
        await s.adapter.ticked();
        assert.deepEqual([day(s, 'Mara'), day(s, 'Lia')], [own, own], 'swiped back');
        same(s, 'rebuild after the swipe back');
    } finally { s.close(); }
});

test('the one the record names arrives later with `+ present` alone: they share in that reply\'s own step', async t => {
    quiet(t);
    const s = await begun();
    try {
        await s.say('Lia waits.', ['+ present Lia', "+ npc Lia | Mara's twin sister | a braid", '~ npc Lia | age: 19']);
        const own = day(s, 'Lia');
        const at = await s.say('Mara comes.', ['+ present Mara']);
        assert.deepEqual([day(s, 'Mara'), day(s, 'Lia')], [own, own]);
        assert.equal(steps(s, at).length, 0, 'shared inside the arrival step');
        same(s, 'rebuild == live');
        assert.equal((await s.host.sdk.reread(at)).ok, true);
        assert.deepEqual([day(s, 'Mara'), day(s, 'Lia')], [own, own], 'Re-read');
        await s.host.st.deleteMessage(at);
        await s.adapter.ticked();
        assert.deepEqual([Boolean(s.person('Mara')), day(s, 'Lia')], [false, own]);
        same(s, 'rebuild after the delete');
    } finally { s.close(); }
});

test('a reply without the `twinBirthdays` mark stores what it did before, live and on Re-read', async t => {
    quiet(t);
    const s = await begun();
    try {
        await s.say('Lia waits.', LIA);
        const own = day(s, 'Lia');
        const at = await unmarked(s, () => s.say('Mara comes.', MARA));
        assert.equal(readRecord(s.host.ctx.chat[at]).rules?.includes(TWIN_MARK) ?? false, false);
        assert.deepEqual([day(s, 'Mara'), day(s, 'Lia'), steps(s, at).length], ['', own, 0]);
        assert.equal((await s.host.sdk.reread(at)).ok, true);
        assert.deepEqual([day(s, 'Mara'), day(s, 'Lia'), steps(s, at).length], ['', own, 0], 'Re-read');
        same(s, 'rebuild');
    } finally { s.close(); }
});

// NPC State's cache over the store, writing as the adapter does: the pass goes by the marks recorded on the reply it writes for.
function cacheOf(s) {
    const box = { state: null };
    box.sync = createPeopleSync({
        sdk: () => s.host.sdk, view: peopleView, restore: peopleState, hash: hashJson, readState: () => box.state, ready: () => true,
        install: keys => { box.state = { ...keys, npcs: keys.npcs.map(normalizeNpcRecord) }; return true; },
        setRecord: record => { box.state.npcs = box.state.npcs.map(npc => (npc.id === record.id ? structuredClone(record) : npc)); return true; },
        twins: (view, index) => shareTwinsInView(view, replyMarks(s.host.ctx.chat[index]), clockOf(s)),
    });
    // A scan's finding: Mara's record now ties her to Lia as a twin.
    box.read = async (name = 'Mara', other = 'Lia') => {
        await box.sync.sync();
        box.state.npcs = box.state.npcs.map(npc => (npc.name === name ? normalizeNpcRecord({ ...npc, keyRelationships: [`${other} — twin sister`] }) : npc));
        return box.sync.commit(box.state);
    };
    return box;
}
// Two people stored with birthdays of their own, nobody yet called a twin.
async function twoStored(s) {
    await s.say('Lia and Mara.', [...LIA, '+ present Mara', '+ npc Mara | clerk | a braid']);
    setStoryClockSource(() => clockOf(s));
    const cache = cacheOf(s);
    await cache.sync.hydrate();
    await cache.sync.commit(cache.state);
    assert.notEqual(day(s, 'Mara'), day(s, 'Lia'));
    return cache;
}

test('NPC State\'s own write: deleting the reply that said they are twins brings both birthdays back', async t => {
    quiet(t);
    const s = await begun();
    try {
        const cache = await twoStored(s);
        const before = [day(s, 'Lia'), day(s, 'Mara')];
        const at = await s.say('"My sister," Mara says.', []);
        assert.equal((await cache.read()).sent, true);
        assert.deepEqual([day(s, 'Lia'), day(s, 'Mara')], [before[0], before[0]]);
        assert.equal(cache.state.npcs.find(npc => npc.name === 'Mara').birthDate.day, s.person('Mara').birthDate.day, 'the cache holds the shared date');
        assert.equal((await cache.sync.commit(cache.state)).sent, false, 'nothing more to write');
        same(s, 'a reload keeps it');
        assert.equal((await s.host.sdk.reread(at)).ok, true);
        assert.deepEqual([day(s, 'Lia'), day(s, 'Mara')], [before[0], before[0]], 'Re-read');
        await s.host.st.deleteMessage(at);
        await s.adapter.ticked();
        assert.deepEqual([day(s, 'Lia'), day(s, 'Mara')], before, 'the shared date goes back');
        same(s, 'rebuild after the delete');
    } finally { setStoryClockSource(null); s.close(); }
});

test('NPC State\'s own write for a reply without the mark stores the tie and leaves both birthdays', async t => {
    quiet(t);
    const s = await begun();
    try {
        const cache = await twoStored(s);
        const before = [day(s, 'Lia'), day(s, 'Mara')];
        await unmarked(s, () => s.say('"My sister," Mara says.', []));
        assert.equal((await cache.read()).sent, true);
        assert.deepEqual([day(s, 'Lia'), day(s, 'Mara')], before);
        assert.deepEqual(s.person('Mara').keyRelationships, ['Lia — twin sister']);
        same(s, 'rebuild');
    } finally { setStoryClockSource(null); s.close(); }
});

const ages = s => ['Lia', 'Mara'].map(name => s.person(name)?.age ?? '');

// A dated scan that sees both people, merged and written as NPC State writes it.
async function datedScan(s, cache, turn) {
    await cache.sync.sync();
    const rows = cache.state.npcs.map(npc => ({ id: npc.id, name: npc.name, present: true }));
    cache.state = mergeScanResult(cache.state, { npcs: rows }, { turn, maxNpcs: 20, archiveAfter: 50 }).state;
    return cache.sync.commit(cache.state);
}

test('a middle delete after a later dated write: both birthdays come back at once, and the next scan can restore the tie and the shared date', async t => {
    quiet(t);
    const s = await begun();
    try {
        const cache = await twoStored(s);
        const before = [day(s, 'Lia'), day(s, 'Mara')];
        const at = await s.say('"My sister," Mara says.', []);
        await cache.read();
        await s.say('A year goes by.', []);
        assert.equal((await s.host.sdk.command('director.clock', { year: 612, month: 11, day: 1, minutes: 420 })).ok, true);
        assert.equal((await datedScan(s, cache, 9)).sent, true);
        assert.deepEqual([day(s, 'Mara'), ...ages(s)], [day(s, 'Lia'), '20', '20'], 'the normal age step, from the shared date');
        await s.host.st.deleteMessage(at);
        await s.adapter.ticked();
        assert.deepEqual([day(s, 'Lia'), day(s, 'Mara')], before, 'both dates go back');
        // A limit, pinned: the later reply's own age step stored 20 for Mara, who had no age before, and that reply keeps it.
        assert.deepEqual(ages(s), ['20', '20']);
        assert.deepEqual(s.person('Mara').keyRelationships ?? [], []);
        same(s, 'rebuild after the middle delete');
        // The limit's second half: the later reply also stored the other side of the tie and NPC State's social graph, so (as with any tie) the next
        // scan puts the tie back, and the twins then share again.
        await s.say('On.', []);
        await datedScan(s, cache, 11);
        assert.deepEqual([s.person('Mara').keyRelationships, ...ages(s)], [['Lia — twin sister'], '20', '20']);
        // (Mara's year, counted again on her own day, is the earlier of the two, so this time the shared date is hers and Lia's moves)
        const earlier = `592-${before[1].slice(2)}`;
        assert.notEqual(earlier, before[0]);
        assert.deepEqual([day(s, 'Lia'), day(s, 'Mara')], [earlier, earlier]);
        same(s, 'rebuild after the next scan');
    } finally { setStoryClockSource(null); s.close(); }
});

test('REV-twins3, an old reply: a Re-read of a reply dated before a later scan keeps both ages and both birthdays', async t => {
    quiet(t);
    const s = await begun();
    try {
        await s.say('Lia waits.', LIA);
        setStoryClockSource(() => clockOf(s));
        const tie = await s.say('Mara comes.', [...MARA, '~ npc Mara | age: 19']);
        const between = await s.say('Between.', ['+ item Rope']);
        const cache = cacheOf(s);
        await cache.sync.hydrate();
        await s.say('A year goes by.', []);
        assert.equal((await s.host.sdk.command('director.clock', { year: 612, month: 11, day: 1, minutes: 420 })).ok, true);
        await datedScan(s, cache, 5);
        const held = () => ['Lia', 'Mara'].map(name => [s.person(name).age, s.person(name).calendarAge, day(s, name)]);
        const live = held();
        assert.deepEqual([live[0], live[0][0]], [live[1], '20']);
        for (const at of [tie, between]) {
            assert.equal((await s.host.sdk.reread(at)).ok, true);
            await s.adapter.ticked();
            assert.deepEqual(held(), live, `Re-read of ${at}`);
            same(s, 'rebuild after the Re-read');
        }
    } finally { setStoryClockSource(null); s.close(); }
});

// A limit, pinned so a change to it is seen: a person MADE in a later reply was made with the shared date, and that reply's own record keeps it.
test('a middle delete of an earlier tie: a twin first made in a later reply keeps the date that reply stored', async t => {
    quiet(t);
    const s = await begun();
    try {
        await s.say('Lia waits.', LIA);
        const own = day(s, 'Lia');
        setStoryClockSource(() => clockOf(s));
        const cache = cacheOf(s);
        const tie = await s.say('"I have a twin, Mara," Lia says.', []);
        await cache.sync.hydrate();
        assert.equal((await cache.read('Lia', 'Mara')).sent, true);
        await s.say('Mara comes.', ['+ present Mara']);
        await s.say('On.', []);
        assert.deepEqual([day(s, 'Mara'), day(s, 'Lia')], [own, own]);
        await s.host.st.deleteMessage(tie);
        await s.adapter.ticked();
        assert.deepEqual([s.person('Lia').keyRelationships ?? [], day(s, 'Lia'), day(s, 'Mara')], [[], own, own]);
        same(s, 'rebuild == live all the same');
    } finally { setStoryClockSource(null); s.close(); }
});

test('an arrival step that makes nobody still shares for a pair the reply\'s lines named', async t => {
    quiet(t);
    const s = await begun();
    try {
        await s.say('Lia waits.', LIA);
        const own = day(s, 'Lia');
        // The reader removed Rhea before: the arrival step runs for her and makes nobody.
        setStoryClockSource(() => clockOf(s));
        const cache = cacheOf(s);
        await cache.sync.hydrate();
        cache.state.userDismissedGroups = [{ labels: ['Rhea'] }];
        assert.equal((await cache.sync.commit(cache.state)).sent, true);
        const at = await s.say('Mara comes.', [...MARA, '+ present Rhea']);
        const arrival = s.host.store.receipts().filter(entry => entry.index === at && entry.receipt.type === 'npc.arrive');
        assert.deepEqual([arrival.length, arrival[0]?.receipt.data.made, Boolean(s.person('Rhea'))], [1, [], false]);
        assert.deepEqual([day(s, 'Mara'), day(s, 'Lia')], [own, own]);
        same(s, 'rebuild');
        assert.equal((await s.host.sdk.reread(at)).ok, true);
        assert.deepEqual([day(s, 'Mara'), day(s, 'Lia')], [own, own], 'Re-read');
    } finally { setStoryClockSource(null); s.close(); }
});
