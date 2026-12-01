# A change block edit reads the reply again (F1)

A reader edits a reply, and its change block is no longer what it was: Story Suite re-reads that reply at once, as
the **Re-read** button does, and the later replies are replayed after it. An edit of the story text alone reads
nothing (it skips the reconcile too when it can: [edit-prose-only.md](edit-prose-only.md)).

Code: `core/turn/edit-block.js` (did the block change), `core/turn/edit-reread.js` (the verdict and the queue) and
`core/turn/events.js` (`editVerdict`, `onTimelineChanged`).
Tests: `tests/core/edit-block.test.js`, `edit-reread.test.js` (the parts), `edit-reread-auto.test.js` (a whole host)
and `edit-replay-fuzz.test.js` (the automatic Re-read equals the button).

## What counts as a change

The **block** is the text from the first `<Changes` or `<!-- STORY_SUITE_V2` (the hidden comment that holds a read
block, which SillyTavern's edit box shows) to the end of the reply, trailing space ignored, compared by exact text.
It is compared with the text the message had before the edit.

- A block line added, changed or removed, a new block typed after the story, or the whole block deleted: read again.
  So is any text typed after the block, since it is part of that stretch.
- Story text in front of the block: nothing. This includes a change-looking line typed into the story, and a day,
  month, cast name or `#N` added there. **Re-read** still reads such lines when it is pressed.

## When it does not run

- The reader's own message, a message with no story record, or a reply whose earlier text is not known (another
  message, swipe or chat length than the one remembered).
- A sealed reply: its changes are in the chat's base, and the sealed notice says so.
- A Re-read that is refused (a reply is being written, an interaction holds the reply, a module it needs is not
  ready): the reason is shown as a notice, the edit stands as any edit did before, and **Re-read** can be pressed later.

## Order

The verdict is taken by the edit's first listener (`makeFirst`), before another extension's listener can publish a
head and so remember the new text. The edit then runs the full path as before (rebuild, reconcile, the `head` event
with reason `edit`), and only then the Re-read (`head` with reason `reread`, and `turn`). This is exactly an edit
followed by the button, so replay == live holds as it does for the button: swipes, deletes, rewinds and reloads read
the stored records. Several edits are read one after another.

As with the button, a re-read head reply that has no change block asks Assist for its repair (if Assist is set to).
So deleting the newest reply's whole block may make that one call.
