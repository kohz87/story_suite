# REPORT H11: every edit opens in the shared edit window (step b)

## What was built
Step (a)'s component is now wired and used by every edit below. **For H9 and H10 (switch at merge):**
`import { openEditWindow } from '../kit/edit-window.js'` (+ `editField / editInput / editSelect / editArea` from `ui/kit/edit-field.js`, test helper `tests/ui/helpers/edit-window.js`).
`openEditWindow(ctx, { title, id, content, save ('Save' | null = Close only), cancel, onSave({setError, close}) (true/undefined closes, false/throw keeps it open), onCancel, onClose, focus })` returns `{ el, body, close, save, setError, setSaveEnabled, setActions({save,onSave,cancel,onCancel}) }`.
`ctx` = `{ doc, backStack, sheetHost }`; `{}` works (global document). Desktop: the window has exactly the game screen's box (`inset:0` of `.su-root`, same corners; verified in the harness: window rect == `.gframe` rect, 136..988 at 1300x900). Phone: full screen. Dark tokens (light set under `[data-scheme=light]`), no scrollbars, Save/Cancel pinned, Esc/✕/Cancel cancel, focus returns to the opener.

### Fixes to step (a)'s files
- `edit-field.js` `editSelect` now sets `select.value` after building (fake DOM and some browsers kept the first option).
- `edit-window.css`: desktop frame `inset:14px + border` changed to `inset:0; border-radius:inherit` (owner clarification: same box as the game screen); added `--g-on`, `--g-rule` tokens; `.ew-row`, `.ew-note`, `.ew-check`, list-editor `.erow` rules; `.ew-body > div/form` is a gapped grid; `.ew-input` has `margin:0`.
- Settings row styles (`.grow .gseg .gsw .gbtn .gacts .gpill-in .gnumbers .ghint .gerr`…) in `game.css` / `game-pages.css` now match `:is(.gframe, .ew-ov)` so Settings-built rows work inside the window.

## Editors moved (all commands and payloads unchanged)
| Editor | Where | Notes |
|---|---|---|
| Bag item (Wear on / Give to / Drop / Edit, item form) | `ui/tabs/bag/item-window.js` (new), `item-sheet.js`, `item-edit.js`, `ui/shell/tab-views.js` | Opens with `save:null` ("Close"); Edit uses `setActions` (Save/Cancel); refusals from the engine go to `setError`. Cancel now closes the window (it used to go back to the item view). **H10 edits the same files: merge one after the other and rebase.** |
| Quest edit (+ Put in focus / Give up / Delete as buttons in the form) | `quest-editor.js`, `quest-sheet.js` | Header title and ⋯ menu gone (window title). Save hidden when `quest.edit` is not offered. |
| World place and news edit (Mark ended stays a button), also the Journal's news Edit | `ui/tabs/world/editor.js` | refusal -> `setError` |
| Calendar Set date and time | `ui/game/calendar/set-date.js`, `calendar-page.js`, `game-host.js` | `memo.open` removed (window is outside the page). `buildSetDate({..., windowCtx})` |
| Scene correction | `ui/sheets/scene-sheet.js` | |
| Tracker edit, template picker, Packs "trackers" list | `ui/tabs/story/trackers.js`, `tracker-edit.js`, `tracker-templates.js`, `ui/game/trackers-sheet.js` | |
| Story: new arc, edit waiting plan, edit running arc (End this arc stays a button) | `ui/game/story/plan-editor.js`, `story-page.js` | `memo.editor` removed |
| Pulse check numbers | `ui/game/pulse/check-numbers.js` | per-number writes unchanged; window has Close |
| Prompts page block Edit | `ui/settings/prompt-blocks/block-window.js` (new), `block-row.js`, `section.js`, `page.js`, `stale-notice` unchanged | `state.save(id, scope, text)` and `reset/keep/useNew` now return a promise of the failure's words (null when it worked). Window closes on success. "Show default", "This chat only", Reset live in the window. |
| Card's own fields (add, edit, remove, with its narrator block under the form) | `prompt-blocks/new-field.js` (now `openFieldWindow`), `card-fields.js` | |
| People list editors: Custom feelings, Per-feeling stages, Stage ladder | `ui/settings/sections/people-lists.js`, `list-editor.js` | per-change writes kept, window has Close; the row buttons keep their NPC State wording ("Add a meter" now opens the list, the window has the "Add a meter" button). `.sedit` CSS removed from `settings.css`. |
| Settings long texts (`area` "Edit text", `lines` "Edit list" e.g. Starting items) and plug-in `prompt` rows | `ui/settings/text-window.js` (new), `fields.js`, `prompt-row.js` | area/lines write as they change and on close (as before); prompt row has Save/Cancel + Reset |
| **NPC State dossier editor** (all profile fields, keepsakes, abilities, memories) | `modules/people/runtime/runtime-editor.js` (`mountedEditor`), `runtime-entry-public-read.js` (`openEditor(id, { mount })`), `ui/port/people-manage.js`, `modules/people/css/style-editor.css` | Seam: when `mount` is given the module builds its same HTML and hands `{title, content, onSave, onCancel, onClose}` to it; `onSave` runs the unchanged `saveNpcEditor` (it answers false with its toast and the window stays open). A popup-like handle keeps `activeEditorPopup`, `editorIsMounted`, `closeNpcEditor` working. The SillyTavern roster's own Edit still uses the SillyTavern popup. Save button reads "Save dossier" (old wording). |

