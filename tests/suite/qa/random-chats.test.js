// Random chats on the real host (helpers/random/): replies with the change lines the prompt teaches, some slightly wrong, and between them swipes,
// deletes, edits, Re-reads, reloads, the reader's own edits and settings; the state's rules are checked after every step (helpers/random/run.js).
// A few fixed seeds here; a failure prints the seed and the steps as data. The long run: node scripts/random-chats/cli.mjs (docs/dev/random-chats.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { runChat } from './helpers/random/run.js';
import { drawSteps } from './helpers/random/steps.js';

// (69 and 109 are those that found two faults of Re-read: a spot taken out of its town, a gained thing put down and lost)
const RUNS = [[7, 24], [101, 24], [1126, 30], [69, 14, true], [109, 14, true]];

for (const [seed, steps, story = false] of RUNS) {
    test(`random chat, seed ${seed}${story ? ', told again from its texts' : ''}: every rule holds after every step`, async () => {
        const drawn = drawSteps(seed, steps, { story });
        const { failure, stats } = await runChat(drawn, { seed, story });
        assert.equal(failure, null, failure && `${failure.rule}: ${failure.message}\nagain and shorter: node scripts/random-chats/cli.mjs --seeds ${seed} --steps ${steps}${story ? ' --story' : ''}\n${JSON.stringify(drawn.slice(0, failure.step + 1))}`);
        // (a run that did nothing would pass too)
        assert.ok(stats.steps > steps && stats.idle < stats.steps / 2 && stats.lines > stats.refusedLines, JSON.stringify(stats));
    });
}
