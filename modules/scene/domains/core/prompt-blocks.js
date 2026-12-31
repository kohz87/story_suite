// Scene core's prompt blocks: the core's fixed narrator line and the change-line grammar of its kinds (item, coin, place, present, weather, your look,
// mount). A format block is the line's shape, read-only; code passes the values a line takes (the char caps, the rank label, the gear and lasting clauses).

import { WEATHER_CHARS } from '../../constants-parts/weather.js';
import { YOU_BODY_CHARS, YOU_CHARS } from '../../constants-parts/you.js';
import { YOU_SHORT_CHARS } from '../../constants-parts/you-short.js';

const block = (id, title, kind, text, values) => Object.freeze({ id, module: 'scene', title, kind, text, ...(values ? { values } : {}) });

export const CORE_PROMPT_BLOCKS = Object.freeze([
    block('scene.core.statics', 'Inventory, wallet, place and people', 'wording',
        'Code keeps the inventory, the wallet, the place and who is present: use or pay only what the lists below hold, and write a change line for every item gained, used or lost and every arrival, departure or move.'),
    block('scene.item.line', 'Item line', 'format',
        '+ item Name | qty: 1 | note: short detail (- item Name | qty: 1 when used up, lost, sold or given away; ~ item Name | note: … when it changes)'),
    block('scene.item.gear', 'Item line: gear words', 'format',
        '; gear: kind: weapon|armour|shield|head|cloak|feet|accessory|bag | rarity: common|uncommon|rare|epic|legendary | equipped: slot; ~ item Name | wear: scuff|tear|ruin | repair: mend|restore; gear the story makes special (enchanted, masterwork, blessed) gets rarity: uncommon|rare|epic; ordinary gear needs none'),
    block('scene.item.supply', 'Item line: supplies run down', 'format',
        '. Supplies run down: add kind: supply for food, bandages, herbs, oil, torches, fodder and the like (a potion or draught that heals stays a consumable). Anything used up counts by its pieces: qty is how many flasks, loaves, arrows or potions, one used is one less, and a note may say what one gives (qty: 4 | note: 2 feedings each); only what has no pieces (grain) keeps a note of what is left. Write the change when days pass or the party eats, camps, treats wounds or burns light.'),
    block('scene.coin.line', 'Coin line', 'format',
        '+ coin 30 | from: who (- coin 5 | to: who when paid; whenever {{user}} is paid or pays in the story, even a few coins, write the coin line, with the amount as the story says it). Pay each find once, in one reply only.'),
    block('scene.place.line', 'Place line', 'format',
        '~ place Name | kind: settlement|wild|dungeon|… | region: wider area | about: what it is, what to do or find there, one short line | at: 12 km north of the nearest known town as travelled, in town 300 m east of Spot (these four only if new to the map) | with: who came (the rest stay). A spot in a town is Town / Spot, own kind (building, room, yard…), never settlement'),
    block('scene.present.line', 'Present line', 'format',
        '+ present Name when someone arrives, - present Name when they leave; when someone already here is first named, - present the old word and + present the name (- present clerk, + present Nelje)'),
    block('scene.weather.line', 'Weather line', 'format',
        '~ weather cold drizzle, low fog (only when the weather changes, not every reply; a few words, at most [[chars]] characters)',
        () => ({ chars: WEATHER_CHARS })),
    block('scene.you.line', 'Your look line', 'format',
        '~ you [[rank]]outfit: how {{user}}\'s clothes look now (at most [[short]] characters); clothes {{user}} gets or buys are also items | look: how {{user}} looks right now, gone at the next move (at most [[short]] characters) | condition: how {{user}} is (only when one changes; at most [[chars]] characters)[[lasting]]',
        () => ({ short: YOU_SHORT_CHARS, chars: YOU_CHARS, rank: '', lasting: '' })),
    block('scene.you.lasting', 'Your look line: lasting body and age', 'format',
        '; ~ you body: {{user}}\'s lasting build, height, face, scars (when first described or changed; at most [[body]] characters); ~ you age: {{user}}\'s age in years (when the story first states it)',
        () => ({ body: YOU_BODY_CHARS })),
    block('scene.mount.line', 'Mount line', 'format',
        '+ mount Name | kind: horse|mule|cart|… | pace: km/day | where: with the party, rider, or the place name alone | desc: looks | age: 4 years (one line per animal, cart or boat, named by what sets it apart: Grey Mare; count: only for pack animals never split; ~ mount Grey Mare | condition: how it is, like lame | name: Sleet when named; - mount Name if lost or sold; at most 12)'),
    block('scene.pregnancy.line', 'Pregnancy line (tracking model only)', 'format',
        '+ pregnancy Name | by: the father | kind: horse|human|… | along: 3 weeks (only when the reply makes plain that a person or an animal is with young; along: only when told; term: 14 months only for a kind the story says carries unusually long or short; never again for one already known; it goes on this line alone, never into a mount\'s desc:, which stays how the animal looks); - pregnancy Name | born when the reply shows the birth, with a + npc or + mount line for the young; - pregnancy Name | lost'),
]);
