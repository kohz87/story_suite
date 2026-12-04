// One version for everything the suite ships: every built-in module reports SUITE_VERSION, and a module's requires.storyBlock is
// checked against it (an outside module that still names an old Story Block 2.x number is refused with a sentence for its author).
import test from 'node:test';
import assert from 'node:assert/strict';

import { createHost } from '../../testkit/index.js';
import { SUITE_VERSION } from '../../core/version.js';
import { BUILTIN_MODULES } from '../../core/modules-list.js';
import { createCoreModule } from '../../modules/scene/domains/index.js';
import { VERSION as DIRECTOR_VERSION } from '../../modules/director/module.js';
import { NPC_STATE_VERSION } from '../../modules/people/core/core.js';

test('every built-in module reports the suite version and asks for no older host number', async () => {
    assert.deepEqual(BUILTIN_MODULES.map(def => [def.id, def.version]), BUILTIN_MODULES.map(def => [def.id, SUITE_VERSION]));
    assert.equal(createCoreModule().version, SUITE_VERSION);
    assert.equal(DIRECTOR_VERSION, SUITE_VERSION);
    assert.equal(NPC_STATE_VERSION, SUITE_VERSION);
    for (const def of BUILTIN_MODULES) assert.equal(def.requires?.storyBlock, undefined, `${def.id} names no Story Block range`);
    const host = await createHost({ modules: [...BUILTIN_MODULES] });
    try {
        assert.deepEqual(host.registry.refusals(), [], 'none of them is refused');
        assert.deepEqual(host.registry.modules().map(def => def.version), host.registry.modules().map(() => SUITE_VERSION));
    } finally { host.close(); }
});

test('the host checks requires.storyBlock against the suite version', async () => {
    const host = await createHost({ modules: [] });
    try {
        assert.equal(host.registry.hostVersion(), SUITE_VERSION);
        const [major, minor] = SUITE_VERSION.split('.');
        await host.sdk.registerModule({ id: 'fits', name: 'Fits', version: '3.1.0', requires: { storyBlock: `^${major}.${minor}` } });
        assert.ok(host.registry.has('fits'));
        const next = `${major}.${Number(minor) + 1}.0`;
        await assert.rejects(host.sdk.registerModule({ id: 'newer', name: 'Newer', requires: { storyBlock: `>=${next}` } }),
            { message: `Story Suite: Newer needs Story Suite ≥ ${next}; this is ${SUITE_VERSION}. Update Story Suite to use it.` });
        assert.deepEqual(host.registry.refusals().map(item => [item.id, item.forVersion, item.requires]), [['newer', true, `>=${next}`]]);
    } finally { host.close(); }
});

test('an outside module with an old Story Block 2.x range is refused, telling its author to name a suite range', async () => {
    const host = await createHost({ modules: [] });
    try {
        const [major, minor] = SUITE_VERSION.split('.');
        await assert.rejects(host.sdk.registerModule({ id: 'old-addon', name: 'Old add-on', requires: { storyBlock: '>=2.25.0' } }),
            { message: `Story Suite: Old add-on asks for Story Block >=2.25.0, an old number; this is Story Suite ${SUITE_VERSION}. Its author needs to change requires.storyBlock to a Story Suite range (like "^${major}.${minor}").` });
        assert.equal(host.registry.has('old-addon'), false);
        // One without requires (the fishing example) registers as before.
        await host.sdk.registerModule({ id: 'no-range', name: 'No range', version: '2.0.0-alpha.1' });
        assert.ok(host.registry.has('no-range'));
    } finally { host.close(); }
});
