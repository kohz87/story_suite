## How a pack is written

A pack is one JSON file (called pack.json inside a zip) of plain data: nothing in it runs. **Format 4** has two kinds, and
a pack says which with `"format": 4` and `"kind"`:

- a **world pack** holds a world: lore, places, routes, regions, a cast, markets, world events, templates, foes and items,
  and where and when the story starts (`start`: `world`, `date`, `place`);
- a **game pack** holds the rules of play: currency, calendar, weather, names, the player's start, an RPG section, data
  modules and meter presets.

A world may suggest a game (`recommends.game`); the reader picks one world and one game in Settings › Packs, and a world zip
may carry its game beside it as game.json. Older formats (3 and below) are refused with a pointer to the converter
(`scripts/packs/convert-3to4.mjs`); a newer format is refused with "update the suite".

The pack checker (`packs/validate.js#validatePack`) reads the file, refuses anything unsafe (script tags, unsafe URLs or CSS,
oversize values, unknown fields) and fills in defaults. Code still sets the numbers: a pack value passes through the rules
and caps. Problems come back as `{ code, path, message }`, each a plain sentence naming the path.

- Ids inside a pack are slugs (lowercase letters, digits and dashes). A route names its two places by name; `start.place`
  names a place by id; every reference is checked when the pack is installed. The full id of a record is `pack.<pack>/<slug>`.
- `requires.suite` is a version range checked against the suite's own version (`{ "suite": "^0.1" }`); `requires.capabilities`
  names what the pack needs the suite to provide.
- Content reaches modules only through queries (`packs.content`, `packs.start`, `packs.calendar`, `packs.economy` and the
  others listed in `docs/dev/packs.md`), so a module that finds no pack works from its defaults. A reader's own setting always
  wins over a pack's value.
- **Check a pack before you share it.** The authoring kit holds the field reference (`authoring-kit/reference/PACK-FORMAT.md`,
  `authoring-kit/reference/LIMITS.md`) and the checker you run on your own file: `node authoring-kit/check.mjs path/to/pack.json`
  (`authoring-kit/check.mjs#checkPack` and the Studio both call `packs/validate.js#validatePack`, so a pack that passes one passes the other).
  The kit's agent notes are `authoring-kit/AGENTS.md`.
- **Worked example.** `examples/packs/ersveil/pack.json` is a full world (Ersveil, with its conversion notes, `examples/packs/ersveil/CONVERSION-NOTES.md`, and portraits) and
  `examples/packs/ersveil-game/pack.json` is its game pack; `examples/packs/ersveil.zip` holds both. Field by field:
  `docs/v2/PACKS.md`, "Pack format 4".

When you add a field or kind to the format: the validator, the safety check, the limit, the docs and a test that a hostile
value is refused all change together.

### A minimal world pack

Two places, a road, one lore entry and a start; the checker prints OK for it (the test runs it). A place needs a `kind` that is
one of the engine's classes (`capital`, `city`, `town`, `village`, `outpost`, `site`, `none`) or mapped in `placeKinds`, and map units `x` and `y`:

```json pack-example
{
  "id": "tiny-world", "format": 4, "kind": "world", "version": "1.0.0",
  "name": "Tiny World", "author": "You", "description": "Two places and a road.",
  "requires": { "suite": "^0.1" },
  "content": {
    "places": [
      { "id": "the-ford", "name": "The Ford", "kind": "village", "x": 10, "y": 20, "note": "A shallow crossing." },
      { "id": "the-mill", "name": "The Mill", "kind": "outpost", "x": 40, "y": 25, "note": "A water mill." }
    ],
    "routes": [{ "from": "The Ford", "to": "The Mill", "kind": "road", "km": 6 }],
    "lore": [{ "title": "The Miller", "keys": ["miller"], "text": "The miller owes the ford-keeper a favour." }],
    "start": { "place": "the-ford" }
  }
}
```

### A minimal game pack

