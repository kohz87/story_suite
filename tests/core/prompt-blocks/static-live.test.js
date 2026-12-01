// The fixed narrator text on a live host: every block of the static prompt is on the Prompts page, and a chat's own text for one reaches the prompt that is sent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { BUILTIN_MODULES } from '../../../core/modules-list.js';
import { CORE_PROMPT_BLOCKS } from '../../../core/prompt-blocks/core-blocks.js';
import { CORE_PROMPT_BLOCKS as SCENE_BLOCKS } from '../../../modules/scene/domains/core/prompt-blocks.js';
import { TRACKER_PROMPT_BLOCKS } from '../../../modules/time/tracker/prompt-blocks.js';
import { WORLD_PROMPT_BLOCKS } from '../../../modules/world/prompt-blocks.js';
import { ATLAS_PROMPT_BLOCKS } from '../../../modules/atlas/atlas/prompt-blocks.js';
import { CAST_PROMPT_BLOCKS } from '../../../modules/cast/cast/prompt-blocks.js';
import { staticParts } from '../../../core/prompt-parts/static.js';

const ALL = [...CORE_PROMPT_BLOCKS, ...SCENE_BLOCKS, ...TRACKER_PROMPT_BLOCKS, ...WORLD_PROMPT_BLOCKS, ...ATLAS_PROMPT_BLOCKS, ...CAST_PROMPT_BLOCKS];

test('every block id is unique across the core and every module, and each is listed on the Prompts page', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ core: true, modules: BUILTIN_MODULES });
    t.after(() => host.close());
    // Collected before registration: the host skips a block whose id is taken, so the registry's own list cannot show a clash.
    const declared = [...CORE_PROMPT_BLOCKS, ...host.registry.modules().flatMap(def => def.promptBlocks ?? [])].map(block => block.id);
    assert.equal(new Set(declared).size, declared.length, `an id is declared twice: ${declared.filter((id, at) => declared.indexOf(id) !== at)}`);
    const listed = host.sdk.promptBlocks().registry.list().map(block => block.id);
    for (const id of declared) assert.ok(listed.includes(id), id);
    for (const block of ALL) assert.ok(declared.includes(block.id), block.id);
});

test('a chat\'s own text for a header block is the one sent', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ core: true, modules: BUILTIN_MODULES });
    t.after(() => host.close());
    const id = 'core.changes.only-block';
    const first = () => staticParts(host.registry)[0].text;
    assert.ok(first().includes('This is the only block you write: no state, inventory or party blocks.'));
    host.ctx.chatMetadata.storySuite = { ...(host.ctx.chatMetadata.storySuite ?? {}), promptOverrides: { [id]: { text: 'Write the one block and nothing else.', base: 'x' } } };
    assert.ok(first().includes('Write the one block and nothing else.'));
});
