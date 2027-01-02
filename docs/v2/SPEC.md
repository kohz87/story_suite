# Story Suite v2: specification

Status: **draft 1, the contract for the v2 build.** Every v2 agent builds against this file. A change to it
goes through the coordinator (a PR to `docs/v2/SPEC.md` on Story Block's `main` branch), never a local
workaround in one repo.

For data-defined modules, use [DATA_MODULES.md](DATA_MODULES.md), with its approved 26 Oct
decisions taking precedence, and the [implementation notes](DATA_MODULES_IMPLEMENTATION.md). Story Block
owns a deferred `dataModules` domain (absent until a chat pins a module), the capture kind `dm` (`op dm
<module> — reason | kind: … | label: value`, enabled only while the chat has a pin) and the commands
`dm.pin`, `dm.attach`, `dm.act`, `dm.set`, `dm.migrate`, `dm.define`, `dm.redefine` and `dm.remove`;
a chat that pins nothing is byte for byte the chat it was.

## Reader edits

The reader may edit a stack's name, quantity or note, add an item, set the purse, and edit the place,
weather, your rank, what you wear and your condition (Your look) and people present. These are UI commands on the latest reply. Swiping or deleting a reply that
is not the oldest remaining reply removes its commands. Deleting the oldest remaining replies carries
their state forward, including these edits. Re-read keeps a command when its prerequisites still hold. The Changes
card shows the receipt summaries while their display data is retained. Non-stacking items remain one
piece per stack; the count editor adds or removes separate pieces for the same owner, without removing
equipped pieces. The weather field of the header's editor is available while the weather feature is on, and its Character group (Wearing, Condition, Rank) while Your look is on.

Data-module fields may be set with `dm.set` unless their schema has `edit: false`. Setup lists editable
fields for the pinned chat or each attached character. Some directly bound layout fields get an editor;
template authors can use `ss.editable`. Rules run after an edit, and replay checks their imported inputs.

## Blocks made in a chat

Settings → Blocks creates chat-scoped data modules under `pack.chat/<slug>`. Their checked definitions
are pinned with the chat, and define, redefine and remove are reader actions on the latest reply.
The editor generates the ordinary `dm` story kinds, buttons, rules and timers; fields may also be
edited by the reader. A block can appear as its own tab, a Home card, both, or neither (Hidden: it still works for the story). Templates keep only
definitions in the reader's settings, and export creates a checked pack. After import and enabling,
the pack's presentation and buttons remain available; chat-only block actions remain on chat blocks.

## 0. Principles

1. **Code first, narration second.** Everything that is arithmetic, a lookup, a rule or a roll is done in
   JavaScript on structured JSON before the model writes. The model narrates what happened, voices
   people, names things and *proposes* new facts; code validates every proposal and sets every number.
2. **State lives in replies.** Each reply carries the changes it made. Swiping or deleting a reply takes
   them back. Re-narrating (swiping the reply that *tells* an action) never repeats the action.
3. **One writer per domain.** Each piece of state has exactly one owning module; everyone else reads it or
   asks the owner through a command.
4. **The model never sees JSON.** Modules render compact text views. The prompt keeps the cache layout:
   a byte-identical static part early, everything that changes at depth 0.
5. **One model call per turn by default.** Extra calls (an after-reply extractor, an action classifier) are
   opt-in.
6. **Plain extensions.** No server plugin, no build step: ES modules SillyTavern loads as they are, Node's
   test runner, no runtime dependencies.
7. **Fresh start.** v2 does not read v1 chats or v1 blocks. A v1 chat opened with v2 is treated as a chat
   with no state (the greeting gets a fresh initial state).

## 1. Products and repositories

| Product | Repo | v2 role |
|---|---|---|
| Story Block | kohz87/Story_block | The host: state store, persistence, commands, capture, prompt assembly, module registry, settings overlay, tabs. Core domains `scene` and `inventory`. Works alone. |
| Story Director | kohz87/Story_director | Module (requires Story Block): `director` (time, quests, threads, events). |
| NPC State Delta | kohz87/npc_state_delta | Stays a standalone engine with its own storage. When Story Block v2 is present it registers queries, a widget and its settings (phase 2). Not rewritten. |

Work happens on **`main` in each repo**, the development branch. v1 is on branch `v1`.
Versions on `main`: `2.0.0-alpha.N` (manifest, package.json, `VERSION`, README header). Feature work is a
branch off `main` and a PR into `main` (CI runs on every PR).

v2 keeps v1's **pure logic** where it fits (combat maths, growth, skills, pricing, crafting maths, the
Director's change-line grammar and tracker rules, NSD's engine) and replaces the glue: no state in
model-written blocks, no envelope parsing, no text repair.

Story Director declares `"dependencies": ["third-party/Story_block"]` in `manifest.json`
(SillyTavern 1.19 checks it) and also check at runtime (`globalThis.StoryBlock?.sdk`); without the host
they show one line in their drawer saying Story Block v2 is needed, and do nothing else.

## 2. State

### 2.1 The document

```js
State = {
  v: 2,
  meta: { rev: 0, claims: { /* key: true */ } },
  domains: { scene: {...}, inventory: {...}, party: {...}, director: {...}, /* module domains */ },
}
```

* Plain JSON only: objects, arrays, strings, finite numbers, booleans, null. No `undefined`, Dates, Maps.
* Integers for quantities, money (smallest unit), HP/MP, minutes. Reject NaN/Infinity/negative where a count
  is meant (validators, §2.5).
* Records keyed by **ID** (`{ [id]: record }`), never by name or array position. Names are display fields.
* IDs: `<prefix>_<base36>` from `sdk.id(prefix)` (crypto random, 8 base36 chars), e.g. `it_k3f9a2qz`.
  Definition IDs are namespaced slugs: `story/moonveil-trout`, `pack.fantasy/iron-sword`.
* `meta.rev` increments on every committed change. `meta.claims` holds one-time keys
  (`quest:q_ab12cd34:paid`) so a reward can never be granted twice on the same line of history.

### 2.2 Where it is stored

Only **carriers** hold state: non-user messages (the greeting and every assistant reply; system/narrator
messages too). User messages hold nothing.

```js
message.extra.storySuite = {
  v: 2,
  checkpoint: State | undefined,   // full state at the START of this carrier (before its ops)
  ops: Op[],                       // what changed in and after this carrier, in order
  receipts: Receipt[],             // the committed actions whose ops are in `ops`
  narrated: string[],              // receipt IDs this reply told (§4.3)
}
```

As built (store.js), the record also carries `sid` + `swipe` (which swipe wrote it, so a record SillyTavern
copied into a new swipe is ignored there), `mark` (`{ t, d }`: a hash of the swipe's opening text and its
send_date; a copy that slid into a deleted swipe's index has the other swipe's text and date, and is ignored
too; only both parts differing tells a copy, so an edit or a Continue never costs a reply its record),
`spans` (`[{ n, story }]`: how many ops each stored receipt added, and whether it was a `story` capture),
`rev` (`meta.rev` after its last write, for save verification) and, with a checkpoint, `covers` (the `sid`s
of the records from the checkpoint before it up to this one). A checkpoint must be a whole State (`v: 2`,
object `meta` with a whole-number `rev`, object `domains`); a damaged record is skipped and listed as a
Problem. `head()`/`at()` return `null` for a chat with no v2 state.

SillyTavern copies `message.extra` per swipe (`swipe_info[n].extra`), so each swipe has its own changes.
Story Block writes `message.extra`. It keeps the shown swipe's copy, `swipe_info[swipe_id].extra`, in step
only where SillyTavern can read it back: on the last carrier (the one the reader swipes) and on a carrier
with more than one swipe (a branch from a swipe picked in the swipe list reads it). On the others it drops
it, so each record is stored once; when a deletion makes an earlier carrier the last one, it gets the copy
back on the rebuild. SillyTavern's own copies of the other swipes are left as they are. (SillyTavern 1.19
reads `extra` back only in `syncSwipeToMes`: a swipe, which first copies the shown swipe itself, and a
branch from the swipe picker; see persist.js.) Readers accept either shape: replay reads `message.extra`.

* **The greeting** (first carrier) always holds a checkpoint: the initial state (§2.6). When the first
  carrier is deleted, the new first carrier gets the state the deleted ones ended with as its checkpoint and
  keeps its own changes; a record already there is never replaced. The deleted carriers are replayed whole for it, from
  the first one's checkpoint (past any later checkpoint among them), so a reply-bound block of theirs (REPLAY.md)
  is not carried, and neither is what needed it.
  The checkpoint is written when Story Block hears of the chat (CHAT_CHANGED, a deleted message or a swipe, a reply), or
  by a reader's action that comes first (sdk.command / preview, turn.seed): SillyTavern shows a new chat's greeting before
  it tells of the chat, and a message added with no event (/sendas) tells nothing. A chat with no carrier, or no chat
  open, has no state, and an action there is refused.
* A carrier gets a checkpoint when 100 carriers have passed since the last one, or the ops since then
  exceed 128 KB of JSON and twice the last checkpoint's own size, at least 10 carriers after it (one domain
  that rewrites a big list on every reply cannot bring a checkpoint every few replies). The checkpoint is
  the state *before* that carrier's own ops. A checkpoint is read wherever it is (chats written before
  this rule have one every 20 carriers / 32 KB).
* **Old receipts (a contract for modules).** Receipt `data` older than 200 carriers may be dropped;
  modules must not rely on it. Story Block drops it from receipts 200 or more carriers before the head;
  every other field stays (`id`, `type`, `module`, `cause`, `seed`, `summary`, `narrate`, Re-read's `line`,
  a system step's `replan`, `rev`). What a module needs from its own past receipts later (a clock, a day's facts, a history) it
  keeps in its own state.
* **State at carrier N** = the latest checkpoint at or before N that still holds, then every carrier's `ops`
  from there through N. A checkpoint holds when its `covers` matches the records the chat has now since the
  checkpoint before it; one made over a reply since deleted (or another swipe) is passed over. A checkpoint
  without `covers` is trusted; when none holds, the latest is used.
* **Block-level replay.** A carrier's ops are replayed block by block (`spans`: one block per stored
  receipt, one for a Re-read's story changes, its guarded and its conditional lines (rule k) each apart). A block that no longer applies (a middle reply deleted, a
  hand-edited chat) is skipped and reported alone, its receipts' revs still counted; the blocks before and
  after it, and their claims, still apply.
