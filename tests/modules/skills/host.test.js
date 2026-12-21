// Skills with checks on the real host: a `? check` adds the skill's rank bonus and grows the skill in the same reply, a companion's check does the
// same on their dossier, the story teaches and trains skills, and all of it is the same after a swipe, a Re-read, a reload and a delete.
import test from 'node:test';
import assert from 'node:assert/strict';
import { added, begin, checks, reply, sai, skills } from './host-setup.js';

test("a reader's and a companion's checks add the rank and grow the skill, and replay == live", async t => {
    const { host, live } = await begin(t);
    await host.send('I shoot.', reply('You draw.', '? check Archery — the far mark | dc: hard', '? check Lightning — the gate | who: Sai | dc: fair', '? check Swimming — the moat | who: you'));
    assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet), []);
    const [mine, theirs, none] = checks(host);
    assert.deepEqual([mine.who, added(mine)], ['You', [['Archery (Adept)', 6]]]);
    assert.deepEqual([theirs.who, added(theirs)], ['Sai', [['Lightning (Apprentice)', 4]]]);
    assert.deepEqual(none.parts, [], 'a skill the reader does not have adds no bonus to its first roll');
    const paid = row => (row.band === 'failure' ? 5 : row.band === 'great' || (row.band === 'success' && row.dc > 11) ? 20 : 10); // (rankTasks: above the adept task level)
    const expected = (row, base, weight) => Math.round(paid(row) * weight / 100) + base;
    assert.deepEqual(skills(host), { Archery: ['Adept', expected(mine, 0, 90)], Swimming: ['Novice', paid(none)] });
    assert.deepEqual([sai(host).rank, sai(host).progress], [1, expected(theirs, 0, 100)]);
    live('checks');

    const kept = [skills(host), sai(host)];
    await host.swipe(reply('You wait.', '+ skill Lockpicking | cost: free | desc: simple locks'));
    assert.deepEqual([skills(host), sai(host).progress], [{ Archery: ['Adept', 0], Lockpicking: ['Novice', 0] }, 0]);
    live('swipe');
    await host.st.swipeTo(host.ctx.chat.length - 1, 0);
    await host.turn.onChatChanged();
    assert.deepEqual([skills(host), sai(host)], kept, 'the swipe back has its own practice again');
    live('swipe back');

    const at = host.ctx.chat.length - 1;
    await host.st.editMessage(at, host.ctx.chat[at].mes.replace('</Changes>', '~ weather rain\n</Changes>'));
    assert.equal((await host.sdk.reread(at)).ok, true);
    assert.deepEqual([skills(host), sai(host)], kept, 'a Re-read practises once');
    live('Re-read');

    await host.send('We rest.', reply('Days pass.', '~ train Archery | sessions: 5'));
    assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet), []);
    assert.equal(skills(host).Archery[1], kept[0].Archery[1] + 1, 'no days passed: one session counts, weighted 90%');
    assert.match(JSON.stringify((await host.send('Go on.', 'You go on.')).request.chat), /Your skills: Archery \(Adept\), Swimming \(Novice\)\./u);
    live('training');

    const before = skills(host).Archery[1];
    await host.send('I spar.', reply('You trade shots with a master.', '~ lesson Archery | from: elite'));
    assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet), []);
    assert.equal(skills(host).Archery[1], before + 9, 'an elite is a step above an Adept: 5 x 2, weighted 90%');
    live('lesson');

    await host.store.flush();
    const head = JSON.stringify(host.head()), meta = structuredClone(host.ctx.chatMetadata);
    await host.st.loadChat(structuredClone(host.ctx.chat), 'reloaded');
    host.ctx.chatMetadata = meta;
    assert.equal(JSON.stringify(host.head()), head, 'reload == live');

    await host.st.deleteMessage(at);
    assert.equal(sai(host).progress, 0, 'a deleted reply takes its practice');
    live('delete');
});

test('with Skills off a check adds no skill bonus, practises nothing, and a + skill line is not used', async t => {
    const { host, live } = await begin(t);
    host.features.set('skills.enabled', false);
    await host.send('I shoot.', reply('You draw.', '? check Archery — the mark', '+ skill Lockpicking'));
    const [row] = checks(host);
    assert.deepEqual([row.parts, skills(host)], [[], { Archery: ['Adept', 0] }]);
    assert.ok(host.turn.problems().some(problem => problem.code === 'FEATURE_OFF'));
    live('off');
});
