// The rule mark rollTeaches on the real host when an earlier message changes: the roll always stands and its practice is counted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_SKILLS } from '../../../modules/skills/ids.js';
import { begin, checks, reply, skills } from './host-setup.js';

const row = (host, name) => host.sdk.query('skills.skill', { name });
const problems = host => host.turn.problems().filter(item => !item.quiet).map(item => item.message);
const ui = async (host, type, payload) => { const done = await host.sdk.command(type, payload, { cause: 'ui' }); assert.equal(done.ok, true, done.message); };
const live = host => { const before = JSON.stringify(host.head()); host.store.rebuild(); assert.equal(JSON.stringify(host.head()), before, 'rebuild == live'); };
const STEALTH = '? check stealth — past the gate | dc: fair';

test('practice of a rolled skill is counted: deleting a reply between takes only its own, and a later + skill line is refused as for any held skill', async t => {
    const { host } = await begin(t);
    await host.send('1.', reply('Go.', STEALTH));
    const first = skills(host).Stealth[1];
    await host.send('2.', reply('On.', '~ practice Stealth — a long night | gain: 3'));
    const at = host.ctx.chat.length - 1;
    await host.send('3.', reply('Taught.', '+ skill Stealth | rank: Master | desc: Walk in shadow'));
    assert.match(problems(host).join(), /already has Stealth/u);
    assert.deepEqual(skills(host).Stealth, ['Novice', first + 30]);
    await host.st.deleteMessage(at);
    assert.deepEqual(skills(host).Stealth, ['Novice', first]);
    live(host);
});

test('a skill taken out or renamed in Edit and rolled again: deleting the Edit\'s reply keeps the later roll', async t => {
    for (const change of [{ remove: true }, { name: 'Sneaking' }]) {
        const { host } = await begin(t);
        await host.send('1.', reply('Go.', STEALTH));
        await host.send('2.', 'Quiet.');
        const at = host.ctx.chat.length - 1;
        const id = row(host, 'stealth').id;
        await ui(host, 'skills.apply', { write: 'wr_edit0001', ...(change.remove ? { remove: [id] } : { skills: [{ id, name: change.name }] }) });
        const names = () => Object.values(host.head().domains.skills.skills).map(each => each.name).filter(name => name !== 'Archery');
        assert.deepEqual(names(), change.remove ? [] : ['Sneaking']);
        await host.send('3.', reply('Go.', STEALTH));
        // (renamed, it still answers to its old name: skills/former.js)
        assert.deepEqual(names(), change.remove ? ['Stealth'] : ['Sneaking']);
        const rolls = checks(host).length;
        await host.st.deleteMessage(at);
        assert.equal(checks(host).length, rolls, 'the roll stands');
        assert.equal(Object.values(host.head().domains.skills.skills).filter(each => each.name === 'Stealth').length, 1);
        live(host);
    }
});

test('a full list made room in Edit: deleting that reply keeps the later roll', async t => {
    const { host } = await begin(t);
    await ui(host, 'skills.apply', { write: 'wr_many0001', skills: Array.from({ length: MAX_SKILLS - 1 }, (_, at) => ({ name: `Trade ${at}` })) });
    await host.send('1.', 'Quiet.');
    const at = host.ctx.chat.length - 1;
    await ui(host, 'skills.apply', { write: 'wr_edit0001', remove: [row(host, 'trade 0').id] });
    await host.send('2.', reply('Go.', STEALTH));
    assert.ok(row(host, 'stealth'));
    await host.st.deleteMessage(at);
    assert.equal(checks(host).length, 1);
    assert.equal(Object.keys(host.head().domains.skills.skills).length, MAX_SKILLS);
    live(host);
});

test('an earlier reply given the roll on Re-read: the later reply that taught the skill does not block it', async t => {
    const { host } = await begin(t);
    await host.send('1.', 'Quiet.');
    const at = host.ctx.chat.length - 1;
    await host.send('2.', reply('Go.', STEALTH));
    host.ctx.chat[at].mes = reply('Go.', STEALTH);
    const done = await host.sdk.reread(at);
    assert.equal(done.ok, true, done.message);
    assert.equal(checks(host).length, 2);
    assert.equal(Object.keys(skills(host)).filter(name => name === 'Stealth').length, 1);
    live(host);
});