```json game-example
{
  "id": "tiny-game", "format": 4, "kind": "game", "version": "1.0.0",
  "name": "Tiny Game", "author": "You", "description": "Copper and silver, a two-month year.",
  "requires": { "suite": "^0.1" },
  "content": {
    "currency": { "name": "copper", "plural": "copper", "short": "c", "coins": [{ "name": "copper", "plural": "copper", "value": 1 }, { "name": "silver", "plural": "silver", "value": 10 }] },
    "calendar": { "months": [{ "name": "Frost", "days": 30 }, { "name": "Bloom", "days": 30 }], "era": "TY" },
    "start": { "money": 20 }
  }
}
```

## Writing places, notes and lore

An AI can do this whole job from this file and either an idea or a pack.json: "Ready prompts" below has the words to give it, and
"Handing the work back" says how its answer gets into a pack. A person can do the same by hand in the Studio.

The narrator learns what a place is from two sources. Write each text for the one that reads it.

1. **The suite's code, from where the scene is, every reply.** It tells the note of the scene's place (`Here: <place> — <its note>.`),
   the notes of at most three places the reader or the last reply has just named (`Mentioned: <place> — <its note>.`), and what
   is cheap and dear where the scene is (`Cheap here: <makes>. Dear: <lacks>.`) or, out in the wild, what lives there (`Beasts here, among others: <beasts>. None need appear.`),
   besides routes and distances (`modules/atlas/atlas/note-parts/about-lines.js`, `modules/atlas/atlas/note-parts/market-line.js`,
   `modules/atlas/atlas/note-parts/beasts-line.js`). It needs no keys.
2. **The lorebook, from what is said.** `content.lore` is made into a SillyTavern lorebook (`packs/lorebook-make/convert.js`). An entry
   is sent whole when one of its `keys` stands in the latest messages, so several entries can arrive with one reply.

### The job, in order

1. **Regions** (`content.regions`): `id`, `name`, one `climate` (`packs/limits.js#CLIMATES`: the weather follows it), and `makes` and
   `lacks`, 2 to 5 goods each. Give neighbours something to trade: what one makes, the next may lack. And `beasts`, 2 to 5 names, for its
   open country.
2. **Places** (`content.places`): `id`, `name`, `kind` (one of the pack's `placeKinds`, or an engine class), `region` (the region's id), `x` to
   the east and `y` to the north in map units, and a `note`. Give a place its own `makes` and `lacks` only where it differs from its region,
   and then both lists: one list of its own takes the place of both of the region's. Give a dungeon or a strange site its own `beasts`.
3. **Routes** (`content.routes`): `from`, `to`, `kind` and `km`, so that every settlement can be reached and travel can be timed.
4. **Lore** (`content.lore`): an entry for each capital, city and town, then for the powers, guilds, faiths and customs that more than
   one place shares, and for each unusual creature.
5. **Keys**, last, when all the names are known; then check (below).

| Write | Where | Length | What goes in |
|---|---|---|---|
| A note | every place's `note` | one line, 60 to 160 characters | what it is, then the one thing a visitor would notice |
| Lore of a capital or city | an entry of `lore` | 700 to 1,300 characters | who rules, what it lives on, its quarters, its trouble, how strangers fare |
| Lore of a town | an entry of `lore` | 350 to 550 characters | the same in little: one power, one trade, one trouble |
| A village, a camp, a single site | its note only | | |
| What is cheap and dear | a region's `makes` and `lacks` | 2 to 5 goods each | plain goods in small letters |
| What lives there | a region's `beasts`; a dungeon's or strange site's own | 2 to 5 names | kinds of creature in small letters: examples, not a limit |

- **Notes.** Every place needs one: without it the narrator is told nothing and makes the place up. A named place is told by the
  first 160 characters of its note, the scene's own place by about 360 (its name counts in them); the checker takes 500. Put what matters
  first. Leave out the place's name, which is told before it.
- **Parts of a town.** Name a district or a building `Town / Part` ("Pellwick / Eel Stairs") and give it a note of its own. A part
  with no note, or a room the narrator invents there, is told by the town's.
