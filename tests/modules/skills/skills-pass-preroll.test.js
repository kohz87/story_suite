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

test('a pre-rolled check\'s practice is on its receipt and in its Rolls, not in its summary or what the narrator is told', async t => {
    let sdk;
    const director = createModule({ host: { settings: id => sdk?.settings(id) ?? {}, substitute: text => text } });
    const host = await createHost({ modules: [director, checksModule, skillsModule], callModel: async () => '? check Stealth — sneak past | dc: fair',
        settings: { modules: { 'story-block': { assistClassifier: true } } } });
    sdk = host.sdk;
    t.after(() => host.close());
    await host.send('Hello.', 'The yard is dark.');
    assert.equal((await sdk.command('skills.apply', { write: 'wr_create01', skills: [{ name: 'Stealth' }] }, { cause: 'ui' })).ok, true);
    const { request } = await host.send('I sneak past.', 'A shadow passes.');
    const receipt = host.store.receipts().map(item => item.receipt).filter(item => item.type === 'assist.precheck').at(-1);
    assert.match(receipt.data.aside, /^Stealth \+\d+ \(\d+\/100\)$/u);
    assert.doesNotMatch(receipt.summary, /\/100/u);
    assert.equal(sdk.query('reply.rolls', { index: host.ctx.chat.length - 1 })[0]?.note, receipt.data.aside);
    const sent = JSON.stringify([request, host.st.promptLog]);
    assert.match(sent, /tries? Stealth|try Stealth/u);
    assert.doesNotMatch(sent, /Stealth \+\d+ \(/u);
});
