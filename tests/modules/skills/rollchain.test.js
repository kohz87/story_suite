// A pre-rolled list of tries on the real host (rule mark rollChain): the reader's and two companions' tries rolled in order with their own
// ranks, numbered under [Happened]; `- check <number> — not reached` takes back what that roll did; Re-read, swipe, delete and rebuild
// keep it; without the mark the old single pre-roll stores what it did.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';
import { CHAIN_LINE, PRECHECK } from '../../../modules/assist/index.js';
import { rollsOf } from '../../../ui/select/rolls.js';
import { reply } from './host-setup.js';
import { unmarked } from './skills-pass-helpers.js';

const PEOPLE = { np_wren0001: ['npc_wren', 'Wren'], np_odoo0001: ['npc_odo', 'Odo'] };
const identity = {
    id: 'fake-identity', name: 'Fake identity', version: '1.0.0',
    queries: { 'npc.identity': (_state, args) => {
        const found = Object.entries(PEOPLE).find(([id, [, name]]) => id === args?.id || name.toLowerCase() === String(args?.name ?? '').toLowerCase());
        return found ? { id: found[0], nativeKey: found[1][0], name: found[1][1] } : null;
    } },
};

const THREE = ['? check Archery — the shot | dc: master', '? check Stormcall — the fork | dc: master | who: Wren', '? check Cudgel — the door | dc: fair | who: Odo'].join('\n');

