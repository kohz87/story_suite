// A haul left at a spot by its own name alone ("Grass-Plain Camp" for "Eastern Flats / Grass-Plain Camp") is in reach there, also for a reply that
// packs it up and moves on (owner, 29 Dec).
import test from 'node:test';
import assert from 'node:assert/strict';
import { sameSpot } from '../../../modules/inventory/near-spot.js';
import { reply, notUsed, stacksNamed, fresh } from './bag-flow.helpers.js';
import { same } from './cartload.helpers.js';
import { unmarked } from '../skills/skills-pass-helpers.js';

const CAMP = 'Grass-Plain Camp';
const HAUL = ['+ item Cracked oats | qty: 20 | weight: 4', `- item Cracked oats | qty: 20 | left at: ${CAMP}`, '+ item Tarred rope | qty: 2', `- item Tarred rope | qty: 2 | left at: ${CAMP}`];
const ON = ['+ mount Ash handcart | kind: cart | where: with the party', `+ item Cracked oats | qty: 20 | from: ${CAMP}`, '~ item Cracked oats | qty: 19 | on: Ash handcart', `+ item Tarred rope | qty: 2 | from: ${CAMP} | on: Ash handcart`,
    '~ place Eastern Flats / Hawthorn Hollow | kind: wild'];
const row = (host, name) => stacksNamed(host, name).map(stack => [stack.qty, stack.place ?? '', stack.on ?? '']);

test('what was left at a spot by its own name is picked up by the reply that leaves it; an older reply is read as before', async t => {
    for (const marked of [true, false]) {
        const host = await fresh(t);
        await host.send('Haul.', reply('The slough.', ['~ place Tollhouse / Back Slough | kind: wild', ...HAUL]));
        await host.send('Rest.', reply('The camp.', [`~ place Eastern Flats / ${CAMP} | kind: wild`]));
        if (!marked) unmarked(host, 'spotName');
        await host.send('Load up.', reply('On.', ON));
        if (!marked) {
            assert.match(notUsed(host).join('\n'), /out of reach/);
            // the way out for a haul an older reply left behind: the things written anew
            await host.send('On.', reply('Still.', ['+ item Tarred rope | qty: 2 | on: Ash handcart']));
            assert.deepEqual(row(host, 'Tarred rope').filter(each => each[2]), [[2, '', 'm:ash handcart']]);
            continue;
        }
        assert.deepEqual(notUsed(host), []);
        assert.deepEqual(row(host, 'Cracked oats'), [[19, '', 'm:ash handcart']]);
        assert.deepEqual(row(host, 'Tarred rope'), [[2, '', 'm:ash handcart']]);
        await same(t, host, 'packed up');
    }
});

test('a haul somewhere else stays out of reach, and a one-word name is no spot', async t => {
    const host = await fresh(t);
    await host.send('Haul.', reply('The slough.', ['~ place Tollhouse / Back Slough | kind: wild', ...HAUL]));
    await host.send('Load up.', reply('Far off.', ['~ place Eastern Flats / Hawthorn Hollow | kind: wild', `+ item Tarred rope | qty: 2 | from: ${CAMP}`]));
    assert.match(notUsed(host).join('\n'), /out of reach/);
    assert.deepEqual([sameSpot('Weir / Inn', 'Inn'), sameSpot('Weir / Old Inn', 'the Old Inn'), sameSpot('Weir / Old Inn', 'Lock / Old Inn'), sameSpot('Old Inn', 'Old Inn')], [false, true, false, false]);
});
