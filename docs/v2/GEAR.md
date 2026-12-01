# Gear: the inventory side

Gear is always on. An item has a slot, a rarity, a soak, a load weight and a condition; it gives no stat points. This is the inventory half.

## Rarity, armour and shields (for the checks module)

Both queries only read; the rarity-to-bonus table is the checks module's setting.

* `inventory.tryGear { owner?, words }` → `{ owner, made, rarity, item: { stack, name, slot } | null }`: the first piece made for a try: one whose name has
  one of `words` as a whole word (plurals read as singular) and that is not broken. `rarity` is null when nothing is made for it. The reader (owner `party`,
  the default) is read from what they wear, in slot order; any other owner is an NPC State person's ID and is read from their keepsakes, whose rarity is the
  rarity word in the description (none: common).
* `inventory.armour { owner? }` → `{ owner, armour, shield, armourItem, shieldItem }`: armour is a sound piece at `body` (a hit lands one wound step
  lighter), a shield a sound piece at `off-hand` (it turns one hit a fight). Sound means condition 40 or better. A companion's are their keepsakes, the slot
  read from the name.

## What a story item gets

A `+ item` line that makes a new item gets (before any module's `item.define` hook):

* **slot** from the line's `kind:` or `slot:` word (weapon, body/armour/armor, off-hand/shield, head, cloak, feet, accessory),
  else from the name's last matching word: sword, blade, axe, hammer, club, bow, dagger, spear, staff, wand, tome are weapons;
  mail, leather, plate, cuirass, robe body; shield, buckler off-hand; helmet, helm, cap, hood head; cloak, cape, mantle cloak;
  boot, shoe, sandal feet; ring, amulet, pendant, belt, gauntlet, glove, bracer, bracelet accessories (plurals too). A real compound word is read as a whole
  word too, from a fixed list: longsword, shortsword, broadsword, greatsword, bastardsword, warhammer, battleaxe, greataxe, handaxe, warstaff, quarterstaff, longbow, shortbow,
  crossbow, greatbow, warbow (weapons); breastplate, chainmail, platemail, ringmail (body). A word is never read by its ending, so Horseshoe, Snowshoes, Reboot, Windshield,
  Crossword and Flagstaff stay goods. A name ending in pack, satchel, bag or sack has
  no slot. Goods that get a slot become equipment, so they can be worn.
* **rarity** from a `rarity:` or `quality:` word: crude/poor/plain are common, fine/good/sturdy uncommon, superior/masterwork
  rare, heroic/magnificent epic, legendary/fabled legendary. Default common.
* **soak** from `soak: N`, held to the slot's cap. Other numbers on the line (`atk: 9`, `DEX: +2`, `carry: 50`) are not read: gear gives no stat points.
* Rarity limits for story items: common to epic anywhere. Legendary only once earned (it lasts: see "In the rolls"), in or before this reply: a quest completed or a
  fight against a group at least 10 levels above the party; otherwise it is held to epic with one Problems line. Whoever knows
  that (the quests, the fights) answers the query `story.legendaryEarned` for the reply; nothing answering counts as no. A
  module's own reward (`inventory.grant`) and a pack's item keep the rarity they are given.
* A pack place may carry `loot: { maxRarity }` (one of the five words, validated) to lower that ceiling for the area the party is
  at (matched by the place's name or alias); absent means no extra limit.
* A bag, cart or barrow the story names as an item adds no load room: only the mounts and carts on the mounts list do.

## Queries and commands

* `inventory.gear { owner }` (default `party`) answers `{ on: true, owner, slots, soak, carry }`: `slots` has the eight places, each
  `{ name, rarity, soak, cond, broken }` or `null`; `carry` is the reader's `{ load, capacity, encumbered, penalty }` for owner `party` (nobody else has a limit).
* `gear.wear { owner, slot, steps }` (`weapon`, `body`, `off-hand`, or `defence`: the body armour, else the off-hand; `steps` 1–3, default 1): the system's
  or a module's call, never a button or a story line. The piece goes down `steps` condition words (good to 69, worn to 39, torn to 0) through the same
  condition events as `inventory.wear`. At 0 it is broken.
* Equipping: a `+ item` line's `equipped: <slot>` puts the item on (equipment that fits; one item per slot per owner, so what was there is put away; a second
  accessory takes the second place). `item.equip { stack, owner, slot }` is the reader's command. `inventory.items` rows carry `equippedBy` for what is worn.

## Condition: words and prices

A piece's condition (0–100) reads as Good (70 and up), Worn (40–69), Torn (1–39) or Broken (0) (`condWord`, gear.js). An item below Good shows its word after
the name in the prompt ("Cane Sword (worn) [weapon]", "Oak Buckler (broken)"; Good stays unmarked). The price `inventory.items` and `inventory.find` give
(`value`) is the def's value times 100% (Good), 75% (Worn), 50% (Torn) or 20% (Broken) (`CONDITION`, `valueByCond`); `baseValue` is the def's own.
`inventory.definitions` stays the def as stored. A broken piece soaks nothing and is not the piece made for a try.

## Repair in the story

`~ item Cane Sword — the smith reground it | repair: mend|restore` mends the piece worn (else the most worn lot): `mend` (mended, patched, fixed) is one
condition word up, `restore` (restored, reforged, as new) is back to Good, once per piece per reply. `wear: ruin` breaks a piece in one step.

## The load limit, mounts and carts

The reader's capacity is a fixed load limit (Story Block's `loadLimit` setting, default 30, 1 to 500) plus what each mount or cart row adds (its kind's usual
or its own `carry`, times its count) while it travels with the party. The load is the reader's own things only: stacks of owner `party` not left at a place,
worn or held alike. A companion's things and a pack's or bag's `carry` add nothing.

