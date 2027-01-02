// Rule lines: the table of rule names and the test each one applies to a parsed change line.

const DEATH = /(?<![\p{L}\p{N}])(?:died|dies|dead|death|killed|slain|murdered|perished)(?![\p{L}\p{N}])/iu;

/** Rule name -> does this parsed change line fall under it? */
export const RULE_LINES = Object.freeze({
    // `~ time 4:45 pm` is the clock now, today, and a clock that would go back is refused with a Problem (Story Director tracker/time-parts/clock-face.js); `! time tomorrow evening` / `! time next morning` skip to the next day. A reply with no mark keeps reading time lines as before (a bare earlier clock face is the next day).
    clockFace: line => line?.kind === 'time',
    // `~ place Bluewatch Village` with no kind or region: a move takes them from the map or a pack when it knows the place (domains/scene/place-known.js); the grammar asks for them only for an unknown place. A reply with no mark keeps today's rule (the kind from a pack only, the region from the old place).
    placeFromMap: line => line?.kind === 'place',
    // `- key Name | died`: a death counts for anyone, not only a pinned key person (the Key people module is gone; people/away now reads its `- key` lines and drops them quietly, so the mark may still be set but nothing reads it; it stays for the recorded rule tables). Same words as its death test.
    diedAny: line => line?.kind === 'key' && line.op === '-' && [line.text, ...Object.keys(line.labels ?? {}), ...Object.values(line.labels ?? {})].some(part => DEATH.test(String(part ?? ''))),
    // `+/~/- world Event | factions: A, B`: Story Director names unknown factions from an event's tags (feat/faction-from-events). Any world line counts, so an old reply with one never gains the new creation on Re-read.
    factionTags: line => line?.kind === 'world',
    // A Re-read pays a story XP line at the rate its first run recorded (`xpRate` in its receipt's result), not today's setting (data-modules/part/act.js). Any block line counts.
    xpKept: line => line?.kind === 'dm',
    // The coin line of a one-coin currency worth 1 says what a currency without coins says, "no other coins exist" (domains/money.js moneyLine). Static text: it follows the chat's first reply (persist chatMarked).
    oneCoin: line => line?.kind === 'coin',
    // A preset's ^ before every word of a change line is dropped when the block is read (capture/lines.js stripCaretWords). It changes how a
    // line is read, not what a parsed line is, so no parsed line falls under it: only a reply's first live capture is marked.
    caretWords: () => false,
    // Foes the narrator has not touched for a few replies no longer start a fight from a typed attack (lean-rpg/precall.js currentFoes). Static per chat: only a reply's first live capture is marked, so an old chat keeps its foes as they were.
    foesFresh: () => false,
    // `! dm foes - cleared` (no kind) clears the one group that stands (data-modules/part/act.js foesClearLine). Static per chat: only a reply's first live capture is marked, so an older reply keeps the line unused on Re-read.
    foesClear: () => false,
    // `~ time` with a month name the calendar does not have ("Redfall 1") is refused with a Problem and the clock stays (Story Director tracker/time.js timeAfter). Static per chat: only a reply's first live capture is marked, so an older reply keeps reading such a line as it did.
    clockMonth: () => false,
    // `~ you rank:` that contradicts the pack's rank data module (Ersveil guild-membership: registered, letter) is left out with a Problem (domains/scene/you.js changeYou). Static per chat: only a reply's first live capture is marked, so an older reply keeps its rank line on Re-read.
    youRank: () => false,
    // With gear on, `~ you wearing:` from the story is left out with a Problem (what is worn is the equipped gear), `outfit:` (lasting) and `look:` (passing, cleared on a move) are kept, each at most 60 characters (120 under `lookRoom`; domains/scene/you-look.js). Any you line counts.
    youLook: line => line?.kind === 'you',
    // Practice lines can explicitly name a skill and must not credit an arbitrary slot when their reason names several skills.
    skillPractice: line => line?.kind === 'dm' && line.op === '+' && (!line.labels?.kind || /^practice-(?:[1-9]|1[01])$/u.test(String(line.labels.kind))),
    // Only new replies change how the safety net's place lines affect presence or reject conflicting places.
    assistPlace: () => false,
    // A safety-net `+/~ faction` line never sets the stance of a faction the Chronicle already keeps (Story Director chronicle/capture/faction.js, read from `ctx.carrier.assist`). Only new replies; an older reply keeps what its Re-read did.
    assistFaction: () => false,
    // A faction first made during this assist answer may take its stated stance; older replies retain the earlier guard.
    assistFactionFresh: () => false,
    // Judge the safety net's arrivals against the end of a reply only when it carries this mark.
    assistPresent: () => false,
    // (No longer read: a story `+ item` line's stat words were dropped with the gear stat points, bag drop 3. The mark stays for the recorded rule tables.)
    gearOrder: () => false,
    // (No longer read: quick weapons raising AGI went with the gear stat points, bag drop 3. The mark stays for the recorded rule tables.)
    gearFinesse: () => false,
    // A new item stack's id comes from the receipt's id stream, not the roll stream (domains/inventory/stacks.js newStackId), so a Re-read that adds an earlier `+ item` line keeps the ids of later ones. Static per chat: only a reply's first live capture is marked; an older reply keeps its ids.
    itemIds: () => false,
    // A story `- item X | used: yes` for a consumable restores a pool on the sheet (lean-rpg/board/overrides.js rpg.useItem, asked from domains/inventory/story.js). Static per chat: only a reply's first live capture is marked; an older reply keeps the plain take-away.
    consumableRecovery: () => false,
    // A new `~ place` the story names while the party is in a settlement, with no travel, is filed inside it ("Town / Spot") and is no settlement itself (domains/scene/place-inside.js). Static per chat: only a reply's first live capture is marked; an older reply keeps the place as written.
    placeInside: () => false,
    // (No longer read: the carry limit counts the reader's own load only, bag drop 3, so no member's room or a leaver's matters. The mark stays for the recorded rule tables.)
    carryRoster: line => line?.kind === 'item' && line.op !== '-',
    // `~ rest` is refused only while a fight is still on (foes this reply touched, or touched within 60 story minutes; with no clock, this reply or the one before), not for any foes
    // left standing (Text RPG module-parts/kinds/rest.js); a `? try` `against:` a named group is such a touch. A reply with no mark is refused while any group stands, with no receipt.
    restCurrent: line => line?.kind === 'rest',
    // A later `+ xp` in a reply that names another standing group counts that group's foes down and pays nothing (Text RPG module-parts/kinds/xp.js).
    // A reply with no mark refuses every `+ xp` after the first.
    xpCountsDown: line => line?.kind === 'xp',
    // An `+ xp` with no `group:` counts down the groups the reply's `? try ... against:` lines named first, then older groups, then those it declared (Text RPG module-parts/aimed.js); only a marked reply
    // records them (a try's `aimed`, a new group's `born`). A reply with no mark counts lowest threat first. Any foes, try or xp line counts, so an old reply with one never gains it on Continue or Re-read.
    xpAimedFirst: line => ['foes', 'try', 'xp'].includes(line?.kind),
    // A Text RPG `? try` whose `hit:` wounds also wears one piece the roller has on (Text RPG module-parts/hit-wear.js). A reply with no mark wears nothing by code.
    // Any try line counts, so an old reply with one never gains it on Continue or Re-read.
    hitWear: line => line?.kind === 'try',
    // A Text RPG `+ companion` line takes the level an NPC State dossier, else a world pack's cast entry, gives the person, over the narrator's `level:` (Text RPG
    // module-parts/known-level.js). A reply with no mark joins at the narrator's level. Any companion line counts, so an old reply with one never gains it on Continue or Re-read.
    companionKnownLevel: line => line?.kind === 'companion',
    // `~ reveal Name | opened: <id>` may open a person's next pack secret not yet told though its gate is closed, and `<id>` may be the pack's own id
    // (NPC State meters/npc-lines-parts/secret.js). A reply with no mark opens a gated secret only while its gate is open, by its sec_ id.
    revealNext: line => line?.kind === 'reveal',
    // `~ npc Name | toward:` writes who the reader is to them (the dossier's "Who you are to them"). A reply with no mark keeps the label unused, as an unknown one.
    npcToward: line => line?.kind === 'npc' && Object.keys(line.labels ?? {}).some(label => label.trim().toLowerCase() === 'toward'),
    // `+ item` and `~ item … qty` are held to a carry limit that counts a mount whose `where` names the reader's character or a party member ("Rav, Torka") as with the party
    // (inventory/gear/carry-parts/mount-travel.js; for a story line the names are those held in state, never the live persona name). A reply with no mark reads mounts without those names (`items.carry { riders: false }`). Same item lines as `carryRoster`.
    // Also `+ mount`: the party keeps up to 12 mount rows (scene/mounts-parts/apply.js). A reply with no mark still refuses a seventh.
    mountRiders: line => (line?.kind === 'item' && line.op !== '-') || (line?.kind === 'mount' && line.op === '+'),
    // `+ item … | kind: supply` makes a new item of the inventory kind `supply`, with Gear on or off (inventory stacks-parts/def-build.js). A reply with no mark builds the item as it did.
    supplyKind: line => line?.kind === 'item' && line.op === '+',
    // A narrator condition (`world … | conditions:`) may name a place by its pack file id (daily/geo.js, conditions/known-refs.js). Static per
    // chat: only a reply's first live capture is marked; a Re-read of an older reply still refuses such a ref. The day step takes no mark:
    // it, like the marked line, reads file ids only for a world pack that opted in (`"placeIds": true`).
    packPlaceIds: () => false,
    // A Text RPG `+ foes` rates its group by the finer level bands (Text RPG rules/foe-ladder.js). A reply with no mark rates by the wider ones. Any foes line counts, so an old
    // reply with one never gains it on Continue or Re-read.
    foeBandsFine: line => line?.kind === 'foes',
    // `+ downtime Party — what they did | days: N | prey: <kind>` pays a little XP for a time skip (Text RPG module-parts/kinds/downtime.js). A reply with no mark leaves the line unused.
    downtimeXp: line => line?.kind === 'downtime',
    // A Text RPG `+ companion` line's first join gives the person the signature gear of their world pack cast entry (Text RPG module-parts/signature-gear.js). A reply
    // with no mark joins with nothing given. Any companion line counts, so an old reply with one never gains it on Continue or Re-read.
    companionGear: line => line?.kind === 'companion',
    // A Text RPG `? try` by a companion adds +2 for a word shared with a strength or an NPC State ability, and +1 for every 10 levels (Text RPG module-parts/bonus.js).
    // A reply with no mark adds +2 only when the whole target is in a strength. Any try line counts, so an old reply with one never gains it on Continue or Re-read.
    companionMatch: line => line?.kind === 'try',
    // A story write anchors a birth year on the reply's own date: a `~ npc` age or birthday (which may then replace a made-up birthday), and a pack
    // person's dossier, aged from the world's start (NPC State domain/age-anchor.js, meters/npc-lines-parts/cast-first.js). Static per chat: only a
    // reply's first live capture is marked, so an older reply stores on Re-read what it stored before.
    ageAnchor: () => false,
    // A chat whose story clock is before the world's start date holds the world's start state (`start.world`) until the clock first reaches that date (world/daily/start-world.js),
    // and a pack cast person with a birth year is held back until born (cast/entries-parts/born.js). Static per chat, read with `view.rule` (persist chatMarked): an old chat keeps
    // its start state from the first day and meets everyone.
    prologueStart: () => false,
    // `~ you body:` keeps a lasting body description and `~ you age:` the birth date it gives on the dated story clock (domains/scene/you-parts); an older reply leaves both
    // labels unused on Re-read. Any you line counts. The two grammar lines follow the chat's first reply (persist chatMarked).
    youBody: line => line?.kind === 'you',
    // A Text RPG `+ foes` and `+ downtime` rate a kind by three level steps, at 15, 30 and 60 (Text RPG rules/foe-ladder.js); it wins over `foeBandsFine`. A reply with no mark keeps the bands
    // it had: for foes the finer ones with `foeBandsFine` and the wider ones without, for downtime the finer ones. Any foes or downtime line counts, so an old reply with one never gains it on Continue or Re-read.
    foeSteps: line => line?.kind === 'foes' || line?.kind === 'downtime',
    // A greeting's start line (`~ start …`, core/start-line.js) sets the chat's first clock and place (turn/chat-start.js). Static per chat, read with `view.rule` (persist chatMarked):
    // a chat whose first reply lacks the mark never reads a line.
    greetingStart: () => false,
    // People a record names as twins of each other share one birthday, day, month and year (NPC State twins/share.js): in the reply's own step after its
    // lines, and on what NPC State writes for the reply. Static per chat: only a reply's first live capture is marked, so an older reply stores what it did.
    twinBirthdays: () => false,
    // `+ npc … | knows: A, B, C` gives the new person those abilities, "known when met" (NPC State meters/npc-lines-parts/knows.js). A reply with no mark reads the part
    // as before, as words of the look. Any `+ npc` line counts, so an old reply with one never gains it on Continue or Re-read.
    stubKnows: line => line?.kind === 'npc' && line.op === '+',
    // `~ npc Old name | name: New name` renames a person; the old name stays as another name (NPC State meters/npc-lines-parts/rename.js). A reply with no mark keeps the label unused, as an unknown one.
    npcRename: line => line?.kind === 'npc' && Object.keys(line.labels ?? {}).some(label => label.trim().toLowerCase() === 'name'),
    // `~ npc Ys | look: … | looks: ~14` sets the person's apparent age anew (NPC State meters/npc-lines-parts/look.js). A reply with no mark keeps the label unused, as an unknown one.
    // `~ npc Ys | look: …` replaces the physical features and the clothes both (NPC State meters/npc-lines-parts/live-fields.js); a reply with no mark
    // adds the look's body words to the stored features, as before.
    lookWhole: line => line?.kind === 'npc' && Object.keys(line.labels ?? {}).some(label => label.trim().toLowerCase() === 'look'),
    // the same look line is cut before its wearing words ("tucked inside a kirtle", "dressed in", "wearing") so the clothes stay out of the body
    lookWear: line => line?.kind === 'npc' && Object.keys(line.labels ?? {}).some(label => label.trim().toLowerCase() === 'look'),
    // `~ npc Ys | look: …` for a person in a named form ("Human") is that form's look now (NPC State meters/npc-lines-parts/live-fields.js); a reply with no
    // mark leaves the form's look as it was.
    lookForm: line => line?.kind === 'npc' && Object.keys(line.labels ?? {}).some(label => label.trim().toLowerCase() === 'look'),
    // `~ npc Ys | look: …` for a person in no form or a form on their own body (a tail) sets their Look and Wears from the line, and only a different
    // body's form (a dragon) takes it as that form's look (NPC State meters/npc-lines-parts/look-base.js); a reply with no mark reads it as before.
    lookBase: line => line?.kind === 'npc' && Object.keys(line.labels ?? {}).some(label => label.trim().toLowerCase() === 'look'),
    // (owner, 7 Dec) under lookBase, a look line naming no body trait the split knows and nothing worn (a creature: "Waist-high violet thunderbird with a six-foot
    // wingspan") is their Look, not their Wears with the Look blanked (NPC State meters/npc-lines-parts/look-base.js); a reply with no mark reads it as before.
    lookBodyless: line => line?.kind === 'npc' && Object.keys(line.labels ?? {}).some(label => label.trim().toLowerCase() === 'look'),
    npcLooks: line => line?.kind === 'npc' && Object.keys(line.labels ?? {}).some(label => label.trim().toLowerCase() === 'looks'),
    // `! time +453d 6:15 am` (a stretch, then a bare clock time or part of the day) is read as `! time +453d` then `~ time 6:15 am` (Story Director tracker/time-parts/stretch-clock.js).
    // A reply with no mark reads the whole as a clock time, as before. Any time line counts, as for `clockFace`, so an old reply with one never gains it on Continue or Re-read.
    timeJoin: line => line?.kind === 'time',
    // A slightly wrong item line is understood: a count written in the name or on its own becomes the quantity, and a label with no | before it is
    // refused (modules/inventory/lenient-item.js). A reply with no mark keeps the name as written. Any item line counts, so an old reply with one never gains it on Re-read.
    itemLenient: line => line?.kind === 'item',
    // Bag v4 (inventory story-parts/item.js, item-place.js, item-carrier.js): `+ item X | mount` makes a mount, `| on: <carrier>` loads onto one,
    // `+ item X | from: <place>` is refused out of reach, `- item` takes only what is in reach, things put down become the reader's, and the carry
    // limit counts the reader's carriers. A reply with no mark reads its item lines as before (the limit the load setting plus the travelling
    // mounts). Any item line counts, so an old reply with one never gains it on Continue or Re-read.
    bagCarriers: line => line?.kind === 'item',
    // `+ item X | to: <person>` (owner, 3 Dec): something bought or found for a person goes to them as a keepsake (their Equipment). A reply with no mark
    // keeps the gain as the reader's, as before. Any item line counts, so an old reply with one never gains it on Continue or Re-read.
    giftOnGain: line => line?.kind === 'item',
    // (owner, 3 Dec) a `- item` or `~ item` line with nothing carried reaches what is left where the scene is now, and `+ item X | left at: <place>`
    // gains it there (inventory story-parts/item.js, item-place.js). A reply with no mark reads only what is carried, as before.
    itemsHere: line => line?.kind === 'item',
    // (owner, 3 Dec) `~ item X | repair: mend` mends a thing left where the scene is; `- item X | left at: <place>` for a thing already there keeps it;
    // a gain named as a cart or mount (handcart, mule) is one without "| mount"; `~ item X | mount` makes one (inventory story-parts/item-here.js).
    itemsHere2: line => line?.kind === 'item',
    // (owner, 3 Dec) in a reply that moves the scene, `+ item X | from: <place>` takes from where the reply began, and a cart or mount you own there
    // named again (`+ item Handcart | mount`) is that one, not a second (inventory reach.js, story-parts/item-here.js).
    itemsHere3: line => line?.kind === 'item',
    // (owner, 3 Dec) after a reply's lines, each straining skill its words name in backticks grows by a practice of gain 1 unless a check or a
    // practice line already grew it (skills/named-practice.js). Static: only a reply's first live capture is marked, so an older reply reads as it did.
    namedPractice: () => false,
    // (owner, 3 Dec) a pack person's dossier made in a reply's step takes each pack form's body (same or own) and the current look version, so a pack
    // form is never padded with the look (NPC State dossier/cast-dossier-parts/apply-entry.js). Static: only a reply's first live capture is marked, so
    // an older reply makes the dossier as it did.
    packForms: () => false,
    // (owner, 3 Dec) the player's own name where a people line names a person is read as "you" when no person has that name or alias: a tie `with:` the
    // player fills that person's "Who you are to them", a lie `to:` the player is `to: You`, and a line about the player says so (NPC State
    // meters/npc-lines-parts/you-name.js); a wounds line takes the player's first name too (skills/condition-route.js). Static: an older reply reads as it did.
    youName: () => false,
    // (owner, 3 Dec) a `- item` or `~ item` line whose name is no item's takes the one item in its reach whose name holds every word of it, or whose
    // every word it holds ("Bedroll" for "Waxed-Canvas Bedroll"); several or none are refused as before, and `+ item` never (inventory
    // story-parts/item-near.js). Static: an older reply reads its item lines as it did.
    itemNear: () => false,
    // (owner, 4 Dec) a line whose kind word is glued to the next word, "! beatDawn Gate Tally — …" or "? choiceLash …", is read as "! beat Dawn Gate
    // Tally — …" when the lower-case start is a kind and the rest starts upper-case (capture/lines-parts/glued-kind.js, read at capture and for
    // the Choices card). Static: an older reply keeps such a line unused on Re-read.
    kindGlued: () => false,
    // (owner, 4 Dec) a fired beat's or a closed offer's line is cut to the 200 characters the quest log keeps (Story Director
    // tracker/capture-parts/thread-line.js), so a long `! beat` line is used; a reply with no mark is refused as before ("chronicle.questLog
    // entries must be …"). Static: an older reply reads as it did.
    beatLogCut: () => false,
    // (owner, 4 Dec) a `? check … | who:` names the reader by NPC State's player-name rule (people/you-name-rule.js, as Wounds and Strain): the name Edit
    // stored, else the one pinned on the reply, never the live persona name, and a person who holds the name's words wins (checks/capture.js).
    // Static: an older reply reads `who:` as it did (the stored or live persona name).
    checkYou: () => false,
    // (owner, 4 Dec) a check's rank bonus defaults are Novice +2 … Legend +8 (checks/numbers.js); a check of a reply with no mark reads Novice 0 …
    // Legend 6 where the reader set no value of their own (checks/roll-command.js). Static: an older reply's Re-read rolls what it first rolled.
    rankFromTwo: () => false,
    // (owner, 4 Dec) `~ npc Name | form: Form name | look: …` stores that form and puts the person in it, `| form: Form name` switches to a stored one,
    // `| form: own` takes them back to their own body (NPC State meters/npc-lines-parts/form.js). Static: an older reply keeps the label unused, as an unknown one.
    npcForm: () => false,
    // (owner, 5 Dec) the skills pass: Strain follows a check's difficulty, not the skill's cost tag; `~ practice` and `~ train` take `| who:` for a
    // person travelling with the reader; `learns:` takes a rank in brackets; a great success and a success above the default difficulty pay a hard
    // success; and the check numbers' new defaults apply (checks/numbers.js). A pre-roll carries it in its stored payload. Static: an older reply
    // reads, rolls and practises as it did.
    skillsPass: () => false,
    // (owner, 5 Dec) a `~ npc Name | look:` line that is a different body's form look leaves Wears as it was (NPC State
    // meters/npc-lines-parts/live-fields.js). Static: an older reply writes the line to both, as before.
    formKeepsWear: () => false,
    // (owner, 5 Dec) `~ npc Name | condition: <a few words>` keeps how a person is ("nosebleed, tired"), shown as condition tags; "clear" removes it
    // (NPC State meters/npc-lines-parts/live-fields.js). Static: an older reply keeps the label unused, as an unknown one.
    npcCondition: () => false,
    // (owner, 5 Dec) a check under skillsPass at the default difficulty is named "normal" on its roll row (checks/roll-command.js), so its Rolls read
    // "normal (14)". A pre-roll carries it in its stored payload. Static: an older reply's Re-read stores the row it stored, with no word.
    normalWord: () => false,
    // (owner, 5 Dec) the pre-roll lists up to 5 tries of the reader's message in order, companions' included, each rolled and numbered under
    // [Happened] (assist/classifier-parts/precheck-chain.js), and the reply may write `- check <number> — not reached` for a roll the story never
    // gets to (checks/unreached.js). A pre-roll carries it in its stored payload. Static: an older reply refuses nothing it kept before.
    rollChain: () => false,
    // (owner, 6 Dec) a story mount or cart holds things (`+ item X | on: <mount>` loads it, a stabled mount's load stays at its place); `in:` and `on:`
    // find a container or carrier by a near name; `~ item` finds a stack stored at a place; ammunition (arrows, bolts) is one stackable row of goods;
    // `kind: bag` makes a bag; a gift `to:` a companion travelling with the reader goes in their bag or loose as theirs (weapons and armour stay keepsakes), a bag given is theirs (inventory story-parts/item-load.js, item-box-near.js,
    // item-stored.js, ammunition.js, item-gift.js). Static: an older reply reads its item lines as it did.
    cartLoad: () => false,
    // (owner, 7 Dec) a `+ milestone` or a note line (`~ lie|know|taste|tie`) follows the reply's `+ npc`/`~ npc` lines written before it, wherever they were moved
    // (behind its present lines), so a person that reply makes takes it; never a line written after it (people meters/npc-meters-parts/part.js, notes/npc-notes-kinds-parts/grammar.js; core/turn/capture-each.js). Static: an older reply runs its lines in the order it did.
    npcFirst: () => false,
    // (owner, 12 Dec) `~ npc Name | form: …` into a different body puts a blank Look's body words there first, and `form: own` does not leave that form's
    // look as Wears (NPC State meters/npc-lines-parts/form-keep.js); a `look:` line keeps the body it does not restate (a clothes-only line swaps the outfit), unless
    // it says they grew (NPC State appearance/keep-body.js). Static: an older reply writes the line as the whole look, as before.
    keepsBody: () => false,
    // (owner, 12 Dec) an item in several lots: `~ item` changes the lots that lie together as one, `- item` and `~ item` take the lots the line names (`from:`,
    // `in:`, `on:`) first, then yours, then loose; `- item … | from: <place>` takes what is stored there; a mount's load is in reach where the mount stands;
    // a thing a companion keeps can be lost (inventory story-parts/item-lots.js, item-keepsake-loss.js). Static: an older reply is refused as it was.
    itemLots: () => false,
    // (owner, 12 Dec) help and shared danger repeated to one person never backfire, and a repeat still gives at least 1 trust or affection where the line
    // raised it (NPC State meters/npc-meters-gate-parts/approach.js). Static: an older reply is gated as it was.
    helpSteady: () => false,
    // (owner, 12 Dec) no repeated approach backfires: from the repeat that used to, praise, a gift, flirting or a threat raises no trust or affection, and
    // a tension the line raises is never cut (NPC State meters/npc-meters-gate-parts/approach.js). Static: an older reply is gated as it was.
    noBackfire: () => false,
    // (owner, 12 Dec) a check of the reader's for an ordinary skill they do not have (stealth, perception) adds it at Novice after the reply's lines and its
    // practice counts (checks/skill-use.js, skills/rolled-step.js). A pre-roll carries it in its stored payload. Static: an older reply's roll teaches nothing, as before.
    rollTeaches: () => false,
    // (owner, 12 Dec) a `~ npc Name | died | how: …` line that names the reader and one of their skills ("Rav severed his soul with Mori") practises that
    // skill once, as a practice of gain 1, unless the reply grew it already (NPC State npc-lines-parts/death.js, skills/kill-practice.js). Static: an older reply's death practises nothing.
    killPractice: () => false,
    // (owner, 13 Dec) a pre-roll not reached gives back the skill's one growth of the reply with its points, when no other roll of the reply practised it, so a
    // practice line (or a use that counts by itself) pays (checks/unreached.js, skills/used-claim.js). Static: an older reply's line stays refused.
    unreachedFrees: () => false,
    // (owner, 13 Dec) a companion's `~ practice` or `~ train` line that names an ability by a name it had before the reader renamed or merged it grows that
    // ability (NPC State domain/ability-meant.js). Static: an older reply's line stays refused.
    abilityRenamed: () => false,
    // (owner, 13 Dec) `~ place Name | about: …` says what a new place is; the map saves it at the place's visit and shows it (scene/place.js, the atlas's
    // capture-parts/places.js). Static: an older reply's label stays unused.
    placeAbout: () => false,
    // (owner, 13 Dec) `~ npc Name | looks: early teens` (a child's or a teen's words, in `gender:` too) keeps a number under 18, never words the dossier loses
    // on save (NPC State core/core-identity-parts/age-young.js). Static: an older reply's words are kept as they were.
    youngLooks: () => false,
    // (owner, 13 Dec) in a story that starts before the world's start date, the pack's events until then are only told: they change no score, power, condition, fact or person, and on
    // that date the world is the pack's start (world/daily/told.js). Static per chat, read with `view.rule` on the first world step: an older prologue keeps what its events did.
    prologueNews: () => false,
    // (owner, 14 Dec) `~ you outfit:` and `look:` keep up to 120 characters, not 60 (scene/you-parts/commands.js). Static: an older reply's are cut at 60 as before.
    lookRoom: () => false,
    // (owner, 14 Dec) NPC State keeps meters for up to 400 people, not 80 (people/meters/npc-meters-config-parts/people-room.js). Static: an older reply is refused the 81st as it was.
    npcRoom: () => false,
    // (owner, 14 Dec) `~ skill Name | name: … | desc: …` renames or rewords a skill when the reader's message asks (skills/reword-line.js). Static: an older reply's line is read as it was.
    skillReword: () => false,
    // (owner, 14 Dec) one animal or cart is one entry: a `+ mount` or `~ mount` line takes over the item the Bag has of that name, with its load, and an item line that names
    // the story's mount is read as that mount's (scene/mounts-parts/one-mount.js, inventory/story-parts/item-mount.js). Static: an older reply keeps both.
    oneMount: () => false,
    // (owner, 15 Dec) a `- item` or `~ item` line whose name is no item's, and near none, is the one item within its reach whose name ends on the same word
    // ("Iron throwing-spikes" → "Balanced throwing-spikes"; inventory/story-parts/item-near.js). Static: an older reply's line stays refused.
    itemHead: () => false,
    // (owner, 15 Dec) a mount or cart with the party whose `where` names a companion as rider or leader ("led by Az") adds to that companion's limit, and what is
    // loaded on it is their load, not the reader's (inventory/mount-owner.js, queries-parts/own-load.js). Static: an older reply's item lines count every mount with the party as the reader's.
    mountOwners: () => false,
    // (owner, 17 Dec) `~ npc Name | role: …` gives a listed person a new role when their place in the story changes (grew up, a new job, a promotion, who they
    // are revealed; people/meters/npc-lines-parts/live-fields.js); a role the reader protected in Edit is kept. Static: an older reply's label stays unused, as an unknown one.
    npcRole: () => false,
    // (owner's chat, 18 Dec) `- item X | qty: 4 | to: Person` for someone NPC State holds who is not travelling with you: a keepsake is one item, so the line is the
    // ordinary loss with a note, not refused whole (inventory story-parts/item-keepsake.js). Static: an older reply's line is refused as it was.
    giveMany: () => false,
    // (owner, 21 Dec) `~ item X | equipped: none` takes a worn thing off, `| equipped: <word>` or a bare `| equipped` puts a held one on, yours before a companion's,
    // before `in:` looks for a loose piece (inventory story-parts/item-worn.js). Static: an older reply's `equipped` word stays unused, as it was.
    wornLine: () => false,
    // (owner, 20 Dec) one time skip pays at most 60 training points in all per person: a `~ train` line pays at most floor(60 / n), at least 1, where n is how many different
    // skills of that person the reply trains (skills/train-share.js, gain.js). Static: an older reply's lines pay each up to 60 as before.
    sharedTraining: () => false,
    // (owner, 20 Dec) one skill, one name: a `+ skill` line by a name a held skill had before the reader renamed or merged it is refused like one by its present name, and
    // `+ skill X | who: Someone` for anyone but the reader teaches the reader nothing (skills/learn-command.js, skill-line.js). Static: an older reply's line is read as it was.
    oneSkill: () => false,
    // (owner, 21 Dec) a `+ item X | from: <spot>` takes what was left at another spot of the town the scene is in ("Bluewatch / Stray Oar" from "Bluewatch / Quay"); a reply with no mark refuses it as out of reach (inventory near-spot.js, story-parts/item-place.js pickUpLine). Static: an older reply reads as it did.
    itemSibling: () => false,
    // (owner, 21 Dec) a pack secret NPC State has opened is found by the id NPC State reads, so it writes its learned anchor and fact and opens its lore
    // (world/chronicle/world-daily/learned.js, read by its hook). Static: an older reply records what it recorded before, on every Re-read.
    learnedIds: () => false,
    // (owner, 21 Dec) `+ item Bathtub | weight: 30` gives a new story item its load weight, a whole number 0..99, only when the line creates the item
    // (inventory story-parts/item-weight.js). Static: an older reply's `weight:` label stays unused and the item keeps the default.
    itemWeight: () => false,
    // (owner's chat, 21 Dec) a `~ told` or `~ clue` quote of two spoken pieces may join them across a dialogue tag of up to 200 letters, one sentence long, not 50
    // ("…," comes a thread-thin whisper against your throat, … along your neck. "…"; director/notebook/quote.js). Static: an older reply's quote is read as it was.
    longTag: () => false,
    // (owner, 20 Dec) a check's difficulty is a task level named for the rank the task takes (novice 5 … legend 23, adept when none is written; an older word
    // reads as its level), a task below the roller's rank in the skill used passes without a roll (never a contested one, nor while a fight is on), and a failure at Expert rank or above tells
    // the narrator it was no clumsy one (checks/difficulty.js, rank-pass.js, roll-command.js). A pre-roll carries it in its stored payload. Static: an older reply reads, rolls and practises as it did.
    rankTasks: () => false,
    // (owner, 22 Dec) a container of the reader's called as one of their skills holds what the skill's description and rank say ("holds 50", "20 more per rank"), as the
    // capture began, kept on the line's receipt (inventory/skill-room.js, lines-parts/carry.js), and a `~ skill` line whose new words say no number keeps the last one (skills/room.js, reword-command.js).
    // Static: an older reply's item lines count the carry the container has, and its reword keeps nothing.
    skillRoom: () => false,
    // (owner, 22 Dec) a time skip pays each person who trained a pool by the time passed (10 points a month of 30 days, at most 360, both settings), split between their skills
    // by sessions, at least 1 each from a week up and 1 in all under a week, and training alone stops at Expert (skills/train-pool.js, train-pay.js); each line's receipt keeps
    // what it was paid. Static: an older reply's lines pay by sharedTraining, or up to 60 each, and pass Expert, as they did.
    trainMonths: () => false,
    // (owner, 22 Dec) `~ place Name | at: 12 km north of Place` (in a town `300 m east of Spot`) says where a new place lies: kept beside the place (scene/place.js) and saved
    // as its point at its visit (atlas capture-parts/told-place.js); one told in km is not filed inside the town the party is in. Static: an older reply's `at:` label stays unused.
    placeAt: () => false,
    // (owner, 22 Dec) a `~ trip` on foot, riding or by wagon goes along a river or canal at its own pace, not the boat's, unless the pack says boats only or a ferry
    // (atlas bank-road.js, trip-parts/plan.js). Static: an older reply's trip keeps its dates. (A pulse step has no mark: its stored `reach: 4` says the same.)
    bankPace: () => false,
    // (owner, 23 Dec) a mount line can rename (`~ mount Grey filly | name: Sleet`, or "Grey filly (Sleet)"), describe (`desc:`, `note:`, `look:`) and age (`age: 4 years`) a mount, and a line
    // by a name the mount had before finds it, also an item line's `on:` (scene/mounts-parts/known-name.js, age.js). Static: an older reply's labels stay unused and its old names unknown.
    mountTold: () => false,
    // (owner, 23 Dec) `- item X | qty: 3 | to: Person` for someone NPC State holds who is neither with the party nor in the scene, and whom no line of the reply tells of,
    // is refused and the things stay in the Bag (inventory story-parts/item-absent.js); before it they were gone and nobody had them. Static: an older reply's are lost as they were (giveMany).
    absentGift: () => false,
    // (owner, 23 Dec) where a mount with nobody stands is a place the story knows when its `where` names one ("rested inside the west-wall grass-pen in Shorn" is
    // "Shorn / West-Wall Paddocks"; inventory/mount-spot.js), for its load, what is in reach and the carry limit; and "(named Asta, …)" in it names the mount
    // (scene/mounts-parts/named-in.js). Static: an older reply's lines read the words as they did.
    mountPlace: () => false,
    // (owner, 23 Dec) a mount line keeps the whole of its `where` (200 characters, 80 shown), so the place's name at its end still says where it stands; one kept cut before
    // inside the scene's place's name names it (inventory/mount-stand.js); and a `- item`, or a `~ item` with a count or note, whose `on:` names the mount the item lies on
    // changes that load wherever the mount is (inventory story-parts/item-told-load.js).
    // One shared word is no spot of a town, "(You riding)" says who has it, and "at the inn (named The Brass Eel)" names the inn (mount-spot.js, scene/mounts-parts/named-in.js). Static: an older reply keeps 80, reads the cut words as they are and finds no load that is away.
    mountWhole: () => false,
    // (owner, 23 Dec: "now it doesn't create base and move things?") a `- item` or `~ item` line that finds nothing in reach takes the load of the party's own mount that stands in
    // the scene's town, at any spot of it or at one the map does not know (inventory/mount-town.js, story-parts/item-town.js); and `on:` with `left at:`, `from:` or `in:` takes
    // that mount's load too (item-told-load.js). Static: an older reply's line stays refused as out of reach.
    mountTown: () => false,
    // (owner, 23 Dec, the review of `mountTown`) a mount's `where` keeps the place it was written at (`wroteAt`: scene/mounts-parts/capture.js), so a wagon left in another town, or one that
    // is stolen, impounded or ridden off (inventory/mount-words.js), is out of reach without `on:`; a `- item` that wants more than is in reach takes the rest from the town's mounts
    // (story-parts/item-town.js); `from:` a mount reads as `on:` it, and `+ item … | from:` a mount takes the thing off it (item-off-mount.js); an unloading told twice is no fault
    // (item-again.js); `~ item <a mount> | note:` is that mount's own (item-mount-note.js). Static: an older reply's lines do as they did.
    townLoad: () => false,
    // (owner, 23 Dec: "it's not moving items to base properly") an item line that puts a stack down (`left at:`), picks it up from a place (`from:`) or gives one with a name of
    // several (`to:`) and says no number moves all of it (inventory story-parts/item-whole.js). Static: an older reply's still moves one.
    itemWhole: () => false,
    // (owner, 24 Dec) a world line whose words plainly say a town of the map fell sets the pack's `fallen` there with no `conditions:` label, and one that says it was rebuilt lifts it
    // (world/chronicle/capture/world-parts/fallen.js). Static: an older reply's line sets nothing.
    placeFell: () => false,
    // (owner, 24 Dec) a look line over "eighteen-year-old young woman" keeps the body it does not restate: "-year-old" is no old age (NPC State
    // appearance/keep-body.js). Static: an older reply reads it as before.
    yearsOld: () => false,
    // (owner, 24 Dec) an item's description may be 300 characters (inventory story-parts/shared-marked.js descRoom). Static: an older reply cuts it at 120.
    descLong: () => false,
    // (owner, 25 Dec) a look line that says the age they are keeps the body, gear named for a part of the body is worn, a pose or a blush is for now (NPC State
    // appearance/keep-body.js); a mount's `desc:` may be 300 characters (scene/mounts-parts/caps-told.js). Static: an older reply reads both as before.
    bodyKept: () => false,
    mountRoom: () => false,
    // (owner, 28 Dec) a story line's relationship moment on a day whose allowance is used up still counts a fifth, kept as part-points (NPC State npc-meters-parts/run.js).
    // Static: an older reply's moves nothing.
    dayRest: () => false,
    // (owner, 28 Dec) `+ npc Veldin | role | look` for someone listed with no role or no look yet gives them what is missing (npc-lines-parts/stub.js). Static: an older reply's is refused.
    stubFills: () => false,
    // (owner, 28 Dec) the resistance of a feeling follows its milestone gates, and a bigger moment back toward 0 counts for more (core-relationship-apply.js).
    // Static: an older reply keeps the old steps.
    gateBands: () => false,
    // (owner, 28 Dec) `~ npc Name | feeling: down | energy: up | control: down | why: …` moves the mood's axes from where they are; a mood word only pulls toward it
    // (NPC State npc-lines-parts/mood-line.js). Static: an older reply's word sets all three.
    moodMoves: () => false,
    // (owner, 28 Dec) a line about someone with no record, whose name one of the party's mounts has, makes nobody and is no Problem
    // (NPC State npc-lines-parts/mount-name.js). Static: an older reply's `+ npc` still makes a person.
    mountNoNpc: () => false,
    // (owner, 29 Dec) a mount's `where:` that is the reader's own name (`where: Rav`) is with the party (scene/mounts-parts/capture.js). Static: an older reply's reads as a place.
    mountYou: () => false,
    // (owner, 29 Dec) a spot in a pack's town is in the town's region whatever the line says, and one outside under a region no pack knows in that of the town it is told from
    // (scene/place.js, atlas spot-region.js). Static: an older reply's place keeps the region it wrote.
    townRegion: () => false,
    // (owner, 29 Dec) an item line's `in: none` (or `on: none`) takes it out of its bag (inventory/story-parts/item-taken-out.js). Static: an older reply's looks for a bag called none.
    inNone: () => false,
    // (owner, 29 Dec) a place an item line gives by its spot's name alone is that spot ("Grass-Plain Camp" is "Eastern Flats / Grass-Plain Camp"; inventory/near-spot.js sameSpot).
    // Static: an older reply's is another place, out of reach there.
    spotName: () => false,
    // (owner, 29 Dec) a mount's or cart's `where:` that puts it inside a bag you carry ("stored inside Void") is with the party (scene/mounts-parts/stowed.js).
    // Static: an older reply's reads as a place, its load out of reach.
    mountStowed: () => false,
    // (owner, 29 Dec) a mount the place line's `with:` names travels with the party again (scene/mounts-parts/came-along.js). Static: an older reply's stays where it was left.
    mountAlong: () => false,
    // (owner, 29 Dec) `- item … | to:` a bag you carry puts it in there, `+ item … | from:` that bag takes it out (inventory/story-parts/item-bag-move.js). Static: an older reply loses and gains it.
    bagMoves: () => false,
    // (owner, 29 Dec) a repeated praise, gift, flirting or threat keeps its part of a point: half (the strength's), then a fifth, saved up (NPC State meters/npc-meters-gate-parts/approach.js). Static: an older reply's is cut to whole points, then nothing.
    repeatRest: () => false,
    // (owner, 29 Dec) the mood words shaken, pleased and thrilled where it said frightened, proud and triumphant (npc-mood-parts/mood-state.js). Static: an older reply's stored word stays.
    moodWords: () => false,
    // (owner, 30 Dec) what a gain picks up at a place and loads on a mount, a cart or a companion's bag stays apart from the same thing you carry (inventory/story-parts/item-place.js).
    // Static: an older reply's load takes the carried ones along.
    loadApart: () => false,
    // (owner, 30 Dec) coins handed to or taken from someone travelling with you move in their own purse too, and `+ coin 5 | purse: Kel` is Kel's alone (inventory/companion-purse.js).
    // Static: an older reply's coin line is your purse's only.
    theirPurse: () => false,
    // (owner, 30 Dec) a place line's miles are read, its name after a dash is the place, and a name the map knows by another is that place (scene/place-names.js); a landmark line
    // puts a guessed spot of a town where it says. Static: an older reply's line keeps its old reading.
    mapWords: () => false,
    // (owner, 30 Dec) `- item … | left at:` takes your loose ones before those packed in a bag (inventory/story-parts/item-lots.js). Static: an older reply's line keeps the pile it took.
    downLoose: () => false,
    // (owner, 30 Dec) a `~ trip` goes at the pace of the mounts that go along, not of one left in another town, and on a road called after its end it sets out from where the reply
    // began (atlas/atlas/trip-start.js, scene/mounts-parts/along.js). Static: an older reply's trip keeps its pace and start.
    tripWith: () => false,
    // (owner, 30 Dec) the `note:` of a `- item … | left at:` line is kept on what was put down (inventory/story-parts/item-place.js). Static: an older reply's line left it out.
    downNote: () => false,
    // (owner, 30 Dec) for a line written after the reply by another model, "where the reply began" is the scene before the reply, not after its own lines (turn/capture-each.js):
    // things packed at home are taken from there although the reply ended elsewhere. Static: an older reply's line keeps its reading.
    lateStart: () => false,
    // (owner, 30 Dec) a landmark line moves a guessed spot out of the town its name put it in when it is told farther off, and the tracking model's landmark lines are read by
    // atlas/capture-parts/late-landmark.js. Static: an older reply's landmark line keeps its reading.
    mapTells: () => false,
    // (owner, 31 Dec: "didn't update description also") `~ item … | desc:` writes a story item's description anew, for a thing the reply remade (inventory/story-parts/item.js describe).
    // Static: an older reply's line leaves the first one standing.
    descNew: () => false,
    // (31 Dec, owner's chat) a landmark's or a route's way between two of the eight ("24 km south-southwest of Auvoth") is read (atlas/capture-parts/told-words.js).
    // Static: an older reply's line with one was passed over.
    fineWays: () => false,
    // (owner, 31 Dec: "yes, build both") a place said with or without "the" is the one the map or the scene has (atlas/atlas/the-name.js). Static: an older reply's line keeps its second place.
    theName: () => false,
    // (2 Jan, owner's chat: Nasai came and went in one reply) a pack person named by a `+ present` line who left again in that reply, and one a `+ npc` line brings back after the
    // reader removed them, get the pack's dossier (people/meters/npc-lines-parts/cast-first.js). Static: an older reply's keeps the plain record.
    packMeet: () => false,
});
