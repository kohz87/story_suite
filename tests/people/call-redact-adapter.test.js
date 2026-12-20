// The real NPC State module's `hooks.redactCalls`: a locked note and an unmet pack person's secret are hidden in a logged text, an opened note is not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { secretId } from '../../modules/people/meters/npc-meters.js';
import { SECRET, SECRET_TWO, host } from './storysuite-v2-meters.helpers.js';

const PACK_SECRET = 'Odile poisoned the old magistrate to take the seal';

test('redactCalls: locked notes and the pack\'s unmet secrets are hidden, an opened note is shown, in every field', async () => {
    const h = await host({ answers: { 'packs.content': [{ pack: 'p', id: 'odile', name: 'Odile', secrets: [{ text: PACK_SECRET, when: 'she is pressed' }] }] } });
    const hide = h.def.hooks.redactCalls;
    h.reply('Nice.', '~ npc Mira | trust: +15');
    const text = `Mira (hidden): ${SECRET}\nMira: ${SECRET_TWO}\nCast: ${PACK_SECRET}.`;
    assert.equal(hide(text, 'prompt'), 'Mira (hidden): (hidden note)\nMira: (hidden note)\nCast: (hidden note).');
    await Promise.resolve();   // (the notes are read again for the next call)
    h.reply('Trusted.', '~ npc Mira | trust: +5');
    await Promise.resolve();
    assert.deepEqual(h.npc('Mira').unlocked, [secretId('trust', 30, SECRET)]);
    assert.equal(hide(text, 'answer'), `Mira (hidden): ${SECRET}\nMira: (hidden note)\nCast: (hidden note).`);
    assert.equal(hide('{"secrets":[{"text":"anything"}]}', 'answer'), '{"secrets":"(hidden note)"}');
});
