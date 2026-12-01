// Skills with checks on the real host: a `? check` adds the skill's rank bonus and grows the skill in the same reply, a companion's check does the
// same on their dossier, the story teaches and trains skills, and all of it is the same after a swipe, a Re-read, a reload and a delete.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';

const SAI = 'np_sai00001';
// NPC State's identity query, as its adapter answers it on the page (not started in Node).
const identity = {
    id: 'fake-identity', name: 'Fake identity', version: '1.0.0',
    queries: { 'npc.identity': (_state, args) => (args?.id === SAI || String(args?.name ?? '').toLowerCase() === 'sai' ? { id: SAI, nativeKey: 'npc_sai', name: 'Sai' } : null) },
};

const reply = (text, ...lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const skills = host => Object.fromEntries(host.sdk.query('skills.list', {}).map(row => [row.name, [row.rankName, row.progress]]));
const sai = host => host.sdk.query('people.skill', { id: 'npc_sai', name: 'lightning' });
const checks = host => host.sdk.query('checks.recent', {}).slice().reverse();
const added = row => row.parts.map(part => [part.reason, part.amount]);

async function begin(t) {
    const host = await createHost({ modules: [identity, checksModule, skillsModule] });
    t.after(() => host.close());
    await host.send('Hello.', 'The road is quiet.');
    const made = await host.sdk.command('skills.create', { write: 'wr_create01', name: 'Wessel', skills: [{ name: 'Archery', rank: 'Adept', cost: 'straining' }] }, { cause: 'ui' });
    assert.equal(made.ok, true, made.message);
    const head = await host.sdk.timeline.head({});
    const stored = await host.sdk.command('people.write', { v: 1, source: { sid: head.source.sid, swipeKey: head.source.swipeKey }, view: { v: 1, order: ['npc_sai'], npcs: { npc_sai: { id: 'npc_sai', name: 'Sai', abilities: [{ name: 'Lightning', description: 'calls it down', rank: 1 }] } } } }, { cause: 'ui' });
    assert.equal(stored.ok, true, stored.message);
    const live = label => {
        const before = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`);
    };
    return { host, live };
}

test("a reader's and a companion's checks add the rank and grow the skill, and replay == live", async t => {
    const { host, live } = await begin(t);
    await host.send('I shoot.', reply('You draw.', '? check Archery — the far mark | dc: hard', '? check Lightning — the gate | who: Sai | dc: fair', '? check Swimming — the moat | who: you'));
    assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet), []);
    const [mine, theirs, none] = checks(host);
    assert.deepEqual([mine.who, added(mine)], ['You', [['Archery (Adept)', 2]]]);
    assert.deepEqual([theirs.who, added(theirs)], ['Sai', [['Lightning (Apprentice)', 1]]]);
    assert.deepEqual(none.parts, [], 'a skill nobody has adds nothing');
    const expected = (row, base, weight) => Math.round((row.band === 'failure' ? 3 : (row.band === 'at a cost' || row.dc < 14 ? 5 : 10)) * weight / 100) + base;
    assert.deepEqual(skills(host), { Archery: ['Adept', expected(mine, 0, 80)] });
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
    assert.equal(skills(host).Archery[1], kept[0].Archery[1] + 1, 'no days passed: one session counts, weighted 80%');
    assert.match(JSON.stringify((await host.send('Go on.', 'You go on.')).request.chat), /Your skills: Archery \(Adept, straining\)\./u);
    live('training');

    const before = skills(host).Archery[1];
    await host.send('I spar.', reply('You trade shots with a master.', '~ lesson Archery | from: elite'));
    assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet), []);
    assert.equal(skills(host).Archery[1], before + 8, 'an elite is a step above an Adept: 5 x 2, weighted 80%');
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
