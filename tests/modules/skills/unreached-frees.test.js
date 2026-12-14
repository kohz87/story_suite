// The rule mark unreachedFrees on the real host: a pre-roll not reached no longer stops the reply's practice line for that skill, for the reader and a
// companion; with another reached roll of the skill it still does; live, Re-read, rebuild and delete agree; an older reply's line stays refused.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';
import { reply } from './host-setup.js';
import { unmarked } from './skills-pass-helpers.js';

const WREN = 'np_wren0001';
const identity = {
    id: 'fake-identity', name: 'Fake identity', version: '1.0.0',
    queries: { 'npc.identity': (_state, args) => (args?.id === WREN || String(args?.name ?? '').toLowerCase() === 'wren' ? { id: WREN, nativeKey: 'npc_wren', name: 'Wren' } : null) },
};
const SHOT = '? check Archery — the shot | dc: fair', AGAIN = '? check Archery — the second shot | dc: fair', STORM = '? check Stormcall — the fork | dc: fair | who: Wren';
const MINE = '~ practice Archery — a long night | gain: 2', HERS = '~ practice Stormcall — a long night | gain: 2 | who: Wren';

async function party(t, answer) {
    let sdk, answers = 'none';
    const director = createModule({ host: { settings: id => sdk?.settings(id) ?? {}, substitute: text => text } });
    const host = await createHost({ modules: [director, identity, checksModule, skillsModule], callModel: async () => answers, settings: { modules: { 'story-block': { assistClassifier: true } } } });
    sdk = host.sdk;
    t.after(() => host.close());
    await host.send('Hello.', 'The yard is dark.');
    assert.equal((await sdk.command('skills.apply', { write: 'wr_create01', skills: [{ name: 'Archery' }] }, { cause: 'ui' })).ok, true);
    const head = await sdk.timeline.head({});
    const npc = { id: 'npc_wren', name: 'Wren', withYou: true, present: true, abilities: [{ name: 'Stormcall', description: 'x', rank: 0 }] };
    const stored = await sdk.command('people.write', { v: 1, source: { sid: head.source.sid, swipeKey: head.source.swipeKey }, view: { v: 1, order: ['npc_wren'], npcs: { npc_wren: npc } } }, { cause: 'ui' });
    assert.equal(stored.ok, true, stored.message);
    answers = answer;
    const points = () => [sdk.query('skills.skill', { name: 'Archery' }), sdk.query('people.skill', { id: 'npc_wren', name: 'Stormcall' })].map(row => row.rank * 100 + row.progress);
    const problems = () => host.turn.problems().filter(item => !item.quiet).map(item => item.message).join('\n');
    const gained = () => sdk.query('checks.recent', {}).reduce((sum, row) => sum + (row.practice?.gained ?? 0), 0);
    const agree = async () => {
        const all = JSON.stringify(host.head()), domains = JSON.stringify(host.head().domains);
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), all, 'rebuild == live');
        assert.equal((await sdk.reread(host.ctx.chat.length - 1)).ok, true);
        assert.equal(JSON.stringify(host.head().domains), domains, 'Re-read == live');
    };
    return { host, points, problems, gained, agree };
}

test('a roll not reached lets the practice line pay, for the reader and a companion, in either order of the lines; a delete takes it back', async t => {
    for (const lines of [['- check 1 — not reached', '- check 2 — not reached', MINE, HERS], [MINE, HERS, '- check 2 — not reached', '- check 1 — not reached']]) {
        const { host, points, problems, agree } = await party(t, [SHOT, STORM].join('\n'));
        await host.send('I loose; Wren calls.', reply('You train instead.', ...lines));
        assert.deepEqual([points(), problems()], [[20, 20], '']);
        await agree();
        await host.st.deleteMessage(host.ctx.chat.length - 1);
        assert.deepEqual(points(), [0, 0]);
    }
});

test('the line pays once; with another roll of the skill reached it is refused, and that roll alone counts', async t => {
    const once = await party(t, SHOT);
    await once.host.send('I loose.', reply('You train instead.', '- check 1 — not reached', MINE, '~ practice Archery — and again | gain: 3'));
    assert.equal(once.points()[0], 20);
    assert.match(once.problems(), /Archery already grew/u);
    await once.agree();
    for (const number of [1, 2]) {
        const { host, points, problems, gained, agree } = await party(t, [SHOT, AGAIN].join('\n'));
        await host.send('I loose twice.', reply('One shot.', `- check ${number} — not reached`, MINE));
        assert.match(problems(), /Archery already grew/u);
        assert.equal(points()[0], gained());
        await agree();
    }
    const both = await party(t, [SHOT, AGAIN].join('\n'));
    await both.host.send('I loose twice.', reply('No shot.', '- check 1 — not reached', '- check 2 — not reached', MINE));
    assert.deepEqual([both.points()[0], both.problems()], [20, '']);
    await both.agree();
});

test('a check of the story after it takes the place of the roll not reached: the practice line is refused', async t => {
    const { host, points, problems, gained, agree } = await party(t, SHOT);
    await host.send('I loose.', reply('Another mark.', '- check 1 — not reached', '? check Archery — another mark | dc: hard', MINE));
    assert.match(problems(), /Archery already grew/u);
    assert.equal(points()[0], gained());
    await agree();
});

test('a skill named in backticks counts too once its roll was not reached', async t => {
    const { host, points, agree } = await party(t, SHOT);
    await host.send('I loose.', reply('Your `Archery` keeps them back without a shot.', '- check 1 — not reached'));
    assert.equal(points()[0], 10);
    await agree();
});

test('an older reply (no mark): the line stays refused, live and on Re-read', async t => {
    const { host, points, problems, agree } = await party(t, SHOT);
    const restore = unmarked(host, 'unreachedFrees');
    await host.send('I loose.', reply('You train instead.', '- check 1 — not reached', MINE));
    restore();
    assert.match(problems(), /Archery already grew/u);
    assert.equal(points()[0], 0);
    await agree();
});