A mount travels with the party when its `where` is empty, names the party's place, says it is ridden, led or pulled, or names the reader's character or a
current party member by full name or first name (`carry-parts/party-names.js`: `party.actors` or the `party` domain, and the persona). A bare list of names
("Rav, Torka, Vessa") also gives the row's riders (`ridersOf`). **Re-reads (rule mark `mountRiders`):** a `+ item` or `~ item … qty` line of a reply without
the mark is judged without the names (`items.carry { riders: false }`). A story line's names are those held in the chat's state, never the live persona name
(`items.carry { stored: true }`). A `+ mount` line of a reply without the mark keeps the old cap of six rows. The row's own `carry` (1–1000, empty clears it)
beats the kind's usual: pony 30, horse 40, mule/donkey/pack animal 50, cart/barrow/hand-cart/sledge 60, carriage/coach 80, boat 100, barge/wagon 150, other
20 (`KIND_CARRY`; computed on read, nothing stored).

* `items.carry` answers `{ on, load, fixed, animals: [{ name, kind, carry, withParty }], capacity, encumbered }`, or with `add: [{ defId, qty }]`
  `{ ok }` / `{ ok: false, message }`. It is a *fallback* query: a carry module that answers `items.carry` is asked instead. Only owner `party` has a limit.
* **Encumbered** (`story-block.encumbrance`) is at or over the capacity (an empty load never): `inventory.encumbrance` answers
  `{ on, encumbered, load, capacity, penalty, stats }`, and the narrator is told the −2 to AGI and DEX checks. What the story gives past the limit is kept;
  the reader's own takes past it are refused. With Encumbered off, a story line past the limit is refused too.

## The screens

`gear.view { owner?, who?, own? }` answers what the screens draw: `carry` (`load`, `capacity`, `level` normal | heavy (from 80 %) | over (from 100 %),
the breakdown "Carries 30 · Horse +40 (with the party)" and the mounts left behind), `rows` (per stack: the condition word, where it is worn and by whom,
weight and soak; `gone` the name of an owner who left, so the Bag offers Take back), `owners` and `slots` (what `owner` has on, by place).

## Signature gear

Today the built-in join below gives the pack equipment a person's **keepsakes** name (`packs/cast-gear.js` keepsakeGearOf). A world cast entry's `gear` list is read by the Text RPG alone, on a companion's first join; its pieces are not bound (examples/text-rpg/README.md, "Signature gear").

A pack's cast entry may list `gear` (PACKS.md "The cast"): up to 6 of the pack's equipment items, one to a slot (two accessories at most),
checked when the pack is read.