- **Lore entries.** One subject each, its title the subject's name, in plain sentences that stand alone. Do not repeat the note; go deeper.
  Over 1,500 characters is very long: split it by key. `constant` sends an entry with every reply, so keep it for the few
  rules that always hold.
- **Keys.** Use the name the story will say, and the other names for the same thing. A key of one word matches that whole word, in
  capitals or not; a key of several words matches wherever those letters stand, inside a longer name too. "Pellwick / Eel Stairs" is
  said as "Eel Stairs", so that is its key.
- **Cheap and dear.** `makes` is what a region has plenty of, `lacks` what is short or brought in; at most 8 goods of 40 characters
  each, and about 120 characters of each list are told. They hold for the region's settlements: places whose `kind` is, or is mapped in
  `placeKinds` to, `capital`, `city`, `town`, `village` or `outpost`. Write goods, not prices.
- **What lives there.** `beasts` holds at most 8 names of 40 characters, like "dire wolves"; about 200 characters of them are told. The names are
  examples for the narrator and not a limit: other creatures may turn up, and none of these has to.
  - A region's list holds only for its open country: the places whose `kind` says so in its own words (`wild`, `forest`, `road`, `pass`, `marsh`,
    `mountain`, `ruin` and the like; `placeKinds` is not asked), in the pack or made by the story. A cave the story finds inside a dungeon goes
    by the dungeon.
  - A dungeon, a `site` or a place of any other kind gets nothing from its region: give it a list of its own. A place's own list stands in for
    its region's, and an empty one means that nothing is told there.
  - Where goods are told, beasts are not: a list on a town that has goods, or on a part of it (`Town / Part`), is never told.
  - Wolves and bears need no more. An unusual creature needs a lore entry under its name: what it looks like, what it does, what it fears. Title it
    in the singular, "Lantern eel", and that key finds "lantern eels" too; a name of one word needs both forms as keys.

What to avoid:

- **An everyday word as a key** (`market`, `guard`, `silver`): it fires all the time. Use `Silver Guard`, or guard it with
  `secondaryKeys` and `logic` "and any": one of those must be said too. A second key that stands in the first one guards nothing.
- **One key in two entries:** both are sent each time. Give the town its name and the realm its full title. And no key that is part of
  another place's name, if a longer one will do.
- **Secrets in a note or an open entry:** the narrator tells them to anyone. A secret goes in an entry with `hidden` and a `gate`, which
  stays out of the lorebook.
- **The same custom in every town.** If three towns have a bell that rings at dusk, it says nothing about any of them. Give each place one
  thing no other has, and put what they share in one entry of its own.
- **Facts an event makes false.** The pack's `worldEvents` can kill a ruler or break a bridge, and the lorebook does not change with them.
  Write what was true before the story starts and will still be, and leave the rest to the event.

### Writing signs

A person in `content.cast` may have `secrets`, each `{ "id", "gate", "text" }`. A secret may also have a `sign`: one small thing about the
person that can be noticed long before the secret comes out, and makes sense only afterwards. It is optional, plain text, 12 to 120
characters (`packs/limits.js#WORLD_CAST_LIMITS`). Read the person's whole entry first, then write it by these rules:

- One sentence in the present tense that starts with the person's name.
- Something to hear, smell or feel, more often than something only seen: the reader's character may be blind.
- It fits any place and season, so no weather, no furniture, and nothing that needs a certain event.
- It has at least two harmless explanations.
- It uses no fact, name, place or telling word of the secret, and says nothing of hiding, the past or feelings.
- It fits who the person is and repeats none of their `mannerisms`. No two signs in a pack are alike.

### Handing the work back

**As text to paste**, when the AI can't edit files. The Studio's Paste part (also the "Paste lore and places" button in Lore) reads this format,
shows what each piece would change, what the narrator would be told and which keys it would get, and adds what is ticked as one change that one
Undo takes back. "Copy the format" there copies the same text:

