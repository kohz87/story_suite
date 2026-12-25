# Arsveil-Type0

The sandbox version of [Arsveil](../../examples/packs/arsveil/pack.json) ([`examples/packs/arsveil-type0/pack.json`](../../examples/packs/arsveil-type0/pack.json), world pack format 4, version 0.1.34). It is made for long play that follows its people and skips time. It uses the same game pack as Arsveil, [`ersveil-game`](../../examples/packs/ersveil-game/pack.json) ("Frontier rules"). Arsveil itself is unchanged.

To get the cast's portraits, import the zip, [`examples/packs/arsveil-type0.zip`](../../examples/packs/arsveil-type0.zip): it holds the world pack, the eleven cast portraits, one of Moonlily in her moon form, the 52 portraits of the named lore figures and the game pack. Importing `pack.json` alone brings no pictures.

The 52 named figures of the lore (the Emperor, the princes, the guild and temple heads, Velmar Stroud and the rest) carry their picture and their full names (pack 0.1.10). Their pictures are not shown until you meet them: when the story makes a dossier for one of them by one of those names, NPC State gives it the figure's picture, unless it already has one or you removed it. A chat begun on an older version gets them once the pack is imported again from the zip.

Money (pack 0.1.11): a medieval scale, about ten times lower than before. A laborer earns 1-3 copper a day, so most people live on copper and a gold coin is one to three months of work. Guild contracts pay by letter F 2 copper to 3 silver, E 2 silver to 1 gold, D 1-5 gold, C 4-25, B 20-150, A 100-800, S 800 and up; wages, mercenary pay, Depths permits, Bluewatch fares and property prices came down by the same factor (a village cottage 5-20 gold). The lore entry "Coin on Hand" tells the narrator how much coin a purse, till, strongbox or vault holds. Item values and the game pack's starting 40 copper are unchanged: they already fit the new scale.

The Auvoth Depths (pack 0.1.12) are a stack of worlds, not a cave. Each band is its own world with its own sky, light, weather and life, and each deeper band is stronger than the one above: the Lanternwood forest (F-E), the Underbright Sea (D), the Glasswind Steppe (C), the Tempest Reach (B), the Silent Courts (A), the Whitefire Expanse (S) and the Root (SS, SSS at the bottom). The new lore entry "Depths Bands" holds the ladder and comes in when a band is named. The Depths places sit on their own map layer, "the worlds below", with their own weather (no cave draughts, no surface snow). A seal breach is one world breaking through into the next, and Annet runs the lamps on the gate-stairs between them.

The Depths feed Auvoth (pack 0.1.13). The city is too far north to farm; Guild provisioner crews bring up game, mana-moss and fruit from the Lanternwood and fish and pearl-shell from the Underbright Sea every day (lore "Depths Harvest"). When the seals strain, from December 611 on, the Seventh Seal Court shuts the gates, the harvest stops and bread and fodder cost double across the Auvoth Compact ("grain-dear"). There is no set length: the hunger lasts while the gates are shut, ends if the Sealwardens hold the breached seal, and otherwise ends when the story opens the gates again.

Every place has a note (pack 0.1.14): a line on what it is and what you find there. Tap a place on the World map to read it; the narrator is told it too, for where you are and for places just mentioned.

All 36 capitals and cities have lore of their own (pack 0.1.16), and 135 towns, ports, villages and camps a short entry each (pack 0.1.17); districts, forts, dungeons and wilds have their map note only. Regions, and places that differ from theirs, say what they make and lack (pack 0.1.17). Since pack 0.1.18 regions, wilds and dungeons name their beasts, the cities a shop or two, and two entries give everyday prices and typical Guild jobs; all are examples, not limits.

Thousand Sails (pack 0.1.15) is a capital: the River Council's seat, with eight districts, lore for the city and for Hulkrow, and four events of its own. After importing a new pack version, press **Update the lorebook** in Settings › Packs, or the narrator keeps the old lore.

Every ward of a town has its own point (pack 0.1.26), so the map and the narrator know how far each lies from the centre and which way: Hulkrow is 500 m south of the middle of Thousand Sails. The bands of the Auvoth Depths keep the Depths' one point: they are worlds under one entrance, not wards.

