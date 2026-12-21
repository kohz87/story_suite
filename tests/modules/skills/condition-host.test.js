// Wounds and strain on the real host (Checks, Skills, a stand-in for NPC State's identity query): the lines and a hard check change the reader's
// and a companion's condition, NPC State's own writes keep a companion's, and deleting an earlier reply takes only its own change away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, checks, reply, added } from './host-setup.js';

const you = host => { const view = host.sdk.query('skills.condition', {}); return [view.wounds.stage, view.strain.stage]; };
const them = host => { const view = host.sdk.query('people.condition', { id: 'npc_sai' }); return [view.wounds.stage, view.strain.stage]; };
const quiet = host => assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet).map(problem => problem.message), []);
const last = host => host.ctx.chat.length - 1;

test('hit, heal and rest lines and a hard check change the reader, and a middle delete takes back only its own change', async t => {
    const { host, live } = await begin(t);
    await host.send('One.', reply('A blade.', '~ hit you | steps: 3 | why: a blade', '~ hit you | steps: 1 | why: the fall'));
    const first = last(host);
    assert.deepEqual(you(host), [4, 0]);
    await host.send('Two.', reply('You draw.', '? check Archery — the first mark | dc: master'));
    const second = last(host);
    assert.deepEqual(you(host), [4, 1]);
    await host.send('Three.', reply('You bind it.', '~ heal you | steps: 1', '~ hit you | steps: 1 | why: a stone'));
    assert.deepEqual(you(host), [4, 1]);
    quiet(host);
    live('hits, a check and a heal');
    await host.st.deleteMessage(first);
    assert.deepEqual(you(host), [1, 1], 'the heal finds no wound left, so the later hit lands in full (1 step)');
    live('delete the first hit');
    await host.st.deleteMessage(second - 1);
    live('delete the check');
    assert.equal(you(host)[1], 0);
});

test('a night\'s rest stays Fresh when the strain before it is deleted; a short rest takes one step', async t => {
    const { host, live } = await begin(t);
    await host.send('One.', reply('Draw.', '? check Archery — one | dc: master'));
    const first = last(host);
    await host.send('Two.', reply('Draw.', '? check Archery — two | dc: master'));
    await host.send('Three.', reply('A breather.', '~ rest you | kind: short'));
    assert.deepEqual(you(host), [0, 1]);
    await host.send('Four.', reply('Sleep.', '~ rest you | kind: night'));
    assert.deepEqual(you(host), [0, 0]);
    await host.st.deleteMessage(first);
    assert.deepEqual(you(host), [0, 0]);
    quiet(host);
    live('delete a strain under a night\'s rest');
});

test('a Spent reader tries two steps harder; the edge is on the roll made before the try\'s own strain', async t => {
    const { host, live } = await begin(t);
    for (const n of [1, 2, 3]) await host.send(`${n}.`, reply('Draw.', `? check Archery — mark ${n} | dc: master`));
    assert.equal(you(host)[1], 3);
    assert.ok(checks(host).every(row => !added(row).some(([reason]) => reason === 'Spent')), 'the three tries that made them Spent were not harder');
    await host.send('4.', reply('Draw.', '? check Archery — mark 4 | dc: master'));
    assert.deepEqual(added(checks(host).at(-1)).filter(([reason]) => reason === 'Spent'), [['Spent', -2]]);
    quiet(host);
    live('a try at Spent');
});

test("a companion's wounds and strain survive NPC State's own writes, and a middle delete takes only its own", async t => {
    const { host, live, setAbilities } = await begin(t);
    await setAbilities([{ name: 'Lightning', description: 'calls it down', rank: 1, cost: 'very straining' }]);
    await host.send('One.', reply('Sai is struck.', '~ hit Sai | steps: 2 | why: a club'));
    const first = last(host);
    assert.deepEqual(them(host), [2, 0]);
    await host.send('Two.', reply('Again.', '~ hit Sai | steps: 1 | why: a stone', '? check Lightning — the gate | who: Sai | dc: grandmaster'));
    assert.deepEqual(them(host), [3, 2]);
    await setAbilities([{ name: 'Lightning', description: 'calls it down', rank: 2, cost: 'very straining' }]);
    assert.deepEqual(them(host), [3, 2], 'an NPC State write keeps the condition');
    quiet(host);
    live('companion hits');
    await host.st.deleteMessage(first);
    assert.deepEqual(them(host), [1, 2], 'the later hit stands though the reply that first hurt Sai is gone');
    live('delete the first companion hit');
    await host.send('Three.', reply('Rest.', '~ rest Sai | kind: night', '~ heal Sai | steps: 1'));
    assert.deepEqual(them(host), [0, 0]);
    quiet(host);
    live('companion rest');
});

