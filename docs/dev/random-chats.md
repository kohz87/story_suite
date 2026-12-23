# Random chats

Chats made from a seed, played on the real test host (`testkit/createHost` with every built-in module and NPC State's part), with the state's rules
checked after every step. They look for what nobody thought to write a test for.

- Short run, in the normal suite: `tests/suite/qa/random-chats.test.js` (fixed seeds) and `tests/suite/qa/random-rules.test.js` (the tools themselves).
- Long run, by hand:

```sh
node scripts/random-chats/cli.mjs --seeds 1-200 --steps 45 --jobs 4     # everything: story, reader's edits, settings
node scripts/random-chats/cli.mjs --seeds 1-200 --steps 25 --story      # the story's own steps, also told again from their texts
```

`--jobs` is at most 8 (low priority). A failure prints its seed, its rule and the shortest chat that still breaks it (`--no-shrink` skips that). The same
seed and steps give the same chat, until the lists in `lines.js` or `steps.js` change: so keep a found chat as a test of its own, beside the code
that was wrong, not as a seed.

## What is played (`tests/suite/qa/helpers/random/`)

- **Lines** (`lines.js`): items (`qty`, `in`, `from`, `to`, `left at`, equipped, weight, mount), coin, place with `at:`, landmark, route, trip, time, rest,
  npc, ties, present, skill, practice, check, choice, hook, quest, world, weather, hits; some a little wrong (an unknown name, too many, odd case, a missing label), as a narrator writes them.
- **Steps** (`steps.js`, played by `play.js` with the calls the pages use): a reply, a swipe and back, the last or a middle reply deleted, a reply edited
  and Re-read, a plain Re-read, rebuild, reload, the Bag's Edit, the purse, a place's Edit, a skill, a setting or a feature.
- **Not played:** Continue, stopped replies, factions, agenda, events, clocks, secrets, trackers, what people know, quest rewards, background model calls.
  `scripts/core/fuzz-replay.mjs`, `tests/suite/qa/state-fuzz-*.test.js` and `tests/director` play some of those.

## The rules (`run.js`, `rules.js`, `ledger.js`, `ghosts.js`, `told-again.js`)

| Rule | What must hold |
| --- | --- |
| `rebuild`, `reload` | the state, and what the pages ask of it, are the same after a rebuild and in a new host with the saved chat |
| `deleteLast`, `swipeBack`, `earlier` | the state is the one that reply had when it was last seen |
| `reread` | a Re-read of the last reply gives what it gave live |
| `told` | with `--story`: every reply Re-read, oldest first, gives the same things, purse, scene and mounts as a new chat sent the same texts |
| `ledger` | an item's count and the purse move by what the reply's lines say, and by nothing else |
| `ghost` | a place edited out of a reply is on the map after its Re-read only while something names it (a spot also by its own name alone, as a line writes it) or the reader changed it |
| `refused` | a refused edit changes nothing |
| `things` | whole counts, no negative purse, each thing once in the Bag, no container in itself, one mount of a name |
| `places` | every place told from another in town lies where its words say from where that one is now; no loop; numbers finite |
| `valid`, `problems`, `skipped`, `thrown` | the domains' validators pass, nothing is thrown, no Problem that is the code's own fault |

## Differences that are meant to be

- After a middle delete or an edit, later replies keep what they recorded until they are read again (docs/v2/REPLAY.md): `told` compares after a
  Re-read of all, and stops at a reply whose Re-read was refused because a later one stands on it.
- A thing's `in` may outlive its container (lost, given away), and its `on` its mount after a delete or a Re-read; it is then carried loose. The Bag must
  still show it once.
- `reread` is left out once a setting or an earlier reply changed since the reply was read: it may rightly read otherwise. The revs and the pulse's
  counters are not compared: a Re-read numbers on.
- `told` leaves out what a new roll or the step between replies decides: checks and what they teach, weather, day notes, the map's visits.
- An edited reply keeps the visit its old text led to (`atlas.visit`, a step between replies) while another line or the state still names the place, so a
  later line about it no longer files it in the town: where the two maps differ so, `told` compares places without their town.
- Steps the code settles between two replies are written on the earlier one, so `earlier` compares only while its receipts are the same.
- `- item X | left at:` with nothing after it is read as a plain loss; the ledger allows it. A pile given to someone the reply meets who does
  not travel with you leaves the Bag, and only a single thing is kept by them; a pile for someone who is not there is refused and stays.
