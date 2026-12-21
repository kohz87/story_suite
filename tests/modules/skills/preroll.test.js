// The pre-roll ("Roll checks before the reply") with Skills on: previewed for the prompt and stored on the reply, it practises the skill exactly
// once, through a swipe, a Re-read and a rebuild.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';

test('a pre-rolled check practises its skill once, and the same through a swipe, a Re-read and a rebuild', async t => {
    let sdk;
    const director = createModule({ host: { settings: id => sdk?.settings(id) ?? {}, substitute: text => text } });
    const host = await createHost({ modules: [director, checksModule, skillsModule], callModel: async () => '? check Stealth — sneak past | dc: 12',
        settings: { modules: { 'story-block': { assistClassifier: true } } } });
    sdk = host.sdk;
    t.after(() => host.close());
    await host.send('Hello.', 'The yard is dark.');
    const made = await sdk.command('skills.apply', { write: 'wr_create01', skills: [{ name: 'Stealth' }] }, { cause: 'ui' });
    assert.equal(made.ok, true, made.message);
    const progress = () => sdk.query('skills.skill', { name: 'Stealth' }).progress;
    const start = progress();   // (the greeting's own pre-roll added the skill: rollTeaches)
    await host.send('I sneak past.', 'A shadow passes.');

    const [row] = sdk.query('checks.recent', {});
    assert.deepEqual(row.parts.map(part => [part.reason, part.amount]), [['Stealth (Novice)', 2]], 'a new pre-roll reads Novice +2 (rankFromTwo)');
    const paid = at => ({ failure: 5, 'at a cost': 10 })[at] ?? 20;   // (dc 12: above the adept task level, so a success is a hard one: rankTasks)
    const gain = paid(row.band);
    assert.equal(progress(), start + gain, 'once, from the pre-roll');
    const live = label => {
        const before = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`);
    };
    live('pre-roll');
    await host.swipe('The shadow stops.');
    const swiped = sdk.query('checks.recent', {});
    assert.equal(swiped.length, 2, 'one row a reply (the pre-roll of the greeting added the skill)');
    assert.equal(progress(), start + paid(swiped[0].band), 'the swipe practises once too');
    live('swipe');
    const kept = progress();
    const at = host.ctx.chat.length - 1;
    assert.equal((await sdk.reread(at)).ok, true);
    assert.equal(progress(), kept, 'a Re-read practises once');
    live('Re-read');
});
