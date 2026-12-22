// The rule mark trainMonths (owner, 22 Dec) on the real host: what a time skip pays the reader and a companion, the settings, the stop at Expert and what
// the receipts say. The pool and its split: train-pool.test.js; Continue, Re-read, swipe and deletes: train-months-replay.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply } from './host-setup.js';
import { unmarked } from './skills-pass-helpers.js';
import { abilityPoints, all, points, receipts, skip, start, train } from './train-months.helpers.js';

const cards = host => receipts(host).filter(receipt => receipt.type === 'capture.train').map(receipt => receipt.data?.card?.line ?? receipt.summary);

test('a skip pays by the time passed, split by sessions; a line without sessions counts one', async t => {
    const { host, live } = await start(t);
    await host.send('1.', skip('Aug 31, 1200', train('Stealth', 60), train('Lockpicking', 30)));
    assert.deepEqual(all(host), [20, 10, 0], '90 days: 30 in all');
    await host.send('2.', skip('Sep 7, 1200', train('Stealth', 7), train('Lockpicking', 7), train('Tracking', 7)));
    assert.deepEqual(all(host), [21, 11, 1], 'a week: 1 each');
    await host.send('3.', skip('Sep 13, 1200', train('Stealth', 2), train('Tracking', 6)));
    assert.deepEqual(all(host), [21, 11, 2], '6 days: 1 in all');
    assert.match(cards(host)[0], /Stealth: no training gain, a skip under a week pays one point in all, to the skill trained most/u);
    await host.send('4.', skip('Oct 13, 1200', train('Stealth', 900), train('Lockpicking')));
    assert.deepEqual(all(host), [30, 12, 2], '30 days: 10 in all, 9 and 1');
    await host.send('5.', skip('June 2, 1203', train('Tracking', 3)));
    assert.deepEqual(all(host), [30, 12, 5], 'three sessions in years: 3');
    live('skips');
});

test('one skill named twice counts once, by its first line; a skill nobody has takes no share', async t => {
    const { host, live } = await start(t);
    await host.send('1.', skip('Aug 31, 1200', train('Dancing', 90), train('Stealth', 30), train('Stealth', 90), train('Tracking', 30)));
    assert.deepEqual(all(host), [15, 0, 15]);
    live('repeat and stranger');
});

test('both numbers are settings, kept with the reply: changing them later changes no past reply', async t => {
    const { host, live, reread } = await start(t);
    host.settings.set('checks', 'trainMonth', 20);
    host.settings.set('checks', 'trainSkipMost', 50);
    await host.send('1.', skip('Aug 31, 1200', train('Stealth', 900), train('Tracking', 900)));
    assert.deepEqual(all(host), [25, 0, 25], '60 for 90 days, at most 50');
    const kept = receipts(host).find(receipt => receipt.type === 'capture.train').decided;
    assert.deepEqual([kept.points, kept.month, kept.most], [25, 20, 50]);
    host.settings.set('checks', 'trainMonth', 1);
    await reread();
    assert.deepEqual(all(host), [25, 0, 25]);
    live('settings changed');
    // (an edited reply is split anew, by the numbers it was made with)
    const message = host.ctx.chat.at(-1);
    message.mes = message.mes.replace('Tracking | sessions: 900', 'Tracking | sessions: 3600');
    await reread();
    assert.deepEqual(all(host), [10, 0, 40]);
    live('edited');
});

test('the most a skip can pay may be set to 2000: ten years pay by the month', async t => {
    const { host, live } = await start(t);
    host.settings.set('checks', 'trainSkipMost', 2000);
    await host.send('1.', skip('June 2, 1210', train('Stealth', 900), train('Tracking', 900)));
    const kept = receipts(host).filter(receipt => receipt.type === 'capture.train').map(receipt => receipt.decided);
    assert.deepEqual(kept.map(each => each.most), [2000, 2000]);
    assert.equal(kept[0].points + kept[1].points, 1217, '3652 days');
    live('ten years');
});

