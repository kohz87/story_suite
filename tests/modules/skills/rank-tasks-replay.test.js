// The rule mark rankTasks (owner, 20 Dec) through replay: a pass without a roll is the same after a swipe, a swipe back, a Re-read, a reload and a
// delete; a reply made before the mark reads, rolls and practises as it did; the pre-roll carries the mark in its stored payload, and one stored
// before it rolls as before; Strain stays by the difficulty's number, a pass without a roll included.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';
import { begin, checks, reply, skills } from './host-setup.js';
import { unmarked } from './skills-pass-helpers.js';

const rolled = host => host.store.receipts().map(item => item.receipt).filter(item => item.type === 'capture.check');
const strain = host => host.sdk.query('skills.condition', {}).strain.stage;
const reread = async (host, label) => {
    const before = JSON.stringify(host.head().domains);
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head().domains), before, `${label}: Re-read == live`);
};

test('a pass without a roll: swipe, swipe back, Re-read, reload and delete agree', async t => {
    const { host, live } = await begin(t);
    await host.send('1.', reply('Draw.', '? check Archery — the near mark | dc: novice'));
    const passed = JSON.stringify(host.head());
    assert.deepEqual([checks(host)[0].unrolled, skills(host).Archery], ['Adept', ['Adept', 1]]);
    await host.swipe(reply('You wait.', '~ weather rain'));
    assert.deepEqual([checks(host).length, skills(host).Archery], [0, ['Adept', 0]], 'the swipe has no pass and no practice');
    live('swipe');
    await host.st.swipeTo(host.ctx.chat.length - 1, 0);
    await host.turn.onChatChanged();
    assert.equal(JSON.stringify(host.head()), passed, 'the swipe back has its pass again');
    live('swipe back');
    await reread(host, 'pass');
    await host.store.flush();
    const meta = structuredClone(host.ctx.chatMetadata);
    await host.st.loadChat(structuredClone(host.ctx.chat), 'reloaded');
    host.ctx.chatMetadata = meta;
    assert.equal(JSON.stringify(host.head()), passed, 'reload == live');
    await host.st.deleteMessage(host.ctx.chat.length - 1);
    assert.deepEqual([checks(host).length, skills(host).Archery], [0, ['Adept', 0]], 'a delete takes the pass and its practice');
    live('deleted');
});

test('a reply made before the mark reads, rolls and practises as it did: the old words and numbers, always a die, no Expert line', async t => {
    const { host, live } = await begin(t);
    assert.equal((await host.sdk.command('skills.apply', { write: 'wr_set00001', skills: [{ name: 'Archery', rank: 'Expert' }] }, { cause: 'ui' })).ok, true);
    const restore = unmarked(host, 'rankTasks');
    await host.send('1.', reply('Draw.', '? check Archery — the near mark | dc: fair', '? check Archery — the mark', '? check Archery — past the moon | dc: 40'));
    restore();
    const [near, plain, moon] = checks(host);
    assert.deepEqual([near.dc, near.difficulty, plain.dc, plain.difficulty], [12, 'fair', 14, 'normal']);
    for (const row of [near, plain, moon]) assert.ok(row.unrolled === undefined && row.die >= 1, JSON.stringify(row));
    assert.match(rolled(host).at(-1).summary, /^You try Archery: d20 \d+ \+8 = \d+ against 40, a failure\.$/u);
    await reread(host, 'older');
    live('older');
});

// A host whose pre-roll answers with `answer`, the reader holding Archery at Adept.
async function prerolled(t, answer) {
    let sdk;
    const director = createModule({ host: { settings: id => sdk?.settings(id) ?? {}, substitute: text => text } });
    const host = await createHost({ modules: [director, checksModule, skillsModule], callModel: async () => answer, settings: { modules: { 'story-block': { assistClassifier: true } } } });
    sdk = host.sdk;
    t.after(() => host.close());
    await host.send('Hello.', 'The yard is dark.');
    assert.equal((await sdk.command('skills.apply', { write: 'wr_create01', skills: [{ name: 'Archery', rank: 'Adept' }] }, { cause: 'ui' })).ok, true);
    return host;
}
const precheck = host => host.store.receipts().map(item => item.receipt).filter(item => item.type === 'assist.precheck').at(-1);

test('the pre-roll carries the mark: an Adept\'s apprentice task passes without a roll, and a Re-read keeps it', async t => {
    const host = await prerolled(t, '? check Archery — the near mark | dc: apprentice');
    await host.send('I shoot.', 'The arrow flies.');
    // (the greeting's own message was pre-rolled too, before the skill was held: the newest row is this message's)
    const row = checks(host).at(-1);
    assert.deepEqual([row.unrolled, row.die, row.dc, row.difficulty], ['Adept', 0, 8, 'apprentice']);
    assert.match(precheck(host).summary, /^You try Archery\. Adept: passes without a roll \(apprentice task\)\.$/u);
    await reread(host, 'pre-roll');
    assert.deepEqual(checks(host).at(-1), row);
});

test('a pre-roll stored before the mark rolls its word as before, on a reply without it, live and on Re-read', async t => {
    const host = await prerolled(t, '? check Archery — the near mark | dc: fair');
    const { hookEntries } = host.registry;
    const older = fn => Object.assign(async (...args) => {
        const result = await fn(...args);
        for (const command of result?.commands ?? []) delete command.payload.rankTasks;
        return result;
    }, { timeoutMs: fn.timeoutMs });
    host.registry.hookEntries = name => (name === 'beforeGenerate' ? hookEntries(name).map(entry => ({ ...entry, fn: older(entry.fn) })) : hookEntries(name));
    unmarked(host, 'rankTasks');
    await host.send('I shoot.', 'The arrow flies.');
    // (the greeting's own message was pre-rolled too, before the skill was held: the newest row is this message's)
    const row = checks(host).at(-1);
    assert.deepEqual([row.unrolled, row.dc, row.difficulty], [undefined, 12, 'fair']);
    assert.ok(row.die >= 1);
    await reread(host, 'older pre-roll');
    assert.deepEqual(checks(host).at(-1), row);
});

test('Strain stays by the number: expert 14 none, master 17 one step; a Legend\'s grandmaster task passes without a roll and strains two', async t => {
    const { host, live } = await begin(t);
    await host.send('1.', reply('Draw.', '? check Archery — the mark | dc: expert'));
    assert.equal(strain(host), 0);
    await host.send('2.', reply('Draw.', '? check Archery — the far mark | dc: master'));
    assert.equal(strain(host), 1);
    await host.send('3.', reply('Rest.', '~ rest you | kind: night'));
    assert.equal((await host.sdk.command('skills.apply', { write: 'wr_set00001', skills: [{ name: 'Archery', rank: 'Legend' }] }, { cause: 'ui' })).ok, true);
    await host.send('4.', reply('Draw.', '? check Archery — the moon | dc: grandmaster'));
    assert.deepEqual([checks(host).at(-1).unrolled, strain(host)], ['Legend', 2]);
    live('strain');
    await reread(host, 'strain');
});
