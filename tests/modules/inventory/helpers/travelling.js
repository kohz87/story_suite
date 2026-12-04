// A real host's NPC State cannot be faked by a second `people.travelling` answer (the query has one owner), so a test names who travels with the reader by writing them in.
import assert from 'node:assert/strict';

/** Writes `people` ([{ id, name }]) into the head's NPC State as travelling with the reader; their ids are the owners the Bag knows. */
export async function travelWith(host, people) {
    const source = host.store.sourceAt(host.store.headIndex());
    const npcs = Object.fromEntries(people.map(person => [person.id, { id: person.id, name: person.name, withYou: true, present: true, lastSeenTurn: 1 }]));
    const view = { v: 1, order: people.map(person => person.id), npcs, candidates: [], dismissed: [], userDismissedGroups: [], turn: 1, socialGraph: { edges: [] }, portraitAssets: {} };
    const out = await host.sdk.command('people.write', { v: 1, source: { sid: source.sid, swipeKey: source.swipeKey }, view });
    assert.equal(out.ok, true, `people.write: ${out.message}`);
    return out;
}
