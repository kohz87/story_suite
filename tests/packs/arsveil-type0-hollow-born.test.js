// The shipped Arsveil-Type0 world with the Ersveil game on a real host, a chat opened with the built card's second greeting (the 593 prologue, Hollow-born): the first prompt already has
// the reader's age, lasting note and rags with an empty purse, and fifteen years later the note still stands. The first greeting (611 waking) starts eighteen years on, in June, four months before the Thinning.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { castPlans } from '../../modules/cast/cast/index.js';
import { buildCard } from '../../packs/card-build.js';
import { greetingOf, reply, snapshot, sound } from '../modules/time/start-line/start.helpers.js';
import { newHost } from '../modules/world/daily/daily-host.helpers.js';

const read = folder => readFileSync(new URL(`../../examples/packs/${folder}/pack.json`, import.meta.url), 'utf8');
const WORLD = read('arsveil-type0');
const CARD = JSON.parse(buildCard(JSON.parse(WORLD)).json).data;
const GREETINGS = [CARD.first_mes, ...CARD.alternate_greetings];
const NOTE = 'always has looked 35 since September 593 and does not age';

const say = async (h, lines = []) => { castPlans.clear(); await h.send('Go on.', reply('Time passes.', lines)); };
const prompt = h => h.st.requests.at(-1).chat.map(message => message.content).join('\n');
const youLine = h => /^You: .*$/m.exec(prompt(h))?.[0] ?? '';
const purse = h => h.sdk.query('inventory.wallet').coin;

// A chat of the card whose shown greeting is the `n`th.
async function open(n) {
    const h = await newHost(true, {}, { modules: { 'story-director': { 'tracker.maxJump': 3650 } } }, WORLD);
    const game = await h.packs.packs.install(read('ersveil-game'), { origin: 'game.json' });
    assert.equal(game.ok, true, JSON.stringify(game.errors));
    await h.st.loadChat([greetingOf(...GREETINGS)]);
    if (n) await h.st.swipeTo(0, n);
    return h;
}

test('Hollow-born: 35, the note, rags and an empty purse from the first prompt to October 611, and replay agrees', async () => {
    const h = await open(1);
    try {
        assert.equal(purse(h), 40, 'the game\'s, until the first message');
        await say(h);
        assert.equal(youLine(h), `You: age 35; body an old bite scar; ${NOTE}; wears filthy rags`);
        assert.match(prompt(h), /^Wallet \(before this reply\): 0\b.*$/m);
        assert.doesNotMatch(prompt(h), /~ start/);
        assert.equal(purse(h), 0);
        assert.deepEqual(h.turn.problems().filter(item => item.code.startsWith('START_')), []);
        assert.deepEqual(h.sdk.query('scene.age').born, { year: 558, month: 9, day: 1 });
        await h.swipe(reply('Again.'));
        assert.match(youLine(h), /^You: age 35; .*does not age; wears filthy rags/, 'a swipe of the first reply');
        assert.equal(purse(h), 0);
        await say(h, ['~ you body: a bite scar and a burnt palm']);
        await say(h);
        assert.equal((await h.sdk.reread(4)).ok, true);
        await h.st.deleteMessage(2);
        await h.st.deleteMessage(1);
        assert.deepEqual([h.head().domains.scene.you.body, purse(h)], ['a bite scar and a burnt palm', 0]);
        await sound(h, 'swiped, read again and deleted');
        const today = () => h.sdk.query('director.time');
        for (const days of [3650, 2966]) await say(h, [`! time +${days}d`]);
        assert.deepEqual([today().parts.year, today().parts.month], [611, 10], JSON.stringify(today().parts));
        await say(h);
        assert.match(youLine(h), new RegExp(`^You: age (?:52|53); body a bite scar and a burnt palm; ${NOTE}; wears filthy rags`));
        await sound(h, 'eighteen years later');
        const before = snapshot(h);
        await h.st.loadChat(structuredClone(h.ctx.chat));
        assert.equal(snapshot(h), before, 'reload');
        const { you } = h.head().domains.scene;
        assert.deepEqual([you.always, you.outfit, you.body, purse(h)], [NOTE.slice(7), 'filthy rags', 'a bite scar and a burnt palm', 0]);
    } finally { h.done(); }
});

test('611 waking: the first greeting starts in June in the marsh, 52 and looking 35, with nothing; the Thinning opens on its day', async () => {
    const h = await open(0);
    try {
        await say(h);
        const at = () => h.sdk.query('director.time').parts;
        assert.deepEqual([at().year, at().month, at().day], [611, 6, 1]);
        assert.match(youLine(h), new RegExp(`^You: age 52; body starved thin, .*still Hollow-born; ${NOTE}; wears rotted rags`));
        assert.equal(purse(h), 0);
        assert.deepEqual(h.sdk.query('scene.age').born, { year: 559, month: 6, day: 1 });
        assert.deepEqual(h.turn.problems().filter(item => item.code.startsWith('START_')), []);
        const opened = () => JSON.stringify(h.head().domains.chronicle).includes('thinning-open');
        assert.equal(opened(), false, 'not yet');
        await sound(h, 'awake');
        await say(h, ['! time +123d']);
        await say(h);
        assert.equal(at().month, 10);
        assert.equal(opened(), true, 'the world stands as on 1 October');
        await sound(h, 'four months later');
    } finally { h.done(); }
});

test('Hollow-born: a purse the reader set before the first message stays', async () => {
    const h = await open(1);
    try {
        assert.equal((await h.sdk.command('wallet.set', { amount: 25 })).ok, true);
        await say(h);
        assert.equal(purse(h), 25);
        assert.match(youLine(h), /filthy rags/);
    } finally { h.done(); }
});