## Checked and not changed
- **Purse edit**: no purse editor exists in `ui/` (searched purse/money/coin; only a header comment). Nothing moved. (Lead: say what it is if it exists elsewhere.)
- **Add a memory** (`npc.memory.add`): no handler anywhere, the control is gated away by `port.can`. Nothing to move; the memory field is in the dossier editor. The dead `add-memory` entry (`top-bar.js`, `dossier.js`) is still there, not deleted.
- **Route edits** (`route-box.js`, `trip.js`): chips and timing only, no edit form.
- `quest-sheet` handled; `lead-rows` has no edit; `news-list` goes through the World editor.
- Chat reply **Edit** (`fold-changes.js` -> `editReply`) is SillyTavern's own message edit; skipped.
- Skill Edit (`you-tab.js`, `skills-edit-sheet.js`, `tab-views.js` line 69) is **H9's**: untouched. `ui/tabs/bag/sheet-frame.js` stays (H9's skill sheet uses it).
- `inspector`, `plugin-screen`, New character wizard: not suite edits; still `kit/sheet.js`.
- `setup-controller.back(editor)` / `data-dismiss`: nothing in the Prompts page uses `data-dismiss="editor"` any more; the code path stays because `diagnostics-tools.js` uses `data-dismiss="tool"`.

## Behaviour changes to know
- A changed prompt block no longer opens its box by default on the Prompts page: it shows its text with Edit (window). (Open question 4 of the plan; this is how I read "all edits are windows".)
- Bag item Cancel closes the window (was: back to the item view).
- Dossier window: browser/phone Back is not wired (the port has no back-stack); Esc, ✕ and Cancel close it. Same for Settings text/prompt windows and the check-numbers window if opened without `ctx.backStack`. Game-screen-hosted ones (calendar, story, pulse, trackers, prompts, lists) pass `doc` and `backStack`.

## Tests
- New: `tests/ui/kit/edit-window-editors.test.js` (quest, World, Scene: open in window; Esc / Cancel / ✕ send nothing, focus back), `tests/people/editor-mount.test.js`, plus new cases in `people-manage`, `calendar`, `story`, `pulse`, `prompt-blocks/page`, `tracker-edit`, `scene-sheet`, `quest-*`, `item-edit`, `editor-refusal`, `people-lists-live`, `plugin-prompt`, `tools-prompts-live`; rendered `item-edit-layout.test.js` rewritten for the window; `focus-back` and `settings-people-lists` rendered tests updated.
- Run: `npm run check` ok (codemap regenerated, `jobs.json` sentences for the 5 new files, `edit-window.css` sentence updated), `git diff --check` clean. `npm run test:ui`: see "Results" below. `node --max-old-space-size=4096 --import ./tests/people/active-runtime-test-setup.mjs --test tests/people/editor-mount.test.js tests/people/editor-locks.test.js tests/people/travel-editor.test.js tests/people/story-fields-editor.test.js`: 6 pass.
- Replica SillyTavern check: **not done** (no replica in this run). Rendered in the harness at 1300 and 390, dark: item edit (shots `/tmp/item-edit-dark-820.png`, `-390.png`), Set date and time (`/tmp/h11shots/`). Light scheme only through the rendered item test (passes). Mock side-by-side: the edit window has no mock of its own, so it was compared to `admin.html`'s frame only through the shared box size and tokens.

## Results
(see the end of this file)
