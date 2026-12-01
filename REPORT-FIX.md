# REPORT-FIX (lane A2b, reviews A2b-1 and A2b-2)

(`REPORT-FIX-prev-0742.md` is lane U6's old report, not about A2b. No lead notes file exists.)

1. **A2b-1 #1 (major), level block never sent: fixed.** `npc-state.lines.level` is no longer a block (and not in `NPC_LINES_FLAGS`). The sentence stays as a code constant in `rules.js`, sent after "not written" when `levelOn` (same bytes, so `npc-lines-level.test.js` still holds). Test added: the registered list has no level block.
2. **A2b-1 #2 and A2b-2 #3 (minor), money intro trailing space: fixed.** The block default no longer ends in a space; `moneyLine` joins the trimmed intro and the coin line with one space. Default output is unchanged (golden untouched); the inventory test now expects the space join.
3. **A2b-2 #1 (major), line break in an item teaching edit dropped the item line: fixed.** `scene/domains/core/part.js` collapses line breaks in the two teaching texts before joining them into the item grammar (as `composeGrammar` does). Live-host test added in `module-blocks-live.test.js`.
4. **A2b-1 #3 and A2b-2 #2 (minor), orphan files: fixed.** `git rm` of `modules/inventory/desc-teach.js` and `bag-teach.js`; codemap regenerated. Stale "step (b)" comments in `checks/prompt-blocks.js` and `skills/prompt-blocks.js` reworded.
5. **A2b-2 #4 (minor), NPC State registration unguarded: fixed.** `prompt-blocks-defaults.test.js` now asserts every id of the lines, relationship, grammar and away lists is in the definition's `promptBlocks`. I did not add the real-host override probe; the registration assertion covers the gap named.

Run: tests/core/prompt-blocks, tests/modules/{inventory,checks,skills}, tests/suite/static-prompt*, tests/ui/prompt-blocks (654 pass); people tests prompt-blocks-defaults, prompt-blocks-lines, npc-lines-level/toward/rename, travel-rows; `npm run check` and `git diff --check` clean. Golden unchanged.
