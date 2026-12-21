// The world pulse and someone who cannot talk yet (modules/director/can-talk.js): a step that carries `talk: 1` (every one written since) gives them no
// clue's place, as the request gives them none; a step from before (no `talk`) chooses as it did, so a Re-read of an older reply is unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLUES } from './helpers/notebook-suite.js';
import { clueSuite } from './helpers/clue-suite.js';
import { clueWord } from '../../modules/director/notebook/clues.js';

test('a made-up secret of someone who turns out newly hatched gets no more clues; a step without talk: 1 would still give one', async () => {
    const s = await clueSuite({ signs: {} });
    const key = await s.make();
    await s.say(['~ npc Bram | condition: newly hatched']);
    assert.ok(s.line().includes(CLUES[0]), 'clue 1 went with the step before the line');
    const lines = [];
    for (let i = 0; i < 8; i += 1) { await s.say([]); lines.push(s.line()); }
    assert.ok(lines.every(line => !line.includes(CLUES[1])), 'no clue 2');
    assert.ok(!s.asked(), 'never asked');
    const head = s.host.head();
    const now = head.domains.ready.now[0];
    const ctx = { read: name => head.domains[name], draft: () => ({}), ifThere: () => {} };
    const tools = payload => ({ ctx, query: (name, args) => s.host.sdk.query(name, args), payload, at: now.at, kind: 'CLUE' });
    assert.equal(clueWord(tools({ clues: 1 }))?.of, `${key}#2`, 'a step from before chooses as it did');
    assert.equal(clueWord(tools({ clues: 1, talk: 1 })), null);
    assert.ok(s.same());
    assert.deepEqual(s.problems(), []);
});
