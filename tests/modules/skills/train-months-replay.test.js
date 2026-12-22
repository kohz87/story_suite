// The rule mark trainMonths (owner, 22 Dec): one skip has one pool however the reply came to its lines, and live, rebuild, Re-read, a swipe, a deleted
// earlier reply and a Continue agree. A reply whose train lines or clock were edited is split anew.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply } from './host-setup.js';
import { abilityPoints, all, points, receipts, skip, start, train } from './train-months.helpers.js';

// (all of the state but the weather's own revision, which any Re-read after a Continue moves, with or without a train line)
const domains = host => { const out = structuredClone(host.head().domains); delete out.scene?.weather?.rev; return JSON.stringify(out); };
async function same({ host, live, reread }, label) {
    live(label);
    const before = domains(host);
    await reread();
    assert.equal(domains(host), before, `${label}: Re-read == live`);
    await reread();
    assert.equal(domains(host), before, `${label}: read again twice`);
    live(`${label}, read again`);
}

test('a Continue opens no second pool: its lines get what is left, at least 1 each, and a skill already trained nothing', async t => {
    const made = await start(t), { host } = made;
    await host.send('1.', skip('Aug 31, 1200', train('Stealth', 900)));
    assert.deepEqual(all(host), [30, 0, 0]);
    await host.cont(`\n${reply('More.', train('Lockpicking', 90), train('Stealth', 90), train('Tracking', 90))}`);
    assert.deepEqual(all(host), [30, 1, 1]);
    await same(made, 'continue');
});

test('a Continue that moves the clock on shares only the added time, also after a second one', async t => {
    const made = await start(t), { host } = made;
    await host.send('1.', skip('July 2, 1200', train('Stealth', 900)));
    await host.cont(`\n${skip('Aug 31, 1200', train('Lockpicking', 900))}`);
    assert.deepEqual(all(host), [10, 20, 0]);
    await same(made, 'one');
    await host.cont(`\n${skip('Sep 30, 1200', train('Tracking', 900))}`);
    assert.deepEqual(all(host), [10, 20, 10]);
    await same(made, 'two');
});

