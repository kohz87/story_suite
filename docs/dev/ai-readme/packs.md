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

The narrator learns what a place is from two sources. Write each text for the one that reads it.

1. **The suite, from where the scene is, every reply.** It tells the note of the scene's place (`Here: <place> — <its note>.`),
   the notes of at most three places the reader or the last reply has just named (`Mentioned: <place> — <its note>.`), and what
   is cheap and dear where the scene is (`Cheap here: <makes>. Dear: <lacks>.`), besides routes and distances
   (`modules/atlas/atlas/note-parts/about-lines.js`, `modules/atlas/atlas/note-parts/market-line.js`). It needs no keys.
2. **The lorebook, from what is said.** `content.lore` is made into a SillyTavern lorebook (`packs/lorebook-make/convert.js`). An entry
   is sent whole when one of its `keys` stands in the latest messages, so several entries can arrive with one reply.

| Write | Where | Length | What goes in |
|---|---|---|---|
| A note | every place's `note` | one line, 60 to 160 characters | what it is, then the one thing a visitor would notice |
| Lore of a capital or city | an entry of `lore` | 700 to 1,300 characters | who rules, what it lives on, its quarters, its trouble, how strangers fare |
| Lore of a town | an entry of `lore` | 350 to 550 characters | the same in little: one power, one trade, one trouble |
| A village, a camp, a single site | its note only | | |
| What is cheap and dear | a region's `makes` and `lacks` | 2 to 5 goods each | plain goods in small letters |

- **Notes.** Every place needs one: without it the narrator is told nothing and makes the place up. A named place is told by the
  first 160 characters of its note, the scene's own place by about 360 (its name counts in them); the checker takes 500. Put what matters
  first. Leave out the place's name, which is told before it, and leave secrets out: a note is told to anyone who comes by.
- **Parts of a town.** Name a district or a building `Town / Part` ("Pellwick / Eel Stairs") and give it a note of its own. A part
  with no note, or a room the narrator invents there, is told by the town's.
- **Lore entries.** One subject each, its title the subject's name, in plain sentences that stand alone. Do not repeat the note; go deeper.
  Over 1,500 characters is very long: split it by key. `constant` sends an entry with every reply, so keep it for the few
  rules that always hold. Secrets go in an entry with `hidden` and a `gate`, which stays out of the lorebook.
- **Keys.** Use the name the story will say, and the other names for the same thing. A key of one word matches that whole word, in
  capitals or not; a key of several words matches wherever those letters stand, inside a longer name too. So:
  - no everyday word alone (`market`, `guard`, `silver`): it fires all the time. Use `Silver Guard`, or a second key with `logic`;
  - no key in two entries, or both are sent each time; give the town its name and the realm its full title;
  - no name that is part of another place's name, if a longer one will do;
  - a place called `Pellwick / Eel Stairs` is said as "Eel Stairs", so that is its key.
- **Cheap and dear.** `makes` is what a region has plenty of, `lacks` what is short or brought in; at most 8 goods of 40 characters
  each, and about 120 characters of each list are told. They hold for the region's settlements: places whose `kind` is, or is mapped in
  `placeKinds` to, `capital`, `city`, `town`, `village` or `outpost`. A place with either list of its own uses its own two
  instead. Write goods, not prices.

### A town, worked out

An invented town with its landing, a village and one guild; the checker prints OK for it (the test runs it):

```json lore-example
{
  "id": "sedge-coast", "format": 4, "kind": "world", "version": "1.0.0",
  "name": "The Sedge Coast", "author": "You", "description": "One town, its landing and a village.",
  "requires": { "suite": "^0.1" },
  "content": {
    "regions": [
      { "id": "sedge-coast-region", "name": "Sedge Coast", "makes": ["smoked eel", "salt", "reed mats"], "lacks": ["timber", "iron", "wine"] }
    ],
    "places": [
      { "id": "pellwick", "name": "Pellwick", "kind": "town", "region": "sedge-coast-region", "x": 10, "y": 20, "note": "Stilt town of eel-smokers at the mouth of the Sedge River; a guild of nine families sets every price, and strangers pay a toll to land." },
      { "id": "eel-stairs", "name": "Pellwick / Eel Stairs", "kind": "site", "region": "sedge-coast-region", "x": 10, "y": 21, "note": "The tide-washed landing where boats unload and the toll is paid; slippery, loud and watched." },
      { "id": "low-fenning", "name": "Low Fenning", "kind": "village", "region": "sedge-coast-region", "x": 24, "y": 18, "note": "Reed-cutters’ village on a causeway that floods at spring tide; sells mats and knows the safe paths." }
    ],
    "routes": [{ "from": "Pellwick", "to": "Low Fenning", "kind": "road", "km": 14 }],
    "lore": [
      { "title": "Pellwick", "keys": ["Pellwick"], "text": "Pellwick stands on stilts where the Sedge River meets the sea, and its eighty smoke-houses never go out. Some nine hundred people live there, nearly all in the eel trade. The Smokewives, a guild of nine families, own the smoke-houses and fix the price of every barrel. The customs reeve, Odo Harl, answers to them more than to the crown. Strangers pay a toll at the Eel Stairs and are watched until they have bought something. Since spring two boats have come back empty of crew, and nobody will say so aloud." },
      { "title": "The Smokewives", "keys": ["Smokewives", "Smokewife"], "text": "The nine families who own Pellwick’s smoke-houses. They settle quarrels among themselves, never before outsiders, and their word is a blue thread tied round the wrist." }
    ],
    "start": { "place": "pellwick" }
  }
}
```

With the scene in Pellwick the narrator reads, every reply (the test makes these lines too):

```text lore-lines
Here: Pellwick — Stilt town of eel-smokers at the mouth of the Sedge River; a guild of nine families sets every price, and strangers pay a toll to land.
Cheap here: smoked eel, salt, reed mats. Dear: timber, iron, wine.
```

When someone says "Smokewives", the lorebook sends that entry as well.

### A ready prompt: fill in the missing notes and lore

Give an AI this file, your pack.json and this prompt. The Studio's Lore check part lists the same gaps, before and after.

```text lore-prompt
You are helping me finish a Story Suite world pack. Attached: AI-README.md (the rules) and my pack.json.
Follow "Writing places, notes and lore" in AI-README.md.

1. Read the whole pack first: its regions, realms, places, routes, cast, powers, events and the lore that is already there.
2. List what is missing: places with no note; capitals, cities and towns with no lore entry of their own; regions with neither
   "makes" nor "lacks"; lore keys that are everyday words, are used by two entries, or are part of another place's name.
3. Show me the list and ask about anything only I can decide. Then go region by region and write:
   - a note for each place that has none: one line, 60 to 160 characters, the most important thing first;
   - a lore entry for each capital or city (700 to 1,300 characters) and each town (350 to 550 characters) that has none:
     title = the place's name, keys = its name and other names, text = plain sentences that stand alone;
   - "makes" and "lacks" for each region that has neither: 2 to 5 plain goods each.
4. Keep to what the pack already says: names, rulers, distances, dates and tone. Do not contradict it, do not change or delete
   anything I wrote, and do not give away what is marked "hidden" or "secret". If you add a person or a faction, say so.
5. Change no ids, no other fields and no other records. Propose better keys as a list; do not apply them yourself.
6. If you can edit files, edit pack.json and run: node authoring-kit/check.mjs path/to/pack.json. If you cannot, answer with JSON
   I can paste: for each place and region its id and the new fields, and the new lore entries as a list.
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
