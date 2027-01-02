// Rule mark packMeet (owner 2 Jan, from a played chat): a pack person who came and left again within one reply got a blank record instead of the pack's dossier;
// the reader removed it, and the `+ npc` line that brought them back then made a plain card. Real Story Director, the Ersveil pair, lines mode.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ersveilLines } from './helpers/ersveil-lines.js';

const KEY = 'ersveil:torka';
const all = s => Object.values(s.people()?.npcs ?? {});
const snap = s => JSON.stringify(s.people());
const metOf = s => s.host.head().domains.cast.people[KEY].met;
const same = (s, why) => { const live = snap(s); s.host.store.rebuild(); assert.equal(snap(s), live, why); };
const PASSING = ['~ place Marrowbridge', '+ present Torka', '- present Torka'];
// The reader's Remove, as NPC State writes it (the record gone, the name kept as removed), on the latest reply.
async function remove(s, npc) {
    const source = s.host.store.sourceAt(s.host.store.headIndex());
    const people = structuredClone(s.people());
    delete people.npcs[npc.id];
    people.order = people.order.filter(id => id !== npc.id);
    people.userDismissedGroups = [...(people.userDismissedGroups ?? []), { primary: npc.name.toLowerCase(), labels: [npc.name.toLowerCase()], ids: [npc.id] }];
    const { bonds, condition, skillGain, scan, ...view } = people;   // (the parts the dossier writer does not own)
    const out = await s.host.sdk.command('people.write', { v: 1, source: { sid: source.sid }, view }, { background: true });
    assert.equal(out?.ok, true, JSON.stringify(out));
}
const withoutMark = s => {
    const { setRuleMarks } = s.host.store;
    s.host.store.setRuleMarks = (index, names) => { if (names.includes('packMeet')) names.splice(names.indexOf('packMeet'), 1); return setRuleMarks(index, names); };
};

test('came and left in one reply: the dossier is the pack\'s, and a rebuild equals live', async t => {
    t.mock.method(console, 'warn', () => {});
    const s = await ersveilLines();
    try {
        await s.say('Torka shoulders past the desk and is gone.', PASSING);
        assert.deepEqual(all(s).map(npc => npc.castFrom?.key), [KEY]);
        assert.ok(all(s)[0].role && all(s)[0].abilities.length, 'role and abilities from the pack');
        same(s, 'rebuild == live');
    } finally { s.close(); }
    const old = await ersveilLines();
    try {
        withoutMark(old);
        await old.say('Torka shoulders past the desk and is gone.', PASSING);
        assert.equal(all(old)[0].castFrom, undefined, 'a reply without the mark keeps the plain record');
    } finally { old.close(); }
});

test('removed by the reader, then brought back by a + npc line: the pack\'s dossier again; a + present line alone brings nobody back', async t => {
    t.mock.method(console, 'warn', () => {});
    for (const marked of [true, false]) {
        const s = await ersveilLines();
        try {
            await s.say('Torka shoulders past the desk and is gone.', PASSING);
            await remove(s, all(s)[0]);
            assert.equal(all(s).length, 0);
            await s.say('Torka passes again.', ['+ present Torka', '- present Torka']);
            assert.equal(all(s).length, 0, 'the removal holds for a passing line');
            if (!marked) withoutMark(s);
            await s.say('"Torka," she snaps.', ['+ npc Torka | hunter | an orc with a cleaver']);
            assert.deepEqual(all(s).map(npc => npc.castFrom?.key), marked ? [KEY] : [], 'without the mark the meter entry left behind refuses the line');
            same(s, 'rebuild == live');
        } finally { s.close(); }
    }
});

test('feelings moved, then gone: met in the story before the next reply, where they are, and never told as a first meeting', async t => {
    t.mock.method(console, 'warn', () => {});
    const s = await ersveilLines();
    try {
        await s.say('Torka shoulders past the desk and is gone.', PASSING);
        await s.say('Rain.', []);
        assert.equal(metOf(s), null, 'only passed by: still to be met');
        const where = s.host.head().domains.cast.people[KEY].where;
        await s.say('Torka spits at your boots on her way past.', ['~ npc Torka | tension: up | why: you stood in her way']);
        await s.say('Rain.', []);
        assert.equal(metOf(s)?.why, 'story');
        assert.equal(s.host.head().domains.cast.people[KEY].where, where, 'not moved to where you are');
        same(s, 'rebuild == live');
    } finally { s.close(); }
});