async function party(t, { answer = THREE } = {}) {
    let sdk;
    const director = createModule({ host: { settings: id => sdk?.settings(id) ?? {}, substitute: text => text } });
    const asked = [];
    let answers = 'none';
    const host = await createHost({ modules: [director, identity, checksModule, skillsModule], callModel: async prompt => { asked.push(prompt); return answers; },
        settings: { modules: { 'story-block': { assistClassifier: true } } } });
    sdk = host.sdk;
    t.after(() => host.close());
    await host.send('Hello.', 'The yard is dark.');
    assert.equal((await sdk.command('skills.apply', { write: 'wr_create01', skills: [{ name: 'Archery', rank: 'Adept' }] }, { cause: 'ui' })).ok, true);
    const head = await sdk.timeline.head({});
    const person = (id, name, ability, rank) => ({ id, name, withYou: true, present: true, abilities: [{ name: ability, description: 'x', rank }] });
    const stored = await sdk.command('people.write', { v: 1, source: { sid: head.source.sid, swipeKey: head.source.swipeKey }, view: { v: 1, order: ['npc_wren', 'npc_odo'], npcs: { npc_wren: person('npc_wren', 'Wren', 'Stormcall', 3), npc_odo: person('npc_odo', 'Odo', 'Cudgel', 1) } } }, { cause: 'ui' });
    assert.equal(stored.ok, true, stored.message);
    answers = answer;
    const state = () => ({
        archery: sdk.query('skills.skill', { name: 'Archery' }).progress,
        strain: sdk.query('skills.condition', {}).strain.stage,
        wren: sdk.query('people.skill', { id: 'npc_wren', name: 'Stormcall' }).progress,
        wrenStrain: sdk.query('people.condition', { id: 'npc_wren' }).strain.stage,
        odo: sdk.query('people.skill', { id: 'npc_odo', name: 'Cudgel' }).progress,
    });
    const index = () => host.ctx.chat.length - 1;
    const rows = () => sdk.query('checks.recent', {}).slice().reverse();
    const rolls = () => rollsOf(sdk.query('reply.rolls', { index: index() }));
    const live = label => {
        const before = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`);
    };
    const reread = async label => {
        const before = JSON.stringify(host.head().domains);
        assert.equal((await sdk.reread(index())).ok, true);
        assert.equal(JSON.stringify(host.head().domains), before, `${label}: Re-read == live`);
    };
    const problems = () => host.turn.problems().filter(item => !item.quiet).map(item => item.message);
    const precheck = () => host.store.receipts().map(item => item.receipt).filter(item => item.type === PRECHECK).at(-1);
    const tail = request => request.chat.filter(message => message.role === 'system').map(message => message.content).join('\n');
    return { host, sdk, asked, state, index, rows, rolls, live, reread, problems, precheck, tail };
}

test('a reader try and two companion tries roll in order with their own ranks, numbered under [Happened]', async t => {
    const world = await party(t);
    const { request } = await world.host.send('I loose; Wren calls the storm; Odo breaks the door.', 'It all happens.');
    assert.match(world.asked.at(-1), /Companions here and their skills \(name one of these as <skill> for that companion's try when it is what they use\): Wren: Stormcall; Odo: Cudgel\n/u);
    assert.deepEqual(world.rows().map(row => [row.chain, row.who, row.skill]), [[1, 'You', 'Archery'], [2, 'Wren', 'Stormcall'], [3, 'Odo', 'Cudgel']]);
    assert.deepEqual(world.rows().map(row => row.parts.map(part => part.reason)), [['Archery (Adept)'], ['Stormcall (Expert)'], ['Cudgel (Apprentice)']]);
    const [one, two, three] = world.precheck().data.numbered;
    const tail = world.tail(request);
    assert.ok(tail.includes(`[Happened]\n1. ${one}\n2. ${two}\n3. ${three}`), tail);
    assert.ok(tail.includes(CHAIN_LINE), tail);
    assert.deepEqual(world.rolls().map(roll => roll.who), ['You', 'Wren', 'Odo']);
    const now = world.state();
    assert.ok(now.archery > 0 && now.wren > 0 && now.odo > 0, JSON.stringify(now));
    assert.deepEqual([now.strain, now.wrenStrain], [1, 1]);
    world.live('three');
    await world.reread('three');
});

test('the same try twice, and two hard tries of one roller, in one list: all roll, and the Strain adds up', async t => {
    const line = '? check Archery — the shot | dc: master';
    const world = await party(t, { answer: [line, line, '? check Stormcall — a | dc: master | who: Wren', '? check Stormcall — b | dc: master | who: Wren'].join('\n') });
    await world.host.send('I loose twice; Wren calls twice.', 'It happens.');
    assert.deepEqual(world.rows().map(row => row.chain), [1, 2, 3, 4], JSON.stringify(world.problems()));
    assert.deepEqual([world.state().strain, world.state().wrenStrain], [2, 2]);
    world.live('twice');
    await world.reread('twice');
});

test('`- check 2 — not reached` marks the row and takes back its practice and Strain, live, on Re-read and on rebuild', async t => {
    const world = await party(t);
    await world.host.send('I loose; Wren calls; Odo breaks.', reply('You miss.', '- check 2 — not reached', '- check 3 - not reached'));
    assert.deepEqual(world.problems(), []);
    assert.deepEqual(world.rows().map(row => [row.chain, row.reached ?? true, Boolean(row.practice), 'undo' in row]), [[1, true, true, true], [2, false, false, false], [3, false, false, false]]);
    const now = world.state();
    assert.ok(now.archery > 0);
    assert.deepEqual([now.strain, now.wren, now.wrenStrain, now.odo], [1, 0, 0, 0]);
    const rolls = world.rolls();
    assert.match(rolls[0].note, /^Archery \+\d+/u);
    assert.deepEqual([rolls[1].note, rolls[2].note], ['not reached', 'not reached']);
    world.live('unreached');
    await world.reread('unreached');
    assert.deepEqual(world.rows().map(row => row.reached ?? true), [true, false, false]);
});

test('the reader\'s own roll not reached gives back their practice and Strain, and a delete of that reply takes everything', async t => {
    const world = await party(t);
    const before = world.state();
    await world.host.send('I loose; Wren calls; Odo breaks.', reply('Nothing.', '- check 1 — not reached', '- check 2 — not reached', '- check 3 — not reached'));
    assert.deepEqual(world.state(), before);
    world.live('all');
    await world.host.st.deleteMessage(world.index());
    assert.deepEqual(world.state(), before);
    world.live('deleted');
});

test('a bare numbered line after the block is read; a story bullet that starts "- check" stays story and rolls nothing', async t => {
    const world = await party(t);
    await world.host.send('I loose; Wren calls; Odo breaks.', `${reply('You miss.', '+ item Rope')}\n\n- check 2 — not reached`);
    assert.deepEqual(world.rows().map(row => row.reached ?? true), [true, false, true], JSON.stringify(world.problems()));
    await world.reread('bare');
    const other = await party(t, { answer: 'none' });
    await other.host.send('What now?', `${reply('A list.', '+ item Rope')}\n\n- check the straps\n- check the saddle`);
    assert.equal(other.rows().length, 0);
    assert.match(other.host.ctx.chat.at(-1).mes, /^- check the straps$/mu);
});

test('a swipe rolls the same list anew, with no new call', async t => {
    const world = await party(t);
    await world.host.send('I loose; Wren calls; Odo breaks.', reply('You miss.', '- check 2 — not reached'));
    const calls = world.asked.length;
    await world.host.swipe('Another telling.');
    assert.equal(world.asked.length, calls);
    assert.deepEqual(world.rolls().map(roll => [roll.who, roll.note === 'not reached']), [['You', false], ['Wren', false], ['Odo', false]]);
    assert.ok(world.state().wren > 0);
    world.live('swiped');
});

test('a line naming nobody travelling here is dropped before rolling; the others roll and are numbered without a gap, the same on Re-read', async t => {
    const world = await party(t, { answer: ['? check Archery — a | dc: fair', '? check Lore — b | dc: fair | who: Nobody', '? check Cudgel — c | dc: fair | who: Odo'].join('\n') });
    await world.host.send('Go.', 'Done.');
    assert.deepEqual(world.rows().map(row => [row.chain, row.who]), [[1, 'You'], [2, 'Odo']]);
    // (dropped by the classifier, review 6 Dec: the reply is never told of a roll that was not made; precheck-chain's skip stays a backstop)
    assert.ok(!world.problems().some(message => /Lore/u.test(message)), JSON.stringify(world.problems()));
    world.live('skipped');
    await world.reread('skipped');
});

test('a wrong number, a second time, or other words: the line is refused and the rest of the reply stands', async t => {
    const world = await party(t);
    await world.host.send('I loose; Wren calls; Odo breaks.', reply('Hm.', '- check 4 — not reached', '- check 2 — not reached', '- check 2 — not reached', '- check 1 — skipped', '+ item Rope'));
    const said = world.problems().join('\n');
    assert.match(said, /There is no roll 4/u);
    assert.match(said, /Roll 2 is already marked/u);
    assert.match(said, /Write "- check <number> — not reached"/u);
    assert.deepEqual(world.rows().map(row => row.reached ?? true), [true, false, true]);
    assert.equal(world.sdk.query('checks.recent', {}).length, 3, 'no new roll from any of them');
    world.live('refused');
});

test('without rollChain on the reply the line is refused and nothing is taken back', async t => {
    const world = await party(t);
    const restore = unmarked(world.host, 'rollChain');
    await world.host.send('I loose; Wren calls; Odo breaks.', reply('Hm.', '- check 2 — not reached'));
    restore();
    assert.match(world.problems().join('\n'), /This reply has no numbered rolls/u);
    assert.deepEqual(world.rows().map(row => row.reached ?? true), [true, true, true]);
    assert.ok(world.state().wren > 0);
    await world.reread('unmarked');
});

test('a pre-roll stored as one line, before the mark, keeps its row on Re-read: no number, no list', async t => {
    const world = await party(t);
    const { hookEntries } = world.host.registry;
    // (the pre-roll as a build before the mark stored it: one `line`, no rollChain)
    const older = fn => Object.assign(async (...args) => {
        const result = await fn(...args);
        for (const command of result?.commands ?? []) {
            if (!command.payload.lines) continue;
            const { lines, rollChain, ...payload } = command.payload;
            command.payload = { ...payload, line: lines[0] };
        }
        return result;
    }, { timeoutMs: fn.timeoutMs });
    world.host.registry.hookEntries = name => (name === 'beforeGenerate' ? hookEntries(name).map(entry => ({ ...entry, fn: older(entry.fn) })) : hookEntries(name));
    const restore = unmarked(world.host, 'rollChain');
    await world.host.send('I loose.', 'It flies.');
    restore();
    const [row, ...more] = world.rows();
    assert.deepEqual([more.length, row.chain, row.undo], [0, undefined, undefined]);
    assert.deepEqual(Object.keys(world.precheck().data).sort().filter(key => key !== 'aside'), ['band', 'check', 'dc', 'key', 'rolled', 'skill']);
    await world.reread('older');
    assert.deepEqual(world.rows(), [row]);
});
