// A chat's own text for the data-modules heading is the one the pinned modules' lines are sent under.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../../testkit/index.js';
import { grammarFor } from '../../../../modules/data-modules/part.js';
import { definition } from '../helpers.js';

test('grammarFor starts with the chat\'s own heading text, and with the built-in one otherwise', async t => {
    const host = await createHost(); t.after(() => host.close());
    await host.send('Begin.', 'Opening.');
    const block = { ...definition(), slug: 'notes', name: 'Notes', state: { mood: { type: 'text', max: 3, default: '' } }, kinds: {
        'set-mood': { op: '~', labels: { to: { type: 'text', max: 3 } }, effects: [{ op: 'set', path: ['mood'], value: { arg: 'to' } }] },
    } };
    assert.equal((await host.sdk.command('dm.define', { definition: block })).ok, true);
    assert.ok(grammarFor(host.head()).startsWith('Data modules in this story (write these lines exactly;'));
    host.ctx.chatMetadata.storySuite = { promptOverrides: { 'data-modules.heading': { text: 'MY DM HEADING:', base: 'x' } } };
    assert.ok(grammarFor(host.head()).startsWith('MY DM HEADING:\n'));
});