```text paste-format
Answer in this format, as plain text. One piece per block, an empty line between blocks and none inside a block.

Name of the place
Kind: town
Region: The region it is in
Near: A place it lies near
Note: What it is, then the one thing a visitor would notice. One line, 60 to 160 characters.
Cheap: two to five goods, with commas between
Dear: two to five goods, with commas between
Lore: One paragraph that goes deeper than the note: who rules, what it lives on, its trouble. 350 to 550 characters for a town, 700 to 1,300 for a city.

Name of a dungeon or a wild place
Kind: dungeon
Region: The region it is in
Note: As above.
Beasts: two to five kinds of creature, with commas between

Name of a guild, person, custom or unusual creature: Its lore, in one paragraph.

Rules:
- The first line is the name alone, as the story would say it. Every other line is optional, in any order.
- Kind and Region must be ones my pack has. They are needed for a new place; leave them out for a place my pack already has.
- "Near" may be "At: 12, 30" instead: x to the east, y to the north, in map units.
- Cheap and Dear: plain goods, at most 8 each. Leave both out where the place is like the rest of its region.
- Beasts: names like "dire wolves", at most 8. Never for a town or a part of one. They are examples for the narrator, not a limit. A dungeon or a strange site needs its own; any other wild place only where it differs from its region.
- For a whole region, write a block with the region's name (its id, if a place has the same name) and only Cheap, Dear and Beasts. Its Cheap and Dear hold for its towns, its Beasts for its open country: woods, roads, passes, marshes, ruins.
- Note and Lore hold no secrets: the narrator tells them to anyone.
- No headings, lists, bold text or remarks. Routes, secrets, a region to add and anything else for me go in a separate message.
```

As the parser reads it (`studio/paste/read.js`, `studio/paste/plan.js`):

- `Name: text` on the first line is a name and its lore. A first line that is longer than 80 characters or 10 words, or reads as a sentence,
  is no name, and the block is listed as not used. An empty line, a code fence or a ruled line (`---`) ends a block.
- A line starting with a label begins that part, also in the middle of the lore. A line without one goes on with the note, the goods, the
  beasts or the lore above it, and is lore after the name or a one-line label. A label given twice counts the first time (two `Lore:` lines are joined).
  A line like `Population: 900`, whose label the format does not have, is taken the same way, and the Studio says so.
- Marks around words (`**`, `*`, `#`, `>`), bullets and numbers are dropped. `Cheap`, `Dear` and `Beasts` may be lists with a line for each,
  with or without a bullet.
- A heading alone, like `Routes` or `Secrets`, is listed as not used, and lore under it waits for a tick, up to the next heading or place. So does
  a piece with such a name and text after it, lore outside a code block that holds the larger part of the answer, and what goes on like a
  paragraph ("Its trouble: …"). A line like "Here is the text:" above the first name is not used.
- A name that is a place of the pack (its full name, its last part, or another name of it) changes that place; only what the block gives is
  changed, and what would replace something waits for a tick. A name that is a region takes `Cheap`, `Dear` and `Beasts`; where a place has the
  same name, write the region's id instead. With `Kind` and `Region` a new name makes a place, with an id from its name. Any other name is lore
  alone. Two blocks for one place, also by two of its names, are one too many: the second is not used.
- After an Add, the box keeps every piece of which something was not ticked or could not be used.
- `Beasts: none` on a place means that its region's are not told there (an empty list). No other list is emptied by "none".
- Without `At` or `Near` a new place is put by the middle of its region; the Studio says so, and it can be dragged on the map.
- Keys are made from the name: as the story says it ("Eel Stairs" for "Pellwick / Eel Stairs"), with both apostrophes, without its hyphen, and without "The"; a place's other names are
  added where they would not fire too often. Add more keys to the entry afterwards, in Lore.
- The format makes no region and no route. A region is added first, under Places & routes ("+ Add a region": its name and climate), a route on
  the Map there ("Add a route").

**As pack.json**, for an AI that can edit files, or for a new pack: the whole file, or the changed one. It holds everything, regions and routes
too. From a checkout of this repository, `node authoring-kit/check.mjs path/to/pack.json` prints OK or the problems.