The cast come looking for you (pack 0.1.21). Each of the eleven has a few things that draw them: a region (all but Solenne, who has never walked a road), a power or a person, a kind of trouble. Someone you have not met yet may set out when you are in that region, or when one of your open threads names it, and arrives after a real journey; before 1 October CY 611 nobody does. Each also has likes and dislikes, which go into the dossier when you first meet them; the reason is kept with each but not shown (someone you already know keeps what the story gave them).

Late summer 611 and companions (pack 0.1.25): a story that starts earlier hears two notes before 1 October 611, the early flood and the Depths pressing (15 August) and the Crown Keep closed with Prince Elwin gone from court (1 September); a story that starts on 1 October has both as facts from its first day. The Emperor's Chamber now opens at the Crown Keep once it is sealed (or to whoever knows its last visitor). Eight lore entries, "Companions: …", say how two of the cast get on when both are named in a scene. Clover no longer favours you from the first reply: she picks a favourite in play. Only new chats get all of it; people already met in an older chat keep the wording they were met with. Everyone knows Crown Prince Elwin, born in 587, as the Emperor's acknowledged eldest son and first heir; from September 611 the narrator also knows that the Crown Keep closed for the Emperor's health and that Elwin is no longer seen at court.

Signs (pack 0.1.24): each gated secret of the cast carries a `sign`, one small thing about the person that can be noticed before the secret comes out and that has harmless explanations too. Most can be heard, felt or smelled, not only seen. They show only while Let people tell their secrets and the World pulse are on. The pack needs a Story Suite that knows the field: 0.1.12 and earlier leave out all eleven people when they read it.

## How it differs from Arsveil

