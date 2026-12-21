// The pre-roll under skillsPass: the classifier's difficulty word reaches the check as that word ("very hard" is its number), "normal" is the
// default difficulty, and the stored pre-roll carries the rule through a Re-read. The rule mark normalWord names the default difficulty "normal"
// on the roll's row, for a pre-roll and a `? check` line; without it the row keeps no word.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';
import { unmarked } from './skills-pass-helpers.js';

// (rule mark rankTasks: an older word is rolled as its task level, named for it; a level word as itself)
for (const [word, dc, difficulty] of [['very hard', 17, 'master'], ['near impossible', 20, 'grandmaster'], ['fair', 8, 'apprentice'], ['normal', 11, 'adept'], ['legend', 23, 'legend'], ['expert', 14, 'expert']]) {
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
        const again = sdk.query('checks.recent', {})[0];
        assert.deepEqual([again.dc, again.difficulty ?? null], [dc, difficulty]);
    });
}

const word = host => { const [row] = host.sdk.query('checks.recent', {}); return [row.dc, row.difficulty ?? null]; };

test('a pre-roll stored without normalWord, on a reply without the mark, keeps no word on Re-read', async t => {
    const host = await createHost({ modules: [checksModule, skillsModule], callModel: async () => '? check leaping — the gap | dc: normal',
        settings: { modules: { 'story-block': { assistClassifier: true } } } });
    t.after(() => host.close());
    // (the pre-roll as a build before the mark stored it)
    const older = fn => Object.assign(async (...args) => {
        const result = await fn(...args);
        for (const command of result?.commands ?? []) { delete command.payload.normalWord; delete command.payload.rankTasks; }
        return result;
    }, { timeoutMs: fn.timeoutMs });
    const { hookEntries } = host.registry;
    host.registry.hookEntries = name => (name === 'beforeGenerate' ? hookEntries(name).map(entry => ({ ...entry, fn: older(entry.fn) })) : hookEntries(name));
    unmarked(host, 'normalWord');
    await host.send('I leap the gap.', 'You fly.');
    assert.deepEqual(word(host), [14, null]);
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.deepEqual(word(host), [14, null]);
});

// (rule mark rankTasks: no dc is the adept task level, and an older word reads as its level)
const LINES = [['', true, [11, 'adept']], [' | dc: normal', true, [11, 'adept']], [' | dc: fair', true, [8, 'apprentice']], ['', false, [14, null]]];

for (const [label, marked, expected] of LINES) {
    test(`a \`? check\` line${label || ' with no dc'}${marked ? '' : ' on a reply without normalWord'} stores ${expected[1]}, live and on Re-read`, async t => {
        const host = await createHost({ modules: [checksModule, skillsModule] });
        t.after(() => host.close());
        if (!marked) unmarked(host, 'normalWord');
        await host.send('I leap the gap.', `You leap.\n<Changes>\n? check leaping — the gap${label}\n</Changes>`);
        assert.deepEqual(word(host), expected);
        const live = host.sdk.query('checks.recent', {});
        assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
        assert.deepEqual(host.sdk.query('checks.recent', {}), live);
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
    const [{ aside }] = receipt.data.rolls;
    assert.match(aside, /^Stealth \+\d+ \(\d+\/100\)$/u);
    assert.doesNotMatch(receipt.summary, /\/100/u);
    assert.equal(sdk.query('reply.rolls', { index: host.ctx.chat.length - 1 })[0]?.note, aside);
    const sent = JSON.stringify([request, host.st.promptLog]);
    assert.match(sent, /tries? Stealth|try Stealth/u);
    assert.doesNotMatch(sent, /Stealth \+\d+ \(/u);
});
