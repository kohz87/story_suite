# REPORT-FIX (lane B, round 1)

## B-1 findings
1. **Description word sets condition on take-back (major): fixed.** `keepsakeCond` now reads only the LAST comma part, and only when it is just `worn`, `torn` or `broken` (what `keepsakeOf` appends), so "a worn leather satchel" says nothing. New `keepsake-prose.js` (`keepsakeProse`) strips the appended rarity and condition parts before a take-back makes a new def's `desc`. Tests: `bag-keepsake-middle.test.js` (Satchel, Sea chart), `try-keepsake.test.js`.
2. **`tryGear` ignores carried tools for the reader (minor): not changed, documented choice.** The reader side is "worn gear only", as the slot rules treat gear as worn. Lane C should know a carried Lockpicks is not read; a companion's keepsakes are read all.
3. **B2 item 3 only partly done (minor): left for the lead.** Per the review this is a coordination finding: the member-owner paths in `modules/inventory` (`receiverArg`, Wear on…, Carry as bag…, bound gear, stow/restore/release, member pickers, `helpers/hand-over.js`) must go into R1's brief or a follow-up job. Not touched here.
4. **18 failing tests under `modules/rpg` / `examples/text-rpg` (minor, process): left for the lead.** Consolidate B with or after R1, which deletes those folders.
5. **Carry limit setting only on the RPG page (minor, cross-lane): left for the lead.** The row needs a place in the Settings categories (U3) and the CHANGELOG line should then name it.
6. **`gear_on` golden scenario identical to `lean_rpg_on` (minor): fixed.** The scenario and its golden entry are removed (`static-prompt.test.js`, `static-prompt.golden.json`; only that key was deleted, nothing else regenerated). The golden still must be regenerated after merging next.

## B-2 findings
1. **Whole keepsake list written, so a middle delete loses a later take-back (major, Replay == live): fixed with a small core rule.** New `ctx.whileListed(domain, path, item)`: the block's condition is `{ path, has: item }` (the list holds that item), and its write of the list carries `drop: item`; on replay the list is written as it is then, less that item (`remove` when it empties), not as the stored whole list. Files: `core/commands/ctx.js`, `transact.js`, `core/ops/conditions.js`, `core/ops/rebase.js`; `takeBack` uses it instead of `whileSame` on the whole list; documented in `docs/v2/SPEC.md`. Tests: `bag-keepsake-middle.test.js` probes A (a later gift deleted) and C (an earlier gift deleted); both fail with the old guard. The give is an append (`add …/-`), unchanged.
2. **`tryGear` picks the wrong piece with lane C's words (major): fixed in the inventory.** `tryWordsOf` drops function words ("the", "of", "out", "it" …), and a small skill table adds the things a skill is done with (Archery → bow, longbow, crossbow …). Whole-word matching is kept (no word-ending match, so "Rainbow" is not a bow). Tests in `try-gear.test.js` (the review's three probes). Lane C should pass `[skill name, tried text]` as it does; extend `SKILL_THINGS` in `modules/inventory/try-gear.js` for more skills.
3. **A condition word in the description (major): fixed with B-1 finding 1** (also covers `tryGear` and `armour` on companion keepsakes: "mends the broken string", "never broken in battle" are now Good; test in `try-keepsake.test.js`).
4. **`gear_on` golden: fixed** (as B-1 finding 6).
5–7 (for the lead): same as B-1 findings 3, 4 and 5; not touched.

## Run
`npm run check`; touched files: tests/modules/inventory (all), tests/core/replay-conditions, tests/core/commands-ctx, tests/suite/static-prompt. Codemap regenerated; jobs.json has sentences for the two new files.
