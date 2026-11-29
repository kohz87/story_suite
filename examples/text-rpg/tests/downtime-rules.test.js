// The days `+ downtime` counts (the clock as replayed), where the line runs among the reply's lines, and a reply from before the rule.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GRAMMAR } from '../src/module-parts/static-text.js';
import { BUY, astraOf, reply, slice, withAstra } from './helpers/host.js';
import { HUNT, WEEK, FOES, TRY, XP, receiptsOf, rebuilt, rereadSame, started } from './helpers/downtime-play.js';

const xpOf = host => astraOf(host).xp;
const named = (host, name) => Object.values(slice(host).members).find(member => member.name === name);

test('an earlier reply edited and read again: a later reply counts only the days its own lines move, from the clock as replayed', async t => {
    const host = await started(t);
    await host.send('A week.', reply('Days pass.', ['! time +7 days']));
    const first = host.ctx.chat.length - 1;
    await host.send('Talk.', reply('Quiet.'));
    await host.send('Hauling.', reply('A day.', ['! time +1 days', '+ downtime Party — hauling | days: 60']));
    const work = host.ctx.chat.length - 1;
    assert.equal(xpOf(host), 5);
    const message = host.ctx.chat[first];
    const edited = message.mes.replace('+7 days', '+14 days');
    assert.notEqual(edited, message.mes);
    message.mes = edited;
    message.swipes[message.swipe_id ?? 0] = edited;
    assert.equal((await host.turn.reread(first)).ok, true);
    assert.equal((await host.turn.reread(work)).ok, true);
    assert.equal(xpOf(host), 5);
    rebuilt(host);
});

test('the fallen are paid nothing, wherever fall, health and the time line stand', async t => {
    const FALL = '! fall Mara — a cliff';
    const orders = [[HUNT, WEEK, FALL], [HUNT, FALL, WEEK], [HUNT, WEEK, FALL, '~ health Astra — Hurt'], [HUNT, FALL, '? try Astra | STR | easy', WEEK], [FALL, HUNT, '~ health Astra — Hurt', WEEK]];
    for (const lines of orders) {
        const host = await started(t);
        await host.send('A friend.', reply('Mara joins.', ['+ companion Mara | level: 1']));
        await host.send('A week out.', reply('Days pass.', lines));
        assert.equal(named(host, 'Mara').xp, 0, lines.join(' / '));
        assert.ok(xpOf(host) > 0);
        rebuilt(host);
        await rereadSame(host);
    }
});

test('Down is read as the reply leaves it, wherever the health line and a day\'s rest stand', async t => {
    const SKIP = '+ downtime Party — hauling | days: 30 | prey: vermin';
    const MONTH = '! time +30 days';
    for (const lines of [[SKIP, MONTH, '~ health Astra — Down'], [SKIP, '~ health Astra — Down', MONTH], [MONTH, SKIP, '~ health Astra — Down', '~ rest Astra — day']]) {
        const host = await started(t, { level: 15, stats: { ...BUY, str: 15, vit: 12 } });
        await host.send('A month.', reply('A month passes.', lines));
        assert.equal(xpOf(host), 1400, `${lines.join(' / ')}: vermin are far beneath level 15, Down or not`);
        rebuilt(host);
        await rereadSame(host);
    }
});

test('a skip right after a fight that closed in an earlier reply pays', async t => {
    const host = await started(t);
    await host.send('Fight.', reply('Rats.', [FOES, TRY, XP]));
    const before = xpOf(host);
    await host.send('A week out.', reply('Days pass.', [WEEK, HUNT]));
    assert.ok(xpOf(host) > before);
    assert.equal(receiptsOf(host, 'capture.downtime').at(-1).data.days, 7);
    rebuilt(host);
});

test('a reply from before the rule lists the same unknown-kind Problem as before downtime, in its place among the others', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await withAstra(undefined, undefined, { level: 9, stats: { ...BUY, str: 15 } });
    t.after(() => host.close());
    const marks = host.store.setRuleMarks;
    host.store.setRuleMarks = () => { throw new Error('old reply'); };
    await host.send('They come.', reply('Wolves.', [HUNT, '+ zzz Party — nothing', '~ spend Astra — Nothing']));
    host.store.setRuleMarks = marks;
    const at = host.ctx.chat.length - 1;
    const { problems } = await host.turn.reread(at);
    const about = problems.map(({ line, code, message, module }) => ({ line, code, message, module }));
    assert.deepEqual(about[0], { line: HUNT, code: 'UNKNOWN_KIND', message: `No module keeps "downtime", so "${HUNT}" was not used.`, module: about[1].module });
    assert.deepEqual([about.length, about[1].code, about[2].code], [3, 'UNKNOWN_KIND', 'NOT_FOUND']);
});

test('with no Director there is no story clock: the line says so and is no Problem', async t => {
    const host = await withAstra();
    t.after(() => host.close());
    await host.send('Work.', reply('Hauling.', [HUNT]));
    assert.equal(receiptsOf(host, 'capture.downtime').at(-1)?.summary, 'Downtime: 0 days: there is no story clock.');
    assert.deepEqual(host.store.problems(), []);
});

test('the downtime grammar line says off-screen days count for it', () => {
    assert.match(GRAMMAR.downtime, /off-screen days count for this line, shown or not/);
});
