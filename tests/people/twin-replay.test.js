// The twins' birthday against a real store (Story Block, the real Story Director, the Ersveil pair): through change lines and through NPC State's own
// write for a reply, a delete, swipe, Re-read, Continue and rebuild hold what the live reply stored; a reply without the mark stores what it did.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ersveilLines } from './helpers/ersveil-lines.js';
import { readRecord } from '../../core/persist.js';
import { normalizeNpcRecord } from '../../modules/people/core/core.js';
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
    box.read = async () => {
        await box.sync.sync();
        box.state.npcs = box.state.npcs.map(npc => (npc.name === 'Mara' ? normalizeNpcRecord({ ...npc, keyRelationships: ['Lia — twin sister'] }) : npc));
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
