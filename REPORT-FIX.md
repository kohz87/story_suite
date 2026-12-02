# REPORT-FIX (V1, round 3: after H1)
Merged origin/next (H1: Settings, Diagnostics and Packs are pages inside the one game screen). Dropped this lane's overlay framing: `ui/settings/overlay.js`, `game-frame.js` and `overlay.test.js` are deleted upstream and stay deleted; `mount.js`, `setup-pages.test.js` and `game-screen.css` take upstream, then the surviving mock-match fixes were re-applied to `.gframe`. Light-panel findings skipped (always dark). Regenerated the codemap; the lane's ui-mock scripts and tests keep their jobs.json entries.

## V1-check
1. `.sov{inset:0}` broke settings-window-cover: moot. The inset change is gone with the overlay; that test no longer exists upstream.
2. Phone Back/Escape from the Settings list opens a second home (incl. 601-719px): moot, the overlay and its `open('list')` are removed by H1.
3. Choice and pill sizing never took effect: fixed. `.sel2` has `min-width:0`, `.multi input` (both rules) is `width:auto;field-sizing:content` (`game-screen.css`).
4. Header/left column differ between Settings and game screen: moot, same frame now.
5. Phone number tap area too small: fixed, `min-width:44px` under `pointer:coarse` for number inputs.
6. World empty state: fixed in CSS. The empty map has `min-height:106px` so the zoom buttons are not cut; `.world-boxes` is hidden when nothing is in its columns (`world-view.css`). Not seen on screen (no replica run this round).

## Earlier review items still live, re-applied after the merge
- Plain numbers and choices (box on hover/focus), "General" box hidden when empty and Explain off, Prompts page one box per row, `--pb-box` from `--gs-box` (already merged cleanly), reply-card text-shadow reset (`reply-card.css`; `shell.css` has its own).
- Live-folder guard, focus-back test notes: the guard stays (ui-mock tests pass); the focus code lived in the deleted overlay.

## Not done
- V1-1 #3 (seeded chat too thin) is the lead's: the seed lives in scratch.
- No replica screenshots this round.

## Run
282 tests pass, 0 fail (tests/scripts/ui-mock-*, rendered/setup-pages, focus-back, ui/settings, ui/css, ui/tabs/world). `npm run check` ok, `git diff --check` clean.
