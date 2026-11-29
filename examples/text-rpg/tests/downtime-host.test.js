// `+ downtime` through the real host with the story clock: line order, no double pay with a fight, the card, replay, swipe, middle delete, Re-read and replies stored before the rule.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rollCards } from '../src/module-parts/roll-cards.js';
import { BUY, astraOf, reply, slice, withAstra } from './helpers/host.js';
import { clockHost } from './helpers/clock-host.js';

const HUNT = '+ downtime Party — hunting | days: 7 | prey: common';
const WEEK = '! time +7 days';
const FOES = '+ foes rats | count: 2 | kind: common';
const TRY = '? try Astra | STR | ordinary';
const XP = '+ xp Party — two rats fall | foes: 2';
const OPEN = reply('The road.', ['~ time June 3, 1200, 08:00 am']);

async function started(t) {
    t.mock.method(console, 'warn', () => {});
    const host = await clockHost();
    t.after(() => host.close());
    await host.send('Hello.', OPEN);
    return host;
}
const xpOf = host => astraOf(host).xp;
const receiptsOf = (host, type) => host.store.receipts().map(entry => entry.receipt).filter(receipt => receipt.type === type);
const rebuilt = host => {
    const live = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live, 'rebuild == live');
};

test('the days are read after the time line wherever it is written, with no roll; rebuild, Re-read and swipe agree; the card shows it', async t => {
    const host = await started(t);
    await host.send('A week out.', reply('Days pass.', [HUNT, WEEK]));
    const at = host.ctx.chat.length - 1;
    assert.equal(xpOf(host), 35);
    const card = rollCards()['text-rpg-rolls'].for(host.head(), host.ctx.chat[at], { index: at, query: host.sdk.query });
    assert.equal(card.title, 'Earned');
    assert.match(card.rows.at(-1).text, /^Earned: Downtime: 7 days hunting \(common, even\): 35 xp\./);
    rebuilt(host);
    const live = JSON.stringify(slice(host));
    assert.equal((await host.turn.reread(at)).ok, true);
    assert.equal(JSON.stringify(slice(host)), live, 'Re-read == live');
    await host.swipe(reply('A short wait.', [WEEK.replace('7', '2'), HUNT]));
    assert.equal(xpOf(host), 10, 'the swipe counts its own days');
    rebuilt(host);
    await host.swipe(reply('No time at all.', [HUNT]));
    assert.equal(xpOf(host), 0);
    assert.equal(receiptsOf(host, 'capture.downtime').at(-1).summary, 'Downtime: 0 days: the clock did not move.');
    assert.deepEqual(host.store.problems(), []);
});

test('a middle delete takes back only that reply\'s downtime', async t => {
    const host = await started(t);
    await host.send('A week out.', reply('Days pass.', [HUNT, WEEK]));
    const middle = host.ctx.chat.length - 1;
    await host.send('Two days more.', reply('More days.', ['+ downtime Party — hauling | days: 2', '! time +2 days']));
    assert.equal(xpOf(host), 45);
    await host.st.deleteMessage(middle);
    await host.st.deleteMessage(middle - 1);
    assert.equal(xpOf(host), 10);
    rebuilt(host);
});

test('a reply with a fight pays the fight and no downtime, in every order of the lines', async t => {
    const orders = [[HUNT, FOES, TRY, XP, WEEK], [HUNT, XP, TRY, FOES, WEEK], [FOES, TRY, XP, HUNT, WEEK], [WEEK, XP, HUNT, FOES, TRY], [HUNT, WEEK, XP, FOES, TRY]];
    for (const lines of orders) {
        const host = await started(t);
        await host.send('Fight.', reply('Rats.', lines));
        const [fight] = receiptsOf(host, 'capture.xp');
        const [downtime] = receiptsOf(host, 'capture.downtime');
        assert.equal(downtime.data.why, 'fight', lines.join(' / '));
        assert.equal(xpOf(host), fight.data.amount, lines.join(' / '));
        assert.equal(fight.data.foes, 2);
        rebuilt(host);
        const live = JSON.stringify(slice(host));
        assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
        assert.equal(JSON.stringify(slice(host)), live, 'Re-read == live');
        assert.deepEqual(host.store.problems(), []);
    }
});

test('foes left standing stop downtime; once the narrator ends them, a later skip pays', async t => {
    const host = await started(t);
    await host.send('They come.', reply('Rats.', [FOES, TRY]));
    await host.send('We wait.', reply('Days.', [HUNT, WEEK]));
    assert.equal(xpOf(host), 0);
    await host.send('They run.', reply('Gone.', ['- foes rats']));
    await host.send('Later.', reply('The next day.', ['! time +1 days']));
    await host.send('A week out.', reply('Days pass.', [HUNT, WEEK]));
    assert.equal(xpOf(host), 35);
    rebuilt(host);
});

test('a reply stored before the rules keeps the downtime line unused on a Re-read, and rates its foes by the wider bands', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await withAstra(undefined, undefined, { level: 10, stats: { ...BUY, str: 16 } });
    t.after(() => host.close());
    const rated = () => Object.values(slice(host).foes.groups).map(group => group.threat);
    const wolves = reply('Wolves.', ['+ foes Wolves | count: 2 | kind: common', HUNT]);
    const marks = host.store.setRuleMarks;
    host.store.setRuleMarks = () => { throw new Error('old reply'); };
    await host.send('They come.', wolves);
    host.store.setRuleMarks = marks;
    const at = host.ctx.chat.length - 1;
    assert.deepEqual([rated(), receiptsOf(host, 'capture.downtime')], [[1], []], 'level 10: beneath by the wider bands; the downtime line is unused');
    const live = JSON.stringify(host.head().domains);
    assert.equal((await host.turn.reread(at)).ok, true);
    assert.equal(host.ctx.chat[at].extra.storySuite.rules, undefined);
    assert.deepEqual(rated(), [1]);
    assert.equal(JSON.stringify(host.head().domains), live);
    await host.swipe(wolves);
    assert.deepEqual(rated(), [2], 'a reply captured under the rules: even until level 15');
});
