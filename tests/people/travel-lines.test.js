// `~ npc Name | with you: yes/no` on a real host: the story sets and clears the mark, people.travelling lists it, and swipes, a rebuild, an edited Re-read and a
// middle delete give the same state as live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite } from './helpers/pacing-suite.js';

const people = s => s.host.head().domains.people;
const names = s => s.host.sdk.query('people.travelling').map(row => row.name);
const same = (s, why) => { const live = JSON.stringify(people(s)); s.host.store.rebuild(); assert.equal(JSON.stringify(people(s)), live, why); };

test('the story brings someone along and leaves them behind; a restated line is quiet, a bad value is a problem', async () => {
    const s = await suite({ lines: true });
    await s.say(['+ npc Marta | clerk | a grey braid']);
    assert.deepEqual(names(s), []);
    await s.say(['~ npc Marta | with you: yes']);
    assert.equal(people(s).npcs.npc_marta.withYou, true);
    assert.equal(people(s).npcs.npc_marta.followed, undefined, 'never the Follow star');
    assert.deepEqual(names(s), ['Marta']);
    await s.say(['~ npc Marta | with you: yes']);
    await s.say(['~ npc Marta | with you: no']);
    assert.equal(Object.hasOwn(people(s).npcs.npc_marta, 'withYou'), false);
    assert.deepEqual(names(s), []);
    same(s, 'replay equals live');
    await s.say(['~ npc Marta | with you: maybe']);
    assert.match(JSON.stringify(people(s).bonds.problems), /is not yes or no/);
    assert.deepEqual(names(s), []);
});

test('a swipe takes the mark back and swiping back restores it; an edited Re-read and a middle delete equal live', async () => {
    const s = await suite({ lines: true });
    await s.say(['+ npc Marta | clerk | a grey braid']);
    const at = await s.say(['~ npc Marta | with you: yes']);
    await s.swipe(['~ npc Marta | goal: stay at the desk']);
    assert.deepEqual(names(s), []);
    same(s, 'swipe replay equals live');
    await s.host.st.swipeTo(at, 0);
    assert.deepEqual(names(s), ['Marta']);
    s.host.ctx.chat[at].mes = 'The story goes on.\n\n<Changes>\n~ npc Marta | with you: no\n</Changes>';
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.deepEqual(names(s), []);
    same(s, 'Re-read replay equals live');
    await s.say(['~ npc Marta | with you: yes']);
    await s.say(['+ npc Dov | ferryman']);
    await s.host.st.deleteMessage(at);
    assert.deepEqual(names(s), ['Marta']);
    same(s, 'middle delete replay equals live');
});
