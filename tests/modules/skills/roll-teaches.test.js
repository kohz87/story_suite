// The rule mark rollTeaches (owner, 12 Dec) on the real host: a roll for an ordinary skill the reader does not have adds it at Novice with a short
// description and the roll's practice, live, on swipe, Re-read, rebuild, reload and delete; a `+ skill` line fills it in; a roll not reached takes
// it back; an older reply's roll teaches nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';
import { MAX_SKILLS } from '../../../modules/skills/ids.js';
import { added, begin, checks, reply, skills } from './host-setup.js';
import { unmarked } from './skills-pass-helpers.js';

const paid = row => (row.band === 'failure' ? 5 : row.band === 'great' || (row.band === 'success' && row.dc > 14) ? 20 : 10);
const row = (host, name) => host.sdk.query('skills.skill', { name });
const problems = host => host.turn.problems().filter(item => !item.quiet).map(item => item.message);
const live = (host, label) => {
    const before = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`);
};
const reread = async (host, label) => {
    const before = JSON.stringify(host.head().domains);
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head().domains), before, `${label}: Re-read == live`);
};

// A host whose pre-roll answers with `answer` (changed through the returned `ask`).
async function prerolled(t) {
    let sdk;
    let answer = 'none';
    const director = createModule({ host: { settings: id => sdk?.settings(id) ?? {}, substitute: text => text } });
    const host = await createHost({ modules: [director, checksModule, skillsModule], callModel: async () => answer, settings: { modules: { 'story-block': { assistClassifier: true } } } });
    sdk = host.sdk;
    t.after(() => host.close());
    await host.send('Hello.', 'The yard is dark.');
    return { host, ask: lines => { answer = lines; } };
}

test('a pre-rolled stealth adds Stealth at Novice with its practice, the next roll has its bonus; swipe, Re-read, reload and delete agree', async t => {
    const { host, ask } = await prerolled(t);
    ask('? check stealth — past the gate | dc: fair');
    await host.send('I sneak past.', 'A shadow passes.');
    const [first] = checks(host);
    assert.deepEqual(first.parts, [], 'no bonus on the roll that adds it');
    assert.deepEqual(skills(host), { Stealth: ['Novice', paid(first)] });
    assert.equal(row(host, 'stealth').description, 'Move unseen and unheard, and stay hidden.');
    assert.equal(host.store.receipts().map(entry => entry.receipt).find(receipt => receipt.type === 'skills.rolled').data.card.line, `New skill: Stealth +${paid(first)} practice`);
    live(host, 'taught');
    await reread(host, 'taught');

    await host.send('I sneak on.', 'On and on.');
    const second = checks(host).at(-1);
    assert.deepEqual(added(second), [['Stealth (Novice)', 2]]);
    assert.deepEqual(skills(host), { Stealth: ['Novice', paid(first) + paid(second)] });
    await reread(host, 'second');

    await host.store.flush();
    const head = JSON.stringify(host.head()), meta = structuredClone(host.ctx.chatMetadata);
    await host.st.loadChat(structuredClone(host.ctx.chat), 'reloaded');
    host.ctx.chatMetadata = meta;
    assert.equal(JSON.stringify(host.head()), head, 'reload == live');

    await host.st.deleteMessage(host.ctx.chat.length - 1);
    assert.deepEqual(skills(host), { Stealth: ['Novice', paid(first)] }, 'a deleted reply takes its practice');
    live(host, 'deleted');
});

test('a swipe of the reply that added the skill adds it once, from its own roll', async t => {
    const { host, ask } = await prerolled(t);
    ask('? check perception — the far bank | dc: normal');
    await host.send('I look.', 'Reeds.');
    await host.swipe('Only reeds.');
    assert.deepEqual(skills(host), { Perception: ['Novice', paid(checks(host).at(-1))] });
    live(host, 'swiped');
    await reread(host, 'swiped');
});

test('deleting the reply that added the skill takes the skill, and later practice of it', async t => {
    const { host } = await begin(t);
    await host.send('1.', reply('Up.', '? check Athletics — the wall | dc: normal'));
    const at = host.ctx.chat.length - 1;
    await host.send('2.', reply('Again.', '? check Athletics — the next wall | dc: normal'));
    await host.st.deleteMessage(at);
    assert.deepEqual(Object.keys(skills(host)), ['Archery']);
    live(host, 'middle delete');
});

test('a roll not reached takes its new skill back; a reached roll of the same skill keeps it, in any order', async t => {
    const twice = ['? check stealth — the yard | dc: fair', '? check stealth — the stair | dc: fair'].join('\n');
    for (const [answer, lines, left] of [
        ['? check stealth — the yard | dc: fair', ['- check 1 — not reached'], () => ({})],
        [twice, ['- check 1 — not reached'], rows => ({ Stealth: ['Novice', paid(rows[1])] })],
        [twice, ['- check 2 — not reached'], rows => ({ Stealth: ['Novice', paid(rows[0])] })],
        [twice, ['- check 1 — not reached', '- check 2 — not reached'], () => ({})],
        [twice, ['- check 2 — not reached', '- check 1 — not reached'], () => ({})],
    ]) {
        const { host, ask } = await prerolled(t);
        ask(answer);
        await host.send('I sneak.', reply('Too late.', ...lines));
        assert.deepEqual(problems(host), []);
        assert.deepEqual(skills(host), left(checks(host)), lines.join(', '));
        live(host, 'unreached');
        await reread(host, 'unreached');
    }
});

test('the story\'s + skill line names and describes a skill its own message\'s roll teaches: its words, its rank, the practice kept, no problem shown', async t => {
    const { host, ask } = await prerolled(t);
    ask('? check weapon throwing — the knife | dc: hard');
    await host.send('I throw.', reply('It flies.', '+ skill Weapon Throwing | rank: Apprentice | desc: Hurl knives at close range'));
    assert.deepEqual(problems(host), []);
    assert.deepEqual(skills(host), { 'Weapon Throwing': ['Apprentice', paid(checks(host)[0])] });
    assert.equal(row(host, 'weapon throwing').description, 'Hurl knives at close range');
    live(host, 'filled');
    await reread(host, 'filled');
    ask('none');
    await host.send('Again.', reply('It flies.', '+ skill Weapon Throwing | desc: Something else'));
    assert.match(problems(host).join(), /already has Weapon Throwing/u, 'a described skill is the reader\'s own');
    assert.equal(row(host, 'weapon throwing').description, 'Hurl knives at close range');
});

test('a companion\'s roll, a bare stat, luck and a full list add no skill, and the roll still stands', async t => {
    const { host } = await begin(t);
    await host.send('1.', reply('Go.', '? check Singing — a tune | who: Sai | dc: fair', '? check STR — the door | dc: fair', '? check luck — the coin | dc: fair', '? check the very long climb home — up | dc: fair'));
    assert.deepEqual([checks(host).length, Object.keys(skills(host))], [4, ['Archery']], JSON.stringify(problems(host)));
    const many = Array.from({ length: MAX_SKILLS - 1 }, (_, at) => ({ name: `Trade ${at}` }));
    assert.equal((await host.sdk.command('skills.apply', { write: 'wr_create02', skills: many }, { cause: 'ui' })).ok, true);
    await host.send('2.', reply('Go.', '? check stealth — past | dc: fair'));
    assert.deepEqual([checks(host).length, Object.keys(skills(host)).length, problems(host)], [5, MAX_SKILLS, []]);
    await reread(host, 'full');
});

test('with Skills off a roll adds nothing; switched off later, a Re-read keeps what was added', async t => {
    const { host } = await begin(t);
    await host.send('1.', reply('Up.', '? check Athletics — the wall | dc: fair'));
    assert.deepEqual(Object.keys(skills(host)), ['Archery', 'Athletics']);
    host.features.set('skills.enabled', false);
    await reread(host, 'switched off');
    await host.send('2.', reply('On.', '? check stealth — past | dc: fair'));
    assert.equal(row(host, 'stealth'), null);
    host.features.set('skills.enabled', true);
    await reread(host, 'switched on');
});

test('an older reply (no mark): its roll adds no skill and its + skill line is refused, live and on Re-read', async t => {
    const { host } = await begin(t);
    const restore = unmarked(host, 'rollTeaches');
    await host.send('0.', reply('Learned.', '+ skill Stealth'));
    await host.send('1.', reply('Up.', '? check Athletics — the wall | dc: fair', '+ skill Stealth | desc: Walk in shadow'));
    restore();
    assert.match(problems(host).join(), /already has Stealth/u);
    assert.deepEqual(Object.keys(skills(host)), ['Archery', 'Stealth']);
    await reread(host, 'older');
    live(host, 'older');
});

test('an older pre-roll (stored without the rule) adds no skill on Re-read', async t => {
    const { host, ask } = await prerolled(t);
    const { hookEntries } = host.registry;
    const older = fn => Object.assign(async (...args) => {
        const result = await fn(...args);
        for (const command of result?.commands ?? []) delete command.payload.rollTeaches;
        return result;
    }, { timeoutMs: fn.timeoutMs });
    host.registry.hookEntries = name => (name === 'beforeGenerate' ? hookEntries(name).map(entry => ({ ...entry, fn: older(entry.fn) })) : hookEntries(name));
    unmarked(host, 'rollTeaches');
    ask('? check stealth — past the gate | dc: fair');
    await host.send('I sneak past.', 'A shadow passes.');
    assert.deepEqual([checks(host).length, skills(host)], [1, {}]);
    await reread(host, 'older pre-roll');
});

test('a Continue that says a roll was not reached takes back what it taught: live == Re-read', async t => {
    const twice = ['? check stealth — the yard | dc: fair', '? check stealth — the stair | dc: fair'].join('\n');
    for (const [answer, number, left] of [['? check stealth — the yard | dc: fair', 1, () => ({})], [twice, 2, rows => ({ Stealth: ['Novice', paid(rows[0])] })]]) {
        const { host, ask } = await prerolled(t);
        ask(answer);
        await host.send('I sneak.', 'On and on.');
        assert.ok(row(host, 'stealth'));
        ask('none');
        await host.st.generate('continue', { reply: `\n\n<Changes>\n- check ${number} — not reached\n</Changes>` });
        assert.deepEqual([skills(host), problems(host)], [left(checks(host)), []]);
        live(host, 'continued');
        assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
        assert.deepEqual(skills(host), left(checks(host)));
    }
});

test('three rolls of one held skill in a reply each pay in full: live == Re-read', async t => {
    const { host, ask } = await prerolled(t);
    ask('? check stealth — past the gate | dc: fair');
    await host.send('I sneak past.', 'A shadow passes.');
    const before = skills(host).Stealth[1];
    ask(['the yard', 'the stair', 'the hall'].map(where => `? check stealth — ${where} | dc: fair`).join('\n'));
    await host.send('I sneak on.', 'On and on.');
    const rows = checks(host).slice(-3);
    assert.equal(checks(host).length, 4);
    assert.deepEqual(skills(host).Stealth, ['Novice', before + rows.reduce((sum, each) => sum + paid(each), 0)]);
    await reread(host, 'three rolls');
    live(host, 'three rolls');
});
