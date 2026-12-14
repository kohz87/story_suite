// Everyone who plans off-screen is told that people know only what they could have seen, heard or worked out: the narrator (static prompt), the arc planner
// and the cast planner, which all read the latest scene.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PLANNER_PROMPT } from '../../../../modules/arc/plan/prompt-parts/template.js';
import { castRequest } from '../../../../modules/cast/cast/plan-parts/request.js';
import { staticText } from '../../../../modules/time/tracker/note.js';

const ONLY_YOU = /what only \{\{user\}\} and those with \{\{user\}\} saw/i;

test('the narrator is told, with the threads feature on or off, and that word can still spread', () => {
  for (const threads of [true, false]) assert.match(staticText({ threads }), /Who knows what: .*what only \{\{user\}\} and those with \{\{user\}\} saw.*until someone tells it or works it out/);
});

test('the arc planner and the cast planner are told, the cast planner in both of its calls that read the story', () => {
  assert.match(DEFAULT_PLANNER_PROMPT, ONLY_YOU);
  for (const mode of ['batch', 'judge']) {
    const { system } = castRequest({ mode, recent: 'The eggs hatch.' });
    assert.match(system, ONLY_YOU);
    assert.match(system, /may still be drawn to \{\{user\}\}/, 'a pull needs no knowledge');
  }
});
