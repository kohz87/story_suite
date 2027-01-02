# Changelog

What changed in each release, in short. The full record of every change is in [the detailed changelog](docs/history/CHANGELOG-detail.md); the three old extensions' history is in [docs/history/](docs/history/).

## Unreleased

- Arsveil-Type0 0.1.39: the Grey Ledger's people are known by their good grey coats again, whichever opening you start from.
- Arsveil-Type0 0.1.38: at Bluewatch's Open Muster the Guild, the Watch and the Grey Ledger each want something from the newcomers, and the story knows it.
- Arsveil-Type0 0.1.37: the Thinning is told as what it is to those who come, a chance at a new name and life, with runaways among the new hands at the Open Muster.
- The story now knows who lives in a town close by, or one you name in your message, so it uses the world's own people there instead of making up someone new.
- Someone from the world pack who comes and goes within one reply now gets their full card, and one you removed comes back with it when the story brings them in again.
- The story is now told the date with every reply. A new game with no plots yet was not, so people could name a wrong day.
- Dice before a reply now go by your lasting note too: a strength that is always on counts without being named, so what it makes easy needs no roll.
- An opening can now give you starting skills and items: add `skill:` and `item:` to its start line, or `skills` and `items` to a pack's greeting. They are there from the first reply, and You and the Bag show them before it.
- Tracking model: a mount's new pregnancy no longer replaces the description of how the animal looks.
- Map: a spot the map has to guess now lies on the side of town its name tells, such as a North Gate, and a place written with or without "The" is no longer added twice.
- Pregnancies are tracked for mounts, creatures and people: who by, how far along and when due, with a nudge to the story near the birth. See and edit them in the Bag, a dossier or You.
- NPC State: filling in someone new reads only the reply that introduced them, or further back if they were named earlier. It uses far fewer tokens.
- NPC State: filling in someone new now waits until the tracking model has saved, so the same request is no longer sent twice.
- Arsveil-Type0 0.1.36: seven lore entries no longer appear for everyday words, such as Queen Asta's entry for anyone called Asta.
- NPC State: when several people are due a Refresh after a reply, one model call now covers them all, and it waits until the tracking model has saved. Far fewer tokens are used.
- Map: while you travel, a new stop the story gives no distance for is guessed on the road you are taking, past your last stop, instead of somewhere beside it.
- Map: directions like "south-southwest" are understood, in the story and in a place's Edit; before, a place told that way stayed where the map had guessed it.
- Tracking model: it now sees what lies on a cart or mount left standing in the town you are in; before, goods sold or used off a parked cart could stay in the Bag.
- Bag: when the story remakes a thing (a bow rebuilt around steel, shards joined into a ring), its description can change with it, and the tracking model is told to give it its new name.
- Tracking model: with a very full Bag it now sees everything you own; before, things late in the list were not shown to it, so what you used up or melted down could stay in the Bag.
- World: a person whose place is a long description no longer stops the world from noting where people are.
- Feelings in a reply's changes: a second big moment in a day now says it counted as a smaller one and what is saved, and a feeling stopped at a gate says which kind of moment opens it.
- Tracking model: with its items switch on it now also notes what new places are and where they lie; the story model only says where you are and what kind of place it is. Places the map knows are never changed. At a place the map only guesses, the story is asked to mention where it lies.
- Map: a landmark line with a distance now moves a guessed spot that was drawn inside a town by its name alone, like a road named after the town.
- Tracking model: things packed before you set out are taken from home, no longer doubled. Notes on things you put down are kept, and heavy goods get weights that match each other.
- Trips: a horse or cart left in another town no longer sets your pace, and a ride already on the road ("Bluewatch Frontier Road") counts from where you set out instead of being refused.
- Bag: when you leave some of a thing at a place, your loose ones go first and those packed in a bag stay packed. The tracking model keeps a kit as one item, its parts in the note.
- Models page: the separate tracking model can keep items and mounts too (a new switch, off by default). The story model then only writes coins, and says plainly in the story what changed hands.
- Map: miles are read, distances by road are no longer drawn too far, camps named with a dash keep their own place, area names stop turning into towns, and guessed spots stay inside their town.
- Bag: each companion has their own purse, shown first in their Equipment, above their keepsakes. Coins you give them go in, coins they give you come out, and you can set it in the Bag's Edit.
- Bag: things picked up and loaded straight onto a cart or mount no longer take along the same thing you carry.
- Tracking model: when a reply writes no item line, it now notes which of your things were moved, loaded or used up. It never adds new items or coins.
- Travel: the narrator is told when a road goes straight to the next place, with no town or outpost on the way.
- Arsveil-Type0 0.1.35: Wolfmere Outpost's note says it lies on the road from Shorn to Auvoth; import the pack again to get it.
- People: a feeling that counted in full no longer says "held at 7"; Changes says how much is saved towards the next point.
- People: a repeated gift, praise or flirt now saves up a small part of a point instead of giving nothing, and Changes says which repeat it is.
- Moods: "pleased", "thrilled" and "shaken" replace "proud", "triumphant" and "frightened", which often did not fit.
- Bag: when the story puts something into a bag you carry, or takes it out, the thing moves; it is no longer lost or made a second time.
- Changes: once a day's full relationship moments are used, the line shows the part a moment still gave and what is saved, not "nothing moved".
- Mounts: a horse or cart left somewhere is with you again, load and all, once the story says it came along to the next place.
- Bag: a cart or mount the story puts inside a bag you carry stays with you, so what is on it can still be used and moved.
- Bag: things left at a spot outside town are in reach when you go back for them, even when the story names the spot more briefly than the map does.
- Map: a place the story added can be removed: tap it, Edit, Remove from the map. Your world pack's places, where you are now and towns with places in them stay.
- Map: a wild spot the story names under a stretch of country ("Eastern Floodplain / …") now lies where the story says, not beside a made-up town.
- Map: a new spot just outside a town is listed under that town's region, even when the story still names the region you came from.
- Bag: when the story takes something out of a bag to load it on a mount, wear it or hold it, it now leaves the bag instead of staying where it was.
- Map: a spot in a town is now listed under the town's own region, whatever the story calls it, and places already saved under a wrong one are put right.
- Map: the narrator is asked to tell a new place from a known town or district nearby, not from the last stop, so long trips drift less.
- Map: a new place named under its region now lands where the story says, even far from the last one, instead of jumping beside the region's name.
- Your condition no longer stays as first written: the narrator is told each reply to write it anew when it no longer fits.
- Mounts: a horse the story puts beside your character by name now counts as with you, so gear can be loaded on it.
- NPC State: a horse or cart you name stays a mount; it no longer gets a person's profile each time the reply runs.
- Moods now build up and fade instead of starting over with every change, and the story is told each person's mood, why, and to let it show in how they speak and act.
- NPC State: the story model now reads feelings as words, such as "a little trust" or "deep affection", instead of bare numbers, so people stop acting close too early.
- NPC State: feelings get harder to deepen after each gate (25, 50, 75), and a big moment against a deep feeling now hits harder; the dossier shows part-points, such as 36.75.
- NPC State: on a long day, relationship moments past the daily allowance still count for a fifth and add up, instead of being lost; feelings that run deep are as hard to move as before.
- NPC State: someone first seen only by name now gets their role, look and skills when the story gives them, instead of keeping an empty profile.
- Models: a new Tracking connection can write the people notes, inner chatter and choices after each reply, so the story model only writes the story; off until you switch it on.
- Arsveil-Type0 0.1.34: the marsh opening starts you at the Fowlers' Camp, now on the map a short walk east of Marshledger, not in the town; make the card again to use it.
- Arsveil-Type0 0.1.33: the marsh opening is less than half as long, so play starts sooner; make the card again to use it.
- Arsveil-Type0 0.1.32: the great storylines of Arsveil are back without set dates; each starts when the world gives it a cause, and local trouble waits until you are near.
- Arsveil-Type0 0.1.31: a new first opening, waking in a marsh by an abandoned fowlers' hut in June 611, takes the place of the Bluewatch gate; make the card again to use it.
- NPC State: mentioning someone's age, their knee-pads or a blush in a look line no longer wipes or replaces their physical description.
- Bag: a horse's or cart's description can now be 300 characters long instead of 160.
- Bag: an item's description can now be 300 characters long instead of 120, in the Edit window and when the story writes it.
- NPC State: a new outfit no longer wipes the eyes, hair length or figure of someone described as "eighteen-year-old"; whatever the story does not mention again stays in their Look.
- World events: when the story plainly says a town has fallen, the world now knows it, so the same fall does not come a second time; once the story says it was rebuilt, it can fall again.
- Arsveil-Type0 0.1.29: if Bluewatch falls in your own story, its survivors now turn up as they do after the planned fall; import the pack again.
- Bag: when the story puts things down at your base, or hands someone your bandages, without saying how many, all of them go; before, only one did and the rest stayed with you.
- Map: a new place inside a town goes where the story says again, such as "in town 120 m east of the Watchhouse"; before, words that began with "in town" were passed over and the spot was a guess.
- Bag: a wagon you left in another town, or one stolen, impounded or ridden off, no longer gives its goods when the story uses some up; if the story uses more than you carry, the rest comes off your wagon in town.
- Bag: when the story takes something off your wagon, it now leaves the wagon; before, new ones appeared and the wagon kept its own.
- The narrator is now told what your wagon carries while it is parked elsewhere in the same town.
- Changes under a reply: the "now" number matches what you carry, and a new count at a place shows too, such as "−3 Rations · now 3 at Loft".
- Bag: when the story unloads your wagon, it now works wherever in town the wagon stands, such as "in the slot east of the stores"; before, the goods stayed on the wagon and the line was refused.
- Changes under a reply: food and goods used up or topped up by a new count now show, such as "−4 Road provisions · now 24"; before, only things gained or lost outright did.
- Map: the way the narrator is told says where it goes by ship, ferry or air, keeps hidden paths to itself, goes at the pace of the trip you are on, and no longer takes a person's name for a place.
- Map: a spot you edit out of a reply stays on the map while the story still uses its own name alone, such as "Deep Cave" for the cave in Sails.
- Bag: a horse or wagon left at another spot of a town no longer counts as with you because the names share a word, and a place you type in the Bag's Edit for one keeps the words you gave it.
- Mounts: "at the inn (named The Brass Eel)" no longer gives your horse the inn's name, and "(You riding)" or "(your name's mount)" counts as with you again.
- Bag: food and goods on your wagon are used up and sold again when the story says so on the road or outside a town; before, a long description of where the wagon stood could make its load out of reach.
- Map: when you or the story name a far place, the narrator is told the way there, stop by stop with the days, before you set out; before, it could make up a road. "Bluewatch" now also means Bluewatch Village.
- Bag: horses and carts left at one place now stand together under that place's own name, and when you are there their load is at hand; before, each had a place made of how it was, like "rested in the pen".
- Mounts: when the story names your horse, the Bag now takes the new name and keeps its load, rider and place; the narrator's old name for it still works, also after you rename it by hand.
- Mounts: a horse, mule or cart now has a description, and an animal an age that grows with the story's date; the Bag shows both under its name and its Edit changes them.
- Bag: several things the story gives to someone you know who is not there now stay in your Bag, and the Problems list says so; before, they were gone and nobody had them.
- Map: a place you edit out of a reply now leaves the map when the reply is read again, unless something else in the story names or uses it, or you changed the place yourself.
- Map: when you say where a whole town lies from one of your wards, the spots in town keep the distances the story gave them.
- Re-read: a building you entered in town stays in that town when its reply is read again, also when the reply ends with a long time skip.
- Re-read: a reply that gave you a thing and also left it somewhere no longer loses everything that reply gave when it is read again.
- The narrator now gives every new item a weight, small ones too, by a fixed scale of examples; documents, pages and envelopes weigh nothing.
- Editing a wild place on the map now shows where it lies when the story gave its distance and direction on a landmark line.
- When the story leaves out where a new wild place lies, the map now asks the narrator for the distance and direction on the next message instead of keeping a guess.
- Map: zoom in on a town and it now grows to its true size, so its wards, spots and camps end where they really lie, with a small scale bar; a place the map only guessed shows as an empty dot.
- Map: a camp near your town is no longer drawn past the next town: the map keeps the true order of distance, zooms in closer, and opens on your town with its wards spread out and the camps round it.
- Map: "about 12 km north of", "12 kilometres" and a full stop at the end are now understood when the story or you say where a place lies.
- Map: a ward or a lone place told from another ward now moves with it too, and your own "Km per map unit" is used for every distance, on the page and in what the narrator is told.
- Map: zoomed out, a camp just outside a city no longer drifts to the map's edge; it goes into the city's marker until you zoom in.
- Arsveil-Type0 0.1.28: seven street notes no longer say a ward shares its town's point; import the pack again.
- Arsveil-Type0 0.1.27: six districts lie where their streets say: Lockhead, River Yard, Charter Rise and Westgate nearer the centre of Thousand Sails, Red Lock Quay and the Oasis Gate; import the pack again.
- Arsveil-Type0 0.1.26: every ward of a town now has its own place on the map, such as Hulkrow 500 m south of the centre, so distances and directions told from it are right; import the pack again.
- Map: a spot told from a ward, such as 150 m east of Hulkrow, now hangs by that ward and moves with it, and its sheet says the exact distance; only a place the map guessed says it is not known yet.
- Map: a place whose position was a round number can be given a new "Where it lies"; before, the second change could be refused.
- Travel: going by land beside a river now takes a walk's, ride's or wagon's time, not the boat's (Thousand Sails to Oxbow Court: 5 days on foot, 3 by boat), and a camp off the road is as far as the map says.
- Map: a new place now lies where the story says, such as 12 km north of the city or 300 m east of the locks, and a camp out of town is no longer drawn in the town's ring.
- Map: a place's Edit has "Where it lies": write "300 m east of Lockhead" or "12 km north of Thousand Sails" and the map moves it there.
- Map: a new place outside any town, such as a camp off the road, is marked "you are here" as soon as the reply arrives; before, the mark was missing until your next message.
- Bag: a Weight column shows what each line weighs, each bag, mount and cart shows what it holds of its room, and the Edit can set an item's weight, such as "weight: 6".
- Skills: training over a time skip now pays 10 points a month (at most 360, both settings), shared by sessions; no skill earns more points than its sessions, and training alone stops at Expert.
- Bag: a bag or box named after one of your skills now holds what the skill says, such as "holds 50" or "20 more per rank", and grows as the skill's rank does; the Edit shows where the number comes from.
- Bag: anything used up (flasks, loaves, arrows, potions, torches) is counted by its pieces, so using one leaves one fewer; only things with no pieces, like a sack of grain, keep a note of how much is left.
- Time skips: after a skip of a month or more, the next reply lets the time show: someone you knew has moved on, news of the region, what your own life built up; secrets waiting for a clue can bring one sooner.
- Secrets: a new setting on the Story page, Secrets in play at once, lets the Director keep 3, 4 or 5 people's secrets ready to come out (3 by default); it still brings in at most one a reply.
- Background lives: the people who get on with their goals when a day passes are now spread over time, one you saw this week, one from some weeks ago and one from long ago, so old faces stay part of the story.
- Checks: the narrator now names a task by the rank it takes, novice to legend; a task below your rank in that skill just succeeds without a roll, and an Expert or better who fails is never shown fumbling.
- Dice: when the pre-roll check times out or fails, rerunning the reply now tries it again, instead of stopping at the dice every time until you reload.
- Secrets: a newborn, a toddler or an animal is no longer given a secret or asked to tell one until they grow, and a secret whispered across a long "she breathes" line now counts as told.
- Bag: when the story gives you something new and heavy, such as a bathtub or a camping kit, the narrator now says what it weighs, so it counts against what you can carry; you can still change it in Edit.
- Bag: something heavy the story gives straight to a companion with you no longer counts against what you can carry, and a packhorse, wheelbarrow or anything later made a cart no longer weighs on you.
- Secrets: someone with a made-up secret now shows both of its small clues before the narrator is asked to let it come out.
- Background lives: "Something you did comes back" no longer brings back what someone told or confided to your character.
- Secrets: a made-up secret is now about the person alone, no longer a mirror of your own character's story or troubles.
- Secrets: a made-up secret's clue is no longer dropped for sharing an everyday word with it, and is dropped when it shares a short telling word such as "ear" or "year".
- Background lives: "Something you did comes back" now brings back only what your character did, never someone's own confession or deed.
- Secrets: a new made-up secret is now written knowing the others already in the story, so people no longer all hide the same kind of thing.
- Secrets: the Secrets section lists only the people you have met, with one line counting the rest ("N more for people you have not met yet").
- Secrets: a secret told in two spoken pieces with "he says" or a short tag between them now counts as told, as does a clue shown that way.
- Background lives: the lines for someone from before and for something you did now name your character to the narrator, not the bare word "user".
- Secrets: a pack secret you reworded keeps your words after it comes out, in what the narrator knows and in the dossier.
- Diagnostics: the made-up secrets line now reads "N written, M told. This session: X calls, Y saved, Z failed."
- Secrets: when a new reply arrives while a made-up secret is being written, that person is tried again later and is no longer given up on for the session.
- Secrets: a made-up secret is no longer thrown away because its clues name the person or share a common word with it; one whose clues all fail is kept with none.
- Background lives: someone from before, something you did and a change of heart now come at least eight replies apart, and take turns among themselves.
- Background lives: a reply written before the background beats no longer gains one when you Re-read it.
- Background lives: after you delete a reply in the middle, a Re-read of a later reply leaves the people's lives exactly as they were.
- Arsveil-Type0 0.1.25: a 593 prologue, Clover picks a favourite in play, companions get on (or don't), Prince Elwin is the known heir, and the narrator gets each secret it learns whole when it comes alone; import the pack again, remake the card, start a new chat.
- Skills: the narrator now reads each skill's short description (up to eight or so, best first), so a check names the skill that really covers the try.
- Settings: the "Scene spoilers hidden by default" switch is gone from the Story page; nothing used it.
- Story Director: with Let people tell their secrets on, secrets the story made up for people who matter are told like pack secrets, at most three people's secrets are in play at once, and your own wording of a secret is what the narrator gets.
- Secrets: before someone's secret comes out, the world pulse may show a small clue about them (up to two for a made-up secret, the pack's sign for a pack one), and the Secrets section ticks each clue once shown.
- Director: with "Let people tell their secrets" on, someone you have met may be given a made-up secret of their own, written once by a side call after a reply; the Story page's new Secrets section shows them (blurred until tapped) with Edit, Mark revealed and Set aside.
- NPC State: with Let people tell their secrets on, it keeps back the Director's made-up secrets, shows told ones in the dossier and writes no hidden notes of its own for new people.
- NPC State: a made-up secret you have heard is now kept in mind by the narrator also for someone here who has no meters yet.
- World: a pack secret that comes out, by the story or by Mark revealed, now writes its fact and opens the lore that waits on it.
- World: in an older chat, the next reply opens the lore of secrets that were told earlier; old replies read as they did.
- NPC State: the automatic Refresh ("Refresh every") runs again in one-pass chats, where only your own Refresh button worked. The later fill of empty backgrounds and personalities is back too, also with Auto scan on.
- Bag: "+ item X | from: <spot>" now takes what was left at another spot of the town you are in ("Bluewatch / Stray Oar" while you stand at "Bluewatch / Quay"); another town is still out of reach.
- NPC State: a person's goal is now what they are after over the coming days, not the errand at hand, which goes to their status. Hair that falls "like a veil" is no longer read as clothing.
- Bag: in Edit you can mark a place "| base" as your base (up to 8); away from it the narrator gets one line with a count and a few names, and the Bag tab shows bases first and the other places under a shut "Left behind" with Remove all.
- Bag: each place has a "Make my base" button (a base has "Not my base"), and a base whose header you rename or delete in Edit is no longer a base.
- Background lives: now and then the world pulse brings back something you did, someone you have not seen for weeks, a person's change of heart, or a quiet moment after a tense stretch.
- Inventory: a big bag gets more room in the note (up to 1,000 more tokens at a large Notes per reply), and when something is left out a line says how many supplies and other things the party has in all.
- Inventory: the narrator is now taught to add to an item already listed, keep one entry per food, mark what is stored at a place, write gone the key or paper of an ended lease, and take off replaced clothes.
- Inventory: the story can now take a worn thing off (| equipped: none) or put a held one on (| equipped), yours before a companion's, so old clothes no longer pile up under new ones.
- Inventory: what you left at a place is told in full only while you are there, by name in the same town, and not at all elsewhere; a cart stabled across town no longer makes the whole place count as here.
- Inventory: on a new chat's first reply with an empty bag the narrator is asked to list what the opening says you have and wear; a keepsake a companion also holds as an item is no longer told twice.
- Inventory: the narrator now sees one Supplies line first, with food, fodder, light and medicine wherever they lie (bags, mounts, companions, stored here); a supply is told by its name, never by its note.
- Inventory: after a day passes, the narrator is now told only which supplies were not already changed in that reply, so food is no longer taken down twice.
- Rolls: the pre-roll helper now names the widest plain skill (athletics, animal handling, survival) so it makes fewer near-duplicates, may use a listed skill or a power for you, and sees up to 40 of your skills.
- Skills: you can say two of your skills are one (Edit skills › "Same skill as…"): the practice adds up to the rank's limit, the higher rank is kept, and the old name still finds the skill, so the story no longer teaches it again.
- Skills: the narrator is now told the name of every skill you have (the top eight with ranks, the rest by name), so it stops teaching a skill you already hold under another name.
- Skills: removing a skill in You › Edit now holds when you later delete the reply that practised or taught it (it used to bring the skill back and lose the skill added with it), and deleting the reply an Edit stands on tells you.
- People: a new person's Speech now says how they sound and hold back, plus one line in their own words of at most 12 words, instead of a long quote.
- Diagnostics: Model calls no longer shows the text of a hidden note that is not told yet, in any prompt or answer it lists; each such note reads "(hidden note)".
- Diagnostics: a hidden note stays hidden when NPC State is off, when it was written with quotes, capitals or line breaks changed, and in the Problems card, the Inspector and "Not used" lines.
- Story: a new switch, Let people tell their secrets (Story settings, off by default). On: people who trust you enough let a pack secret slip, one at a time, instead of holding it back forever.
- Diagnostics: while that switch is on, one line counts the people with secrets you have met and how many secrets were asked for, told, held back or missed. No names, no spoilers.
- Story: a new switch, Let world news reach you (Story settings, off by default). On: now and then a reply brings in news of a world event that has reached this place, told by someone there or seen by you.
- Story: a new switch, People live on while you are away (Story settings, off by default). On: when a story day passes, up to three people you have met get on with their goals, and you hear how it went when you meet again.
- Story: with Let people tell their secrets on, a small sign may come before a secret, once for each, if the world pack has signs and the World pulse is on.
- World pulse: a reply in which the Director asks for a secret or for world news has no pulse event of its own, so two things never push in at once.
- People: the dossier editor has a new tick under More, Leave out of background life: nothing happens to that person while you are away.
- Settings: the search also finds the settings of the Story page and of Pulse and checks.
- Diagnostics: while they are on, world news and background lives have a line of counts each, and the first line counts the signs shown.
- Pack makers: a cast person's secret can now carry a sign, one small thing to notice before the secret comes out. The Pack Studio has a field for it, and the authoring guide says how to write one.
- Arsveil-Type0 0.1.24: every gated secret of the cast now carries a sign. It needs a Story Suite newer than 0.1.12: an older one leaves out all eleven people.
- People: in a crowded scene, everyone present beyond the people the narrator is told about in full now gets a short look line (hair, eyes), so the narrator stops guessing them; Kel's silver hair was written dark.