test('a short skip continued pays no second point', async t => {
    const made = await start(t), { host } = made;
    await host.send('1.', skip('June 5, 1200', train('Stealth', 3)));
    await host.cont(`\n${reply('More.', train('Tracking', 3))}`);
    assert.deepEqual(all(host), [1, 0, 0]);
    const told = () => assert.match(receipts(host).findLast(receipt => receipt.type === 'capture.train').summary, /this skip's one point is already given/u);
    told();
    await same(made, 'short');
    told();
});

test('a block cut off in a line and finished by a Continue', async t => {
    const made = await start(t), { host } = made;
    await host.send('1.', '<Changes>\n~ time Aug 31, 1200, 08:00 am\n~ train Stealth | sessions: 40\n~ train Lockpicking | sessions: 40\n~ train Trac');
    await host.cont('king | sessions: 40\n</Changes>');
    assert.deepEqual(all(host), [15, 15, 1]);
    await same(made, 'cut off');
});

test('a companion trained in a Continue has their own pool, and only one', async t => {
    const made = await start(t), { host } = made;
    await made.companion([{ name: 'Singing', description: '' }, { name: 'Cooking', description: '' }]);
    await host.send('1.', skip('Aug 31, 1200', train('Stealth', 900), train('Singing', 900, 'Sai')));
    await host.cont(`\n${reply('More.', train('Cooking', 900, 'Sai'))}`);
    assert.deepEqual([points(host, 'Stealth'), abilityPoints(host, 'Singing'), abilityPoints(host, 'Cooking')], [30, 30, 1]);
    await same(made, 'companion');
});

test('a swipe pays as a fresh reply', async t => {
    const made = await start(t), { host } = made;
    await host.send('1.', skip('Aug 31, 1200', train('Stealth', 900)));
    await host.swipe(skip('Aug 31, 1200', train('Stealth', 900), train('Tracking', 900)));
    assert.deepEqual(all(host), [15, 0, 15]);
    await same(made, 'swipe');
});

test('an earlier reply deleted: the skip keeps its pay, on a Re-read too, and with the stop at Expert met', async t => {
    const made = await start(t, [{ name: 'Riding', rank: 'Expert', progress: 80 }]), { host } = made;
    await host.send('1.', skip('July 2, 1200', train('Tracking', 900)));
    const early = made.last();
    await host.send('2.', skip('Aug 31, 1200', train('Stealth', 900)));
    await host.send('3.', skip('Aug 26, 1201', train('Riding', 900)));
    assert.deepEqual([...all(host), points(host, 'Riding')], [20, 0, 10, 399]);
    await host.st.deleteMessage(early);
    assert.deepEqual([...all(host), points(host, 'Riding')], [20, 0, 0, 399]);
    await same(made, 'deleted');
    const before = domains(host);
    await made.reread(early + 1);
    assert.equal(domains(host), before, 'the skip after the deleted reply pays what it paid');
    await host.st.deleteMessage(made.last());
    await host.st.deleteMessage(made.last());
    assert.deepEqual([...all(host), points(host, 'Riding')], [20, 0, 0, 380]);
    made.live('the last skip gone');
});

test('an edited reply is split anew: a line taken out, a line put in, another date', async t => {
    const made = await start(t), { host } = made;
    await host.send('1.', skip('Aug 31, 1200', train('Stealth', 900), train('Tracking', 900)));
    const message = host.ctx.chat.at(-1);
    const edit = async (from, to) => { assert.ok(message.mes.includes(from)); message.mes = message.mes.replace(from, to); await made.reread(); };
    await edit(`\n${train('Tracking', 900)}`, '');
    assert.deepEqual(all(host), [30, 0, 0]);
    await edit(train('Stealth', 900), `${train('Stealth', 900)}\n${train('Lockpicking', 1800)}`);
    assert.deepEqual(all(host), [10, 20, 0]);
    await edit('Aug 31, 1200', 'July 2, 1200');
    assert.deepEqual(all(host), [3, 7, 0]);
    await same(made, 'edited');
});

test('a Continue that moves the clock without training the same person changes no pay, live or read again', async t => {
    for (const [name, first, more, want] of [
        ['only the clock', [train('Stealth', 900)], [], [10, 0]],
        ['only a companion', [train('Stealth', 900)], [train('Singing', 900, 'Sai')], [10, 30]],
    ]) {
        const made = await start(t), { host } = made;
        await made.companion([{ name: 'Singing', description: '' }]);
        await host.send('1.', skip('July 2, 1200', ...first));
        await host.cont(`\n${skip('Aug 31, 1200', ...more)}`);
        assert.deepEqual([points(host, 'Stealth'), abilityPoints(host, 'Singing')], want, name);
        await same(made, name);
    }
    const made = await start(t), { host } = made;
    await host.send('1.', reply('They train.', train('Stealth', 900)));
    await host.cont(`\n${skip('Aug 31, 1200')}`);
    assert.deepEqual(all(host), [1, 0, 0], 'trained first, the clock moved after');
    await same(made, 'clock after');
});

test('a Continue\'s date edited back to the first part\'s splits the shorter skip anew', async t => {
    const made = await start(t), { host } = made;
    await host.send('1.', skip('July 2, 1200', train('Stealth', 900)));
    await host.cont(`\n${skip('Aug 31, 1200', train('Lockpicking', 900))}`);
    assert.deepEqual(all(host), [10, 20, 0]);
    const message = host.ctx.chat.at(-1);
    message.mes = message.mes.replace('Aug 31, 1200', 'July 2, 1200');
    await made.reread();
    assert.deepEqual(all(host), [5, 5, 0]);
    await same(made, 'edited back');
});
