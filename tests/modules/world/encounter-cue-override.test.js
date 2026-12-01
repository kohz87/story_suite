// A chat's own text for the due-fight cue is the one in the narrator's tail, and the built-in cue is sent otherwise.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { fakeFightRunner } from '../../suite/integration/director/helpers/fake-fight-runner.js';
import { ENCOUNTER_CUE } from '../../../modules/world/note-text.js';

const block = lines => `<Changes>\n${lines.join('\n')}\n</Changes>`;
async function tails(override) {
    const host = await createHost({ modules: [fakeFightRunner(), createModule()] });
    try {
        if (override) host.ctx.chatMetadata.storySuite = { promptOverrides: { 'story-director.world.encounter-cue': { text: override, base: 'x' } } };
        await host.send('a', `Fenna smiles.\n${block(['~ place Bluewatch Village | kind: settlement', '~ time June 3, 1200, 08:00', '+ beat Ambush — bandits on the road | on: June 3, 1200, 09:00 | encounter: 3 Bandit'])}`);
        await host.send('b', `Time goes by.\n${block(['! time +2h'])}`);
        await host.send('c', `On the road.\n${block(['~ place Old Road | kind: wild'])}`);
        return host.st.promptLog.filter(e => /story_suite_tail/.test(e.key) && e.value).map(e => e.value);
    } finally { host.close(); }
}

test('the due-fight cue in the tail is the chat\'s own text, else the built-in one', async t => {
    t.mock.method(console, 'warn', () => {});
    const own = await tails('MY FIGHT CUE.');
    assert.ok(own.some(text => text.includes('MY FIGHT CUE.')));
    assert.ok(!own.some(text => text.includes(ENCOUNTER_CUE)));
    assert.ok((await tails(null)).some(text => text.includes(ENCOUNTER_CUE)));
});
