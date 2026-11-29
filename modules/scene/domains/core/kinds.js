// Story Block's core change-line kinds and the `~ you` grammar line. They are static grammar text plus
// feature flags; the capture handlers that apply them live with the scene and inventory domains.

import { CORE_FEATURE } from '../../../../core/features.js';
import { EXTRA_KINDS } from '../../extras.js';
import { FEATURE } from '../../../inventory/index.js';
import { WEATHER_CHARS, YOU_CHARS, YOU_SHORT_CHARS } from '../../index.js';
import { YOU_BODY_CHARS } from '../../constants.js';

/** The `~ you` grammar line: wearing and condition (with gear on, outfit, look and condition), and a rank under the pack's own word for it (`label`) when a pack gives one. */
export function youGrammar(label = '', gear = false, lasting = false) {
    // Rule mark `youBody` (a chat whose first reply has it): the lasting body and the age, one short clause each on the same line (a kind has one line of grammar).
    const more = lasting ? `; ~ you body: {{user}}'s lasting build, height, face, scars (when first described or changed; at most ${YOU_BODY_CHARS} characters); ~ you age: {{user}}'s age in years (when the story first states it)` : '';
    // Gear on (B1.4): what is equipped comes from the gear; the story writes the clothes that are not gear and how {{user}} looks for now.
    if (gear) return `~ you ${label ? `rank: ${label} | ` : ''}outfit: clothes {{user}} has on that are not gear (at most ${YOU_SHORT_CHARS} characters; armour and weapons come from Equipped) | look: how {{user}} looks right now, gone at the next move (at most ${YOU_SHORT_CHARS} characters) | condition: how {{user}} is (only when one changes; at most ${YOU_CHARS} characters)${more}`;
    return `~ you ${label ? `rank: ${label} | ` : ''}wearing: what {{user}} has on | condition: how {{user}} is (only when one changes; each at most ${YOU_CHARS} characters)${more}`;
}

export const CORE_KINDS = Object.freeze({
    item: Object.freeze({ grammar: '+ item Name | qty: 1 | note: short detail (- item Name | qty: 1 when used up or lost; ~ item Name | note: … when it changes)' }),
    coin: Object.freeze({ grammar: '+ coin 30 | from: who (- coin 5 | to: who when paid; whenever {{user}} is paid or pays in the story, even a few coins, write the coin line, with the amount as the story says it). Pay each find once. Do not repeat loot already paid in an earlier reply.' }),
    place: Object.freeze({ grammar: '~ place Name | kind: settlement|wild|dungeon|… | region: wider area (kind and region only for a place not yet on the map) | with: who came along (the rest stay behind). A spot inside a town is written Town / Spot with its own kind (building, room, yard…), never settlement' }),
    // `after: ['place']`: a move leaves behind everyone it does not bring (scene.js setPlace), so a reply's present lines run behind its place line,
    // whatever order they were written in (registry captureEntry, capture-flow linesInOrder): the people the story adds at the new place stay.
    present: Object.freeze({ grammar: '+ present Name when someone arrives, - present Name when they leave; when someone already here is first named, - present the old word and + present the name (- present clerk, + present Nelje)', after: Object.freeze(['place']) }),
    // MODULES §F120: the weather, descriptive only; its grammar line only while `story-block.weather` is on.
    weather: Object.freeze({ grammar: `~ weather cold drizzle, low fog (only when the weather changes, not every reply; a few words, at most ${WEATHER_CHARS} characters)`, feature: CORE_FEATURE.weather }),
    // MODULES §F126: {{user}}'s rank, what they wear and how they are, descriptive only; its grammar line only while `story-block.you` is on.
    // Without a pack that gives a Rank (`content.you.rank`) the line names wearing and condition only; with one, `youGrammar(label)`.
    you: Object.freeze({ grammar: youGrammar(''), feature: CORE_FEATURE.you }),
    // The party's mounts (src/v2/domains/mounts.js): their grammar line only while `story-block.mounts` is on.
    mount: Object.freeze({ grammar: '+ mount Name | kind: horse|mule|cart|… | pace: km/day | where: with the party, who rides it, or where it was left (one line for each animal or vehicle, named for what tells it apart, like Grey Mare or Bay Gelding with the white blaze; count: only for a string of pack animals that is never split; ~ mount Name | condition: lame; - mount Name when lost or sold; at most 12)', feature: CORE_FEATURE.mounts }),
    // MODULES §F100: off, the kind and its grammar line are left out (a host without Features keeps it).
    loot: Object.freeze({ grammar: '? loot Thing, Other Thing x2 — where it lies (things the party could pick up; the reader chooses what to take)', feature: FEATURE.loot }),
    // MODULES §F115: display kinds, read for the reader alone (src/v2/extras.js); each under its feature.
    ...EXTRA_KINDS,
});