## 0.1.12 — 19 Dec 2026

- Packs: an installed pack is now kept as a file in SillyTavern's user files instead of inside SillyTavern's settings, which it rewrites on every settings save (the Arsveil-Type0 pair took 0.7 MB of it). Installed packs move by themselves on the next load.
- Problems: a note that comes nearly every reply ("Your look was cut to 120 characters") is now listed once, as the newest, and a Re-read no longer lists the same refused line again, so the kept list keeps the real problems (in your chat 85 of 100 rows were these).
- People: a tie with you that the narrator ends (`~ tie Name | with: You | tag: -mentor`) is no longer listed as a problem; it changes nothing, as before.
- Bag: giving several of a thing to someone NPC State knows who is not travelling with you (four sheep-shears to Giles) now takes them out of your Bag, with a note that no keepsake was made; before, the whole line was refused and they stayed.
- Saves: each new in-game day now stores about 14 KB less world-event bookkeeping (empty event rows and spent cooldowns), so a long chat's file grows more slowly. Nothing about the world changes.
- Portraits: someone grown up whose history says they were born or hatched as a baby (a dragon that took a newborn's form) now gets their figure in the picture; a dragon whose look is a young woman is drawn as a woman, not a dragon.
- Map: on a phone, one finger now moves the map from the start; before, it only did after zooming in, and the map opens zoomed in on where you are. Zoomed out to every place, a finger scrolls the page again.
- Map: a new place the narrator gives no direction to now goes beside where you just were, not the middle of its region (a culvert near Ninebarge Crossing was drawn in Thousand Sails); a region is now one map layer, so its pack towns show with the story's places.
- People: the narrator can now update a person's role when their place in the story changes (grew up, new job, promotion); a form a person shows and hides in the same reply is now recorded.
- Bag: the Edit window now has an Outfit line, the words the Bag shows as worn, so you can correct or shorten how your clothes are described; the narrator is told the new words.
- Memory books: each new reply's hidden Story Suite note now carries its story date, so a memory book that reads the chat knows the day even when the reply only names a clock time. The narrator never sees it.
- Skills: ask in your message, "(OOC: rename Mori to Soul Grasp)", and the narrator can now rename a skill or change its description; rank and practice stay, and nothing changes unless you ask.
- Skills: after a rename, also one under Edit, a roll or practice under the old name still counts for that skill; before, it could add a second skill at Novice.
- Bag: a mule or cart the narrator wrote down twice is now one entry and counts once toward what you can carry; a Bag that has one twice is put right when the story next names it.
- Bag: deleting a mount's or cart's line in Edit now removes it; before, one the story had added always came back.
- Bag: an item, bag or cart you deleted can be written back in Edit; before, it said you already had it. You can also add one more of a thing a companion still has.
- Bag: what you add or raise under Edit stays when you delete an older reply, also the one that first gave you that item; if a delete undoes an edit you saved, a notice now says so.
- Story page: Edit on the running arc opens with what is still to come in it, to change, add or delete line by line; before, it opened empty. With the plan hidden it says how to show it.
- Bag: when the narrator calls something you carry by another name, "Iron throwing-spikes" for your Balanced throwing-spikes, it is now that item when it is the only one of that kind and its description fits; before, nothing was taken away.
- Bag: knives, daggers, darts and throwing spikes now weigh 1 each unless you set a weight under Edit; before, each counted as heavy as a sword (3), so a dozen throwing knives weighed 36.
- Bag: a horse or cart the story says a companion rides or leads ("led by Az") now adds to their carrying limit, and what is loaded on it is theirs; before, every animal with you added to yours.
- Arsveil-Type0 0.1.23: the last lore about "completing" the dead is gone (the law, the Church, armies, seasons, elf and clan burials), so the narrator no longer has unburied dead rise or fines short-salted graves.
- People: the narrator is now told to write every death, also when several people die in one reply, in a time skip, or when a body is found, so they move to the dead instead of staying alive.
- Bag: the narrator is now told to take things along when you move out of a place, and to leave horses and gear at your camp or home when you go on without them, so the Bag shows where they are.
- People: a person's Edit window has the Alive / Unknown / Deceased choice again, at the top beside their state, so you can mark someone dead (or alive) yourself.
- People: when a reply shows someone dying but records no death, a small follow-up check now marks it; when it can't tell, the People page asks you (Mark dead / Not dead). Off under Features: Death check after a reply.
- Story page: Plan arc now always goes by the Director's note in the box; before, a second plan with the same note left it out. The line under the note says whether it was used or still waits.
- You tab: the line that began "Always" is now called Lasting note, and says that the narrator is told it in every reply.

## 0.1.11 — 14 Dec 2026

- Hunters, rumours and off-screen plans no longer know what only you and your companions saw: the narrator is told that people act on what they saw, heard or could work out.
- The Bag lists the clothes the story says you wear under Equipment, and before your first message it shows the money and clothes of the opening you picked; the greeting's card shows that money too.
- Arsveil-Type0 0.1.22: the card made from the pack now has two openings, the gate of Bluewatch with the wagons and the 596 prologue; import the pack again and make the card again.
- Arsveil-Type0 0.1.21: people you have not met yet can now set out to find you, and each of the eleven has likes and dislikes of their own; import the pack again.
- Frontier rules: a second Standing list follows twelve more powers, such as Ardelia, Ironanvil, the Deepwalkers and the Long Watch; import the pack again, and in a running chat turn it on under Packs, Custom data.
- NPC State: in a long story, new people are no longer left out once 80 have been met; there is now room for 400, and nobody you met loses anything.
- Storylines: one step without a date no longer holds the next storyline back for good; after a week of story time and five replies with no step played, a new one is planned.
- How you look now and your outfit keep up to 120 characters, not 60, so the narrator is told the whole of it; before, most descriptions were cut off.
- With a light SillyTavern theme, the small text in the portrait window and the "Format the code reads" labels under Settings, Prompts are readable.
- The Game screen and its Settings open sooner in a long story, the World and Journal tabs of the card too, and the pause just after a chat opens is shorter.
- The prompt size and "Show what's sent" are right at the first look after you open another chat; before, the first look could still count the chat you came from. What was sent was always right.
- Quicker: a year-long skip with Arsveil-Type0 takes the suite about a third of a second, where it took about five; in a long chat its work on each reply is about a third less, on a swipe about a quarter.
- Pack Studio: typing in a box right after changing another one no longer loses letters or your place; the pack check that runs in between now waits until you leave the box.
- Pack Studio: a portrait you just picked no longer wipes what you are typing when it arrives.
- NPC State: a portrait from the world pack that cannot be saved on the server is now tried again after a few minutes, three times at most, not on every reply.
- NPC State: importing a bundle whose picture cannot be saved on the server, or an older bundle, no longer takes away the portrait someone already has.
- NPC State: when a reply brings in someone from the world pack, their portrait now shows right after that reply; before, it came only after the next one, or not even then.
- NPC State: a large or very detailed portrait you upload or generate no longer stays blank and disappears after a reload; it is made a little smaller and kept. If one of yours is gone, add it again.
- Arsveil-Type0: the party and Svala are redrawn, and Moonlily's moon form has its own portrait, shown while she is in it; import the pack again to get the pictures.
- Deleting, re-reading or swiping an earlier reply, even one of many year-long skips or the chat's first, no longer makes a later reply lose what happened in the world during it.
- A new story that starts before the world's start date now hears the world's events as news only; on the start date every score, power and place stands as the world pack writes it.
- Arsveil-Type0 0.1.20: dragons have two legs and walk on their wings, and the Hollow-born opening now starts in 596 with the two eggs hatching; import again, press Update the lorebook and make the card again.
- An opening can now set how you start: the Hollow-born opening gives you your age, an old scar, rags, an empty purse and a note that you do not age, which the narrator sees on every reply.
- The lasting note an opening can set on you now shows on the You tab, with Edit and Clear; and Set start keeps what it can read of a start line with a mistake in it, and says what is wrong.
- In a story that starts before the pack's own date, the cast of Arsveil-Type0 no longer turns up early: none of them can be met before 1 October 611. Pack writers can set this per person ("Appears from").
- Arsveil-Type0: in a story that starts before 611, the great troubles (the Emperor's disappearance, the silent bells, the Glass Cough and others) now wait for October 611; before, they came years early.
- Portraits: a new style, Dark Fantasy Mix, where your quick model writes the picture from the dossier (you can edit it first); plain-language prompts no longer name a person twice or list clothes as looks.
- Pack Studio: a new Paste page turns text you or an AI wrote into lore entries, place notes, goods, beasts and new places; you see and tick each change first, and one Undo takes it all back.
- Pack Studio: a new Lore check lists places with no note, towns with no lore, lore keys that fire too often and very long entries; tap a row to go there.
- AI-README.md now holds the paste format and ready prompts, so any AI chat can write lore and places for your pack and you can paste its answer into the Studio.
- Arsveil-Type0 0.1.19: lore takes about a fifth less room in each reply: long entries are split by subject, and words like "river bank" or "eye level" no longer call up banking or rank rules; import again and press Update the lorebook.
- Out in the wild the narrator now knows what beasts live there, as examples and never a must; every dungeon, and each world of the Auvoth Depths, can have its own (Arsveil-Type0 0.1.18).
- Arsveil-Type0 0.1.18: everyday prices, typical Guild jobs with their pay, named shops in the cities and 36 creatures; import the pack again and press Update the lorebook.
- The narrator now knows what is cheap and what is dear where you are, and the map's place sheet shows it too; no shops or fixed prices, only what should cost more or less (Arsveil-Type0 0.1.17).
- Arsveil-Type0 0.1.17: 135 towns, ports, villages and camps now have a short piece of lore of their own; import the pack again and press Update the lorebook.
- Arsveil-Type0 0.1.16: all 36 capitals and cities now have proper lore of their own (who rules, the law, roads, work, what is cheap or dear); import the pack again and press Update the lorebook.
- The narrator is now told what the place you are in is, from the note on your map, and what places you or the story just mentioned are; your own "What it is" text counts too.
- Arsveil-Type0 0.1.15: Thousand Sails is a proper capital, with fuller lore, five new districts and events of its own; import the pack again and press Update the lorebook.
- World map: when the story makes up a new place, the narrator now writes a short line on what it is and what you can do there; you can write or change that line for any place under Edit.
- Arsveil-Type0 0.1.14: every place now has a short note on what it is and what you find there, 121 of them new; a few old ones lost remarks meant for the pack's author; import the pack again.
- World map: tap a place to read what it is and what you can do or buy there, with its features (river, port, toll), so you can plan where to go next. Places the pack says nothing about show only their features.
- Bag: the Edit window also shows identical gear as one line with its count; change the number to drop or add some, or write some of them under another bag, person or place to move them.
- Bag: the Edit window can now move a thing straight from being worn to a place and back; renaming a companion's thing there now works, and lots moved at the same time no longer run together.
- Pre-roll: the helper model now has four times the room to think before it answers, so a long message with many tries is less likely to come back empty and get no roll.
- Skills: when you rename or merge a companion's ability, practice the narrator still writes under the old name now counts for the new one; before, it was refused and they gained nothing.
- Bag: identical things in one place, like a set of throwing knives, show as one row with their count, and the narrator is told them that way too.
- NPC State: the narrator is now asked to say who killed someone and with what, so a kill made with one of your skills is credited to it more often.
- Skills: when the story stops before a roll you were given, a practice written for that skill in the same reply now counts; before, it was refused and the skill got nothing.
- Skills: when you kill someone with a skill and the story says so ("with Mori"), that skill now gains practice even if the narrator forgets to write it.
- Skills: rolling an ordinary skill you do not have yet (stealth, perception, persuasion) now adds it at Novice with a short description, and that roll already counts toward it; before, such rolls taught nothing.
- Skills: the narrator is now asked to check, before it ends a reply, which of your skills were used, so a kill, escape or find made with one is less often left without practice.
- NPC State: repeating yourself no longer turns people against you. Helping or protecting someone again still counts; repeated praise, gifts, flirting or threats wear down to nothing, but never cost trust.
- Bag: the narrator is now asked to take off things you sell or give away, not only what is used up or lost, and to count food in bags and on mounts when days pass.
- Bag: using up, selling or updating things now works when they are in two lots, on a cart or mount nearby, stored at a place the story names, or kept by a companion; before, the change was often refused.
- Bag: the narrator is now told which bag or mount a thing is in on every line of a long list, so things in a sack no longer read as loose.
- NPC State: when the story only changes someone's clothes, the dossier now swaps the outfit and keeps their face, hair and build; it used to lose whatever the new line left out.
- NPC State: someone who takes another shape for the first time (a dragon turning human) keeps their own body's look in the dossier, and gets it back when they change back.
- Arsveil-Type0 0.1.13: Auvoth now eats from the Depths; when the seals strain the gates shut, the harvest stops and food in Auvoth costs double until the gates open again; import the pack again.
- Skills: the narrator keeps every skill and power to what its description says; rank makes it better at that, not able to do new things.
- Arsveil-Type0 0.1.12: each band of the Auvoth Depths is now a world of its own (a forest, a sea, a steppe, a storm country and deeper), stronger the deeper you go, with its own map layer and weather; import the pack again.
- Arsveil-Type0 0.1.11: money on a medieval scale; a laborer earns 1-3 copper a day, an F-rank job pays a few copper to 3 silver, gold is rare, and the narrator knows how much coin a purse or safe holds; import the pack again.
- Skills: after a long time skip, training of more than 60 days now counts as 60 days instead of being thrown away, for you and for companions.
- Packs: a world pack's named figures can carry a portrait; Arsveil-Type0 0.1.10 gives 52 of them theirs, shown when you meet them (import the pack again).
- People: when a pack picture cannot be read (a slow moment, a server hiccup), it is tried again a few minutes later instead of only after a reload, and Diagnostics says whose picture failed and why.
- Arsveil-Type0 0.1.9: the Guildmaster of Auvoth now has a name and a face, Velmar Stroud, a farmer's son who climbed to S-rank and serves no crown; import the pack again to get him.
- People: when someone in the story names a local you have not met yet (asked for a healer, say), the narrator is now told to use the world's own name for them instead of making up a new one.
- Bag: a companion's horse the story writes as "with the party, ridden by" them now stays under them, instead of moving back under you after every reply.
- Pre-roll: the check before a reply now waits up to 40 seconds for the helper model instead of 20, so a slow, thinking helper no longer leaves the reply with no check; a quick answer is as fast as before.
- Bag: a companion's keepsake with a long description no longer stops the Bag's Edit from saving; you can now delete a doubled keepsake there, and the Bag tab shows every keepsake.
- NPC State: companions travelling with you now grow a little closer with time: each week on the road together adds to their trust and affection (up to a point), so long journeys count.
- NPC State: people travelling with you keep their meters in front of the writer every reply, and a warm, caring or tense moment with a companion now counts as a change even when you know each other well.
- Map: a new place told as a day and a half (or any part day) along a road is now put that far away, not five times farther, so it no longer lands beyond the town you were heading for.
- Map: right after a reply moves you to a new spot ("Mardle's Switch / Wagon-Shed"), the map marks the town you are in as "you are here" instead of showing nowhere until your next message.
- Pre-roll: when none of your own skills fits a try (talking someone round, hiding a secret), the check now names the plain skill it uses, so the helper model stops stalling over which skill to pick.
- NPC State: when a reply brings two or three new people, their profiles are filled in with one model call instead of one each, so far fewer calls; anyone the answer misses is filled by their own call as before.
- NPC State: a new person is no longer filled in twice when two background passes start close together, so you get fewer duplicate model calls.
- Helper calls on a Custom connection profile now ask the model for low thinking and tell the provider what each call is for, keeping your own headers.
- Cast: the planner is asked who you are looking for only when your message says you are seeking someone ("looking for a healer", "I need a guide"), not on every ordinary word, so far fewer model calls.
- Models page: the Quick and Background cards now name the fallback switch and the people scan as they appear elsewhere, and list what each one is really used for (world events on Quick, the safety net on Background; the old fight set-up is gone).
- NPC State: the automatic Refresh skips someone who hasn't been named or changed since their last Refresh (first names count), so it makes fewer model calls and the next person gets the slot.
- Cast: when you ask for a kind of person on the same reply that moves the story day, one model call answers both instead of two.
- Skills: a power you use or name yourself for the first time is now added as a new skill, like one the story teaches.
- Rolls: a regenerate after you add a skill asks the roll picker again, so the roll uses the new skill instead of the old guess.
- Faster all round: opening a chat, editing a message, Re-read and each reply take noticeably less time, with the same story and prompts.

## 0.1.10 — 8 Dec 2026

- Rolls: the roll picker now sees where you are, the time, the weather and how the last reply ended, so it sets harder rolls for dark, storms or skilled foes.
- Arsveil-Type0 0.1.7: the four lore Briefs (twin, egg, foundling, bonded beast) are replaced by one always-on line; press Update the lorebook in Settings › Packs.
- Arsveil-Type0 0.1.8: a third start greeting, "Hollow-born": a dying man in a Hulkrow doorway the night a smugglers' crate of eggs is left unguarded.
- A milestone or a note (taste, knows, lie, tie) about someone the same reply introduces is no longer refused as "no record yet" when that reply also marks them as present.
- The cast planner no longer fails while an arc is being planned; it waits its turn.
- Rolls: a companion's try now uses the ability on their dossier (Water Manipulation, say) instead of a general word like "magic" that rolled at +0.
- Chatter: every companion travelling with you gets a thought line each reply; an animal's is a feeling or an urge, not words.
- NPC State: a look line describes only the body someone is in now, so a dragon's size no longer lands in her human form's look.
- NPC State: a creature's look line (a thunderbird's size, wings and talons) now sets its Look instead of landing in Wears and blanking the Look.
- NPC State: the narrator now records a power someone uses for the first time (a companion's inborn gift too) as an ability on their dossier.
- Bag: grouped by person (Inventory > name, with Equipment, bags and mounts under it) and Place > place; mules and carts carry things, and a stabled cart keeps its load.
- Story: things given to a companion go into their bag or Inventory; only weapons and armour become keepsakes; a bag given to them is theirs with room to carry.
- Story: item lines find a quiver or bag by a shorter name, update things you left somewhere, and arrows or bolts bought by the dozen stack in one row.
- Bag: mounts and carts from the story (a mule, a handcart) now show in the Bag under whoever has them or the place they are stabled.
- Rolls: a message can now get up to 5 rolls in order (up to 3 for you, the rest for companions, with their own ranks); after a failure the story goes on only where it still makes sense, and rolls it never reaches don't count.
- NPC State: your own Refresh can now update a person's body or look when the model gives the new look from the story but forgets to say why.
- NPC State: Refresh's note now says when it changed someone's body or forms, instead of calling them already consistent.
- NPC State: Refresh now sees the body of someone in another shape (a beast in human form), so it can update that body when it changes, such as a creature that grew.
- A roll at the default difficulty now reads normal (14) in its Rolls, like hard and fair rolls.
- People now have their own condition (a nosebleed, soaked, tipsy): the narrator can note it, and it shows as blue tags on their Here card beside any wound or strain.
- A person's Here card now says what they are doing under their thought.
- The dossier's Right now has a Condition box, and its Edit window calls the old status field Doing and adds a Condition field.
- A person with a single keepsake or habit no longer has it cut into two bullets at a semicolon.
- Settings › People: named numbers are small pills, units sit a space after their number, and long text boxes are compact; a five-digit number is no longer cut off in older browsers.
- Editing one of your own card fields: after saving its narrator line, the field's window shows the new text.
- The Trackers Edit button under a reply now opens its window on screen instead of behind the closed Story Suite.
- Strain now depends on how hard a try is, not on the skill: ordinary tries cost nothing, a hard one tires a step, a very hard or near impossible one two, with or without a matching skill.
- When a try fails while you or a companion are Spent, the narrator is told it already cost a wound.
- The Rolls under a reply now say what they taught, like "Windsense +10 (65/100)", and every ability and skill shows its rank and practice, Novice included.
- Companions can practise and train: the narrator can credit a person travelling with you, and an ability they learn can start above Novice.
- Skills grow faster, and new defaults make an ordinary risky try 14, hard 16 and very hard 18, with bigger rank bonuses. Numbers you set yourself stay.
- The roll before a reply is now asked for only when failing matters, and it can call a try fair, very hard or near impossible.
- Skills no longer carry a strain cost tag on your sheet, a companion's sheet or the Skills edit window.
- A new look for a shape-changed person (a dragon's growth, say) no longer overwrites what they wear.
- In a new chat, before your first message, the greeting's card has Set start: type the place, date and time the story begins, see how the card will show, and Save.
- When someone in the story changes shape (a dragon, a fox, wings or a tail), NPC State now keeps that form beside their own look and knows when they change back, instead of overwriting their look.
- A Refresh no longer adds a form that is just the person's own look (like "Human child"), so their own body stays their look.
- When you make camp somewhere, the narrator is asked to note the gear set out there, so the camp shows up as a place with its things in the Bag.
- Rank bonuses in Check numbers now go up to +15, so a Legend can be made dependable on ordinary checks.
- After a time skip the narrator writes training for each skill practised, paying for the days spent (up to 60), instead of one small practice gain.
- Arrows and bolts are their own item in the quiver, so a quiver of 16 arrows no longer becomes 16 quivers.
- The Here tab now shows wound and strain tags on the people with you when they are hurt or worn out.

## 0.1.9 — 4 Dec 2026

- The suite's own parts (Story Director, NPC State and the rest) now show the suite's one version number in Settings instead of their old separate numbers.
- A long story may load slowly once after this update while it is checked again from the start; later updates no longer cause that.
- An add-on that names an old version of one of the suite's own parts now says plainly that its author needs to update it, instead of just staying off.
- Skill ranks now add +2 at Novice up to +8 at Legend, so learning a skill always helps.
- The map's expand button opens the map in its own window again.
- A setting you change now still shows its new value when you leave Settings for another page of the game screen and come back.
- The narrator no longer writes lies your own character tells as NPC State lie lines, which it could never store; those stay in the story.
- A roll the narrator asks for your character by first name now counts as yours, unless someone else in the story has that name, and renaming your persona no longer changes old rolls.
- A long story beat the narrator fires is now kept, shortened in the quest history, instead of being refused.
- The narrator is now asked to name the kind on story-thread lines, and a line with the kind run into the next word ("beatDawn", "choiceLash") is read instead of refused.
- The narrator no longer writes "who learned what" lines for your own character, which NPC State could never store.
- The narrator is now asked to add things others hand, lend or sell to you, and things you buy for a companion, to the Bag.
- When the narrator uses or changes a thing by a shorter or slightly different name ("Bedroll" for your Waxed-Canvas Bedroll), the one item it fits is used and the change card says which.

- When the narrator ties someone to your character by your name ("kin", "ally"), it now fills who you are to them instead of being refused, and a line about your own character says why it was not used.

- A person's looks now follow the pack's shape: Look is their own body, Wears their clothes, and a form is either just what it changes (a tail) or a whole other body (a dragon); their everyday self is no longer a form.

- A person who has grown no longer keeps their younger look in the dossier: a new look replaces the one for the form they are in, their other forms take the new age, and Refresh drops the old age, height and build.

- Packing up and leaving in one reply now takes the cart and the things picked up at camp along, instead of leaving them behind at the old place.

- Tapping an item in the Bag no longer opens a details window over the game screen; the Bag's Edit is the one place items are changed.

- A straining skill the narrator names in a reply (like `Windstep`) now earns a little practice even when the narrator forgets to write it, unless a roll or practice line already counted it; free skills such as Windsense do not.

- An attack you write is now rolled before the reply like any other risky action, so the narrator tells the result in one go instead of stopping at the roll.

- A cart or mount the story finds (a handcart, a mule) counts as one and adds to your carry limit once it travels with you, and the story can mend or keep things left where you are.

- The after-reply safety net now waits up to 45 seconds instead of 20, so long replies such as time-skips get read; it still runs in the background and never holds up your next message.

- Things left where you are now (a cart at your camp, meat in the cave) can be mended, eaten or used up by the story there, and something the story finds "left at" a place goes there instead of into your Bag.

- Deleting several of a companion's things from the Bag in one Save keeps them all deleted; before, all but the last came back after a reload or a new reply.
- The card's tab panel no longer scrolls on its own inside the chat; it grows with what it shows and the chat scrolls as usual.
- The person editor is calmer: a list of sections with a one-line summary each, one open at a time, only filled fields shown and "+ Add" for the rest; one Save keeps everything, looks included.
- When the story describes a person's new look, it replaces their old physical features instead of piling on top of them, so the narrator no longer gets an old and a new body side by side.
- A person's Edit has its Appearance section again (physical features, current outfit, named forms), lost when Edit moved to the new edit window.
- A person's apparent age now follows the story: when they visibly grow, age or change, the narrator updates it with their look (unless you locked it in Edit).
- A person's Your story together lists only real events they were there for: no more "No one arrives or leaves.", Bag tidying, map or record-keeping lines, and none on a day they have their own memories.
- Diagnostics › Model calls lists every model call and the story reply: what it was for, the connection and model, how long, how it ended, and the exact prompt and answer.
- Skills now grow from real use without a roll: the story notes a practice step when you put a skill to work under pressure, and rolls before the reply show in the Rolls fold.
- Equipment has no slots: anything under Equipment is simply worn or held, any number. Armour and shields are read from their names, and the narrator's Equipped line has no slot tags.
- Write an item's rarity in the Bag's Edit as "Bow (uncommon)"; the Bag shows rarity, armour and shield tags. Tapping an item shows its details, with Edit the Bag the one place to change it.
- The Bag's Edit starts with your purse ("Purse: 1 g 2 s"): change it and Save to correct it; before the story begins it is your starting purse. The preview shows it at the top.
- Your trackers are in play: the You tab lists the ones you show under Skills, and the game screen's Story page lists them all, each with a Show in You switch and Edit.
- Frontier rules: the Guild no longer keeps dues, contracts or exams. Your rank is a chip under your name on the card ("E-rank adventurer"); contracts and the exam are ordinary quests.
- Frontier rules: the story no longer writes a separate "Guild rank" line, so the card's rank chip and the rank the story keeps can never disagree.
- The Bag is Carried, Equipment and Assets: a bag, a mount or a cart is a group with a number that adds to its owner's limit, each person has their own load, and things at a place are out of reach until you are there.
- Tapping a person in the reply card opens their dossier on its own, much faster; ✕ or Escape go straight back to the chat. The game screen from the card opens faster too.
- Arsveil-Type0's eleven companions have shorter dossiers: personality, speech and background in two or three sentences each, and mannerisms as a short list. Their names, ties, goals, secrets and stages are unchanged.
- Opening a person's dossier, or the game screen, from the reply card is quick even on the first tap: the screen is made ready when the page is idle, and a dossier reads only its own person.
- The World map opens in a window of its own from a new button in its corner; it keeps the same zoom and place when you close it.
- Every edit now opens in one pop-up window over the game screen (a full screen on a phone) with Save and Cancel at the bottom: Bag items, quests, places, the date, scenes, trackers, arcs, check numbers, prompts, NPC State lists and the dossier.
- The You tab no longer repeats your condition (the card above shows it) and opens on your skills; skill ranks and empty skill bars are easier to read on the dark panel.
- Budgets show how much of each limit is used: next to each limit in Settings › Budgets, and in a slim bar at the bottom of Settings and Diagnostics; tap the bar to see this reply's use.
- Settings › Look no longer has Panel style or Glass strength; the panels are always dark. Font and text size stay.
- The game screen's People page groups everyone into With you, Here, Met elsewhere, Away and Dead (folded), with a sort by last seen, name or closeness, a search across all, and dead cards greyed.
- Journal: News shows what is going on first; the last 10 ended items are in a folded Past news box, older news is on its day in the Calendar. On a wide screen the Journal has two columns.
- No more New character window: your character is your persona plus skills. Skills Edit is now a big window like the game screen, and it can Export your skills to a file or text and Import them into a new chat.
- The Bag's Edit is now text in a pop-up window, as Inventory Block had it: [Group > Sub] headers and Item | Qty | Note lines, a live preview, Copy and Paste. Edits from the reply card float over the page too.
- Game screen: Settings now sits in the same frame as People, Calendar, Story and Pulse (they stay in the left column); numbers and choices read as plain text, and small text no longer glows on a light theme.
- The story card no longer shows under SillyTavern's welcome greeting, or in a temporary chat without Story Suite state; it appears on a real story chat's newest reply.
- The narrator now sees each person's keepsakes with their rarity and condition, such as Yew bow (rare, worn), as long as they fit the space it has for them.
- Settings: numbers and choices read as plain text (the box shows on hover), and small text no longer glows on a light theme.
- The Bag's Equipment lists only you and the people travelling with you, and NPC State is told to keep dossier fields short and rewrite them instead of adding to them.
- World map: the mouse wheel and a trackpad pinch zoom where the pointer is, two fingers pinch on a phone, drag pans once zoomed in, and a double click or double tap zooms in one step.
- The dossier's long texts read easier: clauses split by semicolons become short lists, labels like Loyalty are bold, and long prose breaks into short paragraphs. More still opens the whole text.
- Packs can give a companion's abilities a rank and a strain cost, and gear keepsakes name their rarity. The example packs now carry ranks; the old level and join fields are ignored.
- World map: the mouse wheel and a trackpad pinch zoom where the pointer is, two fingers pinch on a phone, drag pans (on a phone once zoomed in), and a double click or double tap zooms in one step.
- The dossier's boxes sit in even rows: long texts take the full width and open with more, short facts pair up, and the phone shows one column.
- Packs with old RPG rules still install: the rules are ignored with a note, and the Studio's Rules page no longer offers them.
- The card's top-right button opens the game screen, and Settings, Diagnostics and Packs open inside it, not in a pop-up. The card, its tabs and the game screen are always dark and crisp, even on a light SillyTavern theme.
- Wounds and strain now stay right when an earlier reply is deleted or swiped, and a Re-read keeps a check's skill bonus even if Skills was turned off. A companion's practice is taken back with its reply.
- You tab: your condition, then every skill as a meter toward its next rank, and one Edit for all. Bag is now a table: Item, Qty, Description, in folding Carried, Equipment and Left at boxes.
- New Here, World and Journal tabs: who is here and their thoughts (tap a face on the reply card), a map with routes and nearby places, folding Quests, Leads, News and Done. Factions view removed.
- NPC State: someone can now be travelling with you: the story brings them along or leaves them behind, or tick it in the dossier's Edit. In fights you choose for them; the rest play on Auto.
- Settings › Tools › Prompts and card: read and change the narrator's wording, for all chats or one chat, and reset it. The NPC State, arc planner and Text RPG rules prompts are edited there now.
- Prompts: the narrator's fixed instructions for the scene, items, Story Director, data modules and the Changes block are on the Prompts page; you can change the wording ones and read the line formats. Fixed While-away cues are not there.
- Prompts: the checks, skills, items and money instructions, and NPC State's rules for writing people's changes, are on the Prompts page too; edit the wording, and the next reply uses it.
- The built-in RPG and the Text RPG add-on are removed: no party tab, character sheets, levels or fight board. Checks and skills now come from the new Checks and Skills parts; the story goes on in plain text.
- New Here, World and Journal tabs: who is here and their thoughts (tap a face on the reply card), a map with routes and nearby places, folding Quests, Leads, News and Done. Factions view removed.
- NPC State: someone can now be travelling with you: the story brings them along or leaves them behind, or tick it in the dossier's Edit.
- Settings › Tools › Prompts and card: read and change the narrator's wording, for all chats or one chat, and reset it. The NPC State and arc planner prompts are edited there now.
- Prompts and card: add your own play card fields; the narrator is told what to keep up to date for each. Your field choices and their order are saved; the card does not follow them yet.
- Replies: the newest reply ends with your status card (tap it for You, Bag, Here, World, Journal), then folding Rolls, Changes and What next; older replies keep Rolls and Changes.
- A reply's Changes now shows the time that passed, quests and leads, and where you moved, and files each change under its own heading.
- The status strip, the tabs under each reply and their setting are gone; each folding section remembers whether you keep it open.
- Story time: when a time line is not used, cut to the longest jump or only partly read, the reply’s Changes now says why. A jump to another day shows “moved N days: old date → new date”.
- Story time: setting the date by hand in a story that had given only clock times now counts as its date, so later skips show dates and an earlier date no longer replaces yours.
- Editing a reply's change block now reads that reply again on its own, so the story picks it up without pressing Re-read. Editing only the story text changes nothing.
- NPC State: the dossier is now one page: the whole portrait beside the details on a desktop, one scrolling sheet on a phone, with memories shown by date, message number and what they changed.
- A reply no longer waits for off-screen cast moves: they are worked out after a reply and show from a later one, once ready. The check rolled before your reply no longer waits in line behind them or other background work.
- Settings are grouped by what they change, with one search over all of them. Diagnostics (what needs you, this reply, tools) and Packs (version, size, update status, Custom data) have their own pages.
- The preset called Full is now called Everything.
- The card’s top-right button opens a new full game screen with People, Calendar (with Set date and time), Story (planned arc and steering), and Pulse and checks.
- The People and Story tabs and the World tab’s Factions view are gone: People and Story are pages of the game screen. The map stays on the World tab.
- Wounds and strain: blows, hard tries, rest and time now change how hurt and worn you and your companions are. The Condition line leads with it, and a night’s sleep clears strain.
- Skills: your skills now grow from use (x / 100 per rank) and add their rank to checks. The story teaches new ones; companions’ skills grow too.
- Checks now work in every game, RPG or not: one d20 against a difficulty, with NPC State’s social bonus. Every check number is a setting. The RPG’s separate story checks are gone.
- Bag: gear wear is always on (worn, torn, broken, mend); the “Gear in fights” switch is gone. Gear no longer adds stat points; its rarity, soak, weight and condition stay.
- Bag: your load limit is now a fixed 30 (change it with “Carry limit” in Settings › RPG and fights) plus mounts and carts with you. Only your own things count; bags add no room.
- Bag: the story can pack items into a pack or pouch, leave them at a place and pick them up again, and give one to a person as their keepsake, then take it back.
- Bag: an item’s Edit has a Container choice, and Give to… now makes the item a keepsake of someone present. Keepsakes and things left at a place get their own view later.
- Bag: there is no loot picking any more. What the story gives goes straight into the Bag; drop or sell what you do not want there. The “Pick what you take” switch is gone.
- Bag: items can now have a short description, from the world pack or written by the story when the item first appears. You can change it with Edit on the item.
- Bag: a slightly wrong item line such as “Rope x3” is now understood. A line that still cannot be used is listed in Problems with a plain reason, not dropped silently.
- Arsveil-Type0 0.1.4: before CY 611 Bluewatch now has its usual Thinning each autumn, which thins the wild, so it no longer builds up unchecked on the way to the start. Import the pack again.
- Story time: a line such as “! time +453d 6:15 am” now moves the full stretch, then sets that time on the day it lands. Before, the stretch was lost.
- Arsveil-Type0 0.1.3: Bluewatch can no longer fall before the Thinning opens. A long time skip from the prologue could ruin it early and move its people (Clover) away before the start.
- NPC State: the automatic Refresh no longer starts its count again each time you reload SillyTavern, and replies you hid still count.
- NPC State: someone met with no background or personality yet gets them filled in a few replies later, from the story (one quiet Refresh). Settings › People turns it off.
- NPC State: when the story names or renames someone, their dossier now takes the new name. The old name still finds them, and everything else about them stays.
- NPC State: a new person with a trained role can start with up to three abilities. The narrator is also asked to record what someone learned over a time skip of years.
- Bag: with Gear on, Edit can now turn an item the story gave from goods into gear and back. It becomes Common with no bonus; gear made goods loses slot and bonus. Pack items keep their kind.
- NPC State: fixed a case where, after you deleted an earlier reply, feelings stopped changing and new people stopped being saved for the rest of that chat.
- NPC State: deleting the reply where someone was first met no longer drops their later goals, memories and feelings. A world pack person gets their pack profile back when a later reply brings them in.
- Text RPG: Edit on a skill now opens a form to change or remove it, and the Skills heading's Edit adds one while a slot is free. Before, pressing either did nothing.
- Settings › Packs: “Make a card from this pack” creates a SillyTavern character from a world pack with greetings, with its lorebook linked; a taken name is asked about, never overwritten.
- Prologue: a greeting's hidden “~ start” line sets a new chat's date and place (Pack Studio's Export card writes it). It replaces the “years before the start date” setting: use a prologue greeting.
- Arsveil, Arsveil-Type0 and Ersveil: a card from Pack Studio’s Export card now has a greeting ready; Type0 adds a CY 599 prologue in Thousand Sails (swipe to it before your first message).
- Arsveil 0.1.3 (also in Arsveil-Type0): the eleven cast people have shorter looks and personalities, without ages and with less backstory, and plainer habits.
- NPC State: in new replies, two people their own entries name as each other's twin share one birthday when one of them has no birthday year, age or look yet. A date you set or one worked out from an age never moves.
- You: new chats keep your character's lasting body, and your age once the story states it; the age moves with the story clock.
- Text RPG: with Gear on, a companion from a world pack now joins already wearing their own signature gear.
- Text RPG: a companion's roll now counts a shared word with a strength or ability (not only the exact phrase), plus 1 for every 10 levels.
- Arsveil 0.1.2: companions have signature weapons, clothes and boots, and everyone has a birthday.
- Bag: the narrator now sees same-named loose items as one entry with their total (Dressed Wolf-Meat ×4) and up to two of their notes; gear stays piece by piece.
- Text RPG: foes count as a step harder until level 15 (was 10): common foes stay an even match up to level 14, trained up to 29, elite up to 59, and a legend stays above you even at level 99.
- Text RPG: time skipped while hunting or working now pays a little XP, less as the prey falls behind your level, and shows on the reply card.
- NPC State: ages now move with the story clock, also for people with no birth year; a world pack's ages count from the world's start date.
- NPC State: after a time jump, the narrator is told who grew into a new life stage, such as a child now a teen (human ageing only).
- NPC State: after a time jump, the narrator is also told when your own character grew into a new life stage, if the story had stated your age before the jump.
- NPC State: ages now follow the story clock when a game's calendar has January to December without leap years.
- NPC State: a story line can correct a counted age, and a birthday it gives in month names is read; one it cannot read is reported as not used.
- Arsveil-Type0 0.1.3: Bluewatch can no longer fall until 30 days after the first Thinning, so a chat that starts years early still finds it standing. Import the pack again.
- Arsveil-Type0: from CY 611 anyone may register at Bluewatch's autumn Open Muster; a prologue chat hears the rumour earlier that year.
- New example world, Arsveil-Type0: Arsveil as a sandbox, with no dated plot, so its troubles come from what you and the world do, and a Thinning every autumn. Turn World events on.
- Arsveil-Type0: your fame, base and enemies can bring visitors and trouble, the wild grows or is culled, and local troubles wait for you. Import its zip to get the portraits.
- Arsveil-Type0: the narrator now knows what each faction wants, how to treat an open world and long skips, and how to invent a twin, an egg, a foundling or a bonded beast.

## 0.1.8 — 29 Nov 2026

- Bag: things with the same name show as one tile with their total, even when the story described each batch differently; tap it to see each batch.
- Bag: an item's note shows under its name on the item sheet again, without opening Edit.
- Dossier: an opened secret now shows what it says, not only "A hidden note".
- Text RPG: a companion now joins at the level NPC State or the world pack already gives them, not whatever number the narrator writes.
- Time: the narrator is told to give the hour when a reply skips to the next day, so an early wake no longer jumps to 9 am.
- Party: the gear sheet's Change button no longer sits right against the stats it changes.
- Text RPG: with Gear on, a hit that wounds now also scuffs or tears worn gear: the piece the blow names, else your body armour, else your shield (companions: their own).
- Arsveil 0.1.1: two companions' visible looks no longer give away what their secrets hold.
- NPC State: hidden notes written for someone already on file no longer go to a newcomer who shares their nickname.
- Cast: when you first meet someone, the narrator now gets their whole look and what they wear, not a short cut of the look.
- Cast: the world's people nearby are told with their whole look, so a narrator bringing one in doesn't invent it; someone at the very spot gets their clothes too.
- World pulse: a schedule shift that happens out of sight is no longer told to the narrator, so replies stop cutting away to show it.
- Text RPG: the New character window now says what could not be added and offers Done, instead of leaving a greyed-out Create.
- Pre-roll checks stand aside while the Text RPG rolls its own dice: no wasted model call and no 2.5 s timeout notice on every message.
- Text RPG: XP now counts the foe you rolled against first, then foes already standing, before any that only just appeared, so a boss kill no longer counts as a rat.

## 0.1.7 — 27 Nov 2026

- Packs: the rules pack Ersveil and Arsveil share is now called "Frontier rules" (1.2.1); nothing in it changed. Installing a world no longer lists facts that only make events likelier as "Ignored".
- NPC State: people who share a name are told apart by their nicknames: the story names the right one, and a line that can't tell which is refused.
- NPC State: a dead person's own secrets can still be opened by a story line that reveals one.
- NPC State: someone whose nickname is another person's name no longer shares that person's feelings, stages or opened secrets, alive or dead.
- NPC State: a living person no longer dies, or takes on another's looks or birth date, just because someone else shares their name or a nickname.
- Spoiler fixes: the Inspector and the "What's sent" copy hide when someone would join and unopened secrets; the planner is not told of branches still waiting on earlier events.
- World: cards, the World tab and the Journal now name world events and conditions in words ("grain dear", the event's own sentence), never by their code names, and lapsed branches you never reached stay off the step card.
- World: a pack can now say when a companion would join; it stays hidden and comes through the story.
- Arsveil: an eleventh companion, Clover Inkwell, the sweet halfling clerk at Bluewatch's Guild desk, who is a little too devoted to her adventurer.
- Arsveil: companions show their natures more clearly (Nasai, Kel, Odile, Moonlily, Elwyn, Merisande), and Solenne's devotion grows as she comes to trust you.
- Packs: a pack file can now be up to 2 MB (was 1 MB), and installed packs up to 4 MB together (was 2 MB).
- Arsveil: Moonlily's moon form now hungers to seduce, and her kiss drinks a person's life force; someone stronger than her can outlast it.
- World: Journal lines for people an event moves or kills no longer end with the event's code name in brackets ("left Kingfisher Post for Bluewatch Village.").
- Ersveil rules 1.2.0: your own holding (off until you turn it on in Settings, Packs and trackers). Found a company, fief or trading house in the story and grow it; paid months raise loyalty.
- Your holding has officer posts: in the story, give a companion who stays at the seat a post (steward, marshal, spymaster, healer, quartermaster or envoy) for a small bonus.
- Arsveil keeps going after its first five years: five more years of world events follow how things ended, with new troubles, settlements and seasonal happenings.
- Arsveil: ten people of its own, with portraits, can join your party if the story gets there; its lore has new named figures and the hamlet of Lowbell.
- World: people written in a world pack can now have longer looks, clothes, voice, personality and daily routine.
- Arsveil: the example world now has about five years of world events, from the Fall of Bluewatch to two empty imperial thrones, with news and scenes that wait for your party.
- World: a world pack can now say it names places by file id, so its events using those ids work. Packs that don't say so run as before, and Ersveil is unchanged.
- World: a world pack can now hold up to 400 world events (it was 200).
- World: a world pack can now hold a scene until your party is in or near its region, and make events near you likelier. Packs that don't ask for this run as before.
- Story: the narrator now lets things breathe, with calm replies after trouble is settled, a nudge to wrap up long chains of events, and Quiet scene now also holds back new threads.
- NPC State: the narrator now knows the next secret of someone present so it won't invent another past, and a story that earns it can bring it out, even before its pack condition is met.
- Choices: long choices show in full instead of being cut with "…" at 160 characters.
- People: the feelings ring around a portrait is drawn to scale (+38 fills 38% of its quarter).
- Ersveil rules 1.1.0: Guild probation ends after 3 contracts or a promotion, and Story › Trackers shows contracts and when the next exam is ready. Chats already using the Guild keep the old rules.
- People: the dossier library puts your party and those around you first, with Around and Party filters, a name search, and ‹ › or arrow keys to go from one person to the next.
- World: news with no word for 30 story days now shows as old news under Older, and the narrator is no longer told it is under way. New word on it brings it back.
- World: Edit now has Remove for a faction and Mark ended for a piece of news.
- NPC State: a person's “Who you are to them” now changes when the story changes what they think of you. Text you edited yourself stays as you wrote it.
- Bag: a horse or cart whose "where" names you or a party member now counts as with you; with gear on it adds to the carry limit.
- Transport: the narrator is now asked to list each horse, other animal or vehicle on its own, not a herd in one entry.
- Transport: the party can now keep up to 12 horses, other animals and vehicles (was 6).
- Text RPG: foes left over from a fight that ended a while ago no longer block resting.
- Text RPG: a reply's card now says when your party rested, and why a rest was refused.
- Text RPG: a second XP line in one reply that names another group of foes now counts those foes as fallen, without paying XP again.
- Bag: the party's load now counts each member's strength (once), what they carry and their bags, with a line for each, and a note when the narrator is told someone is slowed.
- Bag: someone who left no longer adds to the carry limit; their things still weigh. Put down their bag or Take back their items to get them back.
- Bag: papers, ledgers, passes, tallies, warrants and other paperwork weigh nothing by default.
- Bag: Edit can change the slot of gear the story gave you (its rarity and bonus stay as given).
- Party tab: a skill's practice shows the full count toward its next rank (157/180), not only the part since its last rank (57/80).
- A long choice on a reply's card wraps onto more lines instead of being cut off.
- Text RPG: companions earn the same XP as you and gain a level for every 100 on top of the level they joined at; their Party sheet shows an XP bar.
- Party tab: a companion's keepsakes (from their NPC State profile) are listed on their sheet, apart from their gear.
- Text RPG: a companion no longer shows stat points to spend (they have no stat sheet).
- Text RPG: Export on a character now saves its bag and its money too, and Start from a saved character brings them back.
- Text RPG: a gear point that was LUK now raises WIS, and the Bag and Party show your Text RPG stat names (WIS, or your own) on gear.
- Text RPG: every skill use teaches something, and a good ambush no longer costs practice.
- Text RPG foes now come in kinds (vermin to legend): the game rates them against your level, so 24 rats no longer pay a level, and a battle's XP has a cap.
- Text RPG fights are fairer and plainer: rolls are d20 plus skill rank, difficulty comes from the foe, foes are set up first and XP counts them down, the narrator is told who should win, and fights teach.
- Text RPG: rolls, practice and XP work again in chats with a story clock (the training update made every roll be refused).
- Text RPG: the narrator pays XP as foes fall (not only at the end of a fight), and a skill both used and rolled in one reply costs its stamina or mana once.
- Text RPG: XP counts each foe overcome (6 rats at 5 each = 30); skill practice is +1 for a use or a training session, +3 for a failed roll, +5 for a success, +10 for a hard success, with ranks at 40, 100, 180, 280, 420 and 600; training for 30 story days gives up to +30.
- Text RPG shows the rolls of a reply in one card, a row each (the roll, why it was raised, what it cost, practice); every skill use teaches.
- In a chat that switched from the RPG to Text RPG, the RPG's own blocks (character, skills, foes, rules) stay quiet, so the narrator is taught one system; switching back finds their values.
- Text RPG's Mana and Stamina use the RPG's formulas and grow with level; worn gear counts in them, and the Party sheet shows the gear bonus the rolls use.
- Text RPG's New character now works like the RPG's: stats start at 5 with 10 points to place, your persona's name, a starting level, and Start from a saved character (RPG or Text RPG files); Export works for Text RPG characters.
- Text RPG levels take 100 XP each like the RPG's, skills go up to 8 (one more every 10 levels), and its Rules page has Level cap and XP rate.
- Switching the RPG on from the Text RPG page now shows Text RPG off on the Start page.
- Text RPG's New character shows your persona's portrait, like the RPG's wizard; plug-in modules can ask Story Suite for it.
- Text RPG's New character is the same wizard as the RPG's, its Rules page has an RPG switch to go back, and gear you equip counts for your character.
- A guide for writing your own module (docs/dev/writing-a-module.md), with a short version for AI coding assistants in the AI-README.
- Text RPG is playable: the Party tab shows Create your character, the form opens in a sheet, gear and its stat bonuses work and gear wears down on bad rolls, and you can edit the narrator's rules on its Rules page.
- Plug-in cards and pages show their own icon; Fishing registers again.
- Text RPG: deleting a reply that gave a level now takes back the stat points and skills it paid for, and they return when you earn the level again; skill slots keep coming every third level up to level 99.
- Switching Text RPG on switches the RPG off (and the other way round), and Text RPG has its own page under Rules (Tone, Survival, Stat names).
- New example module, Text RPG: an RPG told entirely in the story, with no fight board. Your stats and skills are described to the narrator in words, dice decide the turning points, and wounds, mana and stamina wear down. Install it next to Story Suite, then turn the RPG off and Text RPG on.
- A plug-in character sheet can now show on the Party tab when the RPG is off, and only one set of dice rules is taught to the narrator.
- A typed attack opens the fight board again when the fight check words the foes a little differently ("hound-sized" for your "hound size rats").
- A new place the story tells the way to ("Fernhollow, a day north") is saved on the map there, so its direction stays right from then on; the narrator writes it with way: or at: on its route or landmark line.
- Each reply now tells the narrator where places lie as the crow flies: the places your message and the last reply name, and the nearest city each way ("Auvoth about 50 km west").
- The narrator is told which way each road out of where you are leads ("Auvoth (west) by frontier road"), so it stops sending you east to a town that lies west.
- Armour soak now takes off only the whole points it adds up to: 6% soak no longer turns a 3-damage hit into 2 (it starts taking a point off at 17 damage). Fights already open keep the old rule.
- Someone new you meet on the way (a shopkeeper at another spot) is no longer shown as present where the reply ends, and keeps the mood the story gave them.
- Each reply now reminds the narrator who is in the scene (and who your message calls in, or anyone who arrives), so people in the background get their memories, what they're doing now and new goals on the dossier at once instead of waiting for a Refresh.
- A mood the story gives someone is shown on their dossier right away, even a word the mood list doesn't rate ("shaken"), instead of waiting for a Refresh.
- A person's dossier keeps up with the story: a goal, mood or memory a reply gives them shows as their latest change at once, and the narrator can give anyone a memory of a reply even when no feeling moved.
- Two different events that share a phrase ("without raising a panic") are now two memories; one no longer replaces the other.
- Someone new the story added with a + npc line now shows their latest change on the dossier too, from their next goal, mood or look.
- A reply gives each person at most one new memory through memory: (a second is noted as a problem), and someone new added with + npc can arrive with a memory: of their own.
- When a reply tells one event twice about someone (as the reason for a feeling and again as a memory), it is kept as one memory, not two; two different events of one reply that only share a few words or a name stay two.
- A dossier's latest change also moves when the story gives someone a gender, a Level, an ability, a keepsake, another name or something they now know.
- Deleting the reply where someone's feelings first moved no longer wipes out what later replies gave them: their goals, meters and memories stay.
- The world's own people are told to the narrator anywhere in their village, town or city (any spot in it, never past its edge), so they arrive as their pack describes them, race and look included.
- NPC State: a dead person's dossier no longer shows hidden notes or feelings that belong to a living person with the same name.
- NPC State: among people who share a name, a scan now saves memories and looks on the one it meant, even when it writes their id a little differently.
- Spoiler fixes: "What's sent" no longer shows an opened secret in the story events to look for, or part of when someone would join.
- NPC State: the editor no longer refuses to save someone just because another person has their name, so people who share a name can be given nicknames.
- NPC State: the editor now refuses a new nickname that is another person's name, which could later merge the two, even into a dead one.
- NPC State: "Add NPC" with a dead person's name now says it matched them, instead of saying someone was created.
- NPC State: a person written with their nickname, like Tomas "the ferryman", is no longer also listed as someone without a dossier.
- World: cards say an event once when its news only repeats it, and a condition's reason no longer starts with "because Ended:".
- Story: a world event the planner suggests no longer counts a cause whose name only appears inside other words.

## 0.1.6 — 21 Nov 2026

- Gear the story finds gives its rarity's full stat points (uncommon 2, rare 3, epic 4), even when the narrator writes only +1.
- Long chats stay quicker: from 75 replies, replies older than the last 50 are tidied, so the file shrinks by a third or more and deleting an old reply takes seconds, not up to half a minute; their changes can't be undone (Settings › Tools › Story history).
- New setting Companions who are away wait (off): a companion the story has away sits out fights and shows as away on the Party sheet, with where they went; a second setting can pay them a share of a won fight's XP.
- New switch in Settings › Features, Encounters (off by default, a first try): before a reply the world may put one passer-by in your path at the place you are, an everyday local or someone you have met.
- World events (when switched on): a new setting lets the Director judge each world event the story writes; it is heard as rumour until judged, then kept, reshaped, or dropped as a false rumour.
- World events: the same setting lets the Director hold back an event the world is about to roll for a day, with a reason; an optional daily Director pass (off) may also make one likelier or less likely.
- World events: an arc plan may now propose up to two new world events, each at a real place and citing what in the world causes it; one with no real cause is left out.
- World events: deleting a reply from the middle of a chat no longer briefly brings back a condition whose event had already ended.
- World events: the Director's verdicts on world events no longer overwrite newer story words, survive a swipe or Continue, stop when the setting is off, and a refused event stays refused unless the story starts it again.
- Hordes on the fight board: foes that keep coming refill the slots of the beaten, wave after wave, until the reserve is gone, their leader falls, you hold for the set exchanges, or you flee; each wave pays its own XP.
- New switch, off by default: the Journal names who was there for each line of a day, and a person's Past lists the story lines they were present for.
- Settings › Help: the questions and answers (fights, XP, gear, moods, portraits, the lorebook) in the app with a search box and buttons to the Settings pages they name.

## 0.1.5 — 21 Nov 2026

- A person's mood headline follows the narrator's mood line at once, not only after a Refresh (the bars and history already did).
- NPC State keeps moods current: the narrator writes a person's new mood when it changes in a reply, and the quiet catch-up refresh re-checks each person's mood, so a mood no longer stays as it was first written.
- A person's page: the With card and page show who you are to them again (NPC State's relationship summary), above the last change.
- Gear now wears in board fights: a decisive hit taken wears your body armour (else shield), a decisive miss wears your weapon, one step, and the narrator is told (new fights).
- The ✦ button on a reply is now one of SillyTavern's own small message buttons (same size and fade), so it no longer pushes the row taller, and its click always opens the sheet.
- Changing or replacing your persona's picture in SillyTavern now updates the suite (Party, reply card, drawer) at once.
- Journal › Closed: each quest's Remove sits on the right under its outcome, no longer stretched across the row over the summary.
- Party › Skills: each skill shows its practice toward the next rank ("34/100", or Max), and its sheet says how far to the next rank and any level it still needs.
- A Speed stance now adds its full skill mastery to dodging (+2 at Apprentice instead of +1), so a dodge build can dodge; extra actions are unchanged (new fights).
- Stat bonuses from worn gear now count in fight rolls (new fights) and in story checks, so AGI 11 + 5 from boots rolls as 16; the fight log shows the AGI used.
- A fight with more foes than an even fight allows no longer drops the extras: past 4 standard foes (or 3 elites) they come in a tier lower, so "a sounder of 7 boars" is 4 boars and 3 lesser ones.
- Someone who left a place no longer shows as present when the story returns there without them; only who the story puts in the scene is Here.
- The ✦ "This reply" sheet (Re-read this reply, Open Suite) opens in the message, above the reply card, instead of squeezed into SillyTavern's button row.
- Fight XP for mobs and minions follows their toughness again: a mob pays a quarter of a standard foe, a minion half (new fights; fights already won keep what they paid).
- A won fight now pays 15 XP for each foe (scaled by level gap and tier, up to 100), so two level 2 boars pay a level 1 hero 33; fights already started pay as before.
- The world's people who are nearby but not met yet reach the narrator with their manner and voice, so someone like Sister Temiwa speaks as herself from her first line.
- A pack person the story brings in (Sister Temiwa and the like) now gets the pack's portrait even before the world counts the meeting.
- A person's Past page: memories keep their date and reply but no longer link to the calendar.
- Ersveil: all 31 people have new, sharper portraits (675×1200, each in a pose of their own); import the pack again to get them.
- A person's page on a desktop window: an opened part (Mood, Ties, Profile …) now takes the cards' place, as on a tablet, with ‹ Dossier to go back.
- Story › Trackers: standing and fame show their factions and regions ("guild 2 · church -1", or "all 0") instead of [object Object].
- A person's Profile (Profile › or a tap on the portrait): the portrait fills the portrait column on a tablet or desktop window, and sits full size at the top of the page on a phone; the portrait column is wider.
- A person's Ties page: a tie described in a sentence shows it as a normal line instead of a big capitals tag.
- A world pack's keyword lore now goes in with the newest message, so older messages stay the same from turn to turn and the model's prompt cache can reuse them; Settings › Packs offers Update for a lorebook made before.
- Clicking a choice adds it to the message box on its own line instead of replacing what is there, so you can send several choices or your own words with one.
- A big crowd of mobs or minions ("a dozen rats") comes in as groups of six, each its own foe slot, instead of being cut to six.
- Fights pay more XP for mobs and minions (their own XP factor: mob 0.5, minion 0.75), so six rats at your level pay 12 XP instead of 6.
- A crowd that was split into several groups pays the same XP as one group of its full size, so twelve rats in two slots pay as twelve rats.
- A person's page: a tap on the portrait fills the portrait column with it (the top part on a phone); ✕ or a tap closes it, and Profile › still opens the profile.
- A world person whose page was made before the story met them (the narrator named them first) now gets the pack's picture and its pack link once they are met, instead of staying without a portrait.

## 0.1.4 — 20 Nov 2026

Every reply gets its own card, the suite floats over the chat in one layout at every width, the Now tab is gone, and a person's page is redone in the shape the old NPC State dossier had. World packs make their own lorebook, Ersveil gets portraits for its whole cast, and the fight board starts from a typed attack again.

### Added

- Every story reply has a card under it: that reply's time, place and weather, your HP, MP and SP then (with what it changed), and your condition.
- The card's tabs, Changes, Chatter, Here and Choices, show what the reply changed, the inner thoughts, who was there and its choices; tap a choice to put it in the message box.
- The newest reply's card has an Open Suite button in its corner and, when something waits, a line of things to do: a fight, loot, points, overdue items, someone asking to join.
- Settings › Chat extras › Tabs sets the order of a reply card's tabs and hides the ones you do not want, for every chat.
- A person's page shows the reply of their last change, the story date and reply of each memory, and why their mood changed; Day › opens the Journal on that day.
- A person's page has a Dossier / Map switch (Map is the relationship map with them picked) and a library strip listing everyone, or only the people you follow.
- Settings › Packs: Create the lorebook makes a SillyTavern lorebook of a world pack's lore, used with the character (chat lore is left alone); Update remakes it.
- Pack Studio: Export lorebook saves a world pack's lore as a SillyTavern lorebook file.
- Ersveil 4.1.0: every cast member has a portrait (19 new); update the pack in Settings › Packs to get them.
- Three stances: Defence, Speed (dodge and act sooner) and Focus (INT or WIS, uses Mana: your INT and WIS skills hit and heal harder); old names still work.
- Bag: + Add works with an empty bag; equipment gets Slot, Rarity and a Stats picker, Carries for bags, and transport (horse, mule, cart) can be added, edited and removed.
- Party: Mount and Bag slots choose which mount a member rides or which bag they carry; the equipment circle shows the member's portrait.
- World › Map: districts say where they lie ("About 3 km north-east of Auvoth's centre"); a city's wards fold into one marker until you zoom in.
- New character: a hint says which bar a skill uses, and once one skill is a stance the others cannot be one.

### Changed

- On a desktop window the suite is a centred floating window (up to 1280 by 940) in the same layout as on a tablet; phones and narrow windows stay full screen.
- The Now tab is gone: the suite opens on Party, what needs you is a red count on the Journal tab with its list at the top of the Journal, and pack offers sit in Settings › Packs.
- A person's page is redone: portrait and feelings on the left, the cards beside them, and on a desktop window the card you open sits next to them (its own page on a tablet or phone).
- A person's page is always the flat surface (no sky, glow or shade).
- The row under the last reply, the Here drawer, the Inner chatter fold and the Choices chip are gone: all of it is on the reply cards.
- HP now comes from STR and VIT, SP from AGI and DEX, MP from INT and WIS.
- Fight board: after an exchange you go straight back to choosing, and with one foe left an attack goes to it without a tap.
- Add to party shows on a person's page only when the story offered them as a companion.
- Story › Trackers and Settings › Packs no longer list the RPG's own Character, Skills and Foes blocks.
- Every sheet opens as a centred window over a dimmed page on a wide screen; Glass strength reaches every glass surface.
- Rings, amulets and accessories default to CHA; the Field medic set's Mending uses WIS; a Focus skill on another stat is kept on INT or WIS.
- Messages and notes say "NPC State", not "NPC State Delta".

### Fixed

- NPC State starts when the browser has an ad or privacy blocker (three of its file names were blocked, so no dossiers were made).
- Someone the story brings into the scene by name gets an NPC State record at once (a world pack's people from the pack; anyone new from the story).
- A typed attack starts the fight board again, also when the connection returns JSON, when it names a crowd ("a dozen rats", cut to six) or goes on past the fight.
- A reply that came without its change block gets its inner chatter and choices back when the suite repairs it.
- The combat log in a reply folds again, and its Health, Stamina and Mana bars show.
- The fight board's stance switch slides all the way across.
- Party › a skill's sheet no longer prints "null"; Bag › Wear on… keeps the sheet open with the reason and an Edit item button when a piece has no slot.
- Layout fixes: the reply card's bars and icons, the library strip's ring, a person's Right now spacing, Profile labels, the wizard's skill cards and the card's place line.

## 0.1.3 — 19 Nov 2026

Packs move to format 4: a world pack holds the world (lore, people, places, routes, events) and a game pack holds the rules, calendar, money and climate. Ersveil comes as such a pair. The new Pack Studio writes and checks packs. The old view is gone, so there is one view, with a desktop layout and a much fuller Settings, and long test plays led to many fixes.

### Added

- Pack format 4: a world pack plus a game pack (rules, calendar, money, climate). Ersveil comes as a pair; older packs are refused, with a hint to convert them.
- Settings › Packs: pick a world and a game, see "This world suggests…" and any problems in the pair. A character card can carry both; a world zip can include its game.
- Pack Studio (Settings › Packs › Open Studio): forms for every part of a pack, undo and redo, saved drafts, Go to for each problem, and Export once the pack has no errors.
- Pack Studio Dry run: play a pack forward for some days and read its Timeline, Holds, Curves and Cast.
- Weather follows the climate where you stand (the place, else its region; nine built-in climates). A game pack can bring its own weather or leave it to the narrator.
- Desktop layout from 1100 px: your character and "Here now" on the left, the tabs on the right. Wide windows open the view in place with a soft fade.
- People from a world pack arrive with their whole profile. The dossier shows Level, goal, abilities and keepsakes, and the narrator can give them.
- A companion who joins gets a party sheet built from their NPC State record (level, best stat, skills, keepsake gear).
- Story › Director: plan the next arc with a note, accept or discard a waiting plan, and see overdue clocks.
- Journal › Quests: Edit, Give up and Delete, and they stay the same after swipes, deletes, rewinds and reloads.
- Settings › People: your own meters, presets, stages and a stage ladder; "People in this chat" with Open and Re-read for each person.
- Settings › Tools: NPC State data (back up, restore, diagnostics), Export this chat's people, readable prompts with Reset to default, and Export settings as a game pack.
- Settings › Look › Panel background (off by default: a plain colour instead of the sky picture). Settings › RPG and fights: Difficulty explains each choice; Custom sets starting stats.
- Party: Export saves a character file. Bag: + Add makes a new item. Fight board: Auto plays up to your set number of exchanges; Discard fight asks first.
- The ✦ "this reply" sheet has Re-read this reply. Now › Needs you keeps a join request until you answer.
- World events: hidden lore opens when its condition holds and then reaches the narrator. The world's own people at your place reach the narrator by name.

### Changed

- Settings is a proper window: Tab stays inside, Escape closes an open editor first, cards fold (remembered on this device) and grey out while their module is off.
- Dossiers and sheets work the same way, and the browser or phone Back button closes the top window, then the suite.
- Start page: real module cards and Lean, Standard and Full presets. Settings say why a value was refused. Mounts is now Transport.
- Each chat keeps the calendar, money and seasons of the game it started with, so a later pack does not re-date it. The Calendar choice "pack" is now "game".
- The party holds 4 active members; the party pill and the Party tab show the limit and offer no Invite at four.
- A long time skip with World events on runs each day once: a one-year skip on Ersveil takes about half as long.
- NPC State matches names more strictly: a first name, surname, title or role finds one person, and death is final.
- Trips: a made-up place stands for the pack place it names, so the pack's route is used. A story route between pack places the pack does not join is refused.
- With the Story Director off, Story › Director shows one card: "Story Director is off".

### Fixed

- Cards under replies are back: Add to party, Edit first, No, and "The story ends here" when your character dies. Loot has its chip and a Bag "To pick up" card again.
- Fights: a fight the narrator opens and you do not play is not told blow by blow; it lapses after two replies. A hero's Level and NPC State Level stay in step.
- Speed: building the prompt, an edited Re-read and a middle delete no longer freeze. NPC State catches up three people at a time, with one notice.
- The narrator uses pack people's canon names and profiles, and is told a newcomer's name to use once someone in the story says it.
- Party and Bag: Wear on and Give to act on the member you pick, Equip and Unequip work, and worn gear shows per member.
- People and dossiers: search by alias; your own feelings have bars; Delete, Edit and Mark alive work; a goal shows as Wants; quoted speech stays whole.
- Look settings (panel style, glass, font, text size) work and survive a reload. Uploaded portraits stay after a reload.
- World tab: north is at the top of the map, made-up places show under Places, News, Find and the region picker work, and Edit says why a change was refused.
- Time and Journal: deleting a time skip moves later times back, Problems rows keep their reply number, and late quests say "overdue".
- Many layout fixes on phones and desktops: the character window's Create button, the Export sheet, light-theme contrast, map labels, the tab strip, the Suite button over the swipe counter.
- Keyboard and focus: opening the suite takes focus, Settings pages open at the top, and focus returns to the message box after you make your character.
- Pack Studio: many fixes to lists, delete cards, Go to, lore conditions, renames, the phone layout and the light theme. Old-format packs open read only.

### Removed

- The old view: the bar above the message box, the story panel, game view, HUD, old settings window, old dossier window and "Use the old view".
- Settings rows with nothing behind them, the format 3 sample world, and data left by the old Story Block.

### For developers

- A click-through test of every Settings control runs in CI at three widths, dark and light; the release walkthrough lists it.
- AI-README.md describes the suite for vibe coders. A pack format 4 checker and a format 3 converter were added; the release build includes the Studio.
- Old view code, the old planner and the old NPC State journal were removed, and many files moved into folders.

## 0.1.2 — 18 Nov 2026

Short story arcs come to the world: with World events on, the Director can write a small arc of two to four happenings that play out on their own days. Making your character works in the new view, six empty fields now show data, and editing a reply is much faster.

### Added

- Short arcs (World events on): an opening, up to two more steps and an ending, kept with the chat and the same after swipes, Re-read, deletes and reloads.
- The New character window (Who, Stats, Skills, Review) and the "make your character first" hold now appear in the new view.
- Six fields now show data: Bag › Purse › This turn, Journal day lines, Journal › Planned trips, a kept quest Focus, Story › Agendas names, Story › News on the road.

### Changed

- A world event that waits for an arc to end happens a day after the ending at the earliest.
- With World events on, a failed Director call for small happenings is tried once more.

### Fixed

- Editing a reply's story text is much faster (about 0.93 s down to 0.13 s in a chat of 201 messages).
- Character windows keep keyboard focus, keep Tab inside, and show normal skill sentences.

### Removed

- An unused writing box on the Fight tab.

### For developers

- Arc plans are checked and stored whole, with tests for replay after a swipe, a delete and a rewind.

## 0.1.1 — 18 Nov 2026

The world can move on its own behind the World events switch (off by default): events, conditions, a daily world step and news that travels along the routes. The Director fills small happenings and weighs arc plans against the world, and NPC State keeps a world pack's secrets until they are earned. This release also brings the sample world Ersveil, a first read-only Pack Studio and faster replies.

### Added

- World events (Settings › World and time, off by default): events and conditions from a world pack, a daily world step, and Tempo for how fast the world moves.
- News travels by courier along the routes and arrives after the travel time; beyond its reach it comes as a rumour naming only the region.
- Each reply's prompt carries a short "World now" note: the conditions where the scene is and the newest news that has reached it.
- The World tab shows a Conditions here card and how the news came. Settings shows World events, Tempo and Director calls this game year.
- The Director fills small happenings from the pack's own menu and weighs arc plans against the world (events under way, protected people, hidden lore).
- NPC State keeps a world pack person's secrets in their dossier until their condition is met.
- Sample world pack Ersveil: 31 people (12 companions with portraits), lore, realms, powers, conditions and 103 world events.
- The Follow star also puts a person on the narrator's key list, and People › Elsewhere shows what followed people are doing.
- Settings › Tools has a Save points card. A first Pack Studio opens a pack read only to browse its parts and problems.
- Settings › Models › Calls: keep the last two replies' change blocks in the prompt (on by default).

### Changed

- A pack may carry world sections and install them; before, it failed to install.
- The World tab shows a region's name instead of its id.
- A first meeting no longer gives the narrator the stranger's name before the story does; the meeting stays in the Journal's Met.
- Faster and smoother: less work per reply in the new view, smooth chat scrolling, and the World map no longer redraws every frame.

### Fixed

- A repaired travel stretch no longer overshoots a day unless the reply says so; a repaired day jump keeps the time of day; a doubled reply draft is cut.
- NPC State no longer waits 5 seconds after an edit or delete.
- After an edit and a Re-read, a trip's first stop is the same place the story told.

### For developers

- The release tool also writes the pack checker's version. NPC State is the last built-in module, and a failure switches it off with a Problem instead of stopping the suite.
- The World events engine (conditions, daily step, news reach, judge, secrets, lore digest) has tests; with the switch off nothing changes.

## 0.1.0 — 18 Nov 2026

Story Block, Story Director and NPC State Delta become one extension, Story Suite, with a new view: tabs Now, Story, People, Party, Bag, World and Fight, and a Settings overlay. Every fight follows one set of rules, Combat Rules v1, on the fight board. NPC State records changes to people as short lines in the reply, and a safety net repairs replies that forget their change block. Nothing is carried over from the old three extensions.

### Added

- One extension, one drawer, one Models page listing every model call, and Settings › Diagnostics for any part that fails to start while the rest keeps running.
- The new view: tabs Now, Story, People, Party, Bag, World and Fight, one Settings overlay, dark and light, and a list of changes under every reply.
- Settings pages for Start, Models, Director, RPG, World and time, Money, Chat extras, People, Packs and trackers, Add-ons and Tools.
- Story › Trackers: pin a tracker to Now, edit its values by hand, remove one, or add one of three starters.
- Now: the place and time before the first reply, a "Foes are standing" card with the offer to fight, a trip card, and an Install offer when a character card ships a pack.
- The story clock runs without a pack: a time in a reply ("next morning", "+2h", a clock time) sets it.
- Combat Rules v1: seven stats (STR, VIT, AGI, DEX, INT, WIS, CHA), HP/MP/SP from stats and level, typed skills, foe tiers from mob to apex, and a New character window.
- Companions: Add to party on a person's page, and a join card under the reply (Add to party, or Edit first).
- NPC State lines in replies: new people, changes, relationships, and a level when the story states one.
- Rolling Refresh: each person's slower details (personality, speech, background) are caught up every few replies, a few people at a time; on by default.
- The safety net: when a reply has no change block, it writes the changes the reply plainly shows, marks them "Assist", and offers Discard repair.
- Activities (a fight, a mini-game) get their own tab while open.
- Pack format 3: packs name the Story Suite version they need and can list foes by tier. The sample world Ersveil uses Combat Rules v1.

### Changed

- The safety net runs on the Background connection (it used Quick helpers before); check both if you set them differently.
- Story checks are success or fail; a natural 20 is decisive when it meets the DC.
- NPC State no longer asks the narrator for a hidden block, so replies are shorter. The narrator's people list names active people only.
- Luck is gone: WIS covers luck, will and senses, and a file that says LUK is read as WIS.
- A pack can no longer tune combat numbers; one that sets them still loads, with a warning.
- Every reply is asked to end with a change block (empty when nothing changed), so a missing block means something was forgotten.

### Fixed

- Settings writes that did nothing (Look rows, Tools budgets and others) and empty Settings pages now work.
- Fights: a fight started from your attack runs in the new view; the end card shows each member's XP and practice; a stance switched off stays off.
- A person's page left open no longer covers the suite; a person's Refresh in the dossier now runs.
- The trip card no longer shows a planned trip as already on the road.
- Swiping a reply and back no longer leaves stale changes, and the repair ignores a change tag that is only mentioned in the text.

### Removed

- The older combat rules, the roll planner, narrated fights, and the Rolls and Fight board switches.
- Save points, the layout editor (Customize) and the strip across the top of the new view.
- The separate NPC State Delta drawer, any import from the three old extensions (delete them first), and the Riverside starter pack.

### Known limits

- Whether the narrator writes the change block depends on the model; the repair is a guess from the reply, so check the changes when it matters.
- Discard repair and the "No changes recorded" badge work on the latest reply only.

### For developers

- One repository and one version number: the release script writes it everywhere and the release check fails if a place disagrees. A release is a version bump merged to main.
- One release build; the old view's leftovers and the old handshake between the three extensions were moved or removed.
