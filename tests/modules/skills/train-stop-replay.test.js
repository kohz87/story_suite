// Training alone never passes Expert (rule mark trainMonths) when an earlier reply is edited, read again or deleted: the stop holds where replay lands the gain
// (ctx.stepped with `over`), for the reader and a companion; live, rebuild and Re-read agree, and practice still passes Expert.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply } from './host-setup.js';
import { abilityPoints, points, skip, start, train } from './train-months.helpers.js';

// Earlier practice (gain 1), then a skip that fills Expert, for the reader's Riding and Sai's Lightning.
async function filled(t, from = 80) {
    const made = await start(t, [{ name: 'Riding', rank: 'Expert', progress: from }]), { host } = made;
    await made.companion([{ name: 'Lightning', description: 'calls it down', rank: 3, progress: from }]);
    const practise = gain => [`~ practice Riding — a ditch | gain: ${gain}`, `~ practice Lightning — a storm | gain: ${gain} | who: Sai`];
    await host.send('1.', reply('A ride.', ...practise(1)));
    const early = made.last();
    await host.send('2.', skip('Aug 31, 1200', train('Riding', 900), train('Lightning', 900, 'Sai')));
    const skipAt = made.last();
    const now = () => [points(host, 'Riding'), abilityPoints(host, 'Lightning')];
    const agree = async (want, label) => {
        assert.deepEqual(now(), want, label);
        made.live(label);
        await made.reread(skipAt);
        assert.deepEqual(now(), want, `${label}: the skip read again`);
        made.live(`${label}, read again`);
    };
    return { ...made, early, practise, now, agree };
}

test('an earlier reply edited to practise more, then less: training rests at Expert 99', async t => {
    const { host, early, agree, reread } = await filled(t);
    await agree([399, 399], 'filled');
    for (const [from, to] of [['gain: 1', 'gain: 2'], ['gain: 2', 'gain: 1']]) {
        const message = host.ctx.chat[early];
        message.mes = message.mes.replaceAll(from, to);
        await reread(early);
        await agree([399, 399], to);
    }
    await host.st.loadChat(JSON.parse(JSON.stringify(host.ctx.chat)), 'copy');
    await agree([399, 399], 'loaded from its file');
});

test('an earlier reply deleted: the skip pays what a fresh telling would, up to the stop', async t => {
    const { host, early, now, live } = await filled(t, 70);
    assert.deepEqual(now(), [399, 399]);
    await host.st.deleteMessage(early);
    assert.deepEqual(now(), [393, 393], '370 and 30 at 75%: the whole gain, not the cut one');
    live('deleted');
});

test('an earlier reply that takes the skill to Master is not taken back by the skip after it', async t => {
    const { host, early, agree, reread } = await filled(t, 85);
    const message = host.ctx.chat[early];
    message.mes = message.mes.replaceAll('gain: 1', 'gain: 3');
    await reread(early);
    const past = [points(host, 'Riding'), abilityPoints(host, 'Lightning')];
    assert.ok(past.every(each => each > 400), String(past));
    await agree(past, 'at Master');
});

test('practice after the skip still passes Expert, and stays past it', async t => {
    const { host, practise, now, live } = await filled(t);
    await host.send('3.', reply('A race.', ...practise(2)));
    const past = now();
    assert.ok(past.every(each => each > 400), String(past));
    live('practised');
    await host.send('4.', skip('Sep 30, 1200', train('Riding', 900), train('Lightning', 900, 'Sai')));
    assert.deepEqual(now(), past);
    live('trained at Master');
});
