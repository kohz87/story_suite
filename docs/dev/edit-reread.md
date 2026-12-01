# A change block edit reads the reply again (F1)

A reader edits a reply, and its change block is no longer what it was: Story Suite re-reads that reply at once, as
the **Re-read** button does, and the later replies are replayed after it. An edit of the story text alone reads
nothing (it skips the reconcile too when it can: [edit-prose-only.md](edit-prose-only.md)).

Code: `core/turn/edit-block.js` (did the block change), `core/turn/edit-reread.js` (the verdict and the queue) and
`core/turn/events.js` (`editVerdict`, `onTimelineChanged`).
Tests: `tests/core/edit-block.test.js`, `edit-reread.test.js` (the parts), `edit-reread-auto.test.js` (a whole host)
and `edit-replay-fuzz.test.js` (the automatic Re-read equals the button).

## What counts as a change

The **block** is each hidden `<!-- STORY_SUITE_V2 … -->` comment (it holds a read block, and SillyTavern's edit box
shows it) and each bare `<Changes>…</Changes>` block outside them (one left open runs to the end), trailing space
ignored, compared by exact text. It is compared with the block last read: the one the message had before the edit, or,
while an earlier edit of it is still unread (below), the one from before that edit.

- A block line added, changed or removed, a new block typed after the story, or the whole block deleted: read again.
- Story text before, between or after the blocks: nothing. A sentence added at the end of the reply lands after the
  hidden comment's `-->`. This includes a change-looking line typed into the story, and a day,
  month, cast name or `#N` added there. **Re-read** still reads such lines when it is pressed.

## When it does not run

- The reader's own message, a message with no story record, or a reply whose earlier text is not known (another
  message, swipe or chat length than the one remembered).
- A sealed reply: its changes are in the chat's base, and the sealed notice says so.
- A Re-read that is refused (a reply is being written, an interaction holds the reply, a module it needs is not
  ready): the reason is shown as a notice, the edit stands as any edit did before, and **Re-read** can be pressed later.
  The block stays unread: any later edit of that reply, of its story text too, reads it, unless the edit puts the block
  last read back. A successful Re-read (the button's too) ends this. It is kept for the session only, so after a reload
  or a chat change that brings new message objects, **Re-read** is how the block reaches the story.

## Order

The verdict is taken by the edit's first listener (`makeFirst`), before another extension's listener can publish a
head and so remember the new text. The edit then runs the full path as before (rebuild, reconcile, the `head` event
with reason `edit`), and only then the Re-read (`head` with reason `reread`, and `turn`). This is exactly an edit
followed by the button, so replay == live holds as it does for the button: swipes, deletes, rewinds and reloads read
the stored records. Several edits are read one after another.

As with the button, a re-read head reply that has no change block asks Assist for its repair (if Assist is set to).
So deleting the newest reply's whole block may make that one call.
