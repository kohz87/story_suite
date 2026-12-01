// NPC State's four prompt blocks and the arc planner block: their defaults are the built-in texts, and the legacy field names are the ones the settings keep.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_BEHAVIOR_CRITERIA, DEFAULT_IMPACT_CRITERIA, DEFAULT_MEMORY_CRITERIA, DEFAULT_RELATIONSHIP_CRITERIA } from '../../modules/people/core/core-prompts-criteria.js';
import { PEOPLE_PROMPT_BLOCKS } from '../../modules/people/prompt-blocks.js';
import { ARC_PLANNER_BLOCK } from '../../modules/arc/plan/prompt-block.js';
import { DEFAULT_PLANNER_PROMPT } from '../../modules/arc/plan/prompt.js';
import { tokenNames } from '../../core/prompt-blocks/fill.js';
import { createBlockRegistry } from '../../core/prompt-blocks/registry.js';

test('the four People blocks default to the built-in rubrics and keep their old setting names', () => {
  const byId = Object.fromEntries(PEOPLE_PROMPT_BLOCKS.map(block => [block.id, block]));
  assert.equal(byId['npc-state.feelings'].text, DEFAULT_RELATIONSHIP_CRITERIA);
  assert.equal(byId['npc-state.moments'].text, DEFAULT_IMPACT_CRITERIA);
  assert.equal(byId['npc-state.memories'].text, DEFAULT_MEMORY_CRITERIA);
  assert.equal(byId['npc-state.behaviour'].text, DEFAULT_BEHAVIOR_CRITERIA);
  assert.deepEqual(PEOPLE_PROMPT_BLOCKS.map(block => block.legacy.field), ['relationshipCriteria', 'relationshipImpactCriteria', 'memoryCriteria', 'behaviorCriteria']);
  for (const block of PEOPLE_PROMPT_BLOCKS) assert.equal(block.legacy.module, 'npc-state-delta');
});

test('the arc planner block is the built-in planner prompt, stored where the old setting was', () => {
  assert.equal(ARC_PLANNER_BLOCK.text, DEFAULT_PLANNER_PROMPT);
  assert.deepEqual(ARC_PLANNER_BLOCK.legacy, { module: 'story-director', field: 'arc.prompt' });
  assert.equal(ARC_PLANNER_BLOCK.kind, 'wording');
});

test('no default carries a value token, so no default is filled by mistake', () => {
  for (const block of [...PEOPLE_PROMPT_BLOCKS, ARC_PLANNER_BLOCK]) assert.deepEqual(tokenNames(block.text), []);
});

test('all five blocks register together with unique ids', () => {
  const registry = createBlockRegistry();
  for (const block of [...PEOPLE_PROMPT_BLOCKS, ARC_PLANNER_BLOCK]) registry.register(block);
  assert.equal(registry.list().length, 5);
  assert.deepEqual(registry.modules(), ['npc-state', 'story-director']);
});