| To check | Use |
|---|---|
| the pack's form: ids, kinds, lengths, references | `node authoring-kit/check.mjs path/to/pack.json`, or the Studio's Problems part |
| places without a note, towns without lore, regions without goods, risky keys, very long entries | the Studio's Lore check part |
| a pasted answer, before it goes in | the preview in the Studio's Paste part |
| the world's events over some days | the Studio's Dry run part |

### A small region, worked out

An invented town with its landing, a village, a marsh, a dungeon, one guild and one creature. As text to paste, into a pack that has the region Sedge
Coast (its name and climate) and the kinds `marsh` and `dungeon`:

```text paste-example
Sedge Coast
Cheap: smoked eel, salt, reed mats
Dear: timber, iron, wine
Beasts: marsh adders, grey seals, bog wolves

Pellwick
Kind: town
Region: Sedge Coast
At: 10, 20
Note: Stilt town of eel-smokers at the mouth of the Sedge River; a guild of nine families sets every price, and strangers pay a toll to land.
Lore: Pellwick stands on stilts where the Sedge River meets the sea, and its eighty smoke-houses never go out. Some nine hundred people live there, nearly all in the eel trade. The Smokewives, a guild of nine families, own the smoke-houses and fix the price of every barrel. The customs reeve, Odo Harl, answers to them more than to the crown. Strangers pay a toll at the Eel Stairs and are watched until they have bought something. Since spring two boats have come back empty of crew, and nobody will say so aloud.

Pellwick / Eel Stairs
Kind: site
Region: Sedge Coast
At: 10, 21
Note: The tide-washed landing where boats unload and the toll is paid; slippery, loud and watched.

Low Fenning
Kind: village
Region: Sedge Coast
At: 24, 18
Note: Reed-cutters’ village on a causeway that floods at spring tide; sells mats and knows the safe paths.

The Hag Reeds
Kind: marsh
Region: Sedge Coast
At: 17, 24
Note: Drowned reed beds a day across, where paths move with the tide; poles with blue rags mark the ones that held last week.

The Salt Cellars
Kind: dungeon
Region: Sedge Coast
At: 6, 25
Note: Flooded salt workings under the dunes, lit from below by something that swims; the old ladders still hold.
Beasts: lantern eels, cellar crabs

The Smokewives: The nine families who own Pellwick’s smoke-houses. They settle quarrels among themselves, never before outsiders, and their word is a blue thread tied round the wrist.

Lantern eel: An eel as long as a man is tall, blind and white, with a cold light along its sides. Lantern eels rise towards sound, not towards bait, and bite whatever made it. They will not cross dry salt, so the cellar-men used to pour a line of it behind them.
```

