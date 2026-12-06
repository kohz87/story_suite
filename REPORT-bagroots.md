# REPORT: bagroots (the Bag grouped by person)

## What changed
- **Layout** (Bag text and Bag table): `[Inventory > Rav | 40]` (the reader's loose things; the number is their limit), `[Inventory > Rav > Equipment]`, then bags and mounts as `[Inventory > Rav > Pack | 10]`; each companion the same way (Inventory = stacks they own that are not worn, Equipment = keepsakes and any worn stack of theirs, then their bags and mounts); `[Assets > place]` unchanged. `[Carried]` is no longer written. Order: reader, companions, assets.
- **Reading**: `bag-text-roots.js` reads `Inventory > person [> Equipment]`, and still `[Carried]`, `[Equipment|Belongings > person]` (the limit on it still counts). New `bag-text-root-names.js` (levels, group key, owner) because roots.js would have passed 4 exports. Root shapes: reader Inventory `carried` (`legacy` for the old word), reader Equipment `worn`, companion Inventory `keep` + `inventory`, companion Equipment `keep` (`sub` when written under an Inventory). Keeping the companion on `keep` meant `bag-text-mounts.js` and the plan's mount spot logic needed no change (mounts file not touched).
- **Equipment reserved**: a bag/mount called Equipment, or a category called Equipment, right under a person is written "Equipment (2)"; `[Inventory > X > Equipment | 10]` is the line error "Equipment is what X wears or wields; it has no number." Errors/examples/help line use the new roots (`In <bag>` -> `[Inventory > You > <bag> | 10]`, mount example `[Inventory > You > Grey mule | 50]`, window help `roots: Inventory > person (> Equipment: what they wear or wield), Assets > place`). Paint knows `Inventory`.
- **Moves**: reader Inventory <-> Equipment = equip/unequip as before; companion Inventory -> Equipment = give as keepsake; companion Equipment -> Inventory = keepsake becomes a stack they own (take-back `alone` + move `owner`; the take-back row now carries an optional `owner` so the reader's own carry limit does not refuse a keepsake that is going to the companion: `bag-edit-payload.js`, `bag-take-back.js`, `bag-text-ops.js`); between people ownership moves (`destKey` now includes `owner`). `oneKeepsake` only applies to a line that becomes a keepsake (a worn stack of theirs with count 2 round-trips).
- **Table/preview**: `bagTree` makes one top per person (`Rav`, `Ys`), Equipment as a bar, bags/mounts as bars (old roots land in the same groups); no new colours (reader violet, companion amber as the old Carried/Equipment). Loads stay in the chips (unchanged numbers).
- CHANGELOG line + detail entry; `docs/codemap/jobs.json` and generated maps regenerated.
- No story capture, story-parts, load math or prompt change; static prompt golden test passes unchanged.

## Tests
- Updated to the new text: bag-text-parse (9), bag-text-plan (9), bag-text-clash (7), bag-text-window (7), bag-tree-table, bag-story-mounts (module + ui), bag-v4-flow/turn, bag-no-slots(+replay), bag-purse-flow; helpers MOCK_TEXT/RICH_TEXT.
- New: `bag-text-old-roots.test.js` (5: old Carried/Equipment/Belongings text saves the same payloads; written against the old code first, passed before and after), `bag-text-person-groups.test.js` (7: layout order, round trip no-op incl. companion-owned stacks, worn qty 2 and story mounts, Equipment reserved, companion Inventory<->Equipment, old roots), `bag-text-person-flow.test.js` (4, real pipeline: keepsake <-> own stack, stack handed over and back, KEEPSAKE_MAX refusal with nothing changed, keepsake to their Inventory while the reader is at their limit; each equal to rebuild and reload).
- Runs: `npm run test:modules` 4601 pass / 0 fail; `npm run test:ui` 2594 pass / 0 fail (before the last new tests; the rendered sweep re-run: 13 pass); static-prompt golden test 8 pass; `npm run check` OK; `git diff --check` clean.
- Not run: `test:core`, `test:people`, `test:scripts`, `test:suite` (nothing there touches these files; the golden test was run).

## Rendering
Loaded the dev harness Bag tab in Chromium at 390 px and 1280 px: groups Rav / Ys / Assets, the Equipment and bag bars, no horizontal scroll; saw screenshots of the top of the table (not the whole page); the existing `harness-sweep` rendered test (taps, fonts, x-scroll at 360/390/820 px, 3 themes) passes.

## Not done / unsure
- A keepsake cap check is the engine's (Save is refused with "already keeps as many keepsakes as they can", the window shows it); no plan-time line error was added.
- Old pasted text has no companion Inventory group; companion-owned loose stacks (which the old text never wrote) would be seen as deleted if old text is saved over a Bag that has them. Copy of old text for a Bag without such stacks is unaffected.
- A new carrier under `[Inventory > X > Name | n]` is a bag only when the name says it stores things (bag/pack/box/...) or is a known bag; any other unknown name is a mount (the old `[Carried > ...]` stays a bag). Worth a look if you want the default the other way.
- An empty Equipment header is always written for each person (the reader's, and each companion's), so there is a place to type under.
- The Bag table shows no load in the group title: loads remain in the chips as today.
