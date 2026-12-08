// Rule mark npcFirst (owner 7 Dec, from a played chat): a reply that makes a person with + npc and also writes + present for them runs its
// + npc lines behind the present lines; a milestone or note line about that person written after the + npc line now waits too, so it is
// stored instead of refused as "no record yet". A reply without the mark keeps the old order. Made-up names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite } from './helpers/pacing-suite.js';

const people = s => s.host.head().domains.people;
async function warned(run) {
    const seen = [];
    const original = console.warn;
    console.warn = (...args) => { seen.push(args.join(' ')); };
    try { await run(); } finally { console.warn = original; }
    return seen.join('\n');
}
const LINES = [
    '+ npc Pell | grey heron chick | a downy grey chick with a yellow bill',
    '~ npc Pell | mood: content | with you: yes',
    '+ milestone Pell — hatched in the shed',
    '~ taste Pell | likes: smelt | from: ate it from the hand',
    '+ npc Corr | marsh cat | a lean tabby with a torn ear',
    '+ milestone Corr — followed the cart home',
    '+ present Pell',
    '+ present Corr',
];
const milestones = s => Object.fromEntries(['npc_pell', 'npc_corr'].map(id => [id, Object.keys(people(s).bonds?.npcs?.[id]?.milestones ?? {}).length]));

test('a milestone and a taste line about someone the same reply makes take, with present lines after them; a rebuild equals live', async () => {
    const s = await suite({ lines: true });
    const said = await warned(() => s.say(LINES));
    assert.doesNotMatch(said, /no record yet/, said);
    assert.deepEqual(milestones(s), { npc_pell: 1, npc_corr: 1 });
    const live = JSON.stringify(people(s));
    s.host.store.rebuild();
    assert.equal(JSON.stringify(people(s)), live, 'a rebuild equals live');
});

test('a reply without the mark refuses them as before', async () => {
    const s = await suite({ lines: true });
    const { setRuleMarks } = s.host.store;
    // (in place, as a reply captured before the mark: the capture keeps the list it handed over)
    s.host.store.setRuleMarks = (index, names) => {
        if (names.includes('npcFirst')) names.splice(names.indexOf('npcFirst'), 1);
        return setRuleMarks(index, names);
    };
    const said = await warned(() => s.say(LINES));
    assert.match(said, /Pell has no record yet/);
    assert.deepEqual(milestones(s), { npc_pell: 0, npc_corr: 0 });
});
