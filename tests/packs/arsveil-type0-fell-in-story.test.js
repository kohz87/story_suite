// Arsveil-Type0: Bluewatch falls in the story, by the narrator's own world line. The pack's own fall does not come on top, word of it spreads and the survivors' events
// follow; built up again it can fall again. A real host with the pack; a swipe, a rebuild and a reload agree.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { aiMessage } from '../../testkit/index.js';
import { agrees, chronicle, dailyOf, newHost, reply } from '../modules/world/daily/daily-host.helpers.js';

const read = folder => readFileSync(new URL(`../../examples/packs/${folder}/pack.json`, import.meta.url), 'utf8');
const KEY = 'fallen@Bluewatch Village';
const fired = (host, id) => dailyOf(host)?.events?.[id]?.fired;

async function story(t) {
    const host = await newHost(true, {}, undefined, read('arsveil-type0'));
    t.after(() => host.done());
    assert.equal((await host.packs.packs.install(read('ersveil-game'), { origin: 'game.json' })).ok, true);
    await host.st.loadChat([aiMessage('<!-- ~ start CY 611-10-01 07:00 -->\nThe story begins.')]);
    await host.send('Go on.', reply('On.', ['~ place Auvoth']));
    return host;
}
const say = (host, ...lines) => host.send('Go on.', reply('On.', lines));

test('a fall the narrator tells sets the place fallen; the word of it and the survivors follow, and the pack\'s own fall never does', async t => {
    const host = await story(t);
    await say(host, "+ world Fire on Split-Pine — Auvoth's Guild Hall confirms the fall of Bluewatch Village and shuts the road | state: ongoing | place: Auvoth");
    assert.ok(chronicle(host).conditions[KEY], 'fallen at Bluewatch, not at Auvoth');
    assert.equal(chronicle(host).conditions['fallen@Auvoth'], undefined);
    await agrees(host, 'told');
    for (let n = 0; n < 8; n += 1) await say(host, '! time +10d');
    assert.ok(Number.isInteger(fired(host, 'bw-fall-told')));
    assert.ok(Number.isInteger(fired(host, 'bw-survivors-scatter')) && Number.isInteger(fired(host, 'auv-survivors-arrive')));
    assert.equal(fired(host, 'bw-bluewatch-falls'), undefined);
    await say(host, '~ world Fire on Split-Pine — Bluewatch Village has been rebuilt behind a stone wall | state: resolved');
    assert.equal(chronicle(host).conditions[KEY], undefined, 'it stands again');
    await say(host, '! time +2d');
    await say(host, '+ world Second Tide — Bluewatch falls to the beasts again | state: ongoing | place: Bluewatch Village');
    assert.ok(chronicle(host).conditions[KEY], 'and can fall again');
});

test('a fear or a threat of a fall sets nothing', async t => {
    const host = await story(t);
    await say(host, '+ world Fire on Split-Pine — The Watch fears the fall of Bluewatch Village | state: ongoing | place: Bluewatch Village');
    assert.equal(chronicle(host).conditions?.[KEY], undefined);
});
