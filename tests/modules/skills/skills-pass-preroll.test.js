// The pre-roll under skillsPass: the classifier's difficulty word reaches the check as that word ("very hard" is its number), "normal" is the
// default difficulty, and the stored pre-roll carries the rule through a Re-read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';

for (const [word, dc, difficulty] of [['very hard', 18, 'very hard'], ['near impossible', 20, 'near impossible'], ['fair', 12, 'fair'], ['normal', 14, null]]) {
    test(`a pre-roll of "${word}" is rolled against ${dc}, and a Re-read keeps it`, async t => {
        let sdk;
        const director = createModule({ host: { settings: id => sdk?.settings(id) ?? {}, substitute: text => text } });
        const host = await createHost({ modules: [director, checksModule, skillsModule], callModel: async () => `? check leaping — the gap | dc: ${word}`,
            settings: { modules: { 'story-block': { assistClassifier: true } } } });
        sdk = host.sdk;
        t.after(() => host.close());
        await host.send('I leap the gap.', 'You fly.');
        const [row] = sdk.query('checks.recent', {});
        assert.deepEqual([row.dc, row.difficulty ?? null], [dc, difficulty]);
        assert.equal((await sdk.reread(host.ctx.chat.length - 1)).ok, true);
        assert.equal(sdk.query('checks.recent', {})[0].dc, dc);
    });
}