- **No dated plot, but the plots are there (pack 0.1.32).** Arsveil has 366 world events over about ten years; Type0 has 318. Its great storylines (Highmark's throne, Ardelia's election, the silent bells, the drowned ledger and the debased coin, the unpaid forts, the sea tithe, the Glass Cough and its cure, the clans' Muster, the deep roads, the north, the long winter) came back without their calendar. A first chapter waits for a cause (a divided court, a hard winter, a growing wild, another trouble) and then comes by chance; a later chapter comes a while after the one before it, and never if that one never happened. Trouble of a single place comes only while you are in its region or the next one, regional trouble is three times likelier there, and a great scene (a vote, a trial, a mutiny) waits a while for you to come near and then happens without you. The world's own turns wait for nobody. Left out: the chapters from year six on, and three events that Type0's own cast or Bluewatch's standing contradict.
- **Local troubles wait for you.** One that belongs to a single town or site (the palisade vote at Bluewatch, the scratching under Auvoth) comes only while you are there and its other conditions hold, however long that takes. None of the Bluewatch village ones comes while the village is fallen.
- **Wider troubles do not wait.** Most happen whether or not you are near, on a day nobody knows beforehand: many within the first year or two, sooner where you are. In a story that starts before 1 October CY 611 those years are counted from that day, so none of these comes early; the smaller, recurring happenings do, as news only (below). Others wait for the state of the world, such as the season or how far the wild has grown. Three discoveries (in Highmark, near the Startrace Tower and in the far north) are the exception: each waits until you go there.
- **The wild moves both ways.** It grows while the wildzone pushes on Bluewatch Reach, and in spring, summer and autumn when too few hunters work the deep edge, faster while you are away from the Reach and its neighbours; hard winters thin it. In a prologue it does not move before 1 October CY 611, and is then where the pack starts it. (In a prologue begun in an older version it does move, and the usual autumn Thinning culls it each year.) Once your name is known in Bluewatch Reach, hunters muster to cull it each season, wherever you are, until the story drops that renown.
- **Bluewatch can still fall**, but never before the first Thinning on the start date, nor within 30 days after it, and only if the wild grows far past where it starts. The northern families arrive first, as a warning, at least 30 days ahead. The Fall can then come while the wild is pushing on the Reach, whether you are there or not. A neglected frontier can lose Bluewatch within three years of the start date, though often it does not; a defended one holds. A chat that already lost Bluewatch before the start date under version 0.1.2 gets no Thinning there, then or in later years.
- **The ruins are not forever.** If the rebuilding fails and the ruins are left to the wild, settlers can go back from two years after that. It comes on a day nobody knows beforehand: much sooner if you keep a base at Bluewatch Village or your name is known in the Reach, and slower while the wild is pushing there. It lifts both the fallen village and the breaking wild.
- **A yearly round.** The Thinning comes to Bluewatch Village each autumn, one a year. Before CY 611 it is the usual hunting fair, where only free citizens register at the Guild desk; it culls the wild and ends the push on the Reach (in a new prologue it is news and changes neither). The Thinning of 1 October CY 611 calls the first Open Muster, and from CY 612 the Muster comes back each autumn (the 612 one needs the world tempo at about 1.4 or lower). There are fairs there in midwinter and spring (none while the village is fallen). One distant war opens in the south in the first year. Most other background happenings are Arsveil's.
- **Play can be closed again.** The templates that end a war crown, a regency, a siege, pressed slaves, refugees, raiders or a long festival work from the start, not only from CY 615.
- **Nasai starts at Bluewatch Village.**

A new story begins as in Arsveil: the Adventurer Guild office in Bluewatch Village, 1 October CY 611.

## Two ways to start

The pack carries two greetings for a character card. To make the card, open the pack in the Pack Studio and choose **Export card**. The card holds the greetings, not the pack, so install the pack too.

- **611 waking** (the first message; pack 0.1.31): Fowlers' Camp, in the reeds 6 km east of Marshledger (a place on the map since 0.1.34), 1 June CY 611 at 05:00. The night of the two eggs in 593 went the other way: the drakelings bit, you were starving, and you ate them. Taken for dead and rolled into the river, you lay eighteen years in the silt of a fish-weir below an abandoned fowlers' hut. You wake at 52, looking 35, still Hollow-born, in a body remade tougher than any man's, with rotted rags and an empty purse. The Thinning opens four months later, and none of the cast can be met before then.
- **593 prologue**, the Hollow-born opening (pack 0.1.20, in CY 593 since 0.1.25): Hulkrow, 1 September CY 593 at 02:00. You are 35, dying of a fever, and find two smuggled eggs. They hatch, and from that night you do not age. You start with nothing but filthy rags and an empty purse. The opening sets all of this by itself, from the first reply on: your age (35, counted on from there by the story's clock), an old bite scar, the rags, the empty purse, and a lasting note that you have looked 35 since September 593 and do not age. The narrator is told it on every reply and can never change the note, so nothing needs to go into your persona. A card made before this does not have it: make the card again (**Export card**, or **Make a card from this pack** in Settings › Packs) and start a new chat with it. The lore "People Who Do Not Age" says how the world takes it as the years pass.

To pick it, swipe the greeting before you send your first message. After that, the start is fixed. Earlier packs had other openings: the Guild office at 07:00 and Hulkrow in CY 599 (up to 0.1.21), and the gate of Bluewatch on 1 October CY 611 (0.1.22 to 0.1.29); a card or chat made with them works as before.

Each greeting begins with a start line that gives its date and place. The line is hidden: neither you nor the narrator sees it as story text. It takes effect when you send your first message; until then the greeting's card shows it, and its **Set start ›** button changes it (the Bag shows the purse and clothes it gives too; the other screens show the pack's own start).

In an early opening the cast waits: none of the eleven can be met before 1 October CY 611 (pack 0.1.20, `appears` in the cast). From that day they live as in the main opening. The lore is written as of CY 611, and tells the narrator so: in an earlier year people are younger, and what has not happened yet is not mentioned. Twelve or eighteen years is farther than one time jump can go at the usual settings: raise **Longest time jump** (it goes up to 3650 days) and skip at least twice.

**Before 1 October CY 611 the world's events are news.** In an early opening markets, raids, feuds and the yearly Thinning still happen as often as ever and you hear of them, but they change no score, power or place, and nobody is moved or killed by them. On 1 October CY 611 the world stands exactly as in the main opening, whatever you heard before, plus what your own story did: your name, your holding, the people you met and the conditions your story set stay. The one happening of those years that counts is the rumour of the Open Muster (below), because the pack gives it a date. A chat begun in an older version keeps what its events did.

## The Open Muster

- **Only free people can register with the Guild.** A branch desk asks to be shown that you are free.
- **The exception is Bluewatch's Thinning fair.** From the Thinning that opens on 1 October CY 611, the desk calls an Open Muster each autumn: anyone may register, free or not.
- **The rumour comes first.** In a prologue chat, word of the Muster starts running at Bluewatch Village on 1 February CY 611. As news it reaches you by courier time from there to where you are: at once at Bluewatch, and later the farther away you are (often weeks). A place the story puts inside a map place, or in a region of the map, counts as on the map. Anywhere else (a name or a region the map does not have, or no place yet), world news is what it would be at a map place the story has gone to or described: usually the one that came onto your map most recently. Going back to an earlier one does not by itself change that, though a change to its entry on the map can. If the story has gone to or described no map place, world news is held there; once news can be heard, it arrives by courier time, and what is already due arrives then. The hidden lore does not wait for the courier: from 1 February the narrator can be told about the rumour wherever you are. A chat that starts on the start date never hears the rumour: it begins when the Muster is already real, and the narrator gets the hidden lore on the Muster itself.
- **Getting there costs a lot.** The ways in are the barge from Glassdock and the frontier road from Auvoth, both dear in Thinning season. The Reedmen will carry anyone on credit.
- **Nothing forces you to go.** Set out at any time in CY 611, to arrive by 1 October or on the day, or not at all. The news is the only pull.

The narrator gets hidden lore only a few lines at a time. While both Muster entries are open and nothing else takes the room, both arrive whole, in either order. Each secret entry reaches the narrator whole on its own. The longer ones (the Iron Archive, the Shared Root, the Northern Tap, the Emperor's Chamber) open with a short paragraph of their truths and open questions, which arrives whole even when another entry takes most of the room. The two public notes of 611 (the Crown Keep closed and late summer 611) come after every rarer entry, and the Thinning or Auvoth in your message does not put the late-summer note first. Naming the Crown Keep, Elwin, Reinmar or the succession puts the Crown Keep note first (inside the Keep, after the Emperor's Chamber); naming Fenwald, the northern tap, the Hollow Aurora or Veyr's sealing records does the same for the Northern Tap. The rumour of the Muster is told as something that was said, so it still reads true once the Muster has opened.

## What your deeds can start

The narrator can note these on its world line, only for what happens in the story, and each stays until the story clears it. More happenings can then follow.

| Condition | Where | Means |
|---|---|---|
| `renown` | region | your name is known there (it also rallies hunters in Bluewatch Reach) |
| `wealth-talk` | region | word is going round that you have money |
| `ledger-crossed`, `church-crossed`, `reedmen-crossed` | region | you have openly crossed the Grey Ledger, the Church or the Reedmen there |
| `base-raised` | place | you keep a base there that is meant to last |
| `great-work` | place | a months-long work of yours is under way there |
| `ward-in-care` | place | someone you are raising lives there |

With Your Holding on, founding a holding and claiming a seat bring their own visitors later.

The pack's lore also tells the narrator when to set and clear each of these.

## What the lore adds

- Each of the 38 powers has what it wants, what it does about it and what would make it notice your party.
- The narrator is told that the world has no set plot, and has a short guide to foe kinds.
- Someone who joins you in play (a found child, a hatchling, a tamed beast, kin) is covered by one always-on line in "Causality and Pressure": ordinary until play earns more, growing with the calendar (pack 0.1.7; the four lore briefs it replaces are gone).
- The Guildmaster of Auvoth has a name and a note of their own, Velmar Stroud (pack 0.1.9): a farmer's son who climbed to S-rank, born to no house and sworn to no crown. The note comes up whenever the story says "Guildmaster" or his name, and the Auvoth note names him too, so the narrator never makes up another.

## Settings to use

| Setting | What to set |
|---|---|
| World events | **On.** It is off until you turn it on, and a character card cannot turn it on. |
| Your Holding | Turn it on when you start building a company, fief or house (see [questions and answers](../FAQ.md)). |
| Longest time jump (Calendar) | 90 days for everyday play; 365 for a campaign with long skips. It limits how far one reply can move the date. |

On the skipped days of a long jump the world does not know where you are, so a happening that waits for you to be somewhere can only come on the day the jump ends, and nearness does not raise any odds on the days before it. Several jumps of 30 to 90 days read better than one of a year.