# REPORT-FIX (lane A2b, reviews A2b-1 and A2b-2)

(`REPORT-FIX-prev-0742.md` is lane U6's old report, not about A2b. No lead notes file exists.)

1. **A2b-1 #1 (major), level block never sent: fixed.** `npc-state.lines.level` is no longer a block (and not in `NPC_LINES_FLAGS`). The sentence stays as a code constant in `rules.js`, sent after "not written" when `levelOn` (same bytes, so `npc-lines-level.test.js` still holds). Test added: the registered list has no level block.
2. **A2b-1 #2 and A2b-2 #3 (minor), money intro trailing space: fixed.** The block default no longer ends in a space; `moneyLine` joins the trimmed intro and the coin line with one space. Default output is unchanged (golden untouched); the inventory test now expects the space join.
3. **A2b-2 #1 (major), line break in an item teaching edit dropped the item line: fixed.** `scene/domains/core/part.js` collapses line breaks in the two teaching texts before joining them into the item grammar (as `composeGrammar` does). Live-host test added in `module-blocks-live.test.js`.
4. **A2b-1 #3 and A2b-2 #2 (minor), orphan files: fixed.** `git rm` of `modules/inventory/desc-teach.js` and `bag-teach.js`; codemap regenerated. Stale "step (b)" comments in `checks/prompt-blocks.js` and `skills/prompt-blocks.js` reworded.
5. **A2b-2 #4 (minor), NPC State registration unguarded: fixed.** `prompt-blocks-defaults.test.js` now asserts every id of the lines, relationship, grammar and away lists is in the definition's `promptBlocks`. I did not add the real-host override probe; the registration assertion covers the gap named.

Run: tests/core/prompt-blocks, tests/modules/{inventory,checks,skills}, tests/suite/static-prompt*, tests/ui/prompt-blocks (654 pass); people tests prompt-blocks-defaults, prompt-blocks-lines, npc-lines-level/toward/rename, travel-rows; `npm run check` and `git diff --check` clean. Golden unchanged.

# REPORT-FIX (lane H2, round 1: reviews H2-1 and H2-2)

(`REPORT-FIX-prev-0815.md` is lane U6's old report left in the worktree; not about H2, nothing acted on. No lead notes file exists.)

1. **"more" shown when nothing is cut (H2-1 #1, H2-2 #1, major): fixed.** `box-clamp.js` now clamps any text over 100 characters but hides the button (`hidden`) until a ResizeObserver measures `scrollHeight > clientHeight`, again on every resize; an open text keeps its "less". Without ResizeObserver (unit-test DOM) the button stays visible. Harness probe at 1300 and 390, dark and light (`shots-H2/probe`): button shown exactly when the text is cut (390: Personality, Background; 1300: none).
2. **Tap size 30x32 (H2-2 #2, minor): fixed.** `.dmore` is min 44x44. The dossier sweep (which now sees the button on the phone fixtures) passes.
3. **Wants alone between wide boxes / short profiles not matching the mock (H2-1 #2, H2-2 #3, minor): fixed.** Width is now by length only (over 220 characters or a line break, per the spec's "multi-paragraph"); the five paragraph labels are no longer wide by name, so short Personality/Voice pair as in the mock. In Who they are, Wants moved after Habits so it pairs with Likes (Clover: four wide rows, then Wants+Likes, Dislikes+Knows). `isWideBox(text)` lost its label argument.
4. **Right now: Mood vs Where/Doing heights (H2-1 #3, H2-2 #4, minor): fixed.** `.dnow` and `.dfacts` stretch (the `align-content:start` / `align-self:start` rules are gone; `.dsheet .dnow,.dsheet .dfacts{align-items:stretch}` beats the global `.dgrid` start). Also covers the no-Mood case (Where beside Doing).
5. **"more" snapping shut on redraw (H2-1 #4, H2-2 #6, minor): fixed.** New `dossier-view/box-open.js` (`openedBoxes`, `reopenBoxes`, key = section + label); `dossier.js drawSheet` keeps the open texts when the same person is redrawn (Follow, More menu, update), not when another person is shown. Test `box-open.test.js`.
6. **Misnamed test and unused classes (H2-1 #5, minor): fixed.** The clamp test now checks a long list is clamped (plus `setOpen`); the unused `wide`/`short` classes are removed and box-rows tests assert shapes.
7. **Replica check not done (H2-1 #6, H2-2 #5, minor): not done.** I rechecked in the repo harness (real CSS, both widths, both themes) and measured the button against real overflow, but did not run the replica SillyTavern with Clover Inkwell, nor the side-by-side with the mock. Please do that in the release walkthrough.

Tests: dossier-view, dossier, st-entry, rendered/dossier-*, rendered/harness-sweep: 121 pass, 0 fail. `npm run check` passes; `git diff --check` clean. Code map regenerated (box-open.js and its test added).
