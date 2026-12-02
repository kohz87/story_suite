// Every prompt block of every built-in module (and the core's) has its own id, and the checks, skills, inventory and money blocks are on the host's list.
// The host skips a block whose id is already taken, so a plain per-list test cannot fail: the ids are counted here before registration.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { BUILTIN_MODULES } from '../../../core/modules-list.js';
import { CORE_PROMPT_BLOCKS } from '../../../core/prompt-blocks/core-blocks.js';
import { PEOPLE_PROMPT_BLOCKS } from '../../../modules/people/prompt-blocks.js';
import { NPC_LINES_PROMPT_BLOCKS } from '../../../modules/people/lines-prompt-blocks.js';
import { NPC_RELATIONSHIP_PROMPT_BLOCKS } from '../../../modules/people/relationship-prompt-blocks.js';
import { NPC_GRAMMAR_PROMPT_BLOCKS } from '../../../modules/people/grammar-prompt-blocks.js';
import { AWAY_PROMPT_BLOCKS } from '../../../modules/people/away/away-prompt-blocks.js';
import { CHECKS_PROMPT_BLOCKS } from '../../../modules/checks/prompt-blocks.js';
import { SKILLS_PROMPT_BLOCKS } from '../../../modules/skills/prompt-blocks.js';
import { INVENTORY_PROMPT_BLOCKS } from '../../../modules/inventory/prompt-blocks.js';
import { MONEY_PROMPT_BLOCKS } from '../../../modules/inventory/money-prompt-blocks.js';

const PEOPLE = [...PEOPLE_PROMPT_BLOCKS, ...NPC_LINES_PROMPT_BLOCKS, ...NPC_RELATIONSHIP_PROMPT_BLOCKS, ...NPC_GRAMMAR_PROMPT_BLOCKS, ...AWAY_PROMPT_BLOCKS];

test('no prompt block id is declared twice across the core, the built-in modules and NPC State', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ core: true, modules: BUILTIN_MODULES });
    t.after(() => host.close());
    const ids = [...CORE_PROMPT_BLOCKS, ...host.registry.modules().flatMap(def => def.promptBlocks ?? []), ...PEOPLE].map(block => block.id);
    assert.equal(new Set(ids).size, ids.length, `an id is declared twice: ${ids.filter((id, at) => ids.indexOf(id) !== at)}`);
});

test('the checks, skills, inventory and money blocks are all on the host\'s Prompts list', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ core: true, modules: BUILTIN_MODULES });
    t.after(() => host.close());
    const listed = host.sdk.promptBlocks().registry.list().map(block => block.id);
    for (const block of [...CHECKS_PROMPT_BLOCKS, ...SKILLS_PROMPT_BLOCKS, ...INVENTORY_PROMPT_BLOCKS, ...MONEY_PROMPT_BLOCKS]) assert.ok(listed.includes(block.id), block.id);
});
