// The pack's start place and the prologue: a new chat set to begin years before the world's start date does not keep it (the first replies say where the story is);
// a chat on the date keeps it, and so does a chat whose seed was stored before this (no `leaveStart` on it).
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { aiMessage } from '../../../../testkit/index.js';
import { castPlans } from '../../../../modules/cast/cast/index.js';
import { leaveStartPlace } from '../../../../modules/scene/start-leave.js';
import { seedHook } from '../../../../modules/time/tracker/seed.js';
import { buildGeo } from '../../../../modules/world/daily/geo.js';
import { reachTag } from '../../../../modules/world/world/news-rumour.js';
import { reply } from './daily-host.helpers.js';
import { check, host, packWith } from './prologue-fix.helpers.js';

const START = Object.freeze({ name: 'Bluewatch', kind: 'village', region: 'The March' });
const PACK = (() => {
    const pack = JSON.parse(packWith());
    pack.placeIds = true;
    pack.content.places.forEach(place => { place.id = place.name.toLowerCase(); });
    pack.content.start.place = 'bluewatch';
    return JSON.stringify(pack);
})();

// A chat opened with the pack already installed, as a reader's new chat is.
async function opened(years) {
    const h = await host({ years, pack: PACK });
    await h.st.loadChat([aiMessage('You wake.')]);
    assert.deepEqual(h.sdk.query('scene.place'), START, 'a new chat is given the start place');
    return h;
}
const say = async (h, lines = []) => { castPlans.clear(); await h.send('Go on.', reply('The day passes.', lines)); };
const place = h => h.sdk.query('scene.place').name;
const seed = h => h.sdk.receipts().find(entry => entry.receipt.type === 'director.seed').receipt;

test('a prologue chat does not keep the start place; swipe, Re-read, rebuild and a fresh load agree', async () => {
    const h = await opened(2);
    await say(h);
    assert.equal(place(h), '');
    assert.equal(seed(h).data.yearsBefore, 2);
    await h.swipe(reply('Again.'));
    assert.equal(place(h), '', 'a swipe of the first reply');
    assert.equal((await h.sdk.reread(2)).ok, true);
    assert.equal(place(h), '', 'a Re-read of the first reply');
    await say(h, ['~ place Highmark']);
    assert.equal(place(h), 'Highmark', 'the story says where it is');
    await say(h);
    await h.st.deleteMessage(4);
    assert.equal(place(h), '', 'a middle delete of the reply that named a place');
    await check(h, 'prologue place');
    // A fresh host with the same pack reads the chat to the same scene.
    const again = await host({ years: 2, pack: PACK });
    await again.st.loadChat(structuredClone(h.ctx.chat));
    assert.deepEqual(again.sdk.query('scene.place'), h.sdk.query('scene.place'), 'a fresh load');
    again.done();
    h.done();
});

test('with no place yet, news of a minor happening is still readable', () => {
    const geo = buildGeo({ places: [{ id: 'bluewatch', name: 'Bluewatch', region: 'The March' }] });
    assert.equal(reachTag(geo, 'world', { name: 'Bluewatch', group: 'Bluewatch', region: 'The March' }, null, true), 'fact');
});

test('a chat on the start date keeps the start place', async () => {
    const h = await opened(0);
    await say(h);
    assert.deepEqual(h.sdk.query('scene.place'), START);
    await check(h, 'start date');
    h.done();
});

test('the seed asks to leave the place only for a prologue under the prologueStart mark', () => {
    const query = name => (name === 'packs.calendar' ? { builtIn: true, world: 'w', pack: null, months: [], start: { year: 611, month: 'October', day: 1, hour: 7 } } : null);
    const asked = (years, marked) => seedHook({ state: { domains: { director: { time: { minutes: null } } }, meta: {} }, settings: { prologueYears: years }, query, chat: { readers: 1 }, rule: name => marked && name === 'prologueStart' }).commands[0].payload;
    assert.deepEqual(asked(2, true), { yearsBefore: 2, leaveStart: true });
    assert.deepEqual(asked(2, false), { yearsBefore: 2 }, 'an older chat');
    assert.deepEqual(asked(0, true), {});
});

test('only the untouched start place is cleared: a place the story or the reader set stays', () => {
    for (const [now, want] of [[START, ''], [{ ...START, name: 'Highmark' }, 'Highmark'], [{ ...START, kind: 'town' }, 'Bluewatch']]) {
        const scene = { place: { ...now }, present: [] };
        leaveStartPlace({ draft: () => scene }, { place: START });
        assert.equal(scene.place.name, want);
    }
});
