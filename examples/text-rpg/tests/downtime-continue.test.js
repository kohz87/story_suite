// A Continue is the same reply in a later batch: a fight (or a fall) it adds after the reply's downtime paid takes that pay back, so live, rebuild and Re-read end equal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rollCards } from '../src/module-parts/roll-cards.js';
import { BUY, astraOf, reply, slice } from './helpers/host.js';
import { HUNT, WEEK, FOES, TRY, XP, receiptsOf, rebuilt, rereadSame, started } from './helpers/downtime-play.js';

const more = (host, lines) => host.cont(`\n${reply('And then.', lines)}`);
const xpOf = host => astraOf(host).xp;
const lastOf = (host, type) => receiptsOf(host, type).at(-1).summary;
const cardOf = host => {
    const at = host.ctx.chat.length - 1;
    return rollCards()['text-rpg-rolls'].for(host.head(), host.ctx.chat[at], { index: at, query: host.sdk.query }).rows.at(-1).text;
};
// No Problems, and rebuild and Re-read both give the live state.
const same = async (host, message) => {
    assert.deepEqual(host.store.problems(), [], message);
    rebuilt(host);
    await rereadSame(host);
};

test('foes, a roll and fight xp added by a Continue take the downtime pay back: 35 then a fight of 20 is 20 live, on rebuild and on Re-read', async t => {
    const host = await started(t);
    await host.send('A week out.', reply('Days pass.', [WEEK, HUNT]));
    assert.equal(xpOf(host), 35);
    await more(host, [FOES, TRY, XP]);
    const [fight] = receiptsOf(host, 'capture.xp');
    assert.deepEqual([fight.data.amount, xpOf(host)], [20, 20]);
    assert.match(lastOf(host, 'capture.foes'), /Downtime pay taken back \(a fight in this reply\): Astra −35 xp\.$/);
    assert.match(cardOf(host), /Downtime: 7 days .*35 xp\..*Downtime pay taken back/);
    assert.doesNotMatch(fight.summary, /taken back/, 'taken back once');
    await same(host);
    assert.equal(xpOf(host), fight.data.amount);
});

test('the party is rated without the pay the Continue takes back, as a Re-read rates it', async t => {
    const host = await started(t, { level: 4, stats: { ...BUY, str: 10 } });
    await host.send('Weeks out.', reply('Weeks pass.', ['! time +30 days', '+ downtime Party — hunting | days: 30 | prey: common']));
    assert.ok(xpOf(host) >= 400, 'level 5 after the skip');
    await more(host, ['+ foes wolves | count: 2 | kind: common']);
    assert.equal(xpOf(host), 300);
    assert.equal(slice(host).foes.groups.wolves.threat, 2, 'even at level 4, not beneath at level 5');
    await same(host);
});

// A rat left standing and then left alone for two days: gone for downtime when the next reply begins, yet a line can still end it or count it down.
async function leftBehind(t) {
    const host = await started(t);
    await host.send('They come.', reply('Rats.', [FOES, TRY, '+ xp Party — one rat falls | foes: 1']));
    await host.send('Days.', reply('Later.', ['! time +2 days']));
    const before = xpOf(host);
    await host.send('A week out.', reply('Days pass.', [WEEK, HUNT]));
    assert.equal(xpOf(host), before + 35);
    return { host, before };
}

test('a Continue that only ends foes left from days ago takes the pay back', async t => {
    const { host, before } = await leftBehind(t);
    await more(host, ['- foes rats']);
    assert.equal(xpOf(host), before);
    assert.match(lastOf(host, 'capture.foes'), /taken back/);
    assert.match(cardOf(host), /taken back/, 'the card of a reply with no roll says it too');
    rebuilt(host);
    await rereadSame(host);
});

test('a Continue whose + xp only counts down foes left from days ago, with no roll, takes the pay back', async t => {
    const { host, before } = await leftBehind(t);
    await more(host, ['+ xp Party — the last rat falls | foes: 1 | group: rats']);
    assert.equal(xpOf(host), before);
    assert.match(lastOf(host, 'capture.xp'), /taken back/);
    rebuilt(host);
    await rereadSame(host);
});

test('the fight first and downtime in the Continue still pays no downtime', async t => {
    const host = await started(t);
    await host.send('Fight.', reply('Rats.', [FOES, TRY, XP]));
    const before = xpOf(host);
    await more(host, [WEEK, HUNT]);
    assert.equal(xpOf(host), before);
    assert.equal(receiptsOf(host, 'capture.downtime').at(-1).data.why, 'fight');
    await same(host);
});

test('a companion who joined earlier is taken back too, and deleting the reply they joined in keeps the rest; a swipe starts clean', async t => {
    const host = await started(t);
    await host.send('A friend.', reply('Mara joins.', ['+ companion Mara | level: 1']));
    const join = host.ctx.chat.length - 1;
    await host.send('A week out.', reply('Days pass.', [WEEK, HUNT]));
    await more(host, [FOES, TRY, XP]);
    const paid = receiptsOf(host, 'capture.xp').at(-1).data.amount;
    const mara = () => Object.values(slice(host).members).find(member => member.name === 'Mara');
    assert.deepEqual([xpOf(host), mara().xp], [paid, paid]);
    await same(host);
    await host.st.deleteMessage(join);
    await host.st.deleteMessage(join - 1);
    assert.deepEqual([mara(), xpOf(host)], [undefined, paid]);
    rebuilt(host);
    await host.swipe(reply('A quiet week.', [WEEK, HUNT]));
    assert.equal(xpOf(host), 35);
    rebuilt(host);
});

test('a member who falls in a Continue gives back that reply\'s pay', async t => {
    const host = await started(t);
    await host.send('A friend.', reply('Mara joins.', ['+ companion Mara | level: 1']));
    await host.send('A week out.', reply('Days pass.', [WEEK, HUNT]));
    const mara = () => Object.values(slice(host).members).find(member => member.name === 'Mara');
    const astraPaid = xpOf(host);
    assert.equal(mara().xp, astraPaid);
    await more(host, ['! fall Mara — a cliff']);
    assert.deepEqual([mara().xp, xpOf(host)], [0, astraPaid]);
    assert.match(lastOf(host, 'capture.fall'), /taken back.*Mara −/);
    rebuilt(host);
});

test('known limit: a time line a Continue adds is not counted by the downtime already read, live or on rebuild; a Re-read counts it', async t => {
    const host = await started(t);
    await host.send('Work.', reply('Hauling.', [HUNT]));
    await more(host, [WEEK]);
    assert.equal(xpOf(host), 0);
    rebuilt(host);
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(xpOf(host), 35);
});
