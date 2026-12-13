# Questions and answers

## The story said I found an item, but it wasn't added. How do I get it?

Tell the narrator in your next message, out of character, for example: "(OOC: the ash-grey longsword from the last reply wasn't added)". The narrator then adds it in its reply with a change line such as `+ item Ash-grey Longsword | kind: equipment | slot: weapon | rarity: rare | STR: +2`. The gear rules still cap the bonus for the item's rarity. Ask only for what the story already gave you; the narrator decides.

## Can a card bring its own world?

Yes, since 2.21.0. When you open a chat with a card that carries a pack, its portraits or recommended settings, a notice at the top of the Story panel offers **Install** or **Not now**. Nothing is installed or changed without your click, and recommended settings are ticked by default and only listed when they differ from yours. Card authors: see [Build your first card](v2/BUILD-A-CARD.md), "Ship your whole world inside the card".

## A pack was updated: how do I move my running chat to its new layout?

A running chat keeps the old modules and keeps working. To take the new version of a module, open [Packs](settings:packs), find Custom data and press **Migrate** on the module. Do this for each module the pack changed (Ersveil 2.7.0 changes four: Standing, Fame, Adventurer Guild membership and Court favour). Only the drawing changes, your values stay, and the choice is saved with the latest reply. A new chat needs nothing.

## How do I start my own company, fief or trading house?

With the Frontier rules (Ersveil and Arsveil), turn on **Your Holding** first: it is off until you do. Open [Packs](settings:packs), find Custom data and switch on Your Holding; it then stays on for that chat. Then say it in the story, for example "we raise a palisade on the hill and call it Ravenhold". A paid month gives +2 loyalty (up to 100) and an unpaid one costs 15. If the story writes a second month line in the same story month, the upkeep is charged again.

Your holding also has officer posts (steward, marshal, spymaster, healer or chaplain, quartermaster and envoy), each a small bonus. Once it has a seat, have someone stay there and say it in the story, for example "Mara stays at Ravenhold as steward". They must not be travelling with you. A holder who travels with you again, or dies, leaves the post.

## How do I set an item's rarity?

Open the Bag's **Edit** and write the rarity in brackets at the end of the item's name, for example `Horn-nocked yew bow (uncommon) | 1 | on the back`. The rarities are common, uncommon, rare, epic and legendary. A name with no bracket keeps the rarity it has, and `(common)` sets it back; any other bracket stays part of the name. A piece under your Equipment that fits what you try (Archery and a bow) adds its rarity's bonus to the check.

## Which slot does a piece go in?

None. Everything under **Equipment** in the Bag is simply worn or held: any items, any number. The game reads armour (mail, plate, brigandine, gambeson, leather armour…) and shields (a shield or buckler) from their names: one sound piece of armour makes a hit one wound step lighter (two do not stack), and a shield turns one hit a fight.

## How much can I carry?

Your load limit is 30 unless you change it ([Settings → Bag and gear](settings:bag), Carry limit), and each mount or cart travelling with you adds to it. Only your own things count: what companions hold and what you left at a place do not. At or over the limit you are **Encumbered**: the narrator is told to take 2 off AGI and DEX checks until you put something down.

## Why did a person's mood change, or not change?

NPC State keeps each person's mood current. The narrator writes a new mood whenever it changes in a reply, and the quiet catch-up refresh re-checks every person's mood, so it does not stay as it was first written. The mood headline follows the narrator's mood line at once. A person's page shows the reply where something last changed, why their mood moved, and who you are to them. Settings for how often and for whom it runs are in [Settings → People](settings:people).

## How do I get a person's portrait?

A world pack's people come with the pack's pictures, and they appear as soon as the story brings the person in, even before the world counts the meeting. Ersveil's 31 people have new portraits: import the pack again to get them (in [Packs](settings:packs)). Tap a portrait on a person's page to see it large; ✕ or another tap closes it, and Profile › opens the profile.

To make a picture yourself, open a person's page, ⋯ › **Portrait**. The window builds a prompt from their dossier in the style you chose under [Settings → People](settings:people), Portraits; copy it, or press Generate Portrait if SillyTavern's Image Generation is set up. The **Dark Fantasy Mix** style also asks your quick model to write the picture out in plain words (who they are, build, clothes, pose, light and place). You see the prompt built by rule until that text is ready, you can edit either, and Generate prompts from dossier writes it anew. If the quick model does not answer, the rule-built prompt stays. Anyone called a child, a teen, a girl or a boy, or under 18 or looking it, is described by face, hair, clothes and place only. The negative prompt is optional: only some image models use it.

Changing your own persona's picture in SillyTavern updates the suite at once.

## What is the world pack's lorebook, and why Update?

Create the lorebook in [Packs](settings:packs) makes a SillyTavern lorebook from a world pack's lore, used with your character; lore already in the chat is left alone. A world pack's keyword lore now goes in with the newest message, so older messages stay the same from turn to turn and the model can reuse its cache. If you made a lorebook before that, press **Update** on it to remake it the new way.

## Where did the Now tab go?

It is gone. What needs you (overdue items, someone asking to join) is a red count on the Journal tab, with the list at the top of the Journal, and on the newest reply's card. Each reply has its own card with its time, place, weather and what it changed; its tabs can be ordered or hidden in [Settings → Chat extras](settings:extras).

## I clicked a choice and my words were still there

That is how it works now: a choice is added to the message box on its own line, so you can send several choices, or your own words with one.