The same as a whole pack.json, with the region, the route and the start (the checker prints OK for it; the test puts the text above into
this pack's bare region and gets these lists, these places and these entries, keys included):

```json lore-example
{
  "id": "sedge-coast", "format": 4, "kind": "world", "version": "1.0.0",
  "name": "The Sedge Coast", "author": "You", "description": "One town, its landing, a village and the wild around them.",
  "requires": { "suite": "^0.1" },
  "content": {
    "placeKinds": { "marsh": "none", "dungeon": "none" },
    "regions": [
      { "id": "sedge-coast-region", "name": "Sedge Coast", "climate": "coastal", "makes": ["smoked eel", "salt", "reed mats"], "lacks": ["timber", "iron", "wine"], "beasts": ["marsh adders", "grey seals", "bog wolves"] }
    ],
    "places": [
      { "id": "pellwick", "name": "Pellwick", "kind": "town", "region": "sedge-coast-region", "x": 10, "y": 20, "note": "Stilt town of eel-smokers at the mouth of the Sedge River; a guild of nine families sets every price, and strangers pay a toll to land." },
      { "id": "pellwick-eel-stairs", "name": "Pellwick / Eel Stairs", "kind": "site", "region": "sedge-coast-region", "x": 10, "y": 21, "note": "The tide-washed landing where boats unload and the toll is paid; slippery, loud and watched." },
      { "id": "low-fenning", "name": "Low Fenning", "kind": "village", "region": "sedge-coast-region", "x": 24, "y": 18, "note": "Reed-cutters’ village on a causeway that floods at spring tide; sells mats and knows the safe paths." },
      { "id": "the-hag-reeds", "name": "The Hag Reeds", "kind": "marsh", "region": "sedge-coast-region", "x": 17, "y": 24, "note": "Drowned reed beds a day across, where paths move with the tide; poles with blue rags mark the ones that held last week." },
      { "id": "the-salt-cellars", "name": "The Salt Cellars", "kind": "dungeon", "region": "sedge-coast-region", "x": 6, "y": 25, "note": "Flooded salt workings under the dunes, lit from below by something that swims; the old ladders still hold.", "beasts": ["lantern eels", "cellar crabs"] }
    ],
    "routes": [{ "from": "Pellwick", "to": "Low Fenning", "kind": "road", "km": 14 }],
    "lore": [
      { "title": "Pellwick", "keys": ["Pellwick"], "text": "Pellwick stands on stilts where the Sedge River meets the sea, and its eighty smoke-houses never go out. Some nine hundred people live there, nearly all in the eel trade. The Smokewives, a guild of nine families, own the smoke-houses and fix the price of every barrel. The customs reeve, Odo Harl, answers to them more than to the crown. Strangers pay a toll at the Eel Stairs and are watched until they have bought something. Since spring two boats have come back empty of crew, and nobody will say so aloud." },
      { "title": "The Smokewives", "keys": ["The Smokewives", "Smokewives"], "text": "The nine families who own Pellwick’s smoke-houses. They settle quarrels among themselves, never before outsiders, and their word is a blue thread tied round the wrist." },
      { "title": "Lantern eel", "keys": ["Lantern eel"], "text": "An eel as long as a man is tall, blind and white, with a cold light along its sides. Lantern eels rise towards sound, not towards bait, and bite whatever made it. They will not cross dry salt, so the cellar-men used to pour a line of it behind them." }
    ],
    "start": { "place": "pellwick" }
  }
}
```

With the scene in Pellwick the code tells the narrator, every reply (the test makes these lines too):

```text lore-lines
Here: Pellwick — Stilt town of eel-smokers at the mouth of the Sedge River; a guild of nine families sets every price, and strangers pay a toll to land.
Cheap here: smoked eel, salt, reed mats. Dear: timber, iron, wine.
```

In the marsh, which has its region's beasts, and in the dungeon, which has its own:

```text beast-lines
Here: The Hag Reeds — Drowned reed beds a day across, where paths move with the tide; poles with blue rags mark the ones that held last week.
Beasts here, among others: marsh adders, grey seals, bog wolves. None need appear.
Here: The Salt Cellars — Flooded salt workings under the dunes, lit from below by something that swims; the old ladders still hold.
Beasts here, among others: lantern eels, cellar crabs. None need appear.
```

When someone says "Smokewives" or "lantern eels", the lorebook sends that entry as well.

### Ready prompts

Give the AI this file, the prompt, and your pack.json if you have one.

**Make a new region with its towns, from an idea:**

```text prompt-new-region
Attached: AI-README.md (the rules) and my pack.json, if I have one. Follow "Writing places, notes and lore" in AI-README.md.
My idea: <a sentence or two: the land, who lives there, the mood, the trouble>

1. If there is a pack, read it all first: regions, realms, places, routes, powers, events and lore. The new region must fit between them.
2. Show me a plan and wait for my answer: the region's name, climate, 2 to 5 cheap and 2 to 5 dear goods, and 2 to 5 beasts of its open
   country; its 4 to 8 places, each with its kind and the one thing no other place has, a dungeon or strange site with 2 to 5 beasts of its own;
   the routes with their km; the guilds, customs or unusual creatures that need an entry of their own.
3. Then write it: a note for every place (60 to 160 characters), lore for each capital or city (700 to 1,300 characters) and each town
   (350 to 550), and one entry for each shared power, custom or unusual creature. Beasts are examples, so no text may say that nothing else lives there.
4. Keep secrets out of notes and lore. Say nothing that an event of the pack would make false.
5. Hand it back. If you can edit files: put it all in pack.json and run node authoring-kit/check.mjs path/to/pack.json until it says OK.
   If not, answer in two messages, as I paste the second one whole. First what I do by hand: the region's name and climate (I add it under
   Places & routes), the routes with their km (I add them on the Map), and the secrets you kept out. Then stop until I say "go on".
   The second message is the paste format and nothing else: a block with the region's Cheap, Dear and Beasts, and every place and entry.
```

**Fill in what my pack lacks:**

```text prompt-fill
Attached: AI-README.md (the rules) and my pack.json. Follow "Writing places, notes and lore" in AI-README.md.

1. Read the whole pack first: its regions, realms, places, routes, cast, powers, events and the lore that is already there.
2. List what is missing: places with no note; capitals, cities and towns with no lore entry of their own; regions with neither "makes" nor
   "lacks"; regions with no "beasts"; dungeons and strange sites with no "beasts" of their own. Show me the list and ask about anything only I can decide.
3. Go region by region and write only what is missing, in the lengths AI-README.md gives.
4. Keep to what the pack already says: names, rulers, distances, dates and tone. Change and delete nothing I wrote, and do not give away
   what is marked "hidden" or "secret". If you add a person or a faction, say so.
5. Hand it back. If you can edit files: edit pack.json, change no ids, and run node authoring-kit/check.mjs path/to/pack.json until it says
   OK. If not: answer in the paste format and nothing else, and leave out Kind, Region, At and Near, as my places are there already. Put what
   else you have to say (a secret, a question, a new person) in a message of its own before it.
```

**Write a sign for each secret:**

```text prompt-signs
Attached: AI-README.md (the rules) and my pack.json. Follow "Writing signs" in AI-README.md.

1. For each person in content.cast, read the whole entry: look, wears, voice, personality, mannerisms, history and every secret.
2. Write a "sign" for each secret that has an "id" and a "gate" and no sign yet. Change nothing else.
3. Check each one against its secret: no shared word of five or more letters, names aside, and no hint a reader could work the secret out from.
   Then read them all together and rewrite any two that share a gesture.
4. Hand it back. If you can edit files: edit pack.json and run node authoring-kit/check.mjs path/to/pack.json until it says OK.
   If not: list them as person id / secret id: sign, and I put them in under Cast in the Studio.
```

**Check my places and lore:**

```text prompt-check
Attached: AI-README.md (the rules) and my pack.json. Follow "Writing places, notes and lore" in AI-README.md. Change nothing yet.

Read every note and every lore entry, then give me four lists, the worst first, each line naming the records and quoting the words:
1. Contradictions: two texts that can't both be true (a ruler, a distance, a date, who owns what), a text against its place's kind, region,
   goods or beasts, and facts that an event of the pack makes false.
2. Keys: everyday words, keys used by two entries, keys that are part of another place's name, entries that miss the name the story says.
3. Sameness: places with the same custom, trouble, ruler type or opening words; say which one should keep it.
4. Secrets told in a note or an open entry.
For each line propose the smallest mend. When I say which to make, hand them back as AI-README.md says: in pack.json if you can edit files,
else in the paste format (keys in a message of their own, as a list: I change them in Lore).
```

## Pack format and kinds

<!-- generated:pack-kinds -->

## Pack limits

<!-- generated:limits -->

## Zip limits

<!-- generated:zip-limits -->

## The Pack Studio

The Studio (`studio/`, described in `docs/dev/studio.md`) is a page that opens a pack (a zip or a JSON file), checks it with the
same checker as the extension, shows and edits each part (a form for each, and every record as JSON, with undo and redo and an
autosaved draft) and exports it again as a zip or JSON. From a checkout, serve the repository root with a static server and
open `/studio/`; Settings › Packs has an Open Studio link. These are its parts:

<!-- generated:studio -->
