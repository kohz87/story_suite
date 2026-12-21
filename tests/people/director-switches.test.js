// The Director's three switches together: with all off nothing of them reaches a prompt or the store; on, Diagnostics has counts alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSbPort } from '../../ui/port/sb-port.js';
import { buildSelectors } from '../../ui/select/build.js';
import { livesSuite } from './helpers/lives-suite.js';
import { OREN, TEMIWA, people } from './helpers/ready-suite.js';
import { signsSuite, SIGNS } from './helpers/signs-suite.js';
import { steady } from './helpers/steady-random.js';

const BRIDGE = 'ev_bridge01';
const withGoals = () => { const all = people(); all.npc_oren.goal = 'copy the old rite'; all.npc_temiwa.goal = 'find her sister'; return all; };

// People who could tell a secret, a world event heard here, goals, a day passing, a swipe, a Continue and a Re-read: all that the switches would act on.
const story = options => steady(async () => {
    const s = await livesSuite({ records: withGoals(), trust: { Oren: 12, 'Sister Temiwa': 12 }, secrets: false, news: false, lives: false, ...options });
    s.stand(['Oren', 'Temiwa']);
    await s.write();
    await s.happen(BRIDGE);
    await s.reply(['~ npc Oren | trust: +1']);
    await s.reply([], ['Oren']);
    await s.pass(1);
    await s.swipe(['~ time +2d']);
    await s.reply([], ['Oren', 'Temiwa']);
    await s.cont(' On.');
    await s.host.turn.reread(s.host.store.headIndex());
    await s.reply();
    return { s, prompts: s.host.st.promptLog.map(entry => [entry.key, entry.value]) };
});

test('all off: every prompt byte-identical, the pulse\'s rolls too, and nothing stored', async () => {
    const without = await story({ part: false });
    const off = await story({});
    assert.ok(without.prompts.some(([, value]) => /World this reply:/.test(value ?? '')), 'the pulse is on');
    assert.deepEqual(off.prompts, without.prompts);
    assert.deepEqual([off.s.ready(), off.s.lv()], [undefined, undefined]);
    const stored = ({ s }) => JSON.stringify(s.host.head().domains);
    assert.equal(stored(off), stored(without));
    const on = await story({ secrets: true, news: true, lives: true });
    assert.notDeepEqual(on.prompts, without.prompts);
});

test('status shows counts only: a line for each switch that is on, the signs only where the pack has some', async () => {
    const page = s => {
        const tools = { problems: () => [], sent: () => null, replies: () => [], blocked: () => null };
        return createSbPort({ sdk: s.host.sdk, writes: { settings: s.host.settings, features: s.host.features }, tools, selectors: buildSelectors(() => s.host.ctx, s.host.sdk, tools) }).view('diagnostics').director;
    };
    const s = await signsSuite({ trust: { Oren: 0, 'Sister Temiwa': 0 }, news: true, settings: { 'lives.on': true } });
    await s.say([]);
    await s.happen(BRIDGE);
    await s.happen('ev_bridge02', { name: 'The long tower burns · June 1, 1200', summary: 'The long tower of Bluewatch burns.' });
    assert.deepEqual(page(s), [
        'Director: on. 2 people with secrets met, 0 ready. Asked 0, told 0, held 0, missed 0. Signs shown 1.',
        'World news: on. 2 waiting. Asked 0, told 0, held 0, missed 0, dropped 0.',
        'Made-up secrets: on. 0 written, 0 told. This session: 0 calls, 0 saved, 0 failed.',
        'Background lives: on. 0 people moved on, 0 told.',
    ]);
    for (let i = 0; i < 5; i += 1) await s.say(['~ npc Oren | trust: +1']);
    assert.match(page(s)[1], /^World news: on\. 2 waiting\. Asked 2, told 0, held 0, missed 2, dropped 0\.$/);
    const all = JSON.stringify(page(s));
    for (const word of ['Oren', 'Temiwa', 'npc_', 'sec_', 'ev_', ...Object.values(SIGNS), ...[...OREN, ...TEMIWA].map(note => note.text)]) assert.equal(all.includes(word), false, word);
    for (const key of ['ready.on', 'ready.news', 'lives.on']) s.set(key, false);
    assert.deepEqual(page(s), []);
    const bare = await signsSuite({ signs: {} });
    assert.deepEqual(page(bare), ['Director: on. 2 people with secrets met, 2 ready. Asked 1, told 0, held 0, missed 1.', 'Made-up secrets: on. 0 written, 0 told. This session: 0 calls, 0 saved, 0 failed.']);
});
