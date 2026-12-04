// The birth year against a real store (Story Block, the real Story Director, the Ersveil pair, whose game calendar has no leap years): a rebuild and a
// Re-read store what the live reply stored, a reply without the `ageAnchor` mark keeps the old shape, a long jump moves the age, and a year first
// derived when old dossiers are loaded is written to the story by the next commit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ersveilLines } from './helpers/ersveil-lines.js';
import { readRecord } from '../../core/persist.js';
import { normalizeNpcRecord } from '../../modules/people/core/core.js';
import { normalizeNpcBirthday } from '../../modules/people/birthday/birthday.js';
import { setStoryClockSource, storyClockDate } from '../../modules/people/calendar/calendar.js';
import { createPeopleSync } from '../../modules/people/adapter/people-sync.js';
import { hashJson } from '../../modules/people/adapter/hash.js';
import { peopleState, peopleView } from '../../modules/people/view.js';
import { createGrownHosted } from '../../modules/people/runtime/runtime-hosted-parts/grown.js';

const quiet = t => t.mock.method(console, 'warn', () => {});
const stored = s => JSON.stringify(s.host.head().domains.people);
const same = (s, why) => { const live = stored(s); s.host.store.rebuild(); assert.equal(stored(s), live, why); };
const born = npc => [npc?.birthDate?.year ?? null, npc?.birthDateYearSource || ''];
const clockOf = s => ({ minutes: s.host.sdk.query('director.time').minutes, calendar: s.host.sdk.query('director.calendar') });
const today = s => storyClockDate(clockOf(s), null);
const MEET = ['+ present Torka', '+ npc Marta | clerk | a braid', '~ npc Marta | age: 12'];

async function begun() {
    const s = await ersveilLines();
    await s.say('Rain at Bluewatch Village.', ['~ place Bluewatch Village']);
    return s;
}

test('a `~ npc` age and a pack person are anchored in the story itself: a rebuild and a Re-read equal live, and the ages move with the clock', async t => {
    quiet(t);
    const s = await begun();
    try {
        assert.equal(clockOf(s).calendar.leapYears, false, 'the game\'s calendar');
        const at = await s.say('Torka and Marta.', MEET);
        assert.deepEqual([born(s.person('Marta')), born(s.person('Torka'))], [[599, 'derived'], [591, 'derived']]);
        same(s, 'rebuild == live');
        const live = born(s.person('Marta'));
        assert.equal((await s.host.sdk.reread(at)).ok, true);
        assert.deepEqual(born(s.person('Marta')), live, 'Re-read');
        await s.say('Evening.', []);
        // (a story line moves the clock 30 days at most: the reader sets it three years on, on the head reply)
        assert.equal((await s.host.sdk.command('director.clock', { year: 614, month: 11, day: 1, minutes: 420 })).ok, true);
        assert.equal(normalizeNpcBirthday(s.person('Marta'), undefined, today(s)).calendarAge, 15);
        // The real queries: Marta (known before the jump) is told as grown, once.
        const told = createGrownHosted({ headIndex: () => s.host.store.headIndex(), adapterMeters: () => s.adapter }).grownSinceNote({ npcs: [normalizeNpcRecord(s.person('Marta'))] });
        assert.equal(told, 'GROWN SINCE LAST SEEN: Marta, 15 (was 12), now a young teen. When they appear, describe them as they look now; who they are stays the same.');
        same(s, 'rebuild after the jump');
    } finally { s.close(); }
});

test('a reply without the `ageAnchor` mark stores no birth year, live and on Re-read', async t => {
    quiet(t);
    const s = await begun();
    try {
        const { setRuleMarks } = s.host.store;
        s.host.store.setRuleMarks = () => { throw new Error('an older reply'); };
        const at = await s.say('Torka and Marta.', MEET);
        s.host.store.setRuleMarks = setRuleMarks;
        assert.equal(readRecord(s.host.ctx.chat[at]).rules?.includes('ageAnchor') ?? false, false);
        const shape = () => ['Marta', 'Torka'].map(name => [s.person(name)?.age ?? '', born(s.person(name))]);
        const old = [['12', [null, '']], ['20', [null, '']]];
        assert.deepEqual(shape(), old);
        await s.say('On.', []);
        assert.equal((await s.host.sdk.reread(at)).ok, true);
        assert.deepEqual(shape(), old, 'Re-read');
        same(s, 'rebuild');
    } finally { s.close(); }
});

test('a dossier stored before this with an age and no birth year: the year derived on load is written by the next commit and stays', async t => {
    quiet(t);
    const s = await begun();
    try {
        const nasai = { ...normalizeNpcRecord({ id: 'npc_nasai', name: 'Nasai', age: '18', birthDate: { era: '', year: null, month: '04', day: 5 }, birthDateSource: 'established' }) };
        assert.equal(nasai.birthDate.year, null, 'no clock: no year');
        await s.say('Nasai waits.', []);
        const source = s.host.store.sourceAt(s.host.store.headIndex());
        const wrote = await s.host.sdk.command('people.write', { v: 1, source: { sid: source.sid, swipeKey: source.swipeKey }, view: { v: 1, order: [nasai.id], npcs: { [nasai.id]: nasai } } });
        assert.equal(wrote.ok, true, JSON.stringify(wrote));
        setStoryClockSource(() => clockOf(s));
        let cache = null;
        const sync = createPeopleSync({
            sdk: () => s.host.sdk, view: peopleView, restore: peopleState, hash: hashJson, readState: () => cache, ready: () => true,
            install: keys => { cache = { ...keys, npcs: keys.npcs.map(normalizeNpcRecord) }; return true; },
        });
        assert.equal((await sync.hydrate()).hydrated, true);
        assert.deepEqual(born(cache.npcs[0]), [593, 'derived']);
        assert.equal((await sync.commit(cache)).sent !== false, true);
        assert.deepEqual(born(s.person('Nasai')), [593, 'derived'], 'in the story');
        assert.deepEqual([s.person('Nasai').birthDate.month, s.person('Nasai').birthDate.day], ['04', 5]);
        same(s, 'a reload keeps it');
    } finally { setStoryClockSource(null); s.close(); }
});
