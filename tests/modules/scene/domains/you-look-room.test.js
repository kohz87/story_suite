// How much of `~ you outfit:` and `look:` is kept (rule mark `lookRoom`, owner 14 Dec): 120 characters, with a plain note when one is cut; a reply from
// before the mark is cut at 60, live and on a Re-read; replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateScene } from '../../../../modules/scene/index.js';
import { unmarked } from '../../skills/skills-pass-helpers.js';
import { block, fresh, lastIndex } from './you.helpers.js';

const LOOK = 'soaked to the skin, hair plastered down, one sleeve torn at the shoulder and river mud up to both knees';   // 102 characters
const you = host => host.head().domains.scene.you;
const told = host => host.turn.problems().filter(item => item.index === lastIndex(host)).map(item => item.message);
const agrees = host => { const live = JSON.stringify(host.head()); host.store.rebuild(); assert.equal(JSON.stringify(host.head()), live, 'replay equals live'); };

test('a look of 102 characters is kept whole with no note; one over 120 is cut there and told, the outfit too', async t => {
    const host = await fresh(t);
    await host.send('We walk.', block('Rain.', [`~ you look: ${LOOK}`]));
    assert.equal(you(host).look, LOOK);
    assert.deepEqual(told(host), []);
    await host.send('On.', block('More rain.', [`~ you outfit: ${'o'.repeat(121)} | look: ${'l'.repeat(250)}`]));
    assert.deepEqual([Array.from(you(host).outfit).length, Array.from(you(host).look).length], [120, 120]);
    assert.deepEqual(told(host), ['Your outfit was cut to 120 characters. Your look was cut to 120 characters.']);
    assert.deepEqual(validateScene(host.head().domains.scene), []);
    agrees(host);
});

test('a reply from before the mark: cut at 60 as it was, live and on a Re-read; the next reply keeps the whole', async t => {
    const host = await fresh(t);
    const restore = unmarked(host, 'lookRoom');
    await host.send('We walk.', block('Rain.', [`~ you look: ${LOOK}`]));
    const was = `${LOOK.slice(0, 59).trimEnd()}…`;
    assert.equal(you(host).look, was);
    assert.deepEqual(told(host), ['Your look was cut to 60 characters.']);
    restore();
    assert.equal((await host.turn.reread(lastIndex(host))).ok, true);
    assert.equal(you(host).look, was);
    agrees(host);
    await host.send('On.', block('More rain.', [`~ you look: ${LOOK}`]));
    assert.equal(you(host).look, LOOK);
    agrees(host);
});

test('the reader\'s own outfit is cut at 120 and told', async t => {
    const host = await fresh(t);
    await host.send('We walk.', block('Rain.', ['~ place Harbour']));
    const set = await host.sdk.command('scene.you', { outfit: 'o'.repeat(200) }, { cause: 'ui' });
    assert.equal(set.ok, true, set.message);
    assert.equal(you(host).outfit.length, 120);
    agrees(host);
});
