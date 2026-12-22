// Training alone never passes Expert (rule mark trainMonths) when an earlier reply is edited, read again or deleted: the stop holds where replay lands the gain
// (ctx.stepped with `over`), for the reader and a companion; live, rebuild and Re-read agree, and practice still passes Expert.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply } from './host-setup.js';
import { abilityFields } from '../../../modules/people/meters/npc-lines-parts/abilities.js';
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

// NPC State's `~ npc Sai | learns: …`, as its meters send it: the real parser of the ability words, then the real people.fields.
const npc = { id: 'fake-npc', name: 'Fake NPC lines', version: '1.0.0', capture: { kinds: { npc: { grammar: '~ npc NAME' } },
    apply: (ctx, line) => ctx.call('people.fields', { id: 'npc_sai', fields: abilityFields(line.labels, ctx.read('people').npcs.npc_sai, true).set }) } };

// Sai's Frostcall at the rank an earlier reply gives it (by a `learns:` line, or by the dossier's row changed on that reply when they had it before, `from`), (with `practised`, practice in between), then four years of training.
async function learned(t, { from = null, rank, practised }) {
    const made = await start(t, [], [npc]), { host } = made;
    const row = (at, progress) => [{ name: 'Frostcall', description: 'calls ice', rank: at, progress }];
    await made.companion(from ? row(...from) : []);
    await host.send('1.', from ? 'Ice.' : reply('Ice.', `~ npc Sai | learns: Frostcall (${rank}) — calls ice`));
    const early = made.last();
    if (from) await made.companion(row(rank, 0));
    assert.equal(abilityPoints(host, 'Frostcall'), 200, 'Adept as the skip begins');
    if (practised) await host.send('2.', reply('A storm.', '~ practice Frostcall — a storm | gain: 1 | who: Sai'));
    await host.send('3.', skip('June 2, 1204', train('Frostcall', 900, 'Sai')));
    const now = () => abilityPoints(host, 'Frostcall');
    assert.equal(now(), 399, 'trained to the stop');
    return { ...made, early, now };
}

test('an earlier reply edited to teach a companion\'s ability at another rank: training still rests at Expert 99, a first gain too', async t => {
    for (const practised of [false, true]) {
        const { host, early, now, reread, live, last } = await learned(t, { rank: 'Adept', practised });
        const message = host.ctx.chat[early];
        message.mes = message.mes.replace('Adept', 'Expert');
        await reread(early);
        assert.equal(now(), 399, `practised ${practised}: edited`);
        live('edited');
        await reread(last());
        assert.equal(now(), 399, 'the skip read again');
        live('read again');
    }
});

test('an earlier change of a companion\'s ability\'s own rank deleted: training still rests at Expert 99, a first gain too', async t => {
    for (const practised of [false, true]) {
        const { host, early, now, reread, live, last } = await learned(t, { from: [3, 60], rank: 2, practised });
        await host.st.deleteMessage(early);
        assert.equal(now(), 399, `practised ${practised}: deleted`);
        live('deleted');
        await reread(last());
        assert.equal(now(), 399, 'the skip read again');
        live('read again');
    }
});

test('the reply that taught a companion\'s ability deleted, and the ability learned again: the training that stood on it adds nothing', async t => {
    for (const [rank, want] of [['Adept', 200], ['Expert', 300]]) {
        const { host, early, now, reread, live, last } = await learned(t, { rank: 'Adept' });
        const skipAt = last();
        await host.st.deleteMessage(early);
        await host.send('4.', reply('Ice again.', `~ npc Sai | learns: Frostcall (${rank}) — calls ice`));
        assert.equal(now(), want, rank);
        live('learned again');
        for (const at of [last(), skipAt - 1]) {
            await reread(at);
            assert.equal(now(), want, `${rank}: read again`);
            live('read again');
        }
    }
});

// (a stand-in for a story change of the rank of an ability they have, which no `~ npc` line makes: the real people.write, as the dossier's sender calls it)
const ranker = { id: 'fake-rank', name: 'Fake rank line', version: '1.0.0', capture: { kinds: { rankup: { grammar: '~ rankup NAME' } }, apply: (ctx, line) => {
    const view = structuredClone({ v: 1, order: ctx.read('people').order, npcs: ctx.read('people').npcs });
    view.npcs.npc_sai.abilities.find(row => row.name === line.name).rank = Number(line.labels.to);
    return ctx.call('people.write', { v: 1, source: { sid: ctx.source.sid, swipeKey: ctx.source.swipeKey }, view });
} } };

test('one reply that teaches an ability and trains it keeps the training: live, rebuild, Re-read, reload and swipe', async t => {
    const learns = (name, rank) => `~ npc Sai | learns: ${name} (${rank}) — calls it`;
    for (const [label, lines, want, had = []] of [
        ['one', [learns('Frostcall', 'Adept'), train('Frostcall', 900, 'Sai')], { Frostcall: 399 }],
        ['two', [learns('Frostcall', 'Adept'), learns('Emberhand', 'Expert'), train('Frostcall', 900, 'Sai'), train('Emberhand', 900, 'Sai')], { Frostcall: 362, Emberhand: 399 }],
        ['rank raised', ['~ rankup Frostcall | to: 3', train('Frostcall', 900, 'Sai')], { Frostcall: 399 }, [{ name: 'Frostcall', description: 'calls ice', rank: 1, progress: 0 }]],
        ['rank lowered', ['~ rankup Frostcall | to: 2', train('Frostcall', 900, 'Sai')], { Frostcall: 399 }, [{ name: 'Frostcall', description: 'calls ice', rank: 4, progress: 0 }]],
    ]) {
        const { host, companion, reread, live } = await start(t, [], [npc, ranker]);
        await companion(had);
        const now = () => Object.fromEntries(Object.keys(want).map(name => [name, abilityPoints(host, name)]));
        const agree = async how => {
            assert.deepEqual(now(), want, `${label}: ${how}`);
            live(how);
            await reread();
            assert.deepEqual(now(), want, `${label}: ${how}, read again`);
            live(`${how}, read again`);
        };
        await host.send('1.', skip('June 2, 1204', ...lines));
        await agree('live');
        await host.st.loadChat(JSON.parse(JSON.stringify(host.ctx.chat)), `copy ${label}`);
        await agree('reloaded');
        await host.swipe(skip('June 2, 1204', ...lines));
        await agree('swiped');
        await host.cont(`\n${reply('Later.', train('Frostcall', 900, 'Sai'))}`);
        await agree('continued');
    }
});