test('a line for nobody known is told as a problem and changes nothing', async t => {
    const { host } = await begin(t);
    await host.send('One.', reply('Someone falls.', '~ hit Brannoc | steps: 1'));
    assert.deepEqual(you(host), [0, 0]);
    assert.equal(host.turn.problems().filter(problem => /No one called Brannoc/.test(problem.message)).length, 1);
});

test('the narrator is told the lines, and the tail names who is hurt', async t => {
    const { host } = await begin(t);
    await host.send('One.', reply('Both are struck.', '~ hit you | steps: 2', '~ hit Sai | steps: 1'));
    await host.send('Two.', 'The road is quiet.');
    const sent = host.st.promptLog.map(entry => entry.value).join('\n');
    for (const words of ['~ hit <who> | steps: <n> | why: <cause>', '~ heal <who> | steps: <n>', '~ rest <who> | kind: night or short', 'Condition now: Sai: scratched.', 'condition hurt']) {
        assert.ok(sent.includes(words), words);
    }
});

const SWIPED = ['~ hit you | steps: 2 | why: a club', '~ hit Sai | steps: 1 | why: a club', '~ rest you | kind: night'];

test('a swipe takes the reply\'s wounds and strain away and swiping back restores them; the rebuild agrees at every carrier', async t => {
    const { host, live } = await begin(t);
    await host.send('Strain.', reply('Draw.', '? check Archery — a mark | dc: master'));
    await host.send('Fight.', reply('Blows.', ...SWIPED));
    const at = last(host);
    assert.deepEqual([you(host), them(host)], [[2, 0], [1, 0]]);
    await host.swipe(reply('A miss.', '~ hit you | steps: 1 | why: a miss'));
    assert.deepEqual([you(host), them(host)], [[1, 1], [0, 0]], 'the swipe\'s own change only, and the night\'s rest is gone');
    live('swiped');
    await host.st.swipeTo(at, 0);
    assert.deepEqual([you(host), them(host)], [[2, 0], [1, 0]], 'swiped back');
    live('swiped back');
    quiet(host);
});

test('a Re-read keeps the reply\'s condition, and an edited line lands its new value', async t => {
    const { host, live } = await begin(t);
    await host.send('Strain.', reply('Draw.', '? check Archery — a mark | dc: master'));
    await host.send('Fight.', reply('Blows.', ...SWIPED));
    const at = last(host);
    const before = JSON.stringify([you(host), them(host)]);
    const same = await host.turn.reread(at);
    assert.equal(same.ok, true, same.message);
    assert.equal(JSON.stringify([you(host), them(host)]), before, 'the unchanged Re-read changes nothing');
    live('re-read');
    host.ctx.chat[at].mes = host.ctx.chat[at].mes.replace('~ hit you | steps: 2', '~ hit you | steps: 3').replace('~ hit Sai | steps: 1', '~ hit Sai | steps: 2');
    const edited = await host.turn.reread(at);
    assert.equal(edited.ok, true, edited.message);
    assert.deepEqual([you(host), them(host)], [[3, 0], [2, 0]], 'the edited steps land, not the old ones');
    live('edited re-read');
    quiet(host);
});

test('a rewind to an earlier reply drops the later conditions', async t => {
    const { host, live } = await begin(t);
    await host.send('One.', reply('A club.', '~ hit you | steps: 1', '~ hit Sai | steps: 1'));
    const keep = last(host);
    await host.send('Two.', reply('A spear.', '~ hit you | steps: 2', '~ hit Sai | steps: 2', '~ rest you | kind: night'));
    assert.deepEqual([you(host), them(host)], [[3, 0], [3, 0]]);
    await host.st.deleteMessage(keep + 1);
    await host.st.deleteMessage(keep + 1);
    assert.deepEqual([you(host), them(host)], [[1, 0], [1, 0]]);
    live('rewound');
});