* **Joining.** When that person joins the party (a `+ party` line or the Ask card's Add to party; the name or an alias matches the
  cast entry), each item is added to the inventory owned by them (the party's actor of that name; a party module must list one) and put on in its slot through `item.equip`, condition Good, as part of the join's own receipt: the summary ends
  "Gear: Cane Sword, Oak Buckler." and `data.gear` lists them. A swipe or a delete of the reply takes the join and the
  gear away together (so does a Re-read when the reply's text no longer has the `+ party` line; an Ask card's Add to party is your own
  click and a Re-read keeps it); a rebuild gives the same. With the RPG on, their Character block is their actor (see "The roster (2.18.1)"). With no actor of their own (the RPG is off, or a roster of another make does not list them) **nothing is given**: the shared bag's worn gear counts for the reader's own Character, so the joiner's pieces would become the reader's. The join stands, one Problems line says "Harrak's gear stays with Harrak (no party roster)", and the narrator's `Gear:` line still describes them. Otherwise a slot already taken stays as it is and the piece is carried (a Problems line says so).
  Everything that could be refused is checked first, never tried: a piece is looked up and granted by its definition ID (a story item of the same name, or
  two of that name, cannot get in the way), so a join never fails for its gear.
* **Bound.** The granted stacks carry `bound: <actor id>` (`inventory.grant { bound: true }`): they stay with that member. The rows of `inventory.items` and `gear.view` (rows and slots) carry `bound: { who: "Mara" }` for the screens' chip. No path moves or unequips one: `item.equip` to another owner or slot, `inventory.equip` into another slot or over it, `inventory.unequip`, `transfer`, `drop`, `consume`, `edit` (the Edit form's commands), `split`, `merge`, and the narrator's `- item` and `~ item … | qty:` are refused with "Bound to Mara: Cane Sword stays with them." (the story's line goes to the Problems list). Wear and repair go on (`gear.wear`, `inventory.wear/repair`, `~ item … | wear:` and `repair:`). Bound stacks never join another stack.
* **Leaving.** `- party` sets their bound pieces aside (`inventory.stow`: the inventory's `kept[<actor>]`) in the same receipt: they leave the party's inventory, the summary adds "Their bound gear leaves with them: ...", and `data.gear.away` lists them.
* **Coming back.** `+ party` brings them back once (`inventory.restore`, then the grant for any piece they do not own): bound again, in the condition they left in (the wear is kept), worn in the slot they had when it is free (else carried). Nothing is duplicated; a piece they own unbound is not given again.
* **The narrator's cast entry (format 3; removed in pack format 4).** Pack format 4 has no cast gear (X1 removed `packs.castGear`; a format 4 cast member's keepsakes become gear at the join, RPG.md "The pull"), so the cast entry has no `Gear:` line. Before it, while the person was not in the party the query `packs.castGear { name }` answered
  `{ name, line: "Gear: Cane Sword, Oak Buckler", items }`; the cast entry that names the person (NPC State Delta's) added `line` as one
  short line in its static part. It answered null once they are in the party, with no gear, so the prompt
  is byte-identical then.

## The roster (2.18.1)

Members of the party own and wear their own gear, so something has to say who the members are. The RPG answers two queries from its Character blocks
(`src/v2/lean-rpg/roster.js`), only while the RPG is on:

* `party.actors` → `[{ id, name, pc? }]`: one actor per Character block that is in the party (a companion who left is not on it), in block order; `pc: true` on the
  reader's own. (`party.levels` → `[{ id, name, level, left }]` lists the same ids with the sheet level and the members who left; MODULES.md §E; `null` with the RPG off, `[]` when there is no Character: a consumer treats `null` as "no answer".)
* `party.pc` → `{ id }`: the reader's own Character: the one named like the persona (the same name, or a first name that means only them), or the only Character; with several and
  none named so, null (nothing guesses who the reader is; the rolls fall back to the first block themselves, and the screens call the bag by the persona's name). Only the id: the
  header keeps the persona's name.

**The id is the block's, never the name's.** It is `ac_` and 8 base-36 characters worked out from the Character block's module id (`actorIdOf`, e.g. `pack.chat/mara`),
so a rename, a rebuild, a reload, a swipe or a Re-read give the same one. A pack's cast member that joins is a block like any other: `+ party Mara` makes `pack.chat/mara`,
and its actor is the owner of their signature gear, found by that id (`gearOwnerOf`, data-modules/part.js), on join, on leave (`inventory.stow`) and on return.

**A Character who is removed** (`dm.remove`) leaves nothing filed under their actor, or a block made later under the same name would inherit it: in the remove receipt
`inventory.release` takes their pieces off, moves them to the party bag, clears their bound mark, and gives what was set aside for them (`kept`) to the bag the same way
(plain items, condition kept; nothing runs when they held nothing).

**An older roster wins.** Both queries are registered as *fallbacks* (registry.js: `fallback: true` on the function): they take no ownership of the name, so a module that
answers `party.actors` itself (an old RPG Battle chat) is the one asked, whichever registered first; the RPG's own answers only when that module is held back, its feature is off,
or it answers null or an empty list. For such a module the join finds the actor
by the block's id when it lists one, else by the member's name (as 2.18.0 did).

**Existing chats.** Nothing is moved: stacks owned by `party` stay the party bag, which is the reader's own Character's (`party.pc`, shown as "the main character first" in Equipped
by). A member's gear becomes theirs only when it is equipped to them from Edit (`item.equip` with `transfer: true`) or granted on join. A chat made by 2.18.0 replays byte for byte
(the stored receipts are applied, not rerun; a join that gave nothing, "no party roster", stays as it was); the first new action runs on the new rules.

## Your own gear: the starting kit

The reader can set equipment up by hand. "+ Add item" opens the form (Name, Count, Kind, Note; for Equipment also Slot, Rarity, Equip on) and the Edit of a
piece the reader added shows the same fields.

* **`inventory.add { name, qty, note?, kind?, slot?, rarity?, equip? }`** (the reader's): `slot` is one of the eight places (an accessory takes the place
  named when free, else the other one), `equip` the owner who puts it on (granted and worn inside the same command, so a refusal adds nothing). A new def gets
  the words as given and is marked `hand: true`. A def that already exists (a pack's, the story's) keeps its own words.
* **Kind = Equipment always makes equipment.** When the name already has a definition that is not equipment (or the reader's own equipment with no slot, and a
  Slot is chosen), the def is remade as equipment inside the same add. Allowed only for a `story/` def with no stack the story gave and none bound: a def
  marked `hand` while only the reader's stacks of it are held, and an older def not marked `hand` only when no stack of it is left. Anything else is refused:
  "<name> is already in your things as <kind>, … Remove it first and add it again, or give this one another name."
* **A slot is needed.** Equipment with no Slot chosen, no slot word in the name and no slot on its def is refused.
* **The starting kit** is open while the line of history is only the opening greeting (`env.readers() === 0` and `env.greetingOnly() !== false`). Closed:
  Rarity above Common is refused ("Rarity comes from the story after the first message.") by `inventory.add` and `inventory.edit`. A saved character's starting
  things (`starting: true`) keep their kind, rarity and slot only while the kit is open; later they are Common and a Problems line says so. After the kit a name
  that a story or pack piece already has (equipment, or above Common) is made as the reader's own Common piece named "Your <name>". `gear.view` answers
  `kit: { open, empty? }`.
* **`inventory.edit { stack, kind?, slot?, rarity? }`** changes a def marked `hand: true` that has no story-given stack and is not bound or a pack's. Kind may
  change at any time: Equipment later means Common (or the rarity asked, while the kit is open) and a Count above 1 becomes separate pieces; leaving Equipment
  drops the slot and takes the piece off. A slot that no longer fits takes the piece off.
* **Slot of story and pack gear.** `inventory.edit { stack, slot }` with `slot` alone (a place, or '' for none) works on any equipment: kind and rarity stay.
  It goes on the definition, so every piece of that item changes; it is refused while any piece of it is a cast member's. The soak is held to the new slot's
  cap. The edit's replay guard holds every piece of the item, so a Re-read that changes them leaves the edit off and lists it in Problems. A Save that takes
  the edited piece off and also renames it onto another item is refused. `gear.view` rows carry `slotEdit: true`.
* **A story item's kind.** `inventory.edit { stack, kind, slot? }` turns a `story/` definition that is not the reader's to remake from goods into equipment or
  back (`kindEdit: true` on its `gear.view` rows). To equipment: the slot sent, else the name's; with neither it is refused; it comes out Common with no soak.
  A counted stack becomes one piece each (at most 12), each keeping the owner, note, origin, story mark and condition. To goods: it gives up its slot and soak
  and is taken off. A rarity in the payload, another kind or a new `qty` in the same Save are refused, and so is a cast member's piece. A pack's item keeps its
  kind. The replay guard (`kindPieces`) holds the definition's gear words and every piece.

## Soak and load weights

- **Soak per piece (rarity never sets it):** an item's soak is its definition's `soak` (default 0): a pack item's `soak` (0 to 2), a story line's `soak: N`, or
  the Bag Edit's Soak (`inventory.edit { stack, soak }`, any time, on the definition; a value over the slot's cap is refused). The caps: **body 2, off-hand 2,
  head 1, cloak 0, feet 0, accessory 0**, a weapon 0. A piece below condition 40 gives none. `inventory.gear` and `gear.view` carry it.
- **Load weights:** a unit of an item weighs its definition's `weight` (0 to 99): a pack item's `weight`, or the Bag Edit's "Weight each" (`inventory.edit
  { stack, weight }`). With none it weighs its default: equipment by slot (weapon 3, body 5, off-hand 4, head 2, cloak 2, feet 2, accessory 0, no slot 1), a
  quest item 0, paperwork 0 (goods or material whose head noun is in `GEAR.paperwork`), anything else 1; coins always 0. A story line or a hook never sets or
  raises a weight.

## Replay

Everything is derived from the inventory slice and its condition events; a swipe, a delete, a Re-read, a rebuild and a reload give the same answers.

## In the rolls (the built-in RPG)

The built-in RPG's fights add a worn piece's soak and wear it (`board/v1-kind.js`, `gear.wear { recorded: true }`, accepted only from the RPG's own call or a
module standing in for it). Legendary is a lasting flag: once a quest is completed or a fight against a group at least 10 levels above the party is won,
legendary item lines stand (`inventory.legendEarned`, derived from the chat's record; `story.legendaryEarned` is asked first).
