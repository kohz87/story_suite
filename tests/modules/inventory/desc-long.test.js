// An item description of up to 300 characters (rule mark `descLong`): from a story line and from the Bag's Edit; an older reply keeps 120.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, reply, same } from './bag-flow.helpers.js';

const LONG = `Dark steel hatchet ${'w'.repeat(231)} ${'z'.repeat(49)}`;
const say = (host, ...lines) => host.send('Go on.', reply('On.', lines));
const descOf = (host, name) => host.sdk.query('inventory.items').find(row => row.name === name)?.desc;
const stackOf = (host, name) => { const row = host.sdk.query('inventory.items').find(item => item.name === name); return row.stack ?? row.id; };

test('a story line keeps 300 characters; the reader\'s Edit too; swipes, Re-reads and rebuilds agree', async t => {
    const host = await fresh(t);
    assert.equal(LONG.length, 300);
    await say(host, `+ item Hatchet | desc: ${LONG}`, '+ item Lamp');
    assert.equal(descOf(host, 'Hatchet'), LONG);
    await same(t, host, 'told');
    assert.equal((await host.sdk.command('inventory.edit', { stack: stackOf(host, 'Lamp'), desc: `${LONG} more` })).ok, true);
    const kept = descOf(host, 'Lamp');
    assert.ok(kept.length > 290 && kept.length <= 300, 'cut at 300');
    await say(host, '+ item Lamp | desc: a short one');
    assert.equal(descOf(host, 'Lamp'), kept, 'a gain leaves the first one');
    await say(host, '~ item Lamp | desc: a short one');
    assert.equal(descOf(host, 'Lamp'), 'a short one', 'a change writes it anew (rule mark `descNew`)');
    await same(t, host, 'described anew');
});

test('a reply from before the mark cuts it at 120', async t => {
    const host = await fresh(t);
    const { setRuleMarks } = host.store;
    host.store.setRuleMarks = (index, names) => { if (names.includes('descLong')) names.splice(names.indexOf('descLong'), 1); return setRuleMarks(index, names); };
    await say(host, `+ item Hatchet | desc: ${LONG}`);
    assert.ok(descOf(host, 'Hatchet').length <= 120);
    await same(t, host, 'an old reply');
});
