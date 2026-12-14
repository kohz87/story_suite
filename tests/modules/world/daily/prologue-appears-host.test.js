// A pack person's `appears` counts only in a chat that began with it: an older prologue chat whose pack gains the field plays and reads again as it did, and a new
// chat holds the person back through a swipe of reply one, a Re-read and a reload.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { castPlans } from '../../../../modules/cast/cast/index.js';
import { reply } from './daily-host.helpers.js';
import { check, host, lastIndex, packWith, person, play } from './prologue-fix.helpers.js';

const present = h => h.head().domains.scene.present;
const cast = h => h.head().domains.cast;
const met = (h, id) => Boolean(cast(h).people[`prologue:${id}`].met);
const LATE = '10 1, 611';
const people = ({ appears = null, born = '6 9, 601' } = {}) => [person('child', 'Pim', born), person('late', 'Merrin', '4 5'), person('later', 'Odo', '4 6')]
    .map(entry => (appears && entry.id !== 'child' ? { ...entry, appears } : entry));
const packOf = (version, options) => JSON.stringify({ ...JSON.parse(packWith({ cast: people(options) })), version });

for (const born of ['6 9, 611', '6 9']) {
    test(`an older chat whose pack gains "appears" stays as it was, met and not met (Pim's birthday ${born})`, async () => {
        const h = await host({ years: 1, pack: packOf('1.0.0', { born }) });
        const unborn = born === '6 9, 611';
        await play(h, ['+ present Merrin']);
        await play(h, ['+ present Merrin']);
        await play(h);
        assert.equal(met(h, 'late'), true);
        assert.deepEqual([cast(h).prologue, cast(h).appears], [unborn ? true : undefined, undefined]);
        const before = structuredClone(h.head().domains.scene);
        assert.equal((await h.packs.packs.install(packOf('1.0.1', { born, appears: LATE }), { origin: 'pack.json' })).ok, true);
        for (const index of [lastIndex(h), 4, 2]) assert.equal((await h.sdk.reread(index)).ok, true);
        assert.deepEqual(h.head().domains.scene, before, 'read again under the new pack');
        await play(h, ['+ present Merrin, Odo, Pim']);
        assert.deepEqual(present(h), unborn ? ['Merrin', 'Odo'] : ['Merrin', 'Odo', 'Pim']);
        assert.deepEqual([cast(h).prologue, cast(h).appears], [unborn ? true : undefined, undefined], 'the pack\'s new version sends no flag');
        assert.equal(cast(h).people['prologue:later'].ver, '1.0.1', 'and was taken in');
        await play(h);
        await check(h, 'an older chat');
        h.done();
    });
}

test('a new chat holds them back after a swipe of reply one, a Re-read and a reload, until the day', async () => {
    const h = await host({ years: 1, pack: packOf('1.0.0', { appears: LATE, born: '6 9' }) });
    await play(h, ['+ present Merrin']);
    const held = label => assert.deepEqual([present(h), cast(h).prologue, cast(h).appears], [[], true, true], label);
    held('reply one');
    castPlans.clear();
    await h.swipe(reply('Again.', ['~ place Highmark', '+ present Merrin']));
    held('a swipe of it');
    assert.equal((await h.sdk.reread(2)).ok, true);
    held('read again');
    await h.st.loadChat(structuredClone(h.ctx.chat));
    held('reloaded');
    await play(h, ['+ present Odo']);
    held('reply two');
    await check(h, 'held back');
    for (let n = 0; n < 7; n += 1) await play(h, ['! time +60d']);
    await play(h, ['+ present Merrin, Odo']);
    assert.deepEqual(present(h), ['Merrin', 'Odo']);
    await check(h, 'the day has come');
    h.done();
});

test('"+ present" written before the "! time" that reaches the day is refused in that reply and accepted in the next', async () => {
    const h = await host({ years: 1, pack: packOf('1.0.0', { appears: '11 1, 610' }) });
    await play(h, ['+ present Merrin', '! time +40d']);
    assert.deepEqual(present(h), []);
    assert.equal((await h.sdk.reread(lastIndex(h))).ok, true);
    assert.deepEqual(present(h), []);
    await play(h, ['+ present Merrin']);
    assert.deepEqual(present(h), ['Merrin']);
    await check(h, 'the next reply');
    h.done();
});