* **Counts move.** A domain may declare `counters` (number paths inside it, `*` for one key; the inventory
  has `wallets/*/coin` and `stacks/*/qty`). A `replace` of a counter keeps the number it replaced (`was`).
  On replay, when the path holds another number (an earlier reply was deleted), the op adds its change
  (`value − was`) instead of writing its number, and the moved domains' validators run; a refusal skips
  that block as above. A `remove` of a thing that holds a counter (a stack a reply emptied) keeps that
  counter's number (`was`) and where it sits inside the thing (`count`, e.g. `/qty`); on replay, when the
  thing holds another number, `was` is taken from it instead (the rest stays; less than `was` there goes
  below zero and the validator refuses the block). A moved count named `qty` that comes to exactly 0
  removes the thing holding it (a stack is never kept at 0). A count that is not there at all (the reply
  that made it was deleted) counts from 0: it is added as the op's change alone, and its holder is made for
  it only when holders there are nothing but that count (a wallet `{ coin }`, never a stack). Ops without
  `was` apply as written. A command that **sets** a count to a number rather than moving it (Story
  Director's `~ time <date>`) calls `ctx.absolute(domain, path)` (`path` inside the domain, like
  `/time/minutes`) before it returns: that write keeps no `was`, so replay applies it as a set, exact
  whatever an earlier deleted reply did, and later moves (with `was`) add on top of it. It is written even
  when the count already holds that number, so a replay that finds another number there sets it too.
  A counted change of a count that an earlier op of the same block already changed starts from the number that op left (not from the state before the block).
  **Rule (h), an anchored set.** A set whose value depends on the one before it (a clock face: "9:30 pm" is today's 9:30 pm) calls `ctx.anchored(domain, path, { period, roll, to? })`
  instead of `ctx.absolute`. The op is stored with `was` (the value before it), `period` and `roll` (`same`: never below the value before it; `after`: always after it; `day`: its place in the period, below the value before it too). On replay
  (never for a live command), when the count holds `was` the op applies as stored; otherwise it keeps its offset in whole periods from `was`, landing at
  `value + period × (⌊now/period⌋ − ⌊was/period⌋)`, then `same` goes no lower than `now`, `after` goes one more period when that is not after `now`, and `day` stays there (`ops/anchored.js`; Story Director's `~` clock face earlier than the clock on the clock's own day, on the day a jump landed on or back over the world's fallback hour, so deleting an earlier reply that moved the day moves the face with it). It is checked before the
  counter rule reads `was` as a move. For a `same` set the count already stood past, the module passes `to` (the face before the clamp); the op stores it (only when the clamp moved the value) and replay uses it
  in place of `value` before the `same` clamp, so a clamped face lands where a fresh telling would. Where the count is not there on replay (its domain's slice is gone), the op applies as stored, not as a move. A first write that makes a deferred domain
  carries no mark (there is no value before it to keep). An op without the mark replays exactly as before; Story Director's clock faces and skips are the first to use it (`rules:h`).
* **Replayed blocks are checked.** After each replayed block the validators of the domains it touches run
  (§2.5); a block that brings a problem the state did not have before it (a stack whose definition a
  deleted reply made, a route to a deleted place) is skipped and reported like one that does not apply.
* **Per-reply bookkeeping** (design rule): what each reply writes for itself (a budget tally, a "seen this
  reply" mark) is kept under the reply's record ID (`ctx.carrier.sid`, which stays with the reply when an
  earlier message is deleted), written with `add` and dropped by later replies, or derived from receipts.
  Never a positional list append (`add /x/N`), and never a `replace` of a field of a shared object an
  earlier reply created: replayed after that reply is deleted, such an op fails and its block is lost. A
  domain may name such fields `scratch` (a list of top-level fields, the inventory's `perReply`): on
  replay a `remove` inside one of something already gone is passed over, missing objects on the way are
  made, and a `replace` of something not there becomes an `add`. A list inside a scratch field
  is not fitted: an append (`/-`) or a list position in it applies as written, as anywhere else. An op marked
  `within` a thing (rule d below) is not fitted either: it is passed over when the thing is not there (the
  scene's `mounts` is such a field, with each row's own changes marked `within` that row).
* **Four replay rules that keep such bookkeeping bounded.** (a) On replay (never for a live command), a
  `remove` of an object key that is not there (the reply that added it was deleted) does nothing instead
  of failing its block; a `remove` that carries a counted `was` (a take of a stack) still fails, so a sale
  of a thing that is gone is not paid. A later reply may so prune what earlier replies added: an entry
  the deleted reply had already pruned may come back until the next prune. (b) When a list only grew at
  its end, `diff` stores each new element as `add /path/-`, which appends at the end as the list stands
  on replay. Other list changes replace the list whole. A `replace` of a list element by its position
  is still positional, so a module keeps records it changes later under keys, not in a list. (c) On replay
  (never for a live command), a `replace` of an object key inside a domain that is not there, because only
  a deleted reply had added it, is applied as an `add` when its parent object is there: the value is the one the later
  reply set, so the result is the same (a later `~ hook X | now: …` survives deleting the reply that first
  set `now`). Not for counted ops (`was`), which keep the counter rules above; with no parent object (or
  a list position) the op stays as written and its block fails.
  (d) A command whose writes inside one thing only make sense while that thing is there (Story Director's
  `time.settle` closing a thread time ran past) calls `ctx.ifThere(domain, path)` (`path` inside the
  domain, like `/threads/th_x`): its ops inside that path are stored with `within: <the thing's full
  path>`. On replay (never for a live command), when the thing is not there (the reply that made it was
  deleted) and no earlier op of the block put it there, those ops are passed over and the rest of the
  block applies; an `add` of the thing itself is never passed over. An older Story Block ignores
  `within` (the block fails as before).
  (e) A command whose appends to a list are a set's (the scene's `+ present`, `~ place ... | with:` and the reader's set of who is present) calls `ctx.unique(domain, path)`
  (`path` the list, like `/present`): its `add <path>/-` ops are stored with `unique: true`. On replay
  (never for a live command), when the list already holds that item (text compared without regard to case)
  and no earlier op of the block wrote the list, the append is passed over, so deleting the reply in
  between does not list someone twice. Ops stored without the mark replay as written, except appends to the scene's present list, which are
  treated as marked (2.11.2: that list never holds a name twice, so the old outcome was a skipped block).
  (t) A command whose writes stand on a thing an earlier reply made (a new stack naming an item's definition) calls `ctx.bring(domain, path)`
  (its own domain; also for a thing whose count the reader raised): the thing as found is stored first in the block as an `add` marked `ifGone: true`. A replay puts it there only when it is
  not there (the reply that made it was deleted) and the object that would hold it is; otherwise it is passed over.
  (f) The room for blocks (`DM_LIMITS` 20 blocks / 28 pins, the same for every reply).
  Every way a chat-scope Character comes in (a `+ party` join or return, Add to party, the wizard, a template, a pack's `dm.pin`) records, in its guard's selector
  (`party: true`), the party it relied on: `[module, left]` for each Character block, read from the data modules' own state. A replay whose party differs fails the guard and the block is skipped, so a deleted earlier leave never
  leaves a ninth active member. A record without the witness (before the mark, or an old pin) replays as it was.
  (g) A deferred domain (LIFECYCLE.md "Deferred domains") is made by the first reply that writes it; every later write of it is
  a leaf change under it, the first write included: it is diffed against the domain's `initial()` slice, not stored as one whole
  `add`, so a kept first write replayed onto a slice that is there already (an edited Re-read, where a new capture made the slice
  first) changes only the keys it wrote. On replay and when stored, an `add` or `replace` strictly under a deferred domain that is
  not there (nor written whole earlier in the block) finds it as its `initial()` slice: the store puts that slice there first
  (`add /domains/<name>`), then the block applies as written, rules (a)-(e) on it. So deleting the reply that made the domain
  keeps the later replies' writes, laid on the initial value (a later `replace` of a key the deleted reply had added is an add,
  rule c). A block of removes alone makes nothing, and a chat whose replies never write the domain holds no slice of it, live or
  replayed. A deferred domain's `initial()` must hold every container a later reply writes into (the `people` slice: `bonds`
  with `npcs` and `problems`); a leaf under something only the deleted reply made fails its block, unless it is a keyed holder's entry (rule i).
  (i) A domain may name maps of keyed holders (`holders: { 'bonds/npcs': make }`, a path of plain keys inside the domain; a holder is
  `make` or `{ make, list, after }`): every entry of such a map is made whole by the first reply that writes it, and later replies
  write leaves under it (the people's dossiers and per-person meter records). On replay (never for a live command), an `add` or
  `replace` strictly under an entry that is not there, in a map that is, and that no earlier op of the block wrote whole, first finds
  the entry as `make(key, slice, { state, receipts })` (`slice` the domain and `state` the whole state before the block, `receipts`
  the block's own; a maker reads nothing else, never a receipt's `data` (it is trimmed on old carriers), a setting or an installed
  pack, so a replay depends on the chat alone). A maker that gives `false` has the block's ops under that entry passed over and the
  rest of the block applied; any other value that is not an object leaves the block as written, and it fails as before. `after` names
  a holder declared before this one whose entry of the same key is remade first (the maker reads it from `slice`); `list` names an
  index list of the domain that gets a remade key, and replayed writes of that list are fitted: an append of a key it already holds is
  passed over (a later block stored the whole entry), and a whole new list keeps, at its end, each entry that is there and that the
  block does not remove. Every replayed op inside an entry that is there (or was remade) is then fitted as a scratch field's is: the
  objects on the way are made (a list for an append `/-`), a `replace` of something not there becomes an `add` (a counted one adds
  its change alone), and a `remove` of something not there is passed over; an op marked `within` a thing is left to rule (d) (what it
  writes is followed, so later ops are fitted to it), and an op inside a list applies as written. Ops that fit are replayed exactly
  as stored. So deleting the reply where a person was first met keeps the later replies' changes for them (`rules:j`).
  (k) A command whose changes, all of them, only make sense while what it found is still so (NPC State's pack-profile fill, for a person
  still waiting for it) calls `ctx.whileSame(domain, path)` for each such thing (`path` inside the domain, like
  `/npcs/npc_x/castFrom`; any domain's, since it is only read). Its block's first change is stored with `while: [{ path: <the full
  path>, is: <the value the command found> }]` (`is` left out: nothing was there). On replay (never for a live command) it is asked
  once, on the state before the block (after rules g and i): when any value is not the same, the whole block is passed over, in every
  domain, and only its `meta.rev` is kept; no Problem. It stays stored, and applies again when a later replay finds the values as they
  were. A Re-read's or a reconcile's walk over such a block takes it out, with its receipt (as a step that is no longer done goes),
  and it does not come back. An older Story Block ignores `while` (`rules:k`).
* **Head state** = state at the last carrier. Actions taken after reply N are appended to reply N's `ops`
  (so deleting or swiping reply N takes them back too).
* Story Block caches the head state and the most recent checkpoint in memory and rebuilds on chat change,
  message deletion, swipe, and branch/checkpoint load. Rebuilding replays stored ops only; it never runs a
  command handler again.

### 2.3 Ops

A subset of JSON Patch (RFC 6902): `{ op: 'add' | 'replace' | 'remove', path, value?, was?, count? }` (`was`:
the number a counter's `replace` replaced, or the counter's number in a thing a `remove` took away, `count`
naming that counter inside it, §2.2). Paths are JSON
Pointers into the State (`/domains/inventory/stacks/it_k3f9a2qz/qty`). No `move`, `copy`, `test`.
Ops are produced only by Story Block's commit step from what a handler wrote (§3.2); modules never write ops
by hand.

### 2.4 Receipts

```js
Receipt = {
  id: 'rc_xxxxxxxx',
  type: 'item.use',                 // the command
  module: 'example-module',             // owner of the command
  cause: 'ui' | 'story' | 'system', // a click, a captured change line, the host itself
  seed: 123456789,                  // uint32; the handler's only source of randomness
  summary: 'Ren drinks a Minor Healing Draught: +20 HP (now 77/82).', // code-written, for narration
  narrate: true,                    // tell the next reply?
  data: { /* small, command-specific: what the UI shows; may be dropped 200 carriers on (§2.2) */ },
  rev: 41,                          // meta.rev after this receipt
}
```

Two `data` fields are shared by every module that uses them. All are display only (nothing replays from them):

* `data.notUsed: { line, reason }`: the receipt's line was not used, or only part of it was; `reason` is one plain
  sentence, as the line was read. Write it with `notUsedData(line, reason)` (`core/notused/record.js`).
* `data.card: { line, detail?, refused? }`: a line for the reply's Changes (`reply.changes`, below).

A `capture.time` receipt stores no card: after a delete of an earlier reply the days, the dates and whether a
clock face was used can differ. `reply.changes` asks `director.timeCards({ clock, receipts })` with the clock as
replayed before the reply (`store.before`) and that reply's receipts (`modules/time/tracker/time-card.js`): a
"moved N days: <old date> → <new date>" line when a known date moved forward across a day, with the reason beside
it, else the line and its reason. The receipt keeps `lineRefused: true` (none of the line was used) and
`undated: true` (no date was known yet). The receipt's `notUsed` is the record of the first reading.

### 2.5 Validation

Each domain registers `validate(slice, state) → string[]` (empty when fine). After a command's changes are
applied to a draft, every touched domain's validator runs; any error rejects the whole command (nothing is
saved). Story Block also checks generic rules on every op: integers stay integers, no NaN/Infinity, no
negative `qty`, IDs well-formed. A shared helper `sdk.check` offers small schema checks
(`check.int(v, {min})`, `check.str(v, {max})`, `check.oneOf(v, list)`, `check.id(v, prefix)`); full
JSON Schema is not required.

### 2.6 Initial state

On a chat with no v2 state, Story Block builds the initial state: `meta` plus each registered domain's
`initial()`. Phase 3 adds pack start states and character creation on top. A module registered later (enabled
mid-chat) gets its `initial()` slice added by a `system` receipt on the head carrier; so does a domain a
chat lacks (a newer module version's), and only that domain. A domain whose `initial()` throws is left
out (logged once) and tried again at the next turn; the other domains are not affected.

## 3. Commands

### 3.1 Calling

```js
const sdk = await globalThis.StoryBlock.ready;           // resolves when the host is up
const result = await sdk.command('item.use', { stack: 'it_k3f9a2qz', target: 'ac_7h2m9x4q' });
// → { ok: true, receipt } | { ok: false, code: 'NOT_ENOUGH', message: 'There is no Minor Healing Draught left.' }

const preview = await sdk.preview('trade.sell', payload);  // runs the handler on a copy, nothing saved
// → { ok, receipt, token }   then   await sdk.commit(preview.token)  // commits exactly that result
//   (rejected with code 'STALE' if the head state changed since the preview)
```

**`sdk.command` runs the reader's own action only (cause `ui`).** Screens, widgets, layouts and modules
all come through it, so an option naming another cause is refused (`REFUSED`), and so is an internal
command (`capture.*`, `module.init.*`, `events.fire`). `story` and `system` are Story Block's own steps
(capture, cues, set-up) and go to the command bus directly; a module's handler that needs another
module's command uses `ctx.call` (§3.2), which keeps the cause of the action it runs in.

`sdk.reread(index)` reads reply `index`'s `<Changes>` block again (as its shown swipe has it now) and
replaces the `story` changes stored on it the way a fresh capture would: the reader's actions and system
steps on that reply stay after them, with their claims, and later replies are checked again on top (if one
no longer fits, nothing changes, `CONFLICT`). → `{ ok: true, receipts, problems } | { ok: false, code,
message }`; refused for the reader's messages, system messages, messages without a record and while a reply
is being written. `sdk.reread(index, { discardRepair: true })` first takes the reply's repaired lines (the `<Changes-assist>` comment whose header says `repaired`, written by the repair on a miss) out of its text and leaves a `discarded` comment, then reads the reply again: the repair is never asked again for that reply (a swipe back, a reload, a Re-read and a rewind read the same text); the text is put back when the Re-read refuses; a reply with no repair is `REFUSED`. It emits `turn` with `{ index, type: 'reread', problems }` and saves once. Each story
receipt keeps a mark of the line that made it (`line`, a hash of its text); a line read again gets the seed
of the receipt its unchanged text made before (in order, by kind), so what it makes keeps its IDs and the
reader's later actions on them still fit; a changed or new line gets a fresh seed.

### 3.2 Handlers

```js
commands: {
  'item.use'(ctx, payload) {
    const inv = ctx.read('inventory');                  // frozen copy of any domain
    if (!ctx.claim(`use:${payload.stack}:${ctx.receiptId}`)) ...  // one-time keys (§2.1)
    ctx.call('inventory.consume', { stack: payload.stack, qty: 1 }); // sub-command, same transaction
    const party = ctx.draft('party');                   // mutable draft: OWN domains only
    party.actors[payload.target].hp.cur = Math.min(max, cur + 20);
    return { summary: 'Ren drinks …', data: { healed: 20 }, narrate: true };
  },
}
```

* `ctx.read(domain)` deep-frozen copy; `ctx.draft(domain)` mutable draft, **only for domains the module owns**
  (otherwise `NOT_OWNER`). `ctx.call(type, payload)` runs another module's command inside the same
  transaction (its changes land in the same receipt chain; its summary is not narrated separately).
* `ctx.rng()` → float in [0, 1) from the receipt's seed (sfc32). `ctx.roll('2d6+1')` helper. No `Math.random`.
* `ctx.claim(key)` → false if already claimed on this line of history, else claims it. `ctx.claimed(key)` → whether it is claimed, claiming nothing.
* `ctx.receiptsWriting(domain, path)` → the standing entries of `ctx.receipts()` whose own stored changes wrote the value at `path` in `domain` (or a thing holding it), also through another module's command.
* `ctx.absolute(domain, path)`: this command's write of the counter at `path` is a set, not a move (§2.2);
  `ctx.ifThere(domain, path)`: its writes inside the thing at `path` are passed over on replay when that
  thing is gone (§2.2 rule d); `ctx.unique(domain, path)`: its appends to the list at `path` are passed over
  on replay when the list holds the item already (§2.2 rule e). All three only for a domain the module owns (`NOT_OWNER`), `path` a pointer
  inside it (`INVALID`). So is `ctx.bring(domain, path)`: the thing at `path` is stored with the changes, for a replay to put back when it is gone (§2.2 rule t).
* `ctx.whileSame(domain, path)`: all of this command's changes are replayed only while the value at `path` is the one it found there
  (§2.2 rule k); any domain's, `path` a pointer inside it (`INVALID`). Nested calls share the block, so the condition covers them.
* `ctx.whileListed(domain, path, item)`: this command takes `item` out of the list at `path` (any domain's): its changes are replayed only while that list holds
  `item` (§2.2 rule k, a condition `{ path, has }`), and its write of the list (`replace`, or `remove` when it empties) carries `drop`: on replay the list is
  written as it is then, less `item` (and with what the command also put in it, kept as `plus`), so a deleted reply between a gift and its take-back neither lapses nor undoes the take-back (`INVALID` for a bad path).
* `ctx.anchored(domain, path, { period, roll, to? })`: this command's write of the number at `path` is a set that depends on the value before it (§2.2 rule h);
  `period` a whole number of 1 or more, `roll` `'same'`, `'after'` or `'day'`, `to` (optional) a whole number, the face before a `same` clamp; owner only (`NOT_OWNER`), `INVALID` for a bad path, period or roll, `CONFLICT` with `ctx.absolute` on the same path.
* `ctx.query(name, args)` runs a registered query against the transaction's current state (drafts included).
* `ctx.proof({ kind, payload, parents? })` → `{ id, payloadHash }`: the owner of `kind` (Story Director: visit, acceptance,
  event) gives closed proof on the command's block; `story.evidence({ ids? })` lists
  what is active and visible. See [EVIDENCE.md](EVIDENCE.md).
* `ctx.settings(moduleId?)`, `ctx.chosenSettings(moduleId?)` (only the values the reader chose, no defaults; null when the host cannot tell), `ctx.time()` (the Director's minutes, or null), `ctx.feature(id)` (whether the reader has
  that feature on, §6), `ctx.fail(code, message)` throws.
* `ctx.gather(name, args)` asks every other module's hook `name` (`hooks[name]({ state, query }, args)`,
  synchronous, on the transaction's current state) → `[{ module, answer }]`, frozen copies; an answer that is
  null, a promise or a throw is left out (MODULES.md).
* A failed `ctx.call` fails the whole command even if the caller catches it, except `UNKNOWN_COMMAND`
  and `FEATURE_OFF` (nothing ran), which a handler may catch to treat another module's command as optional.
* A handler may add `problem: 'sentence'` to its result: done, but not all of what was asked (a clamp).
  For a capture the sentence goes to the Problems list (`LIMITED`); it is not kept in the receipt.
* A system step (cause `system`, a beforeGenerate cue) may add `replan: true` to its result: what it did is
  planned from the story state it ran on (a time-based module action). Its receipt keeps `replan: {
  payload }`, and a Re-read of the reply it is kept on runs it again on the new story changes, at its place
  and with its seed, instead of applying its old ops; a step that is then refused leaves its block out.
* An **afterCapture step** (§4.2 step 3, MODULES §F121) is a system step a module's `afterCapture` hook asks
  for once a reply's story lines have run. Its receipt is marked `afterCapture: true` and keeps `replan: {
  payload }` like a replan step; a Re-read does not apply or re-plan it in place but asks the hook again
  after the new story lines (the old steps go, the new ones take the seeds of the old ones of their type,
  in order), so a reply that needed no step before can get one and one that no longer needs it loses it.
* `ctx.call(type, payload, { as: 'event:<id>' })`: the events part's steps run with that `ctx.caller`.
* Every committed receipt bumps `meta.rev`. A preview goes `STALE` if `meta.rev`, the head index or the head
  state changed, or a feature was turned on or off; its command's feature is checked again (`FEATURE_OFF`). ID rule (check.js): `<prefix>_<8 base36>` or a namespaced slug (`story/moonveil-trout`).
* `bus.run(type, payload, { cause, seed, state, capture, reply })` (used by capture) runs a handler without
  appending; `state` chains the lines of one reply; `capture` passes `registry.capture(kind)` as is;
  `reply` (`{ index, sid }`, system steps only) is `ctx.reply` for a step a Re-read runs on a reply that is
  not the head (its afterCapture and replan steps).
* Handlers are synchronous and pure apart from `ctx`: no network, no model calls, no DOM, no awaits.
* Commit: run the handler on drafts → diff drafts into ops → validate (§2.5) → bump `meta.rev` → append ops
  and receipt to the head carrier → save (§3.3) → emit `committed`. Any throw rejects the whole command.

### 3.3 Saving

Each save writes the whole chat file, so a turn is written once (docs/v2/PERFORMANCE.md, "Long chats"). Where
Story Block writes the chat file itself (below), the after-reply capture (§4.2) and the reader's actions
after it (`sdk.command`, `sdk.commit`) share **the turn's save**: it goes out 1.5 s after the last of them
(`IDLE_MS`), and never later than 8 s after the first change not yet saved (`IDLE_MAX_MS`); an action's
result comes back without waiting for it. A generation starting leaves the waiting save for the reply's
save (it does not write in the request's way; the 8 s limit still holds). Story Block's own steps (events,
a module set up) save 400 ms after the last one, or with the turn's save inside its window. **The late phase (opt-in):** after the turn's save, a module's own steps come seconds apart (model calls
between), and each used to write the whole chat. For 30 s after a window's save (`FOLLOW_MS`) an `sdk.command(type,
payload, { background: true })` (a module's step no reader waits for) joins one **late window** (`store.saveLate()`): saved
6 s after the last of them (`LATE_MS`) and never later than 15 s after the first one not yet saved (`LATE_MAX_MS`);
inside the turn's window it is one of its changes. Nothing else uses it: Story Block's own 400 ms saves (swipe and delete,
a chat change, a generation's end, a rename, a command without `background`) and a reader's action keep their times. `flush`,
`saveSoon`, `saveUrgent`, a page hidden or closed, a chat switch and a generation starting end the phase (and drop a late
window's bound); a failed save's retry is never replaced by the longer wait. Where there is no chat file this page can write,
`background` saves at once like any action. Where there is
no such file (the testkit, a temporary chat), a reader's action is saved at once, before its result comes
back, a generation starting flushes the pending save first and the capture saves once at its end. Cues
committed before a reply (§4.1 step 3) are saved with that reply's save, not on their own; a generation
that ends without the reply (GENERATION_ENDED / GENERATION_STOPPED), or a chat opened meanwhile, saves
them then. A chat opened before the turn's save is never written with it: the change goes into its own
chat's file (below), and a page hidden or closed sends it at once.

Each change remembers the chat it was made in (the chat ID and the head carrier). Right before a save starts
writing, in the same tick, the store checks that this chat is still the one open: SillyTavern opens another
chat by emptying the shared `chat` array, then naming the new file, then reading it, so a save in between
would write the wrong chat. An empty chat (one being opened) is not saved, and tried again shortly; when
another chat is open, the open chat is not saved and the change goes into its own chat's file (read back
from the server; only its records are put onto the same messages). The same chat read again (a reload)
takes the change onto its messages as read back.

In SillyTavern, Story Block writes the chat file itself (`/api/chats/save`, the body SillyTavern's own
saveChat sends) instead of `ctx.saveChat`, which waits at least 100 ms before reading the chat and swallows
errors and timeouts. A refused save throws: the state stays marked unsaved, the reader is told once, and it
is tried again (1, 2, 4, 8, 15 s). A save (or a rescue) the server does not answer within 20 s counts as
refused (the request is given up), so it never holds later saves, the reader's command or the next reply.
A request given up that way may still be written: its body can already be at the server, which writes it
when it gets to it, after the retry that carried a newer change (both carry the same integrity token). So
after a timeout of a save or a rescue, that chat is *suspect*, by its chat ID: each later write of it (a
save or a rescue) carries a rising number in `chat_metadata.storySuiteSave`, the page keeps a copy of what
it wrote, and once one is answered the file is read back (`/api/chats/get`) after 10, 20, 40, 80 and 160 s
(about five minutes, past which a server drops a request whose body has not arrived), whether that chat is
still open or not. A file holding a lower number (or none) is put right at once: the open chat is saved
again when it holds that write or a newer one (its newest record, by `sid` and `rev`), otherwise the copy is
written back into that chat's file (the reader is told to reload when that chat is open). A rename moves
the read-backs with the chat; they are kept in the browser's storage too, so a reload of the page goes on
with them (without the copy: if the file is then found older, the reader is told). Without a timeout
nothing is stamped, kept or read, and the read-backs never hold a save, a command or the next reply (each
is given up after 20 s too). A late write more than five minutes later is not found.

A chat being opened is waited for however long it takes (every 200 ms for 10 s, then every 15 s); the
change is never dropped for it. It verifies the head carrier's `extra.storySuite.rev` after each save (as
v1's coordinated writes did), finding the record by its `sid` when a deleted swipe moved it. A save that
was on its way while the chat was renamed does not count: the change is saved again into the renamed
chat's file (the copy the late request made under the old name stays on the server). A rescue finds each
message in the other chat's file by its record's `sid` (or its story text), skips one the file already
holds as it is, and marks the file as used (`chat_metadata.tainted`), as a save of the open chat does. Without such a file (the testkit, a
temporary chat) it is `ctx.saveChat()`.

When the page is hidden (a tab switch, a phone putting the browser away: `visibilitychange`), hidden for
good (`pagehide`) or closed (`beforeunload`) with something unsaved, the newest state goes out with
keepalive at once, even while an earlier save is still on its way (it is not queued behind it; on hidden a
save on its way that already carries the newest change is not sent again). A browser sends keepalive only
for a body up to 64 KiB, counted in bytes as sent (UTF-8, so a chat in Japanese or with emoji is 2-4 bytes a
character; Story Block measures with TextEncoder and allows 60 KiB for the headers), which most real chats are over, and SillyTavern 1.19 cannot write part of a chat
file: so on `beforeunload` the browser asks first whenever the unsaved body is too big for keepalive, as it
does while saves are failing or one is still on its way. On a phone, where a page often goes from hidden to
gone, the save on hidden is what keeps the change.

Not covered: two tabs on one chat are still last writer wins (the file's head is not compared before a
save).

## 4. A turn

### 4.1 Before the reply (generation interceptor; normal, swipe, regenerate, continue only)

1. Pending saves: flushed where there is no chat file of Story Block's own; otherwise the waiting turn's
   save goes with the reply's own save (§3.3), so nothing is written in the request's way.
2. Collect **untold receipts**: receipts with `narrate: true` on carriers after the last reply that told
   them (`narrated`), i.e. what happened since the last narration, oldest first.
3. First, each module's `chatStart(view, { type, dryRun, commit, again, writesGreeting })`: what the chat has to start from, before any
   `beforeGenerate` looks at the clock or the place. It answers `{ commands?, problems? }` or nothing. All are asked on the same view, then their
   commands are committed as `system` receipts that the bus marks `ctx.chatStart` (no other caller can; `scene.startPlace`, `scene.startYou`,
   `inventory.startPurse`, `inventory.startItems`, `skills.start` and `director.seed { greeting }` refuse without it). Clock commands (`CLOCK_COMMANDS`) go first: if one is refused, the rest are not committed;
   with none asked (no Director answered), the rest are. Each hook has its own time limit, and none is called for a reply that does not commit (a Continue, a
   dry run) or for a swipe of a first reply written before the rule mark `greetingStart`. Used by the greeting's start line (the same six commands). `writesGreeting` is true when the message being written is message 0; `beforeGenerate` is told the same.
   Then each module's `beforeGenerate(view, { type, dryRun, commit })` may return cues (due events, met
   conditions) as receipts of cause `system` (committed now, on the head carrier) or as plain tail lines.
   On a Continue or a dry run (SillyTavern counting tokens) `commit` is false and nothing is committed.
   (SillyTavern 1.19 runs no interceptor for a dry run, so the interceptor never takes its own generation
   for one; it is not read from GENERATION_STARTED, which another caller's dry run can send in between.)
   A pack event fires only from its own definition (the payload names its id); a repeating one at most
   once per reply (claim `event:<id>:<reply index>`).
4. **Interactions** (§6.1): a module's `beforeGenerate` or `canGenerate` may answer `interactionStart`, which holds the send for the reader's
   choice (the waiting choice). An interaction staged on the head reply holds a normal generate ("Play the waiting …"); once sent, the core
   asks for `interaction.settle` as a prelude of the reply (its note joins the tail, §5). Swipe and regenerate replay the stored payload; a
   Continue runs none of this.
5. Assemble the prompt (§5).

Quiet and impersonate generations get nothing and capture nothing. A quiet generation whose instruction GENERATION_STARTED
tells (`quiet_prompt`) is found by that instruction at its own prompt-ready, which loses Story Block's text; the slots stay
set for a pending reply, whichever prompt is built first. Any other (an impersonation, a quiet one with no instruction) empties
both slots, and the pending reply's prompt-ready fills them again. A prompt that holds neither slot's text while a reply is
pending is another caller's (`generateRaw` runs no interceptor) and is left alone.

### 4.2 After the reply (MESSAGE_RECEIVED for the new carrier)

1. Read the `<Changes>` block from the reply (hidden by Story Block like v1 blocks). Each line is a proposal.
2. Parse lines with the shared grammar (§4.4) and hand each to the module that owns its `kind`, in reply
   order. The module's `capture(ctx, line)` runs **as a command** with cause `story` (same rules as §3.2):
   it resolves names to IDs, sets numbers by code, and rejects what it cannot accept (logged in the
   module's Problems list, never thrown at the reader).
3. **afterCapture** (MODULES §F121): when the capture kept at least one story line, each module's
   `afterCapture(view, { index, type })` hook runs once, after the reply's last story line, on the state the
   lines left (`view` as in §6; `type` the generation's, `late` for the extractor's lines, `reread`). It may
   return `{ commands: [{ type, payload }] }`: each runs at once as a `system` step on the head carrier,
   chained, stored right after the reply's story receipts and before the reader's clicks, as part of that
   reply (a swipe or delete of the reply takes it back; replay applies its stored ops, §2.2). It is not run
   for an empty capture (no block, or no line kept), for a click (`ui`) or for a system step (beforeGenerate
   cues, its own steps). A Continue's lines run it again after them (a step must do nothing when nothing is
   left to do, so a Continue pays nothing twice). A hook that throws or takes longer than 2.5 s, or a step
   that is refused, is a Problem; the reply's lines are kept. A Re-read runs it again after the new lines
   (§3.2 "afterCapture step"). Use it for what must be checked where the reply ends up, not where a line
   is read: Story Director's story turn-in, whose line often comes before the reply's `~ place` line.
4. Record `narrated` = the untold receipt IDs given to this reply. When the reply carried a settled interaction that stopped `open` and its
   kind has `carry`, the core opens the next segment on this reply (§6.1); a settle that failed its witness holds the reply uncaptured until
   the state is restored or the interaction is discarded.
5. One save (the lines and the afterCapture steps in one write).

A capture runs with `ctx.carrier = { index, swipe, sid, key }` (frozen; `String(ctx.carrier)` is `key`,
`"<index>:<swipe>"`) and `ctx.chat = { lastUser, reply }`. `sid` is the reply's record ID (its shown swipe's;
handed out before the record is first written): unlike `index`, it stays with the reply when an earlier
message is deleted, so a claim a module keys on a reply should use `sid`. `null` when unknown.
During a Re-read the capture runs on the state before the reply, and `ctx.standing` is the reply's state
as it stood before the Re-read (frozen; `null` otherwise), so per-reply bookkeeping that the reply's kept
blocks (its clicks) wrote can still be counted.
Every command also has `ctx.reply = { index, sid }` (frozen, or `null` with no reply yet): the reply its
changes are stored on, the capture's carrier during a capture, else the head carrier (a click's ops go
to the last reply, §2.2). A query gets the same as `tools.reply` (for `sdk.query`, the head carrier), so
per-reply bookkeeping can be kept and read for a click after the reply as well (RX-E-2).

A swipe of that reply is a new carrier swipe: it gets its own capture; the receipts it told are told again
because the new swipe's `narrated` starts empty. Editing a reply's story text does not re-capture; an edit of its change block
re-reads it at once (docs/dev/edit-reread.md). A **Re-read**
action in Story Block (`sdk.reread`, §3.1) replaces that carrier's `story` receipts with a fresh capture
(its `ui` and `system` receipts stay after them; a system step marked `replan`, §3, runs again on them;
the afterCapture steps are asked for again right after the new story lines, step 3). A Re-read keeps each line's and
step's receipt `id` when the line (its kind and text) or the step (its type) is read again, in the order the old ones had
them: a stack's `from` and what was told stay as they were. A changed line gets a
fresh id; a step whose result changed keeps its old id, so a step that was told is not told again with its new summary.

### 4.3 What the model is told

The tail starts with `[Happened]` and one `summary` line per untold receipt. Receipt summaries are written
by code with the code's numbers. The first five are always kept; past half the tail budget the rest are told
as one counted line, "…and N more things happened." `{{user}}` and `{{char}}` are filled in (one line of at
most 80 characters) before any budget is counted. The static instruction says: tell these as they happen in the scene, keep
the numbers, do not repeat them as changes.

### 4.4 The change-line grammar

One hidden block at the end of the reply:

```
<Changes>
+ item Moonveil Trout | qty: 1 | note: violet-streaked, from the lake
- item Rope | qty: 1
~ quest Granary Rats | step: the cellar is cleared
! event Dragon sighted — smoke over the eastern ridge
? check stealth — slipping past the gate guard | dc: hard
</Changes>
```

* `op kind Name[ — text][ | label: value]*`, one per line. `op`: `+` new or gained, `-` gone or lost,
  `~` changed, `!` happened, `?` asks code to decide (a check, a roll).
* `kind` decides the owner module (registered in `capture.kinds`). Unknown kinds are logged, not guessed.
* Names are resolved to IDs by the owner through its alias index (NFC, without zero-width or bidi
  characters); an ambiguous name is held as a Problem.
* Reading is lenient and linear: bullets, bold and either dash are decoration; `label:value` without a
  space is a label when the label is one word of letters (`09:00` stays text); a line over 2,000
  characters is a Problem. Nested `<Changes>` are counted. A close tag ends the block only at the start of
  a line, or at the end of a line that is a whole change line before it (`+ item Rope</Changes>`); one in
  a line (`| who: </Changes>`, a label with no value, or story text after it) belongs to that line, so
  nothing after it is dropped unseen or shown (C-3); an open tag opens one only there too, or with a change line after it on its line (`a <Changes>
  word` in the story is a mention, and the story after it stays visible). Reasoning in the reply
  (`<think>`, `<thinking>`, `<reasoning>`) is not read: a closed pair, and an open tag with no close after
  it, which is reasoning to the end of the reply (it was cut off mid-thought), so nothing drafted inside
  it applies; a block before it is kept. Hiding a block leaves reasoning that sat inside it in the story,
  as written. A copy of the hidden comment's marker in the model's own text is defanged when the reply is
  read (`STORY_SUITE_V2_`), so only the comment Story Block writes is the hidden one and Re-read of an
  unchanged reply reads what was applied. A story line that repeats a line of the reply's
  block is never told as not used. In a block the reply left open, a last line with no line break
  after it is never applied, whether the reader stopped the reply or the length limit cut it ("+ item Ro"
  of "+ item Rope"; a block the model forgot to close loses its last line the same way): it is a Problem
  (`CUT_OFF`), and it is kept in the hidden comment, so a Continue that goes on with the block reads the
  Continue's text up to its first line break joined onto it, as one line, once (B-a1-14). A reply holds at most `maxChangeLines` lines (host setting, 150),
  counting every non-blank line written, change line or not; the rest are one Problem (`TOO_MANY`).
  Reasoning tags and the hidden comment are found open by open, close by close, in one pass, so unclosed
  tags cost no more than the text's length. Every cut Story Block makes (names, settings text, currency,
  quoted lines) keeps whole characters: a surrogate pair is never split. A Continue reads only the bare blocks it adds; where its text starts is found
  past the whitespace SillyTavern drops when it writes the continued reply back. A block whose open tag
  the cut-off reply had begun (`<Chan` + `ges>…`) is read with it. A reply cut off inside its block keeps
  it hidden with `open` after the comment's marker; a Continue that goes on with that block (a close tag
  before any open one, or a change line first) has its lines read and hidden too, and story text that
  goes on is left as it is.
* **Change lines written in the story** (fix-encounter, narrowed by the beta-candidate break). A model now
  and then writes a line in the story, on its own line just before the block (or with no block at all):
  `! encounter 8 Weir Rat — cellar pack | tier: weak`. Such a line is read as one of the reply's changes and
  hidden like the block, but only when all of these hold; when in doubt the line stays story, with a Problem:
  * it starts exactly as a kind's grammar line does (its head: the op, one space, the kind in lower case,
    as the kind's `grammar` writes it, so `! encounter`, `+ present`, `- present`; bold and backticks around
    it are decoration) and parses **completely**: nothing after the head reads as prose (no quote marks, no
    sentence end `. ! ? …` at its end or before another word, no `, she said` / `, and …` speech or sentence
    going on) and no `<Changes>` tag sits in it;
  * it stands alone: its paragraph is made only of change lines (any op; a change line inside a story
    paragraph is story);
  * it is not someone's words: not inside a quotation left open in an earlier paragraph (a paragraph that
    starts with a quote mark opens a new one, as speech over several paragraphs is written);
  * it is not something shown: not in a fenced (```` ``` ````, `~~~`, one left open to the end) or indented
    code block, a `>` quote, a `<details>`, `<style>`, `<pre>`, `<script>`, `<code>` or `<textarea>` element
    over several lines, or a multi-line `<!-- … -->` comment;
  * it sits near the end: in the last 3 story paragraphs before the first block (a paragraph made only of
    change lines is not counted), or after it.

  A line close to one that is not taken is a Problem (`STRAY`, with the line) and stays in the story: another
  op or an op look-alike (`–`, `—`, `−`, `＋`), a capital, no space or a colon after the op or kind, the kind
  in the plural (`+ coins 5`), prose after the head, a tag in it, inside code, a quote or a quotation, too
  far up, part of a story paragraph, the last line of a reply the reader stopped. A mention in a sentence
  ("He shouted "! encounter"") is neither. A story line equal to a line the reply's blocks hold (without
  decoration and extra spaces) is the same change written twice: it is taken out of the story but read
  once, from the block (C-1). This holds across a reply and its Continues (FB-1): a Continue's block line
  that repeats a line an earlier read of the reply took from the story is its echo and is not read again
  (one block line for each such story line), and a Continue's story line that repeats a line of an earlier
  read's blocks is read once, from that block.

  **One rule for live and Re-read.** The lines taken are read after the blocks and kept after them in the
  hidden comment (before them when the last block was left open). Every line with a change line's shape
  that a read leaves in the story is listed in the hidden comment (`<Changes-story>`), and a later read
  (Re-read) leaves each listed line again (the nearest one above that comment, not claimed by an earlier
  one); so what the live read knew and the text does not say (the reader stopped the reply, a Continue
  reads only its own text and counts its distance from its own block, a tag that shared the line before the
  block was hidden) never makes a Re-read read differently. A Re-read lists what it leaves the same way.
  Re-read of a reply saved before this takes such a line too and hides it. Kinds of a feature that is off
  have no head. Reasoning is never read.
* **The hidden comment.** `<!-- STORY_SUITE_V2[ open][ legacy][ off:word,…]` then each block's body in
  `<Changes>…</Changes>`, then, when there are any, the lines left in the story (`<Changes-story>`), an open
  block's unfinished last line (`<Changes-cut>`) and the lines that echoed another (`<Changes-echo>`, never
  read: a story line that echoed a block line, or a Continue's block line that echoed a story line an
  earlier read took). The lines a read took from the story are one body of their own, `<Changes story>`, read
  like any other and known to a later Continue as the story's. A comment's blocks are read up to its first
  `<Changes-…>` section. An HTML comment ends at `--`, so each `--` in it is written with a word
  joiner (U+2060) between and a word joiner already there is written twice; reading the comment undoes
  both, so a Re-read reads exactly what the live capture read (B-a1-11). A comment written before this broke
  `--` up as `- -` and reads as it always did. Each comment's blocks are read inside it (a nested tag never
  runs past its end). `off:` names the display kinds (written words) whose lines were read while their
  feature was off (below).
* **Display kinds** (MODULES §F115). A kind may be `display: true | { perReply?, noun?, read?(line) → { value } |
  { error } }`: its lines are for the reader alone. No command runs for them and nothing is stored (no receipt,
  no op, no `meta.rev`); they stay in the reply's hidden comment, and what is shown is read from there each time
  it is drawn (`extras.js displayLines`, the same rule as at capture: `readDisplayLine`), so the live reply,
  Re-read, swipes, deletes and a rebuild agree. At capture a line `read` refuses is a Problem (`INVALID`), one
  past `perReply` too (`LIMITED`, the first ones kept, counted over the whole reply: a Continue's lines
  count after the ones it already shows); a line of a feature that is off is a quiet `FEATURE_OFF`, and its
  hidden comment marks that kind `off:`, so turning the feature on later does not show what the reader was
  told was not used; a Re-read reads it again and marks every comment of the reply as it found them. Story Block's two: `? choice Text` (4 a reply; the narrator is asked for 80 code points, a longer one is kept whole up to 400 and the button wraps; buttons under the latest reply
  that only fill the message box) and `~ chatter Name: thought` (3 a reply, 40 + 240 code points; not drawn
  under replies: next to each person on Story Director's World → Now, `chatter.head`, or on Story Block's
  Scene screen without it, `scene.chatter`; never sent back unless the reader's `chatterInPrompt` setting
  adds the answered reply's thoughts as one optional tail line).
* **`~ weather cold drizzle, low fog`** (Story Block's `story-block.weather`, on; MODULES §F120): the weather
  now, a few words kept in the scene (§7), descriptive only. Its grammar line asks for it only when the weather
  changes, not every reply.
* **`~ you wearing: oilskin coat, boots | condition: tired and cold`** (Story Block's `story-block.you`, "Your look", on; MODULES
  §F126): what {{user}} has on and how they are, and, only in a story with a pack that gives one (`content.you.rank`), a
  `rank: F-rank, Adventurer Guild` part; each at most 120 characters, any part alone, an empty one clears it; kept in the scene (§7), descriptive only. `body:` (lasting, at most 300) and `age:` (the first one fixes the birth date on the story calendar) are parts too (MODULES §F126). Its grammar line asks for it only when one of them changes.
* **`+ mount Name | kind: horse | count: 1 | pace: 35 | where: ridden by Wessel`**, `~ mount Name | condition: lame |
  where: stabled at the Stray Oar`, `- mount Name` (Story Block's `story-block.mounts`, on; §7): the party's
  horses, mules and carts, which set how fast it travels. One grammar line. `- mount Name` for a mount the party does not have
  is quiet, like `- present` (a plain receipt, no Problem). The game view's header shows the Travel line of Story Director's
  `atlas.trip` query (its `row`) under the Wearing and Condition rows, hidden when the query answers null or is not there.
* The Director's v1 grammar (agenda, event, hook, quest, clock, beat, secret, labels, `—` reasons) is
  kept as is under this envelope.
* Each module contributes its kinds' one-line grammar to the static instruction (§5).

### 4.5 Actions written in free text

* **Buttons first.** Anything the UI offers (use, equip, fight, trade, craft, fish) is a command; no model
  needed to decide it.
* **Stop at the check.** For a risky attempt typed in the message, the model writes `? check <skill> — <what>
  | dc: novice|apprentice|adept|expert|master|grandmaster|legend|<number>` (the rank the task itself takes; an older reply's
  fair, normal, hard, very hard and near impossible read as before) and stops before the outcome. Story Director resolves it after the reply
  (a `story` receipt with the roll), and the next reply narrates the result. A task below the roller's rank in the skill used passes
  without a roll (never a `vs:` one, NPC State on or off, nor a pre-roll's opposed try, nor while a live foe that is no leftover stands on a Foes block).
* **Optional classifier** (phase 3, off by default): a cheap call before the reply turns the message into a
  check so the reply can narrate the result directly.

## 5. The prompt

Story Block is the only v2 code that calls `setExtensionPrompt` for the host and its modules:

| Key | Where | Content |
|---|---|---|
| `story_suite_static` | IN_PROMPT, system | The change-line instruction (header + each module's kind grammar, in module-id order) + each module's `context.static()` in module-id order. **Byte-identical every reply** of a chat (no names, counts, times, dice). |
| `story_suite_tail_1` | IN_CHAT depth 0, system | `[Happened]` lines, then each module's `context.tail(view)` in the fixed order scene, inventory, party, combat, trade, director, then other modules by id. |

* `context.tail` returns `{ lines: string[], optional: string[] }`; each module has a `budget` (tokens,
  estimated chars/4); optional lines drop first. The host's total tail budget is a setting (default 1,500).
* **Interaction note.** A settled interaction's note is its `interaction.settle` receipt's `summary` (the kind's `note(...)` joined with ` | `), a kept prelude cue that joins the leading `[Happened]` note. It counts inside the tail total ahead of module sections and outside the 120-token kept pool. Its allowance, `INTERACTION_NOTE_TOKENS` = 1260, is what the kind is told; a longer note is never cut, only the quiet Problem `NOTE_LONG` is raised. A kind's `marker` word (one per kind) is dropped from the history lines of the prompt. The static part is unchanged: an interaction adds no static text.
* **Kept cues.** A `beforeGenerate` line may be `{ text, keep: true }`, and a prelude command (marked `prelude`) whose receipt carries `data: { keep: true }` has its `[Happened]` cue pinned the same way: kept whatever the budget says. A prelude whose receipt carries `data: { chain: true }` passes the state it leaves on, as an interaction's settle does: the later preludes and the reply's tail read it. A module keeps at most 4 lines / 8000 characters through `beforeGenerate`, and the host pins prelude cues up to 120 tokens in all per reply (`KEPT_PRELUDE_TOKENS`); the rest are ordinary cues. A module's own `context.tail().lines` may hold `{ text, keep: true }` items too (kept whole, in the module's section): at most 4 per module (`KEPT_TAIL_LINES`) and 120 tokens in all per reply (`KEPT_TAIL_TOKENS`, counted after names are filled in), shared with the kept prelude cues and first come first served in tail order; any more are ordinary lines. Unmarked lines behave as before. The static part is not affected.
* **The context size.** SillyTavern fits the extension prompts first and drops the conversation when the
  rest no longer fits, so the static part and the tail together are held to a share of the room the prompt
  has: the interceptor's context size (SillyTavern 1.19 hands it less the reply's length; a size that still
  holds it, as the API settings tell, has the reply taken off) times `contextShare` (a host setting, 10–90 %,
  default 40). Only the tail is cut for it (optional lines first, then from the last module back, as for
  the tail budget), never below 200 tokens, and never past the tail budget. The static part is never
  trimmed: when it alone is over the share, the reader is told once per chat (a toast and the Problems list,
  `CONTEXT_SMALL`: "Your context size (N tokens) is too small for Story Suite's instructions (about M
  tokens). Raise the context size or turn features off.") and the reply still goes out with it. The
  settings' prompt size shows the context size, the share and that notice. No context size known: the
  tail budget alone.
* NSD keeps its own keys (`story_suite_tail_4_npc_state_delta…`) and sorts after `story_suite_tail_1`.
  A module that sends text with the reply under its own keys says what through its `ownPrompt(view)`
  hook: `[{ label, text }]` (one `{ label, text }` or a string also do), answered at once (a promise is
  not waited for; one that throws counts nothing), at most 8 parts of 200,000 characters each. Story
  Block never sends it; it counts it (about four characters a token) toward the share of the context:
  the tail gets what the static part and the modules' own text leave, never below 200 tokens, and
  `CONTEXT_SMALL` still speaks of the instructions alone. `turn.previewFit()` gives `{ parts, fit, own }`
  (`own`: `[{ module, label, place: 'own', text, tokens }]`, `fit.own` their tokens), and the settings'
  prompt size shows each such module as a row of its own, counted in the total.
* The settings' **Show what's sent** (under the prompt size) lists the exact text of every part the next
  reply would get (static, tail and the modules' own), per module with its size and the lines dropped to
  fit, and copies it all; it only reads (`turn.previewFit()`), nothing is sent or stored.
* If the preset leaves out the Main Prompt (SillyTavern then drops IN_PROMPT text), the static part is put
  back at the start of the tail for the story's own prompt only (v1 rule).
* Old v1 keys are cleared on load.
* Tests: the static part of two consecutive replies with different state is byte-identical; a
  logged prompt of two consecutive live requests reports its shared-prefix %.
* The static part depends on the code and on the reader's **features** (§6) only: turning a feature that
  owns a capture kind or static text on or off changes it once, for the next reply (one reply without
  the provider's prompt cache); it is byte-identical again from then on.

## 6. Modules

```js
sdk.registerModule({
  id: 'example-module', name: 'Example Module', version: '2.0.0-alpha.1',
  domains: {
    example: { initial: () => ({ items: {} }), validate: (slice, state) => [] },
  },
  commands: { 'item.use': handler, /* … */ },
  queries:  { 'example.items': (state, args) => [...] },                // read-only, plain copies
  capture:  { kinds: { wound: { grammar: '~ wound Name — how | harm: scratch|wound|grave' }, check: {…} },
              apply(ctx, line) { /* runs as a story command */ } },
  context:  { static: () => '…', tail: view => ({ lines: [], optional: [] }), budget: 400 },
  hooks:    { beforeGenerate(view) {}, canGenerate(view) {}, 'item.define'(def) {}, diagnostics() {} },
  settings: { defaults: {…}, schema: {…}, section?: (el, api) => {} },
  tabs:     [{ id: 'party', title: 'Party', icon: 'fa-users', render: (el, view, api) => {} }],
  features: [{ id: 'example-module.wear', label: 'Wear', describe: 'Gear wears out and breaks.', default: false }],
});
```

* `view` = `{ state (frozen head), query, settings, feature(id), chat: { length, lastUser, greeting, readers } }` (`readers`: how many messages are the reader's; `greeting`: message 0 as shown when it is the story's own, else '').
* **Hooks** let a module shape another's work without writing its domain: `item.define` (a module can
  supply details of an item the story introduced), `canGenerate` (any `false` or
  `{ ok: false, reason, action? }` blocks a story generation, with a reason; MODULES §F12; Home's "Before you
  start" card shows the reason with a button that runs the module's `onBlocked(reason, moduleId)` hook,
  labelled `action` (≤ 40 characters), else "Get started"; `action: false` for none), `chatStart` (§4.1 step 3), `beforeGenerate`,
  `afterCapture(view, { index, type })` (→ `{ commands }`, system steps run once after a reply's last story
  line as part of that reply, §4.2 step 3; an older Story Block never calls it, so a module keeps a fallback,
  e.g. a beforeGenerate step that finds what is still left to do),
  `checkModifiers({ state, query }, { actor, skill, stat, target, dc })` (→ `[{ mod, text }]`: a module's
  adjustments to a check, asked through `ctx.gather`, MODULES §F126),
  `replyCard({ index, state, before, changes })` (→ `[{ text, summary?, flag?, note?, icon? }]`: the module's
  own lines on that reply's "Changed this reply" card, §13.4, MODULES §F125),
  `outdated(view, { receipt, ops, elsewhere })` (→ true when a step of the module's that a Re-read keeps has lost the line it followed: it is taken out,
  REPLAY.md "Re-read and reconciling"),
  `ownPrompt` (what the module sends with the reply under its own prompt keys, §5) and `diagnostics()` (optional: the module's own section of Settings → Diagnostics, a string, a list of
  lines or `{ lines, data }`, a promise of one answered within 2 s; MODULES §F118). Money is one currency (MODULES §F1), counted in its smallest coin when it has coins (§F108).
* **Settings**: `schema` fields (`bool`, `int{min,max}`, `choice[]`, `text`, `list of {…}`, `profile`) render in the
  Story Suite overlay; `section` renders a custom panel for what a schema can't express, right in the
  module's fold under its features line (never a sub-fold; MODULES §F116), the schema's groups below it as
  sub-folds. Values are stored
  under `extension_settings.storySuite.modules[id]`. `settings.set` stores a value as its field allows it:
  text cut at its `max` (200 when it sets none), whole numbers inside `min`/`max`, a choice among its
  options, a list as at most 100 rows of records, each sub-field held the same way (other keys dropped), a
  `profile` as a Connection Manager profile's name (a dropdown with "Same as chat", stored `''`; MODULES §G).
  A field's optional `readOnly` (`true`, or a function of the module's current values, `values => boolean`;
  one that throws counts as false) draws it disabled with its value and help shown, and the overlay stores
  nothing from it; a function's rows are drawn again when another field of the module changes (Story
  Director's calendar fields while Calendar is `pack`). `settings.set` from code is not limited by it.
  While a field is read-only, its optional `shows` (`values => value`) gives the value the row shows
  instead of the stored one, for display only: the stored value is kept and is shown again once the field
  is editable (one that throws or returns `undefined` shows the stored value).
  `settings.place: 'diagnostics'` (optional) says the module's fold is debug information rather than
  settings: it is drawn as a sub-fold of **Diagnostics** (below the report; a Diagnostics fold is drawn
  for it even without a report), folded until the reader opens it and remembered like any fold, not
  among the module folds. A fold in `settings.folds` may say the same with its own `place`. Any other
  `place` is a warning when the module registers and the fold stays where it was. Story Block's Events
  (every pack event, its condition and status) is such a fold, `story-block/events`, since it tells what
  is coming.
  No module has its own drawer panel in v2 (NSD keeps its standalone one and hides it when hosted).
  The overlay is one centred column of folds: Story Suite (the tail budget, the share of the context and
  the prompt size, with the context size and the share used), the
  modules' own folds (`settings.folds: [{ id, title, hint?, render(el, api), place? }]`; Story Block's Packs),
  Features (a filter box, then a sub-fold per module by name, "N of M on"), a fold per module with
  settings, Diagnostics (with what is placed there), Versions. A module with features but no settings has no fold of its own. Inside a module's
  fold one line says how many of its features are on and opens Features at that module; then a sub-fold
  per settings group: a field's optional `group` (text), else its label's prefix ("Calendar: Era" → group
  Calendar, label Era), else General; then its `section`. A `list` field draws one compact line per item.
  A list whose fields are all `text` and `int` also has a text form, a textarea with one item per line
  and the fields in order split by ":" (`Frostmoon: 30`), with an **Edit as text** / **Edit as rows**
  switch; the field's optional `form: 'lines'` starts it there (any other `form` is ignored). The text is
  read when it changes: a line that does not read (missing a field, not a whole number, outside
  `min`/`max`, past 100 lines) is named under it and nothing is stored until every line reads. With one
  `text` field, extra colons belong to it (`Day: of Ash: 30`).
* **Features** (MODULES §F100): the optional mechanics a reader switches on and off.
  * `features: [{ id, label, describe?, default?, prompt?, needs?, presets? }]`. `id` is `<module-id>.<name>` (lowercase
    letters, digits, `_`, `-` after the dot); `label` is text of at most 60 characters, `describe` at most
    240; `default` is `true` (when left out) or `false`; `prompt: true` says the feature changes the
    static part through the module's own code. A feature that owns a capture kind or static text is
    marked so without it. A wrong entry, an id named twice, or a `feature` that names no feature of the
    same module refuses the module with a plain sentence; an unknown field on an entry is warned and
    ignored.
  * `presets: { lean?: boolean, full?: boolean }` or `false` ("How much to track", Settings → Features): the
    switch this feature takes when the reader picks Lean or Full. Standard is the feature's `default`, and a key it
    leaves out is its `default` too, so a module with no `presets` keeps its defaults in all three. `presets: false`
    keeps the feature out of presets (a pick never changes it). The tile that is selected is derived from the
    switches (the preset every in-preset feature matches, else Custom) and never stored; an unavailable feature is
    neither set nor compared. `sdk.features()` gives `presets` for a feature that declares it.
  * `needs: { kinds?, commands?, queries?, why? }` names what another module must register for the
    feature to work at all (Story Block's pre-roll needs the `check` kind). While any of it is not
    registered (by any module, whatever that module's features say), the feature is **unavailable**: off
    whatever the reader chose (their choice is kept), drawn off and disabled in the overlay with `why`
    (at most 120 characters; "Needs a module that is not installed." when left out). `sdk.features()`
    gives `available` and `why`.
  * What a feature owns says `feature: '<id>'`:
    * a capture kind: `kinds: { wear: { grammar, feature } }`;
    * a command: `{ handler, feature }`, or a handler function with a `feature` property;
    * a query or a hook: a function with a `feature` property
      (`Object.assign(fn, { feature: 'example-module.wear' })`), so an older host, which takes only
      functions there, still takes it;
    * the context: `context.feature` covers the whole context; `context.parts: [{ feature?, static?,
      tail? }]` adds static text and tail lines of their own to the module's, under its `budget`;
    * a screen, a tab or a widget: `{ …, feature }`;
    * a settings schema field: `{ type, …, feature }`; the custom settings panel: a `section` or `render`
      function with a `feature` property.
  * **Off means fully off.** Its kinds leave the static grammar, and a line of one is not used: it gets a
    quiet Problem (`FEATURE_OFF`, "… is turned off (feature off)"), not a refusal on the reply's card.
    Its context (parts) leaves the static and the tail. Its commands are refused with `FEATURE_OFF`, at
    the top or through `ctx.call`; as with `UNKNOWN_COMMAND` nothing ran, so a caller may catch it. Its
    queries answer `null`. Its hooks are not called. Its screens (whoever restyled them: a pack, the
    card, the reader), tabs and widgets are hidden; a template that names an off widget draws nothing
    there. A dialog for an off screen does not open (`sdk.dialog.open` gives `null`, as for an id no one
    has), and one already open closes when its feature is turned off. Its settings fields and custom
    panel leave the overlay (their stored values are kept) and come back with it. **Its state is never touched**: turning the feature on again brings everything back as it was.
    A Re-read while it is off runs again each line that made a change before (matched by its receipt's
    `line`, as for seeds) as if its features were on, so the reply keeps what it made; a line that made
    none is not used (`FEATURE_OFF`). A preview of its command cannot be committed once it is off
    (`FEATURE_OFF`), and a preview from before any feature was turned on or off is `STALE`. Home's
    blockers (`turn.blockers`, `turn.unblock`) and a held-back generation run only an `onBlocked` hook
    whose feature is on. A feature that owns a whole `context` changes the static part (`prompt: true`)
    when that context or any of its parts has a `static`.
  * `ctx.feature(id)`, `view.feature(id)` and `sdk.feature(id)` say whether a feature is on; an id no
    registered module declares is `false`. `sdk.features()` lists every feature with `on`;
    `sdk.modules()` lists each module's feature ids; `sdk.on('feature', ({ id, on, prompt }) => …)` fires
    on each change.
  * The choice is the reader's, not the chat's: `extension_settings.storySuite.features[<id>] = true |
    false`, kept for a module that is not installed now. A feature without a choice takes its `default`. A switch (or a preset) that sets a
    feature to its own `default` clears the stored choice instead of writing it, so a later change of the default still reaches the reader
    (except where an older Story Block setting still speaks for that feature).
    Packs do not suggest feature defaults.
  * A feature may carry `replaces: [<feature id>]` (at most four feature ids). Switching it on switches those features off in
    the same action, and switching one of them on switches off every feature that replaces it (the store's `set`; the stored choices
    of both change). A module with a settings `section` title and a schema that is not a built-in gets its own page under Settings ›
    Rules, named by that title, while one of its features is on.
  * The settings overlay shows a "Features" subsection at the top of each module's fold (a switch, the
    label, the description) and one "Features" overview of every module's; a feature that changes the
    static part says "Changes the fixed prompt once (one slower reply)."
  * Story Block's own: `story-block.cards` (the cards under
    replies, on; each card screen keeps its own switch), `story-block.preroll` (needs the `check` kind)
    and `story-block.extractor` (the assist helpers, off), `story-block.choices` and `story-block.chatter`
    (the display kinds `choice` and `chatter`, off; §4.4, MODULES §F115; the read-only query `chatter.head`
    gives the newest reply's chatter, `[{ name, text }]`, `null` while it is off, §F119; `scene.chatter` the
    same under each present person for the Scene screen), `story-block.weather` (the capture kind `weather`
    and the query `scene.weather`, on; §7, MODULES §F120), `story-block.you` ("Your look": the capture kind `you`, the command
    and the query `scene.you`, on; §7, MODULES §F126), `story-block.mounts` (the capture kind `mount`, the
    queries `mounts.list` and `mounts.pace` and the command `mounts.edit`, on; §7). The older switches (`storySuite.hud`, the
    `assistClassifier` and `assistExtractor` settings) are the choice until the reader sets the feature.
  * The interaction port's unsent exchanges, discard counts, Send copy, waiting choice and last payload live in `chatMetadata.storySuiteInteraction` (`open`, `send`, `start`, `last`, `attempts`, `held`); they are
    not game state and add no prompt text. (The fight board, the one kind built, and the `story-block.fight-board` and `story-block.rpg` features were removed; the `dataModules.boardFlags` scratch map is still declared and unused.)
  * A module without `features` behaves as before. On a host older than features, `features` and the
    `feature` keys are warned about and ignored (everything is on), and `context.parts` is ignored too:
    a module that must run there checks `sdk.feature?.(id) ?? true` and keeps its core text in
    `context.static` / `context.tail`.
* **Tabs** render into Story Block's tab bar from the head state; they never read message text.
* **Events**: `sdk.on('committed' | 'head' | 'turn' | 'feature' | 'modules' | 'changed', fn, { module }?)` (`module`: with the internal flag `suite.isolatedApply` on, a throw or rejection of `fn` is a Problem of that module; `sdk/listener-guard.js`); `head` fires after any rebuild; `changed` ({ keys, index, reason }) fires once per reply (or Re-read, or out-of-turn change, or system commit outside a reply such as a module set up mid-chat) with the domains touched, and again after any head move; `keys` is never empty (a change that stored nothing is not told) and `['*']` means everything; `index` is the head carrier when it is sent (`null` if the store fails); `reason` is `turn`, `command`, or the `head` event's reason (`sdk/changed.js`).
* `sdk.query(name, args)`, `sdk.modules()`, `sdk.id(prefix)`, `sdk.check`, `sdk.settings(id)` (the function also carries `sdk.settings.defaults` and `sdk.settings.schema`: the host's frozen defaults and schema, read by the Settings page), `sdk.feature(id)`,
  `sdk.features()`.
* **Model calls** (MODULES §G): `sdk.callModel({ profile, system, prompt, maxTokens, signal, feature })` →
  `Promise<{ ok, text, error }>`, a module's own call outside the story, on a Connection Manager profile (called
  directly with its settings, the reader's connection never switched) or the chat's connection (`profile` `''`
  or `'chat'`, generateRaw). Never posts to the chat or touches its history; never throws (`error` is a code:
  `FEATURE_OFF`, `BUSY`, `TIMEOUT`, `ABORTED`, `BAD_REQUEST`, `NO_PROFILE`, `EMPTY`, `UNAVAILABLE`, `FAILED`,
  with a plain `message`); one call in flight per module (a second is `BUSY`); 60 s limit (`timeoutMs`); the
  log holds only the module, the profile's name, the time and the outcome. On the chat's connection it waits
  while a reply is being built or awaited (`turn.replyBusy()`, `turn.whenIdle()`), and its prompt is marked as
  Story Suite's own so the turn's prompt handlers never take it for the reply's (createTurn's `ownPrompt`).
* **Versions**: `requires: { storyBlock: '^0.1' }` says which Story Suite a module needs, as a version
  range checked against the suite's one version (`SUITE_VERSION`, core/version.js; the built-in modules carry it too, and
  none of them names a range). The key keeps its old name. A range written for the old Story Block 2.x numbers (`>=2.25.0`,
  `^2`) is refused with a sentence asking its author for a Story Suite range. The range is in the packs' form (`^2`, `>=2.0.0 <3`, `>=2.0.0-alpha.2`, alternatives with `||`). Pre-releases
  order the semver way (2.0.0-alpha.1 < 2.0.0-alpha.3 < 2.0.0): a bound written as a release
  (`>=2.0.0`) is not met by an alpha, while a bound a range only implies (`^2`, `2.x`, `<3`) takes in
  that version's pre-releases, so `^2` holds on 2.0.0-alpha.2 and ends before 3.0.0-alpha. A module that
  needs this alpha's changes says `>=2.0.0-alpha.2`. A host that does not meet it refuses the module with
  one sentence, "Name needs Story Suite ≥ 0.2.0; this is 0.1.8. Update Story Suite to use it.",
  and keeps nothing of it (the registry remembers the refusal, `registry.refusals()`, until that module
  registers). The Story Suite overlay's **Versions** fold (src/v2/compat.js) lists every module with its
  version and `requires`, and each one out of step (refused for the version, a clash, a second copy, or
  one with fields this host does not know) with one plain sentence on how to fix it. A definition field the host does not know (one a newer module added, as
  MODULES §F100's `features` was to hosts before it, or another key under `requires`) is logged as a warning and ignored, never
  a refusal; one level down the same: an unknown command option, `settings.*` part, or settings field
  type (that field is hidden in the settings and its value kept as stored). A module whose domains grow keeps the data of the domains a chat already has: only the
  missing ones get their `initial()` (§2.6).

### 6.1 Interactions

A module may add `interactions: { [kind]: KindDef }`; the full id is `<moduleId>/<kind>` (`story-block/fight`). Registry checks refuse a bad field with one sentence. docs/dev/interaction.md has the files; MODULES §F132 the decision.

- **Required:** `version` (integer, stored in sessions and payloads), `title` (≤ 24 chars), `feature` (off: open and stage are refused, guards still run; `null` = always on), `screen`, `limits` (overrides of the defaults: 99 steps, 12 inputs per step, 16 KB setup, 1 KB per input, 64 KB payload, 48 changes), `changes` (the only commands settle may call), `ready()`, and the pure functions `open`, `witness`, `validate`, `play`, `settle`, `note`. Optional: `actors`, `auto`, `opening`, `carry` + `next`, `marker`, `view`. No DOM, clock, `Math.random` or model call in any of them.
- **A step** is `{ inputs: [{ actor, choice, args? }] }`, validated and played as a whole; staged steps are final. Dice are one positional stream per step (`dice(i)(lane, at)`); a kind owns lanes 1-62, lane 63 is the core's for derived inputs. For `story-block/fight` the seed equals the board's `fightSeed`.
- **sdk:** `sdk.interaction` (version 1) with `open`, `stage`, `auto`, `send`, `discard`, `current`, each answering `{ ok: true, … }` or `{ ok: false, code, message }` and never throwing; the query `interaction.view` gives `current()`. Codes: `FEATURE_OFF`, `NO_REPLY`, `BUSY`, `NOT_YOURS`, `INVALID`, `CHANGED`, `TOO_BIG`, `ENDED`, `NO_INPUT`, `REFUSED`, `DAMAGED`, and on settle and replay `CLAIMED`, `NO_LONGER_DONE`, `NOT_READY`.
- **Settle** is the core's internal prelude command `interaction.settle` (refused for cause `ui`). It checks the payload's witness and the recorded policy and player, derives the code-played inputs, runs `play` + `settle` with the stored seed, claims the key, records a replay guard (not `replyBound`) and runs each change through `ctx.call`, all atomic. The receipt keeps the result under `data.v2.result` and a display list under `data.interaction`; a settle is found by `type` + `replan.payload.kindId`.
- **Storage:** unsent scratch in `chatMetadata.storySuiteInteraction` (not game state); the seed, steps, setup, witness and recorded policy in the receipt's `replan.payload`. Swipe, middle delete, rewind, reload and Re-read all replay the stored payload (§2.2, §3.2).
- **Policy:** `STORY_ACTION_POLICY` (`core/interaction/policy.js`): own character only, except kinds in `travellingKinds` (fights: also everyone travelling with you, permanently; query `people.travelling`, recorded at the first stage as `policy.travelling`). NPC State's mark: `people.withYou { id, on }`, the change line `~ npc Name | with you: yes/no`; the dead and the away are never travelling.
- **Guard mark:** `;kinds:<kindId>@<version>:<ready>` is appended for registered kinds (nothing with none).
- **Built:** no kind (the fight board was removed with the RPG). The gate `scripts/checks/core-module-refs.mjs` keeps fight and RPG words out of the core except the lines in `docs/merge/core-module-refs.txt`.

## 7. Core domains (Story Block)

### scene
```js
{ place: { name: '', kind: '' /* settlement|wild|dungeon|… */, region: '' }, present: [ /* names */ ],
  weather: { text: 'cold drizzle, low fog', rev: 12, key: 'day 3|lowmere' /* key: set by a module's rule */ } /* absent until one is set */,
  you: { rank: 'F-rank', wearing: 'oilskin coat, boots', condition: 'tired, cold' } /* {{user}}'s look; absent until one is set, a part may be missing */,
  mounts: { 'm:grey mare': { name: 'Grey Mare', kind: 'horse', count: 1, pace: 35, condition: '', where: 'ridden by Wessel' } } /* absent until one is written */ }
```
Capture kinds `place` (`~ place Bluewatch Village | kind: settlement`) and `present`
(`+ present Fenna`, `- present Fenna`). Without `kind:`, the same place (same name, any case) keeps its
stored kind, and a move to another place takes the kind a pack gives a place of that name or alias
(`packs.content({ kind: 'places' })`), else none: never the old place's. The region is kept unless the line
gives one. Only an explicit empty value (`kind:` with nothing after it) clears one. After a move only those
named in `with:` are present. Exception: an Assist place on a reply with the `assistPlace` mark keeps the
people present, and explicit departures take precedence over its `with:` names (MODULES §F123). On a reply with the `placeFromMap`
mark a move's `with:` companions who have a dossier (not party members, not the dead) get the new place as their dossier `location` (`people.fields`),
unless its stored place already is that place or a place inside it (or the place it is inside; read from the store, since `people.list` hides the old place of someone the scene has here), so a companion left behind later keeps where they were left (modules/scene/place-follow.js). Queries `scene.place`, `scene.present` and `scene.moved` (true while the head
reply's receipts moved the place; MODULES §F119). Query `reply.changes({ index? })` answers `{ lines: [{ glyph, line, detail, applied }], refused, stateThen: { place, weather } }` for one reply (the head by default; `{ asOf, index }` for an earlier one), built from that reply's receipts only (items, net coin, a move, who arrived or left, the time the reply passed and its quests and leads (queries `time.replyLines` and `quest.replyLines`, each `({ index })` → `[{ glyph, line, detail, applied, receipts }]`, with the quest lines it did not use as `applied: false`. A time line's notices come from its card alone (`director.timeCards`, above), with glyph `clock`, or `warn` when refused, so the Changes list files them with the time and lists a refused one once; clocks, beats, agendas and secrets are never named; pass `since: { index, minutes }`, `director.time` as of the message before, for the time line's start: without it a reply that set the clock shows only the end), and any receipt whose `data.card` is `{ line, detail?, refused? }`: that line is shown, as not applied with `detail` behind Why when `refused`; the reader's own `ui` edits are left out), or null when it has none. Query `reply.rolls({ index })` answers the reply's checks: its latest `rpg.check` step (as the Check card reads it) and its `? check` results, without any in a block replay skipped. `refused` is always `[]`: a line the turn refuses without a receipt is told by the turn and is not stored (a module that wants a refusal on the card returns a receipt that changes nothing, with `data.card.refused`, as Text RPG's `~ rest` does).
Capture kind `weather` (`~ weather cold drizzle, low fog`, feature `story-block.weather`, on; MODULES §F120):
the text flattened, without markup, cut at 60 code points; `rev` the `meta.rev` of the receipt that wrote it;
the same text again changes nothing. Descriptive only: no mechanic reads it. `weather` is a `scratch` field
(§2.2). Command `scene.weather({ text?, key? })` (same feature; `system` or `ui`, never the story; MODULES
§F122): a module's rule sets the weather with `text`, marked with `key` (at most 80 code points), or marks the
weather as it stands with `key` alone; the story's `~ weather` writes no key. Query `scene.weather` → `{ text } | null` (null while the feature is off). The tail's Place line ends
with it (cut to 26 code points) while the feature is on. Capture kind `you` (`~ you rank: … | wearing: … | condition: …`, feature
`story-block.you`, on; MODULES §F126): each part is plain text on one line, cut at 120 code points (not refused), an empty
part clears it, a part that is left out stays, the same words again change nothing; a line naming neither part is
refused (`INVALID`). Each part is written on its own (`scene.you.rank`, `scene.you.wearing`, `scene.you.condition`), and `you` is a `scratch`
field (§2.2): after the reply that first wrote a part is deleted, a later reply's part still replays and the deleted
reply's other part is gone with it. Command `scene.you({ rank?, wearing?, condition? })` (same feature; the reader or a module,
never the story): a part given replaces it, `''` clears it, the game view header's editor (its one Edit button) runs it as an edit on the latest reply.
Query `scene.you` → `{ wearing, condition }`, with `rank` and `rankLabel` when a pack gives a Rank (`packs.youRank`) (`''` for a part nobody set; `null` while the feature is off); Story Director's
Status card reads it on each reply's state. One line in the tail, after Place and Present, while the feature is on and
something is set: `{{user}}: wears …; condition …` (a Rank word first with a pack that gives one; only the parts that are set). Query `scene.chatter` → the newest reply's Inner
chatter under each present person, for the Scene screen while Story Director's World is not there (MODULES
§F115).

**Mounts** (feature `story-block.mounts`, shown as "Transport", on; off: no grammar line, no tail line, no capture, no
card, and the queries answer null; the rows are kept for when it is on again). `scene.mounts` is an object of at most
**6** rows `{ name ≤40, kind ≤20, count 1–8 (default 1), pace km/day 1–200, condition ≤60, where ≤80 }`, in the
order they were added, under a key made from the name when the row was added (`m:` and the name in lower case),
never a list: a reply that changes a row writes that row's own fields, marked `within` it (§2.2 rule d), so a replay after
an earlier reply was deleted passes over a change to a mount that is no longer there and the rest of the reply applies.
`mounts` is a `scratch` field (§2.2), so a mount added after the reply that first wrote the field was deleted still lands.
Older chats have no `mounts` and read as none. Names match as other story names do (case and spaces do not matter).
Capture kind `mount`: `+ mount Grey Mare | kind: horse | count: 1 | pace: 35 | where: ridden by Wessel` (a mount the
party already has is updated by what the line gives; the grammar asks for one line per animal or vehicle, named by what sets it apart, and `count` only for
a string of pack animals that is never split), `~ mount Burr | condition: lame | where: stabled at the Stray Oar`
(only what it names changes; an empty label clears), `- mount Burr`. A missing `pace` takes the kind's usual one: horse 35,
pony 30, camel 30, mule 25, donkey 20, ox 15, cart 18, wagon 18, else 30 (km a day); a count or pace out of range is held
to it and said as a Problem; a thirteenth row (a seventh on a reply without the rule mark `mountRiders`, so a Re-read of an older reply keeps six), a `~` or `-` of a mount the party has not, and text that is not a number where
a number belongs are refused with a plain Problem. Command `mounts.edit({ mount, name?, kind?, count?, pace?, condition?,
where?, carry?, desc?, age? })` (the reader's pencil, `ui` only, on the latest reply; `mount` names the row to change; '' clears
`desc` or `age`). Rule mark `mountTold`: `~ mount Grey filly | name: Sleet` (or `rename:`) renames a row, which keeps its key, load and place; its last four
names stay in `was` and a story line by one finds it (a present name wins; one that two rows had finds none). `Grey filly (Sleet)` and `Sleet (grey filly)`
mean the known row and name it when the other part is a proper name. `desc:` (`note:`, `look:`; 300 characters, 160 without the rule mark `mountRoom`, the last one stands) and `age:` (`4`, `19
months`, `about 6`; animals only) are kept as `desc` and `age`, a birth date in the story's calendar, or the months told while the story has no date.
Where a mount with nobody stands is worked out from its `where`, which stays as written (200 characters are kept, 80 are shown and told; one kept cut inside the
scene's place's name, `… the bank of Otterbri…`, names it): a place the story knows (left things, caps, bases, the scene, the map, the
packs), a town with a telling word of its only fitting spot (`rested inside the east-wall pen in Tarn` is `Tarn / East-Wall Meadows`), else the words after the last
at, in, inside or outside. One whose place is the scene's is with the party. For a story line this, and `(named Sleet, …)` or `(now called Sleet)` in the `where` as a
rename, are under the rule mark `mountPlace`. Rule mark `mountWhole` (a reply without it keeps 80 characters and reads a cut one as it did): a `- item` line, or a
`~ item` line with a count or note, whose `on:` names the mount that very item lies on changes that load wherever the mount stands, with no carry limit there and nothing
moved; not somebody else's animal, nor with `in:`, `from:` or `left at:`. Rule mark `mountTown`: those three labels are read with `on:` too (`- item X | on: Wagon | left at: Tarn / Loft` unloads
it), and a `- item` or `~ item` line that finds nothing in reach takes the load of the party's own mount standing in the town the scene is in or was in as the reply began (inventory/mount-town.js:
the map's own rule for a place's town), or at no place the map or the packs know; a mount at a known place of another town, a distance off or on another town's road, or somebody else's, stays out of reach.
Rule mark `townLoad`: the row keeps `wroteAt`, the scene's place when a story line told its `where` (or the one of the reply's first place line, when that comes after it), and words that name no known place mean that town, unless they say the mount is on the move with the party (hitched, harnessed, rolling, pulling, driven);
one stolen, impounded, abandoned, or ridden or driven off by somebody not of the party is with nobody and out of reach; a `- item` that wants more than is in reach takes the rest from the town's mounts (theirs first with `left at:`); `from:` a mount reads as `on:` it, and
`+ item X | from: Wagon` takes X off it, at most what is there; an unloading told twice changes nothing; `~ item Wagon | note:` is the mount's condition or where when it plainly is one, else refused with what to write. Under `mountWhole` too, words fit a spot of a town by two telling words, by its only one or by all of them, never by a name the spot has not ("the Red Lion yard" is not Red Mill); a bracket
with a verb for who has the animal, `with X` or `X's mount` counts for one of the party; and a bracket after a nameless inn, farm or the like, a name with "The" or a bare `called` names no animal. A place typed in the
Bag Edit's header is kept with `placed: true` on the row and is that place by its own words until `where` changes. `+ item … | on:` still needs the mount at hand. The narrator's tail line,
only while there is a mount: `Mounts: Grey Mare (horse, 35 km/day, ridden by Wessel); Burr (mule, 25 km/day, tired, led)`. Rows of one kind and pace that are
with the party and say no more than who rides (an empty `where`, `with the party`, `ridden by …` or a list of members only) are said once,
`horse ×5 (35 km/day) with the party (Wessel): Grey Mare, Guild remounts ×4`, as are rows left at one same `where`; a row with a condition keeps its own entry.
Queries (read by Story Director's trip line; each null while the feature is off): `mounts.list` →
`[{ name, kind, count, pace, condition, where, placed?, carry?, desc?, age? }]` (`age` in words, as it is on the story's date), copies in story order (`[]` with none); `mounts.pace` →
`{ pace, mounts, riders, short, slowest }` or `null` with no mount: `pace` the slowest row's pace, `mounts` the sum of
the counts, `riders` 1 (the reader), `short` =
max(0, riders − mounts) and, when `short` > 0, `pace` = 20 (they walk), `slowest` that row's name (the first of equals).
Home draws a Mounts card beside Save points while there is a mount.
**With young** (`scene.expecting`, modules/scene/expecting.js; no feature switch): `+ pregnancy Name | by: | since: or along: | term: | due: | kind:`, `~ pregnancy Name | …`, `- pregnancy Name | born`
keep `{ 'e:name': { name, by, kind, since, due } }`, the days as whole story days (both null while the story has no date), the term the kind's usual one unless told. A `+` for one already kept only
fills what is missing. Refused for anyone known to be under 18. Query `scene.expecting`; command `scene.expecting({ name, by?, since?, due?, end? })` (`ui` only). Its grammar is given only to the tracking model.
The tail line `With young: …` names those here or with the party, and anyone whose day is past.
Rule mark `itemWhole`: with no `qty:`, `- item X | left at:` puts all of a stack down, `+ item X | from:` a place takes all that lies there, and `- item X | to:` someone gives all of a thing whose name is of several (story-parts/item-whole.js); used up or lost is still one.
Rule mark `placeFell`: a `world` line whose words plainly say a town of the map fell sets the pack's place-status condition `fallen` there, and one that says it was rebuilt lifts it (world/chronicle/capture/world-parts/fallen.js).
Rule mark `yearsOld`: a `look:` line over a look that says "eighteen-year-old" keeps the body it does not restate; the number of years is not read as old age (people/appearance/keep-body.js).
Rule mark `bodyKept`: a `look:` line that says about the age the person is, names gear by a part of the body, or tells a pose or a blush keeps the body it does not restate (people/appearance/keep-body.js).
Rule mark `dayRest`: a story line's relationship moment on a day with no allowance left at any tier counts a fifth of its points, after the resistance of a deep value, kept as part-points; it opens no milestone gate, and an allowance of 0 for its tier still gives nothing (people/meters/npc-meters-parts/run.js).
Rule mark `stubFills`: `+ npc` for someone listed with no role or no look yet fills the missing role, look and `knows:` instead of being refused (people/meters/npc-lines-parts/stub-details.js).
Rule mark `gateBands`: a story line's move that deepens a built-in meter counts 1, 0.75, 0.5 or 0.25 at 0-25, 26-50, 51-75 and 76-100 (either side of 0); a meaningful or bigger one back toward 0 counts 1, 1.25, 1.5 or 1.75, an ordinary one 1 (people/core/core-relationship-apply.js).
Rule mark `moodMoves`: on a reply that carries it (lines mode), `~ npc Name | feeling: down | energy: up | control: down | impact: meaningful | why: …` moves the named axes of the mood by 1, 2, 3 or 4 (ordinary, meaningful, major, extreme) on top of what is left of it, within -3..3; a `mood: word` pulls each axis toward the word's numbers by at most that step. The `why:` is the mood's reason, not a memory, when the line moves no feeling, and a trust drop on the same line adds no second mood move. An older reply's word sets all three axes.
Rule mark `mountNoNpc`: on a reply that carries it (lines mode), a line about a person (`+ npc`, `~ npc`, `+ milestone`, `~ memory`, the note kinds) whose name nobody listed has but one of the party's mounts has, or had, changes nothing and is no Problem, and `+ present` with that name makes no record. The name counts once the `mount` line that gave it has run (the main lines run before a tracking call's).
Rule mark `mountYou`: on a reply that carries it, a `mount` line's `where:` that is the reader's own name (the `youName` rule) is stored as "with the party".
Rule mark `inNone`: on a reply that carries it, an `item` line's `in:` (or `on:`) that says none takes the item out of what it is in.
Rule mark `spotName`: on a reply that carries it, a place given by its spot's name alone (two words or more) is the scene's "Area / Spot", so what was left there is in reach.
Rule mark `mountStowed`: on a reply that carries it, a `mount` line's `where:` that puts it inside a container the party carries is stored as "with the party (inside <container>)".
Rule mark `mountAlong`: on a reply that carries it, a mount the `place` line's `with:` names is stored as "with the party", unless a `mount` line of the same reply says where it is.
Rule mark `bagMoves`: on a reply that carries it, `- item … | to:` a bag the party carries moves the item into that bag, and `+ item … | from:` that bag takes it out (no more than lie there); a cart's `- item` with either stays with the party.
Rule mark `repeatRest`: on a story reply that carries it, a repeated praise, gift, flirting or threat within the anti-lever window counts the strength's factor of its trust and affection, and a fifth from the place it used to give nothing, kept as part-points; with `dayRest` the smaller part counts; from someone of low trust a worn praise or gift still gives nothing (people/meters/npc-meters-gate-parts/approach.js).
Rule mark `moodWords`: the mood word a reply stores is shaken, pleased or thrilled where an older one stores frightened, proud or triumphant.
Rule mark `loadApart`: what a gain picks up at a place and loads on a mount, a cart or a companion's bag stays a pile apart from the same thing the reader carries; an older reply's load takes the carried ones along.
Rule mark `theirPurse`: `- coin … | to: Name` and `+ coin … | from: Name` with someone travelling with the reader move the same coins in that person's own purse (`wallets[<their id>]`, never below 0), and `+/- coin … | purse: Name` is theirs alone; an older reply's coin lines are the reader's purse only.
Rule mark `mapWords`: a place line's miles, leagues, yards and feet are read as km, `~ place Road — Camp` is the camp, `Region / Place` and a town's spot said by its own name alone are the places the map has, and `+ landmark` puts a town's guessed spot where its `at:` says; an older reply's lines keep their old readings.
Rule mark `downLoose`: `- item … | left at:` puts your loose ones down before those packed in a bag; an older reply's line keeps the pile it took.
Rule mark `tripWith`: a `~ trip` by riding goes at the pace of the slowest mount that goes along (with the party, else at the scene's place, else in its town), and one told on a road called after its end sets out from where the reply began; an older reply's trip keeps its pace and start.
Rule mark `downNote`: the `note:` of a `- item … | left at:` line becomes the note of what was put down there; an older reply's line leaves it out.
Rule mark `lateStart`: for the lines another model writes after the reply, the scene the reply began at (`carrier.atStart('scene')`) is the one the reply before left; an older reply's lines read the scene after its own.
Rule mark `mapTells`: a `+ landmark … | at:` line gives a guessed spot told farther than a town reaches a point of its own, and a landmark line the tracking model wrote only places what the map does not know or has guessed; an older reply's landmark line keeps its reading.

Rule mark `descNew`: `~ item X | desc: …` replaces the description of an item the story made (a pack item keeps its own); an older reply's line leaves the first one standing.

Rule mark `fineWays`: a way between two of the eight (`at: 24 km south-southwest of Auvoth`, a route's `way: NNE`) is read on landmark and route lines; an older reply's line with one was passed over. A place line's goes by the `fine` flag of its `atlas.visit`.
Rule mark `theName`: on a reply that carries it, a `place`, `landmark` or `route` line's name that is a known place's (or the scene's) but for a leading "the" in a part of it is that place; none when two fit.
Rule mark `packMeet`: on a reply that carries it, a pack person a `+ present` line names exactly gets the pack's dossier also when the reply had them leave again, and so does one a `+ npc` line names after the reader removed them (onto the meter entry they left, if any). One whose feelings have moved is met in the story before the next reply, where they are, with no first-meeting cue.
A spot the map only guessed in its town (no words tell where) is drawn on the side its name tells ("North Gate"; atlas/compass-name.js), worked out on each read, never stored.
Rule mark `townRegion`: on a reply that carries it, a `place` line's region gives way to that of the pack's town the spot is in, or of the town it is told from, when that is at most 20 km off or no pack knows the written one.

### inventory
```js
{
  defs:   { [defId]: { id, name, kind: 'goods'|'material'|'consumable'|'equipment'|'quest'|'money'|'supply',
                       rarity: 'common'|'uncommon'|'rare'|'epic'|'legendary', value: 0 /* smallest unit */,
                       stack: true, slot: null, stats: {}, effect: {}, tags: [], note: '', desc?: '' /* short description, 1 to 300 */ } },
  stacks: { [stackId]: { id, def, qty, owner: 'ac_…' /* actor */ | 'party', equipped: null | slot,
                         note: '', from: '' /* receipt id */, cond?: 0–100 /* older chats only: where the condition starts */ } },
  wallets:{ [owner]: { coin: 0 } },                // one currency, smallest unit (MODULES §F1)
  aliases:{ [lowercase name]: defId },
  perReply?: { [sid]: { coin, vouched?, debit? } },   // scratch: a reply's story tally (older chats also hold worth, made, items, notable: ignored)
  condLog?: { [stackId]: { ['<sid>#<n>']: { d, n } } },          // scratch: gear condition events
}
```
Commands: `inventory.grant`, `inventory.consume`, `inventory.transfer`, `inventory.drop`, `inventory.equip`,
`inventory.unequip`, `inventory.split`, `inventory.merge`, `inventory.wear`,
`inventory.repair`, `wallet.pay`, `wallet.receive`. Capture kinds `item`
(`+ / - / ~ item`), `coin` (`+ coin 30 | from: the sealer`; the op is the only sign, so an amount
written with one, any dash or minus sign, is refused, and so is one with other than plain digits: a
fraction, a superscript, other scripts' digits or a decimal point in front). Queries
`inventory.currency`, `inventory.items`, `inventory.wallet`, `inventory.find`, `inventory.equipment`,
`inventory.encumbrance`, `inventory.condition`. Features (MODULES §F100): `story-block.encumbrance`, both
on by default; a host without the Features API keeps them on. Query `inventory.economy` → `{ scale, source: 'pack' | 'settings' | 'default' }` (MODULES §F104): the money scale
that every built-in default money number is multiplied by (rounded, at least 1). The reader's `economyScale`
setting wins (0 or blank: the pack's), then the first enabled pack's `economy.scale`, then 1. Numbers a pack
writes are never scaled. Modules read it with `tryQuery('inventory.economy')`, falling back to a scale of 1.
* **The caller rule.** What makes items or money out of nothing (`inventory.grant`, `wallet.receive`) and
  `wallet.pay` run for the story, the host, or another module's command (`ctx.call`, which sets
  `ctx.caller`); the same command at the top with cause `ui` is `REFUSED`. A module's own command (a shop of
  its own, a reward its code decides) pays or receives through them.
* **Owners** are the party or a member: a grant, transfer or `wallet.receive` to an `ac_` id that
  `people.travelling` does not list is `REFUSED`.
* **Money-named items.** An item named exactly the currency, singular or plural (`+ item Marks | qty: 44`,
  `- item mark`), is money: it goes to or from the party's wallet like `+ coin` / `- coin`.
* **Story limits.** There is no per-reply cap on story money, items or goods: the story decides what it pays. (Older
  versions had a reader setting, `storyCoinPerReply`; a saved value is ignored: never an error, never a cap.) Only a thing
  that does not stack (a stack per piece) is held to 50 per line, with a problem that says so. A reply captured under an older cap replays as it was written (its ops hold what it gave).
  Receipts and Problems explain refusals; per-reply bookkeeping follows swipes and deletions.
* **Story-vouched payouts.** `wallet.receive { owner, amount, note?, story: true }`, called by a module
  (`ctx.call`) while a reply is captured, is money the story alone vouched for (a quest the story closed
  that no code could count). It is paid in full and counted for the reply: during a capture, the reply being
  read; called outside a capture (a quest Finish click after the reply), the reply the click is stored on
  (`ctx.reply`, the head carrier) (RX-E-2). A click keeps what it paid as its own key,
  `storyClicks[<sid>][<receipt id>]` (scratch, add-only), and never writes the reply's tally. Without the
  flag, or with no module caller, a payout is not counted. `story` that is not true or false is `INVALID`.
* **`inventory.storyBudget`** → `{ budget, paid, left, vouched }`: the story money the current reply
  (`tools.reply`: the asking command's reply, else the head carrier) has given (`+ coin` lines and
  vouched payouts, clicks included); `vouched` is the part of `paid` that vouched payouts gave
  (kept in the tally as `vouched` once there is some). There is no per-reply limit, so `budget` and `left` are
  always `null`; they stay in the answer for modules written when a limit could be set (Story Director's quest
  turn-ins read it with `tryQuery`, and treat a null budget as no limit).
* **A used consumable** (`- item Draught | used: yes`, or a used-word such as drank or applied, and no
  lost/sold/given word) goes to `item.use { name, on, qty, story: true }` when a module answers it, else it is taken away (MODULES §F96).
* **Gear condition**: a whole number 0 (broken) … 100 (as new), **derived, never stored as the truth**.
  Each wear or repair is an event of its own, `condLog[<stack>]['<sid>#<n>'] = { d, n }` (`d` the change
  asked for, −100…100; `n` the rev it was written at; keyed by the carrier sid, or the receipt id outside a
  reply, and only added). The condition is the start (100, or an older chat's plain `stack.cond`, read as the
  starting point) folded through the events in rev order, held to 0…100 at each step. A middle delete takes
  exactly that reply's events away, and nothing can go out of range, so no block is refused for it.
  `condLog` is scratch (on replay missing records are made, a drop of something gone is passed over). Back
  at 100, a stack's events (and an old `cond`) are dropped **by key**; the records holding them are never
  removed while their stack exists (a record a later reply found missing would be written whole, and that
  whole write replayed after a delete would drop or bring back other replies' events). Past 40 events a
  stack's are folded into one. A stack's log goes once the stack is gone. Read it with
  `inventory.condition { stack }` → `{ stack, cond, events: [{ key, d, n }] }` (null for no such stack), or
  the `cond` of `inventory.items` rows (there while below 100); never from the stack. Stacks in different
  condition never merge or pile together; a split or part hand-over starts the new lot where the old one
  stands. Two commands, **another module's calls only** (`ctx.call`, so `ctx.caller` is set; at the top,
  whatever the cause, `REFUSED`), for module-driven wear:
  * `inventory.wear { stack, amount }`: `amount` a whole number ≥ 1 (more than 100 counts as 100); an event
    of −amount. → `data: { stack, def, amount, before, now, broken }`. Wearing a broken piece changes
    nothing and does not fail.
  * `inventory.repair { stack, amount }`: `amount` a whole number ≥ 1 (more than 100 counts as 100); an
    event of +amount, held at 100. → `data: { stack, def, amount, before, now }`. A module may keep its own maximum and ask for the difference.
  A malformed amount is `INVALID`; neither is narrated.
  The story's word for wear, `~ item Coat — torn by brambles | wear: scuff|tear|ruin` (or a word for one of
  them: scratched, ripped, shattered…), goes to `item.wear { name, wear, why, story: true }` when a module
  answers it; without one Story Block wears the piece (the worn one, else the first
  lot) by 5, 15 or 40, once per piece per reply (claim `wear:<sid>:<stack>`, else `CLAIMED`). With `item.wear`
  there Story Block writes nothing for the line itself: the module owns it (and write through
  `inventory.wear` / `inventory.repair`).
* **Equipment.** `inventory.equip` and `inventory.unequip` manage the party's equipment. Optional modules may provide item use and carry queries; the screen only offers actions they support.
* **Descriptions.** An item definition may have a short description (`desc`, at most 300 characters; a reply without the rule mark `descLong` keeps 120). A pack item's `desc`
  wins; else the first one stands, from a `| desc:` label on a `+ item` or `~ item` line or from the reader's
  `inventory.edit { stack, desc }` (blank clears it). A later line never writes over a stored one. `inventory.items` rows
  carry `desc` ('' when none).
* **Lenient item lines** (rule mark `itemLenient`). A count written in the name (`Rope x3`, `3 x Rope`, `Rope (x3)`,
  `Rope, qty: 3`) or on its own (`Rope | x3`) is read as the quantity, unless the name as written is already an item's.
  A quantity that is not a number, or a label with no `|` before it, refuses the line with a plain reason.
* **Not used lines** (`core/turn/not-used.js`). A change line nothing used is a row of the reply's Problems list with
  `kind: 'notUsed'`, `line` and the plain `reason` (beside `index`, `sid`, `module`, `code`, `message`). Any capture
  handler that used a line only in part returns `notUsed: reason` for the same row. Read one reply's list with
  `notUsedOf(rows, index, sid)` → `[{ line, reason, moduleId }]`, in written order. A stored Re-read lists them afresh
  (the earlier rows stay as plain Problems); one that stores nothing leaves them. Like every Problems row they are kept
  with the chat (its last 100 rows), not rebuilt by replay, so an old reply may have none.
* **Encumbered** (`story-block.encumbrance`). A story `+ item`, or a `~ item | qty:` raise, past the carry
  limit (`items.carry … → { ok: false }`) is kept, and its receipt says the party is encumbered
  (`data.encumbered: true`). The condition is derived from the load, never stored: `inventory.encumbrance`
→ `{ on, encumbered, load, capacity, penalty, stats }` reads `items.carry` without `add`: the reader's own
  load, encumbered at or over the capacity. While encumbered `penalty` is −2 on checks of `stats`
  (AGI, DEX), for the checks module to add; the tail carries one line ("Encumbered (carrying more than they
  can): {{user}} (32/30); AGI and DEX checks -2 until something is put down."). The reader's own takes, buys and
  hand-overs past the limit are still refused. With the feature off, the story's line past the limit is
  refused with the carry module's reason (MODULES §F39).
* **Tolerant names.** When a name's exact alias, def name and singular/plural all miss, the lookup tries
  it without portion words ("a handful of", "pieces of", "a pair of", "some", "a few", a part in
  parentheses), then a word-order key (stop and portion words out, each word singular, sorted: "alloy of
  sulfur (piece)" = "Sulfur Alloy"). A key two defs share is ambiguous. Fetch quests (`inventory.find`),
  `- item` lines use the same lookup.
Story-introduced items: `+ item Name` resolves an existing def by alias, else creates `story/<slug>` with
defaults (`goods`, `common`, value 0), then calls the `item.define` hooks (`(def, { note, owner, scale })`,
`scale` the money scale of `inventory.economy`) so a module can supply its own numbers. A later rename
changes `name` and adds an alias; it never changes value, rarity or effects.
* **Gear** (always on; docs/v2/GEAR.md). An item has a slot, a rarity, a soak, a load weight and a condition; it gives no stat points. A pack item's `soak` (0–2,
  held to its slot's cap: body 2, off-hand 2, head 1, the rest 0) and `weight` (0–99 load a unit; default by slot or kind) are kept for a `pack.` def only,
  and the reader's Bag Edit can set both on any piece. A story-made item gets its slot and rarity from the line's words (`kind:`, `slot:`, `rarity:`; held to
  epic) and `equipped: <slot>` puts it on. `inventory.gear { owner }` reads what is worn; `inventory.tryGear` and `inventory.armour` are for the checks module.
* **Load limit.** The reader's capacity is Story Block's `loadLimit` setting (default 30, 1–500) plus the mounts and carts travelling with the party; only the
  reader's own things count (`items.carry`, a fallback query a carry module may answer instead). A def's `carry` adds no load room.

## 8. Module domains (phase 2, outline)

* **Story Director**: `director = { time: { minutes, calendar }, threads: { [id]: { kind, key, fields,
  status, … } }, problems: [] }`; its v1 tracker rules apply ops through capture; quest progress and turn-in
  (story-led, MODULES §C2) are told by the story. Capture kinds: `agenda`, `event`, `hook`, `quest`, `clock`, `beat`, `secret`, `time`.
* **NSD**: registers queries `npc.present`, `npc.dossier`, a Cast widget and its settings; keeps its own
  storage and history rules.

## 9. Packs, activities, layouts (phase 3, outline)

* **Pack** = `pack.json` `{ id, version, requires: { storyBlock: '^2', capabilities: ['inventory', …] },
  content: { items, creatures, shops, recipes, events, quests }, start: {…}, layouts: [...], theme: {…} }`,
  imported in Story Block or read from a card's lorebook entry tagged `[storysuite:pack]`. Data only.
* **Events**: `{ id, when: <condition>, cue: 'text', once: true, then: [ops via commands] }` with a small
  condition language over queries (`party.level >= 30 && quest('Granary Rats').step == 'done'`).
* **Activities**: trusted modules (installed extensions) using `sdk.command`; fishing is the reference.
* **Layouts**: declarative widget trees bound to queries, rendered by Story Block's tab renderer.

## 10. Testing

* `node --test` in every repo; no network; no real SillyTavern in unit tests.
* Story Block ships `testkit/` (a fake SillyTavern context: chat array with swipes and extras, `saveChat`,
  `setExtensionPrompt`, event source, interceptor) plus the real runtime. Modules in the suite import it live (the vendoring script was removed in the single repo). `stPurify` (testkit) stands
  in for SillyTavern's DOMPurify as compileTemplate calls it (`{ sanitize: stPurify }`): it drops controls'
  `type`, as the real one does, so a screen test shows what SillyTavern draws.
* Required tests per module: commands (success, each rejection, nothing saved on rejection), capture of
  each kind, validators, replay (state at N equals state rebuilt from scratch), swipe and delete rollback,
  re-narration not repeating, claims, static prompt byte-identical across replies.
* Live checks in a private SillyTavern instance per agent (see the agent brief), with screenshots for UI.

## 11. Phases and agents

| Phase | Work (agent → files) | Depends on |
|---|---|---|
| 1a | **SB-state**: State, carriers, checkpoints, replay, head cache, save batching, swipe/delete rebuild (`src/v2/store.js`, `src/v2/persist.js`) | spec |
| 1a | **SB-commands**: command bus, drafts and diff to ops, validators, claims, receipts, sfc32 rng, preview/commit (`src/v2/commands.js`, `src/v2/ops.js`, `src/v2/rng.js`, `src/v2/check.js`) | spec |
| 1a | **SB-turn**: module registry, change-line parser and dispatch, turn pipeline, prompt assembly, settings overlay host, tab host, testkit (`src/v2/registry.js`, `src/v2/capture.js`, `src/v2/turn.js`, `src/v2/prompt.js`, `src/v2/host-ui.js`, `testkit/`) | spec |
| 1b | **SB-domains**: `scene` and `inventory` domains, commands, capture, Inventory and Scene tabs (`src/v2/domains/`) | 1a interfaces |
| 1c | Coordinator: integrate 1a/1b on `main`, live check, `2.0.0-alpha.1` | 1a, 1b |
| 2 | **RB-party** (party, checks, wounds, growth), **RB-items** (item.use, equip, item.define, currency), **RB-combat** (encounters, battle, evidence), **RB-trade** (trade, craft); **SD-tracker** (director domain, capture, time), **SD-quests** (progress, Finish, tabs); **NSD-hosted** | 1c |
| 3 | **Packs** (format, import, lorebook), **Events** (condition engine, cues), **Layouts** (renderer), **Fishing** (reference activity), optional classifier and after-reply extractor | 2 |
| 4 | Studio (separate app) | 3 |

Agents in the same phase write disjoint files. Interfaces between them are this spec; anything missing is
asked of the coordinator, not invented.

## 12. Phase 1 internal interfaces (Story Block `src/v2/`)

The three phase-1a agents code against these signatures and test against fakes of each other. All
modules are pure ES modules with no SillyTavern import except `host.js` (coordinator) and `turn.js`.

```js
// ops.js (SB-commands)
diff(before, after, basePath = '') → Op[]          // minimal add/replace/remove, deterministic key order
apply(state, ops) → State                           // pure: returns a new state; throws on a bad path
checkOps(ops) → string[]                            // generic rules (§2.5): ints, no NaN, qty >= 0, ids

// rng.js (SB-commands)
seed() → uint32 (crypto)                            // rng(seed) → () => float in [0,1)
roll(rng, '2d6+1') → { total, dice: [..] }

// check.js (SB-commands): int, str, oneOf, id, bool, arrayOf, record — each returns '' or an error string

// store.js + persist.js (SB-state)
createStore({ chat: () => Message[], save: async (target, { keepalive }) => void, now?: () => number,
  chatId?: () => string, place?: () => any, rescue?: async (target, [{ message, index }]) => void,
  validate?: (state, domains) => string[], scratch?: (domain) => string[] }) → {
  head() → State,                      // frozen
  at(index) → State,                   // state after carrier `index` (frozen)
  headIndex() → number,                // index of the last carrier (-1 if none)
  ensureInitial(initialState) → string[], // the first carrier's checkpoint when the chat has none (notes: damaged records set up again)
  carrierSid(index) → string | null,   // the record ID of carrier `index` (ctx.carrier.sid)
  append({ ops, receipt }) → void,     // onto the head carrier; bumps nothing (ops already carry meta.rev)
  replaceStory(index, { ops, receipts, rerun?, settled? }) → void   // Re-read: swap a carrier's cause:'story' receipts;
                                       // settled: [{ ops, receipt }] the afterCapture steps run again, in place of the old ones
  setNarrated(index, ids) → void,
  untold() → Receipt[],                // §4.1 step 2
  rebuild() → void,                    // after chat change, delete, swipe
  scheduleSave(ms = 400) → void, saveSoon() → Promise<boolean>, flush() → Promise<void>, dirty() → boolean,
  saveIdle() → boolean,                // the turn's save (§3.3); false where it saves at once instead
  work() → { replays, recordsRead, lineScans },   // replay work done so far (tests count it)
  failing() → boolean, truncate(index, beforeRev, { dryRun?, chat? }) → { dropped, rev },
                                       // truncate replays the kept blocks by the replay rules (§2.2)
}

// registry.js (SB-turn)
createRegistry() → {
  register(def) → void,                // validates the module definition (§6); throws on a clash
  modules() → def[],                   // sorted by id
  domainOwner(domain), commandOwner(type), captureOwner(kind) → moduleId | null,
  command(type) → handler, capture(kind) → { moduleId, apply }, validator(domain) → fn,
  initialState() → State,              // meta + every domain's initial()
  hooks(name) → fn[],                  // in module-id order
  tabs() → [...], settingsDefs() → [...], contexts() → [...],
}

// commands.js (SB-commands)
createCommandBus({ store, registry, settings: id => object }) → {
  command(type, payload, { cause = 'ui', background = false } = {}) → { ok, receipt } | { ok: false, code, message },   // background: a module's own step; saved with the late window (§3.3)
  preview(type, payload) → { ok, receipt, token }, commit(token) → same as command,
  run(type, payload, { cause, seed }) → { ok, ops, receipt }   // no append; used by capture
}

// capture.js (SB-turn)
parseChanges(text) → { lines: [{ op, kind, name, text, labels: {}, raw, index }], problems: string[] }
extractBlock(mes, tag = 'Changes') → string | null ; stripBlock(mes) → string   // for display/hide

// prompt.js (SB-turn)
assemble({ registry, view, untold, settings }) → { staticText, tailText, parts: [{ module, label, text }] }

// sdk.js (SB-turn): builds the public sdk (§3, §6) from store + bus + registry; turn.js wires SillyTavern
```

Error codes: `UNKNOWN_COMMAND`, `NOT_OWNER`, `INVALID` (validator), `NOT_ENOUGH`, `NOT_FOUND`, `CLAIMED`,
`STALE`, `FEATURE_OFF` (the command's feature is off, §6), `FAILED` (handler threw). Messages are plain sentences for the reader.

## 13. UI: screens, templates, widgets, mounts

Every screen, the modules' own included, is data: a **screen definition** rendered by Story Block. Cards and
packs can restyle or replace any screen; code enters only through **widgets** from installed modules.

### 13.1 Screen definition
```js
Screen = {
  id: 'example-module/party', title: 'Party', icon: 'fa-users',
  mounts: ['tab', 'screen', 'card', 'hud', 'dialog'],      // where it may appear (§13.4)
  template: '<div class="sheet">…</div>',                  // HTML template (§13.2)  — or —
  layout: { root: Node },                                  // JSON tree (Studio's format, src/v2/layout/)
  css: '.sheet { … }',                                     // scoped (§13.3)
  theme: { '--ss-accent': '#7c5cff', … },                  // CSS custom properties
  data: { you: { query: 'scene.you' }, gear: { query: 'inventory.gear', args: { owner: 'party' } } },
  steps: [ { id, title, template } ],                      // dialog wizards only (§13.6)
  width: 'wide',                                           // optional; a dialog on a wide screen opens at 960px instead of 640px
}
```
Modules register default screens with `registerModule({ screens: [...] })`; packs and cards add or override
screens by `id`.

### 13.2 Templates
An HTML subset, sanitised with SillyTavern's DOMPurify (`SillyTavern.libs.DOMPurify`; a strict allow-list
fallback in tests): layout, text, list, table, form, image and inline SVG elements; no `script`, `iframe`,
`object`, `embed`, `link`, `meta`, `base`, `form action`, no `on*` attributes, no `javascript:`/`vbscript:`
URLs; images only `data:` or `https:`. Bindings are attributes and `{{ }}` interpolation:

| Syntax | Meaning |
|---|---|
| `{{ path }}` | text (escaped) in text nodes and in allowed attributes |
| `data-bind="path"` | the element's text |
| `data-bind-attr="src: path; title: path"` | attributes |
| `data-bind-var="--pct: ratio(hp.cur, hp.max)"` | CSS custom properties (styling from data goes through variables) |
| `data-each="path as name"` | repeat the element per item |
| `data-if="expr"` / `data-class="hurt: expr"` | show/hide; toggle classes |
| `data-command="item.use" data-payload='{"stack":"{{ s.id }}"}'` | a button runs a command |
| `data-draft="name"` on inputs, `data-submit="party.create"` | forms fill a draft; submit sends it as one command |
| `<ss-widget name="map" data-props='{"bind":"q.places"}'></ss-widget>` | a registered widget |

Paths: `state.<domain>.…` (the state at the mount's carrier, read-only), `q.<alias>` (the screen's `data`
queries), loop names, `draft.…`, `settings.…`. Expressions use the events condition language
(src/v2/events) plus helpers `ratio(a,b)`, `pct(a,b)`, `changed(path)` (true when this carrier's ops touched
the path — the "only what changed" toggle), `len(x)`, `fmt.money(n)`, `fmt.time(m)`.

### 13.3 CSS and themes
A screen's `css` is scoped by prefixing every selector with `[data-ss-screen="<id>"]`; `@import` and
`position: fixed` are dropped; `url()` only `data:`/`https:`; `@font-face` allowed with those URLs; 64 KB
limit. `theme` sets custom properties on the screen root. Story Block's default theme is Story Suite's look
(view/theme.js): design tokens (`--ss-glass`, `--ss-text`, `--ss-accent`, `--ss-radius-*`, …) on every Story
Suite root (always the dark glass) and the reader's Font and Text size; the building blocks (`.ss-glass`, `.ss-label`, `.ss-pill`, `.ss-bar`, `.ss-tile`,
`.ss-status`) are classes any template may use (docs/dev/ui-and-screens.md "The look").

### 13.4 Mounts
| Mount | Where | State shown |
|---|---|---|
| `tab` | Story Block's tab bar | head |
| `screen` | a full-screen game view with its own navigation between screens | head |
| `card` | inline under each reply (collapsed by default; per-screen opt-in by the reader) | **that reply's** state |
| `hud` | a thin strip above the message box | head |
| `dialog` | a modal; wizards | head + draft |

The `tab` and `screen` mounts share one navigation order: Home first, then the suite's own screens in their
default order (Party, Inventory, Quests, World, Map, Fight, Crafting, Trade, Scene, Chronicle, Director, and
NPC State Delta's Dossiers, id `npc-state-delta/cast`, last; MODULES §F119), other screens by their `order` (a number, lower first). Scene starts hidden while the screen that shows the same and more is registered (MODULES §F119).
A screen or a tab may say `bar: true` (true or false; an older host ignores it): in the bar by default, until the reader moves it under More. The reader's own order and hidden tabs (Settings → Tabs & Packs → Tabs,
`extension_settings.storySuite.tabs = { order, hidden, shown }`; `shown`: default-hidden ones shown again) apply to both; a
module tab goes by `<module>/<tab id>` there. Form controls inside any mount take SillyTavern's theme colours
(`controls.css`); a screen's own CSS for its fields still wins.

### 13.5 Widgets
`registerModule({ widgets: { name: { props, render(el, props, api) } } })`; `api` has `query`, `command`,
`preview`, `commit`, `on`. Story Block ships: `meter`, `radar`, `map` (nodes, routes, layers, zoom/pan,
minimap, legend), `skill-tree`, `portrait`, `badge` (icon + counter), `timeline`, `stepper` (number input
under a budget), and the look's building blocks `tile`, `bar`, `status` (icon + time left), `pill`, and the blocks built from them: `hero`, `tiers`, `listcard`, `tabs`, `navbar`, `dialog`. Modules add their own (`battle-board`, `fishing`). The page adds two host widgets that
need the store and the chat, `story-block.inspector` (the Inspector screen, MODULES §F92) and
`story-block.savepoints` (on Home, §F93); outside the page (a test, a preview) they are not there.

### 13.6 Wizards and forms
Inputs fill a draft held by the dialog, never the state. Steps share the draft; the last step submits one
command, and code enforces every rule (points budget, picks allowed). A random button calls `preview` and
shows that result; accepting calls `commit(token)`, so the roll shown is the roll kept.

### 13.7 Precedence
Per screen id: the reader's choice (settings), then the card's, then a pack's, then the module default. The
reader can always reset a screen to its default. A screen that fails validation falls back to the next one
and the reason is shown in the overlay.
