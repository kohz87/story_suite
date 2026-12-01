// Scene core's prompt blocks: the core's fixed narrator line and the change-line grammar of its kinds (item, coin, place, present, weather, your look,
// mount, loot). A format block is the line's shape, read-only; code passes the values a line takes (the char caps, the rank label, the gear and lasting clauses).

import { WEATHER_CHARS } from '../../constants-parts/weather.js';
import { YOU_BODY_CHARS, YOU_CHARS } from '../../constants-parts/you.js';
import { YOU_SHORT_CHARS } from '../../constants-parts/you-short.js';

const block = (id, title, kind, text, values) => Object.freeze({ id, module: 'scene', title, kind, text, ...(values ? { values } : {}) });

export const CORE_PROMPT_BLOCKS = Object.freeze([
    block('scene.core.statics', 'Inventory, wallet, place and people', 'wording',
        'Code keeps the inventory, the wallet, the place and who is present: use or pay only what the lists below hold, and write a change line for every item gained, used or lost and every arrival, departure or move.'),
    block('scene.item.line', 'Item line', 'format',
        '+ item Name | qty: 1 | note: short detail (- item Name | qty: 1 when used up or lost; ~ item Name | note: … when it changes)'),
    block('scene.item.gear', 'Item line: gear words (gear on)', 'format',
        '; gear: kind: weapon|armour|shield|head|cloak|feet|accessory|bag | rarity: common|uncommon|rare|epic|legendary | DEX: +1 (at most 2 stats, held to rarity) | equipped: slot; ~ item Name | wear: scuff|tear|ruin | repair: mend|restore; gear the story makes special (enchanted, masterwork, blessed) gets rarity: uncommon|rare|epic and DEX: +2 (or two stats); ordinary gear needs none'),
    block('scene.item.supply', 'Item line: supplies run down', 'format',
        '. Supplies run down: add kind: supply for food, bandages, herbs, oil, torches, fodder and the like (a potion or draught that heals stays a consumable), with a note of how much is left (e.g. "4 days of food"), and write the change when days pass or the party eats, camps, treats wounds or burns light.'),
    block('scene.coin.line', 'Coin line', 'format',
        '+ coin 30 | from: who (- coin 5 | to: who when paid; whenever {{user}} is paid or pays in the story, even a few coins, write the coin line, with the amount as the story says it). Pay each find once. Do not repeat loot already paid in an earlier reply.'),
    block('scene.place.line', 'Place line', 'format',
        '~ place Name | kind: settlement|wild|dungeon|… | region: wider area (kind and region only for a place not yet on the map) | with: who came along (the rest stay behind). A spot inside a town is written Town / Spot with its own kind (building, room, yard…), never settlement'),
    block('scene.present.line', 'Present line', 'format',
        '+ present Name when someone arrives, - present Name when they leave; when someone already here is first named, - present the old word and + present the name (- present clerk, + present Nelje)'),
    block('scene.weather.line', 'Weather line', 'format',
        '~ weather cold drizzle, low fog (only when the weather changes, not every reply; a few words, at most [[chars]] characters)',
        () => ({ chars: WEATHER_CHARS })),
    block('scene.you.line', 'Your look line', 'format',
        '~ you [[rank]]wearing: what {{user}} has on | condition: how {{user}} is (only when one changes; each at most [[chars]] characters)[[lasting]]',
        () => ({ chars: YOU_CHARS, rank: '', lasting: '' })),
    block('scene.you.gear-line', 'Your look line: gear on', 'format',
        '~ you [[rank]]outfit: clothes {{user}} has on that are not gear (at most [[short]] characters; armour and weapons come from Equipped) | look: how {{user}} looks right now, gone at the next move (at most [[short]] characters) | condition: how {{user}} is (only when one changes; at most [[chars]] characters)[[lasting]]',
        () => ({ short: YOU_SHORT_CHARS, chars: YOU_CHARS, rank: '', lasting: '' })),
    block('scene.you.lasting', 'Your look line: lasting body and age', 'format',
        '; ~ you body: {{user}}\'s lasting build, height, face, scars (when first described or changed; at most [[body]] characters); ~ you age: {{user}}\'s age in years (when the story first states it)',
        () => ({ body: YOU_BODY_CHARS })),
    block('scene.mount.line', 'Mount line', 'format',
        '+ mount Name | kind: horse|mule|cart|… | pace: km/day | where: with the party, who rides it, or where it was left (one line for each animal or vehicle, named for what tells it apart, like Grey Mare or Bay Gelding with the white blaze; count: only for a string of pack animals that is never split; ~ mount Name | condition: lame; - mount Name when lost or sold; at most 12)'),
    block('scene.loot.line', 'Loot line', 'format',
        '? loot Thing, Other Thing x2 — where it lies (things the party could pick up; the reader chooses what to take)'),
]);
