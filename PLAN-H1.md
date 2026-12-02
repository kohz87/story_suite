# H1 plan (step a → step b)

Spec: /home/raven/story_suite/scratch/batch/rebuild/specs/H1.md. Brief: BRIEF.md in the same folder. This file is not committed.

Step (a) commits: `2cfb45d5d` and `26f1cb232` (new files and their jobs.json sentences only). Nothing else in the repo was edited, and `docs/codemap.md` was regenerated only to validate the sentences, then restored. `npm run check` currently fails only with `docs/codemap.md is stale: run npm run codemap`; step (b) regenerates it.

Playwright: the worktree's `node_modules/playwright` is a symlink to `/home/raven/story_suite/node_modules/node_modules/playwright` (node_modules is ignored by git). Without it the rendered tests skip silently. Probe scripts live in /tmp/h1probe (not in the repo).

## 1. New files (committed: 2cfb45d5d, 26f1cb232)

| File | Exports | What it does |
|---|---|---|
| `ui/theme/contrast.js` | `parseColour`, `composite`, `relativeLuminance`, `contrastRatio` | Reads `rgb()`/`rgba()`/`color(srgb …)`/hex/named colours; lays a translucent colour over another; WCAG ratio. Pure. |
| `ui/game/setup-controller.js` | `createSetupController` | The Setup pages' state for the game screen, body only (no DOM chrome). See §2. |
| `ui/game/setup-toolbar.js` | `createSetupToolbar` | The Settings search box (`psrch`) and Explain switch (`explain`) in one bar (`sbar`). Typing and pressing report the value; `draw` updates them without rebuilding the box. |
| `ui/settings/setup-actions.js` | `createSetupActions` | The `onChange` / `onAction` closures from `ui/mount.js` (lines 80–84), extracted. Same behaviour. |
| `ui/game/setup-pages.js` | `setupPageBuilders` | `{ settings, diagnostics, packs }` builders (`memo => node`): the search/Explain bar over the controller's body (`setup-content`), tagged `data-top`. A search redraws only `setup-content`, so the box keeps its focus. |
| `tests/ui/theme/contrast.test.js` | – | 5 tests, **5/5 pass**. |
| `tests/ui/game/setup-controller.test.js` | – | 8 tests, **8/8 pass**. |
| `tests/ui/game/setup-actions.test.js` | – | 5 tests, **5/5 pass**. |
| `tests/ui/game/setup-toolbar.test.js` | – | 3 tests, **3/3 pass**. |
| `tests/ui/game/setup-pages.test.js` | – | 5 tests, **5/5 pass**. |
| `tests/ui/rendered/light-readability.test.js` | – | Playwright audit of the tabs, the game screen and the Setup pages, light and dark, with the glow injected. **Red until (b)** (§4). |
| `tests/ui/rendered/closed-card-readability.test.js` | – | The same audit on the closed card in a chat page (the owner's screenshot 073518), built from the reply-card test's fixture page. **Red until (b)**. |
| `tests/ui/rendered/game-entry.test.js` | – | Playwright check of the one game screen (open card's ⚙, drawer Settings), its pages, no pop-up. **Red until (b)** (§3). |

Export caps: every new source file has one or four exports. All new files are under 160 lines.

Unit total today: 26/26 pass (`node --test tests/ui/theme/contrast.test.js tests/ui/game/setup-*.test.js`). The Playwright files need the worktree's `node_modules/playwright` symlink (see top).

### 1.1 `createSetupController(options)` (ui/game/setup-controller.js)
Options: `snapshot()` (settings view-model with `developer` and `panelBg` added, as `openSettings` builds it today, `ui/mount.js:77-80`), `view(name)` (`port.view`), `actions` (`createSetupActions(...)`), `prefs` (Explain is `settings.explain`, per device), `narrow()` (phone layout), `repaint()` (redraw the open page), `renderSection(section, ctx)` (the mount's `renderSettingsSection`), `doc`, `backStack`.

Returns:
- `state()` → `{ top: 'settings'|'diagnostics'|'packs', current, query, explain, mode: 'list'|'page', categories }`
- `open(id)` → bool. Accepts `settings`, `diagnostics`, `packs`, and the old ids (`start`→suite, `director`→cast, `tools`→diagnostics). On the phone, `settings` sets `mode='list'`; on the desktop, `mode='page'` and the current category is kept.
- `pick(categoryId)` → sets the category, `mode='page'`, clears the search.
- `setQuery(text)`, `setExplain(bool)` (writes prefs).
- `back(editorEl?)` → bool. Order: an editor (`[data-dismiss]`, clicked) → the search → a category page to its list on the phone → **returns true** when nothing is left (the caller leaves Setup).
- `sync(key)` → reads the pages again and calls `repaint()` **only when a row of the open category moved**. This is what keeps a typed field or an open editor from being rebuilt by every unrelated write (`overlay.js` did the same).
- `nodes()` → array of body nodes: search results, or Diagnostics, or Packs, or the phone category list (`mode==='list'`), or the category page.

`createSetupActions({ port, prefs, relook, setPanelBg, openTrackers, openPerson })` → `{ onChange(key, value), onAction(key, value) }`. Pass `relook` = the mount's `relook`, `setPanelBg` = the mount's `setPanelBg`, `openTrackers` / `openPerson` = the mount's versions **without** the `settingsOverlay?.close()` calls (no overlay exists after (b)).

## 2. Issue 3 design: Settings in the game screen's right column

The controller and builders hold state; the game screen draws it. `setupPageBuilders(setup)` returns the three builders for `createGameScreen({ pages })`.

Rules (b) must follow:
1. **Create the controller per game-screen open** (in `game-host.open`, from fresh `port.view('settings')`), and keep it while the screen is open. Destroy/drop it on close. This matches the old overlay (fresh settings per open).
2. **Nav picks call `setup.open(id)`**, not the builders. The builders only draw (`setup-pages.js` says so). Add a `onPick(id)` option to `createGameScreen` (or to `createGameFrame`) and call `setup.open(id)` there for `settings`, `diagnostics`, `packs`. Otherwise a redraw would reset the phone's category page to its list.
3. **Redraw rule:** `game-host.changed()` and `game-host.update(vm)` call `hold.redraw()` for every write today. While a Setup page is open they must **not** redraw. Setup writes repaint themselves through `setup.sync`/`repaint`. Only Story and Pulse writes keep the current redraw. Test: a typed number in Settings keeps focus after the write.
4. **Back:** the frame's ‹ (`onPick('home')` today) and Escape call `setup.back(editor)` first when the page is a Setup page. `true` → show the game home (phone) or leave the screen (desktop). `false` → redraw.
5. **Frame (`ui/game/frame.js`):** under SETUP → Settings, when `state().top === 'settings'`, draw `renderCategoryNav(state().categories, { current: state().current, onPick: id => setup.pick(id) })` (`ui/settings/category-nav.js`) in the left column. On the desktop the right column shows the page; its search and Explain bar is `setup-toolbar.js`, drawn at the top of the page body by `setup-pages.js` (so it is inside the right column, above the list or the category). Keep the `gnav` class names the frame already uses. The overlay's bar CSS (`.sbar`, `.psrch`, `.explain`) and the `.sbody`/`.smain` layout rules move from `.sov` to `.gframe`.
   Phone: the bar sits above the category list on the Settings page, as `overlay.js` drew it. The frame's ‹ goes back through `setup.back()` (rule 4).
6. **Explain:** `ui/css/game-screen.css:57-83` (and others) use `.sov:not([data-explain])`. Retarget to `.gframe:not([data-explain])`. Set `data-explain` on the frame from `state().explain`.

### 2.1 Entry points for Settings, Diagnostics and Packs (today they open the overlay)
- `ui/mount.js:92` `openGame` falls back to `openSettings()` when no game view. Replace with `port.command('suite.settings', {})` (no overlay).
- `ui/mount.js:112` `links: { settings, diagnostics, packs }` → remove the option (the pages are the game screen's own). Keep `ui/game/game-host.js` `links` removed as well (`game-screen.js` `links` is then unused).
- `ui/mount.js:245` `settings: () => openSettings()` → `openGame('settings')`.
- `ui/mount.js:234` in `open(tab)`: `'game'` (new) → `openGame(null)`; `'settings'`, `'diagnostics'`, `'packs'` → `openGame(id)`.
- `ui/entry/turn-on.js:88` drawer Settings `() => { suite.open('now'); suite.settings(); }` → `() => suite.settings()`.
- `ui/entry/turn-on.js:78` `onOffers: () => { suite.open('now'); suite.settings(); }` → `() => suite.open('settings')`.

### 2.2 Files to delete (after the importer list below is empty)
- `ui/settings/overlay.js` (198 lines) — replaced by the controller + game frame.
- `ui/settings/game-frame.js` — its SETUP nav and search bar move into `ui/game/frame.js`.
- Tests and walks that drive the overlay (`.sov`, `createSettingsOverlay`, `settings/overlay`, `settings/game-frame`), found with:
  `grep -rln "createSettingsOverlay\|settings/overlay\|settings/game-frame\|\.sov\b" ui tests scripts studio --include=*.js --include=*.mjs --include=*.css --include=*.html`
  Current list (at 2cfb45d5d): `ui/mount.js`, `ui/css/settings.css` (many `.sov` rules), `ui/css/game-screen.css`, `tests/ui/game/host.test.js` (second test: "Settings in the sidebar opens Settings over it"), `tests/ui/rendered/{accent-text,focus-back,settings-sheet-blur,settings-walk-dom,settings-window-cover,setup-pages}.test.js`, `tests/ui/select/addons.test.js`, `tests/ui/settings-categories/diagnostics-live.test.js`, `tests/ui/settings-director/off-and-scene.test.js`, `tests/ui/settings/*` (about 20 files, including `overlay.test.js`, `overlay-modal.test.js`, `packs-trackers-open.test.js`), `scripts/ui-walk/walk-dom.mjs`, `scripts/ui-walk/walk-session.mjs`, `studio/studio.css` (check: it may use `.sov` for its own sheets; leave Studio's own rules alone). Port the tests to the controller and the game frame; a test of a removed overlay is deleted.
- `ui/fixtures/settings*.js`: keep (the controller tests use `ui/fixtures/settings.js`).

### 2.3 Measurements the walk and the mock check need
- Desktop: categories nest under Settings in the left column (13 rows); right column = the category page.
- Phone: home list → Settings list → category page with `‹ Settings` (`.sback`).
- Packs/Diagnostics: `.setup-body[data-top="packs"|"diagnostics"]`.

## 3. Issue 2 design: the card's top-right button

Facts (measured in the code, not the screen):
- The **closed card's top-right button** is `ui/chat/closed-card.js:60–66` (`cnr`, grid icon, `title="Open the game screen"`). It calls `onOpenSuite()` → `ui/chat/reply-frame.js:29` → `ui/chat/chat-surfaces.js:80` (`onOpenSuite: () => on.onOpenSuite?.('now')`) → `ui/entry/turn-on.js:104` (`onOpenSuite: tab => suite.open(tab)`) → `mount.open('now')` → **the old tab host** (the "‹ Chat" + Bag/Here/World/Journal view in the owner's screenshot 073524). That is the bug.
- The open card's **⚙** (`ui/card/card-row.js:53`, `ui/shell/default-views.js:91`) and the tab host's gear (`ui/shell/tab-host.js:49`) already call `openGame`. They are correct.

(b) must:
1. **Every entry point, decided** (grep: `grep -rn "suite.open(\|onOpenSuite\|onSuite\|onOverdue\|onOffers\|onOpen:" ui --include=*.js`; fixtures and tests excluded). The game screen is the only full-screen view; the tabs stay in the chat card's own tab row.

   | where | today | decision |
   |---|---|---|
   | `ui/chat/closed-card.js:62` (`cnr`, top-right) → `reply-frame.js:29` → `chat-surfaces.js:80` `onOpenSuite('now')` → `turn-on.js:104` `suite.open(tab)` | the old tab host (owner's bug) | `'game'` → the game screen |
   | `ui/entry/turn-on.js:63` menu entry "Story Suite" `suite.open('now')` | old tab host | `'game'` |
   | `ui/entry/turn-on.js:88` drawer "Open Story Suite" `suite.open('now')` | old tab host | `'game'` |
   | `ui/entry/turn-on.js:88` drawer Settings `suite.open('now'); suite.settings()` | tabs + overlay | `suite.settings()` only (game Settings) |
   | `ui/entry/turn-on.js:78` `onOffers` `suite.open('now'); suite.settings()` | tabs + overlay | `suite.settings()` only |
   | `ui/entry/turn-on.js:78` `onOverdue` `suite.open('journal')` | old tab host | the card's Journal tab in the chat row (`chat-surfaces` `setTabs({ open: true, tab: 'journal' })`); if that seam is not reachable from `turn-on`, route to the game screen's Story page and say so |
   | `ui/entry/turn-on.js:74` `createCardPanels({ onSuite: tab => suite.open(tab) })` → `ui/chat/card-panels.js:27` `onSuite(to)` | old tab host for a view | read `card-panels.js` 18–30 first: a game page (`people`, `story`, `calendar`, `pulse`) → `open(page)`; a tab → stays in the chat row (no full host) |
   | `ui/entry/turn-on.js:104` `onOpenSuite: tab => suite.open(tab)` (second block) | old tab host | `'game'` |
   | `ui/chat/reply-menu.js:32` "Open Suite" `onOpenSuite('now')` | old tab host | `'game'` |
   | `ui/entry/turn-on.js:66` `openPersonOr` fallback `suite.open('people')` | game page | keep (game screen) |
   | `ui/mount.js` `open(tab)` (line ~224–234) | `'now'` → tabs; GAME_PAGES → game | add `'game'` → `openGame(null)`; `'settings' | 'diagnostics' | 'packs'` → `openGame(id)`; `'now'` and the tab ids keep the tab host for the card's own use only |
   | `ui/mount.js` `settings: () => openSettings()` (line ~245) | overlay | `openGame('settings')` |
   | `ui/mount.js` `openGame` fallback `openSettings()` (line ~92) | overlay | `port.command('suite.settings', {})` |
   | `ui/card/card-row.js:53` ⚙ and `ui/shell/tab-host.js:49` gear → `openGame` | game screen | keep |
   | `ui/dev/harness.js:77` `suite.open(state.tab)` | harness | keep (harness only) |

2. **The game screen's entry** (`mount.js` `openGame`/`createGameHost`): remember whether the suite view was open when the game screen opened (`wasOpen = view.isOpen()`). On close: if `!wasOpen`, `view.close()` (back to the chat); if `wasOpen` (the ⚙ inside an open card), return to the card and tabs as they were. So the closed card's button leaves the reader on the chat, and ⚙ leaves them where they were. Add an `onClose(wasOpen)` option to `createGameHost` for this.
3. While the game screen is up, hide the tab host (`tabHost.el`): the `behind` option already makes it inert (`createGameHost` options in `ui/mount.js`); also set `hidden` and restore it on close. The game screen's own background must cover the chat card as well (check in the replica).
4. Keep the tab host code (the card's own tabs use its parts). Do not delete it in H1; that is out of scope.

Test: `tests/ui/rendered/game-entry.test.js` (written) covers the open-card ⚙ path, the drawer Settings path, one game screen, no `.su-tab`/`.bk` on screen, and Settings/Diagnostics/Packs in the right column (desktop) and as phone pages with no `.sov`. It is **red today** (old tab row visible under the screen: "4 !== 0").
The **closed card's button is not covered** by the harness: `ui/dev/harness.html` always opens the suite, and after `suite().close()` no `.cnr` is drawn (probed). (b) must check it in the replica SillyTavern (the owner's case: the closed card on a chat reply) and add a fake-DOM test if a seam exists. Do not claim it passes from the harness alone.

## 4. Issue 1: light-mode readability

What the audit measures (`light-readability.test.js`, `closed-card-readability.test.js`): every visible text element in `.su-root`, `.su-layer` and `.rframe`, with SillyTavern's glow injected as `*{text-shadow:0 0 6px rgba(0,0,0,.5)}`. Two checks, both reported in one assertion: (a) **text-shadow must be `none`** (exact); (b) **in light, WCAG AA** (4.5:1, 3:1 for large text), with translucent layers composited over white. Text with a `background-image` in its ancestor chain is judged for the shadow only. Glass (`backdrop-filter`) is judged on its own colour over white, which is an approximation: the art behind a card is not sampled.

**Shadow (the owner's blur):** the audit fails on almost every text element of every tab, the game screen, the Setup pages and the closed card (114 of 118 on Bag, 113 of 117 on You, 59 of 63 on Here, 78 of 82 on World, 95 of 99 on Journal at the first probe; the closed card's 11 labels). ST's glow is on every element the suite does not reset. The mock has `text-shadow` only on text over photos (`scratch/design/play-strip/dossier-portrait.html`) and none on the tabs, the card, the Bag or the game screen (`tabs-mock.html`, `toppanel.html`, `admin.html`: 0 each).

**Contrast, light only (audited, with no glow):**

| where | text | ratio | fix (light only) |
|---|---|---|---|
| `.su-badge` (`shell.css:225`, bg `#e5484d`, white text) | the count "1" | 3.91:1 | bg `#c42b31` (≈5.6:1) |
| Bag header `.bag-head` (`bag-table.css:5`, `#8a8ea4` on white) | "Item", "Qty", "Description" | 3.24:1 | `#5b5f75` (≈6:1) |
| `.su-fold-count` (`fold.css:13`, `--su-muted` `#565a72`) | the fold counts "1", "3", "5" | 2.91:1 | a darker light colour (`--su-soft` `#3a3e55` or equal), ≥4.5:1 on the fold header |
| world route and buttons (`world-view.css:32`, `world.css`) | "1 day" (small), "Horse", "Cart", "Boat" | 4.08–4.45:1 | the light muted/ink tokens, re-measured |

Not flagged by the audit now (the first probe, before the photo rule, gave them 4.08 and 4.38 and a 1.01:1 monogram on `.here-pic`): `.here-tag.tone-green` (`here.css:25`) and `.tone-amber` (`here.css:23`) and `.here-pic` (`here.css:15`, a gradient: the monogram is judged for the shadow only now). Re-check with the audit; change them only if it flags them.

(b) edits (CSS in place; no new stylesheet, so no registrations change):
1. **Shadow reset**, one rule in `ui/css/shell.css` after the tab rules: `.su-root, .su-root *, .su-layer, .su-layer *, .rframe, .rframe * { text-shadow: none; }`. Specificity (0,1,0) beats ST's bare `*`. Remove the tab's own shadow (`shell.css:216`) and its light override (`:221–223`).
2. Photo text (the dossier's name over the portrait, the closed card's art, if any): keep its shadow by a named selector, and add that selector to the audit's exemption (it is the one place a shadow is allowed; list it in both audit files).
3. Contrast: the four light fixes in the table above. Dark colours do not change.
4. Re-run `node --test tests/ui/rendered/light-readability.test.js tests/ui/rendered/closed-card-readability.test.js` (red until 1–3 are in). Then check the screenshots by eye: the closed card in the replica is the real test of the owner's complaint.

Dark: the reset (1) also applies to dark. The mock has no shadow there. The audit's dark check is the shadow only.

## 4.1 Known gaps of the audit (for the lead)
- Not measured: the art behind the closed card and the dossier portrait (judged on the glass colour).
- The harness has no closed card (`suite().close()` draws none, probed), so the closed-card audit uses a copy of the reply-card fixture page in `closed-card-readability.test.js`. Its light ST variables are my approximation of SillyTavern's light theme.
- Game-screen and Setup audits need the game screen to open from `suite().open(page)` and from the nav (`.gnav-item`); they fail today because Setup is still the overlay.

## 5. Other edits (b)

- `ui/mount.js`: wiring from §2–§3 (`openSettings`/`openGame`/`links`, `setupActions`, controller per open, `onClose`, tab host hidden). Keep `markPanelStyle` (U3, `data-panelstyle`).
- `ui/game/game-host.js`: `setup` option or internal creation (§2 rules 1–4); remove `links`; `changed()`/`update()` skip the redraw for Setup pages; `onClose`.
- `ui/game/game-screen.js`: `onPick` hook; remove `links`.
- `ui/game/frame.js`: category nav under Settings (§2 rule 5), `data-explain`, ‹ routed to `setup.back()`.
- `ui/css/game-screen.css`, `ui/css/settings.css`: `.sov` → `.gframe` (or the frame's class). Keep Studio's own rules (`studio/studio.css`, and `ui/css/settings.css` rules that Studio uses: `.snav`, `.grpl`, `.slist`, per REPORT-U3 item R1-10).
- `ui/entry/turn-on.js` and `ui/chat/chat-surfaces.js`, `ui/chat/reply-frame.js`: §3.
- `tests/ui/rendered/setup-pages.test.js` (existing, not mine): its `.sov` measures and `suite().settings()` path move to `.gframe` and `.setup-body`. Its phone and desktop checks stay.
- Codemap: `npm run codemap` (regenerates `docs/codemap.md`, `AI-README.md`, area maps). Commit the regenerated maps in (b). Delete jobs.json entries for the deleted files (`ui/settings/overlay.js`, `ui/settings/game-frame.js`, and any test files deleted).
- Static prompt golden: no prompt key changes in H1. Do not regenerate it.
- CHANGELOG.md: one player line (about 200 characters, no ids or paths), e.g. "The card's top-right button opens the game screen, where Settings, Diagnostics and Packs now open in the same screen. Text in light mode is crisp and easier to read." Detail in `docs/history/CHANGELOG-detail.md`.

## 6. Verification for (b)

- Replica SillyTavern on port 8001 or 8002 (memory notes `replica-play-build.md`, `ui-check-in-replica-st.md` under `/home/raven/.claude/projects/-home-raven-story-suite/memory/`). Never the live folder.
- Screenshots at 1300 and 390, light and dark: the closed card's button → game screen; game screen People; Settings (desktop and phone); Diagnostics; Packs; the Bag tab. Put each beside the mock (`scratch/design/play-strip/admin.html`, `tabs-mock.html`, `toppanel.html`) and list remaining differences in REPORT.
- Tests (only the touched folders): `node --test tests/ui/theme/contrast.test.js tests/ui/game/setup-*.test.js tests/ui/game/host.test.js tests/ui/rendered/light-readability.test.js tests/ui/rendered/game-entry.test.js tests/ui/rendered/setup-pages.test.js` plus the settings and rendered files listed in §2.2 after porting, and `npm run check`, `git diff --check`. Do not run the full `npm test`.
- Expected today: the rendered audit and game-entry test are red; the four unit files are green.

## 7. Decisions I made (for the lead to redirect)
- Setup state is per game-screen open (as the overlay was per open); Explain is kept per device.
- `setup.back()` returns true when Setup has nothing left to step back from; the caller decides where to go.
- Light fixes are CSS edits in place, not a new stylesheet (a new one would need registering in the loader, `harness.html`, `st-entry.test.js`'s count of 22 and Studio).
- The audit treats ST's glow as present (injected). Its contrast check uses a white base in light and black in dark when a background is translucent all the way up.
- The closed-card path is not covered by a rendered test in the harness (no closed card there). It needs a replica check, or a seam test if (b) can make one.
