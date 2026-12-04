## NPC State and one-pass capture

NPC State (`modules/people`) keeps a dossier for each person in the story: role, look, mood, goal, status, where they are, memories,
relationships, abilities and keepsakes. Its module is `modules/people/module.js` (`PEOPLE_MODULE_ID`), registered last.

**One-pass capture** means the same reply that tells the story also carries the NPC State changes: no second model call per
reply. Its rules go into the static prompt under the key `story_suite_static_people` (byte-identical every reply, so the cache
holds; the golden test pins that key in the scenarios where the capture is on), and its context and reminder (who is in the
scene) go in their own system message at the very end of the prompt, depth 0 (`modules/people/runtime/runtime-injection.js`). The model writes people's changes as lines inside the same `<Changes>` block, `~ npc Name | mood: alarmed`,
`+ npc Name | role | look`, `~ npc Name | learns: …`, `~ memory Name | …`, and the capture step hands them to NPC State like any
other kind. The rules text is built by `modules/people/core/core-prompts-lines.js#buildLinesParts`. A line that is wrong is
refused alone; the others still run. The host knows the capture is on when that static key is set
(`core/turn/prompt-hooks.js`). A slower pass later fills in a person's full profile from several scenes.

NPC State wording is the owner's: do not change a sentence of its prompt without approval, and say the golden changed.
