# REPORT-FIX (H9, both reviews carry the same 8 findings)

1. **Reader name no longer stored (major): fixed.** `skills.apply` takes `reader` (the persona's name, at most 80 characters) and stores it in the skills state, so `~ hit Astra` and `who: Astra` reach the reader and replay does not read the live persona. The You view-model carries `persona` (`ui/select/build.js`); Save and Import send `reader` when the persona differs from the stored name (Save with no row change but a new name still writes it). Limit: the name is stored at the first Save or Import, so a reader who never opens Edit still has "you" only until then. Tests: apply.test.js, skill-edit.test.js.
2. **Add with a taken name overwrites (major): fixed.** New Edit rows send `fresh: true`; `skills.apply` refuses (REFUSED, "The reader already has …") when the name is held, including two new rows of one name in a batch. Import entries do not set it (same name = update, after Preview). Tests added.
3. **Apply kept stale preview (minor): fixed.** An `input` listener on the box clears the entries, disables Apply and empties the preview. Test added.
4. **Import closed the window and dropped row edits (minor): fixed.** Import Apply is held with "Save or cancel the changes above first, then import." while rows have unsaved changes (`blocked` in the editor ctx). Test added.
5. **Light file picker (minor): fixed.** `::file-selector-button` styled like the other dark 44 px buttons (`skills-edit.css`). Not re-photographed.
6. **`skills.edit` dead (minor): fixed.** `edit-command.js`, its registration, jobs.json entry and its tests removed (its cases moved to `skills.apply` in learn-edit.test.js); codemap regenerated.
7. **Wizard leftovers (minor): fixed.** The `open` comment in `sb-port.js` and every `:not(.wz)` in `sheet-desk.css` removed. sheet-desk rendered: the same 6 light-theme failures as on the merge-base, no new ones.
8. **Edit window not tied to suite close (minor): fixed.** `ui/mount.js` keeps the open Edit window and `suite.close()` closes it first.

## Run
Touched tests (tabs, shell, select, chat, skills module, ui-gaps, skills-edit-window, sheet-desk) pass except the known ones: `ui-gaps/live-commands` (`settings.explain`, H1's) and the 6 sheet-desk light-theme dims, both failing on the merge-base. `npm run check` ok, `git diff --check` clean.