test('training alone stops at Expert, and the receipt says so; a practice line still raises it', async t => {
    const { host, live } = await start(t, [{ name: 'Riding', rank: 'Master' }]);
    await host.send('1.', skip('June 2, 1204', train('Archery', 900), train('Riding', 100)));
    assert.deepEqual([points(host, 'Archery'), points(host, 'Riding')], [399, 400], '324 points at 90% from Adept');
    assert.match(cards(host)[0], /^Archery \+199 training, reaches Expert, cut short: training alone stops at Expert$/u);
    assert.match(cards(host)[1], /^Riding: no training gain, training alone stops at Expert, only real use takes it further$/u);
    await host.send('2.', skip('June 2, 1205', train('Archery', 900)));
    assert.equal(points(host, 'Archery'), 399);
    live('full');
    await host.send('3.', reply('A hard shot.', '~ practice Archery — the wind | gain: 2'));
    assert.ok(points(host, 'Archery') > 399);
    live('practised past');
});

test('a companion has a pool of their own, by the same rule and the same stop', async t => {
    const { host, live, companion } = await start(t);
    await companion([{ name: 'Lightning', description: 'calls it down', rank: 3, progress: 95 }, { name: 'Singing', description: '' }]);
    const [spark, song] = ['Lightning', 'Singing'].map(name => abilityPoints(host, name));
    await host.send('1.', skip('Aug 31, 1200', train('Stealth', 900), train('Lightning', 60, 'Sai'), train('Singing', 30, 'Sai'), train('Dancing', 30, 'Sai')));
    assert.deepEqual(all(host), [30, 0, 0]);
    assert.equal(abilityPoints(host, 'Singing') - song, 10);
    assert.equal(abilityPoints(host, 'Lightning'), 399);
    assert.ok(spark < 399 && cards(host).some(line => /^Sai: Lightning \+\d+ training, cut short/u.test(line)), JSON.stringify(cards(host)));
    live('companion');
});

test('a companion at Expert 99 or above gains nothing from training, and the receipt says why', async t => {
    const { host, live, companion, reread } = await start(t);
    await companion([{ name: 'Lightning', description: 'calls it down', rank: 3, progress: 99 }, { name: 'Singing', description: '', rank: 4, progress: 10 }]);
    await host.send('1.', skip('Aug 31, 1200', train('Lightning', 900, 'Sai'), train('Singing', 900, 'Sai')));
    const now = () => ['Lightning', 'Singing'].map(name => abilityPoints(host, name));
    assert.deepEqual(now(), [399, 410]);
    assert.deepEqual(host.head().domains.people.skillGain, {}, 'no count is made for nothing');
    assert.deepEqual(cards(host), ['Lightning', 'Singing'].map(name => `Sai: ${name}: no training gain, training alone stops at Expert, only real use takes it further`));
    const kept = () => receipts(host).filter(receipt => receipt.type === 'capture.train').map(receipt => receipt.decided?.points);
    assert.deepEqual(kept(), [15, 15]);
    live('at the stop');
    await reread();
    assert.deepEqual([now(), kept()], [[399, 410], [15, 15]]);
});

test('a reply made before the mark pays as it did, past Expert too, and re-reads so', async t => {
    const { host, live, reread } = await start(t, [{ name: 'Riding', rank: 'Expert', progress: 90 }]);
    const restore = unmarked(host, 'trainMonths');
    await host.send('1.', skip('Aug 31, 1200', train('Stealth', 90), train('Riding', 90)));
    restore();
    assert.equal(points(host, 'Stealth'), 30);
    assert.ok(points(host, 'Riding') > 399);
    assert.ok(receipts(host).every(receipt => receipt.decided === undefined));
    const before = JSON.stringify(host.head().domains);
    await reread();
    assert.equal(JSON.stringify(host.head().domains), before);
    // (nor does a Continue give it the new rule: its lines share a 60 of their own, as they did)
    await host.cont(`\n${reply('More.', train('Tracking', 90))}`);
    assert.equal(points(host, 'Tracking'), 60);
    live('older');
});
