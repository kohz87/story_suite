// Story Block's core change-line kinds and the `~ you` grammar line. They are static grammar text plus
// feature flags; the capture handlers that apply them live with the scene and inventory domains.

import { CORE_FEATURE } from '../../../../core/features.js';
import { EXTRA_KINDS } from '../../extras.js';
import { FEATURE } from '../../../inventory/index.js';
import { YOU_CHARS, YOU_SHORT_CHARS } from '../../index.js';
import { YOU_BODY_CHARS } from '../../constants.js';
import { blockText } from '../../../../core/prompt-blocks/block-text.js';
import { CORE_PROMPT_BLOCKS } from './prompt-blocks.js';

const text = (id, values) => blockText(CORE_PROMPT_BLOCKS, id, values);

/** The `~ you` grammar line: wearing and condition (with gear on, outfit, look and condition), and a rank under the pack's own word for it (`label`) when a pack gives one. */
export function youGrammar(label = '', gear = false, lasting = false) {
    // Rule mark `youBody` (a chat whose first reply has it): the lasting body and the age, one short clause each on the same line (a kind has one line of grammar).
    const more = lasting ? text('scene.you.lasting', { body: YOU_BODY_CHARS }) : '';
    const rank = label ? `rank: ${label} | ` : '';
    // Gear on (B1.4): what is equipped comes from the gear; the story writes the clothes that are not gear and how {{user}} looks for now.
    if (gear) return text('scene.you.gear-line', { rank, short: YOU_SHORT_CHARS, chars: YOU_CHARS, lasting: more });
    return text('scene.you.line', { rank, chars: YOU_CHARS, lasting: more });
}

export const CORE_KINDS = Object.freeze({
    item: Object.freeze({ grammar: () => text('scene.item.line') }),
    coin: Object.freeze({ grammar: () => text('scene.coin.line') }),
    place: Object.freeze({ grammar: () => text('scene.place.line') }),
    // `after: ['place']`: a move leaves behind everyone it does not bring (scene.js setPlace), so a reply's present lines run behind its place line,
    // whatever order they were written in (registry captureEntry, capture-flow linesInOrder): the people the story adds at the new place stay.
    present: Object.freeze({ grammar: () => text('scene.present.line'), after: Object.freeze(['place']) }),
    // MODULES §F120: the weather, descriptive only; its grammar line only while `story-block.weather` is on.
    weather: Object.freeze({ grammar: () => text('scene.weather.line'), feature: CORE_FEATURE.weather }),
    // MODULES §F126: {{user}}'s rank, what they wear and how they are, descriptive only; its grammar line only while `story-block.you` is on.
    // Without a pack that gives a Rank (`content.you.rank`) the line names wearing and condition only; with one, `youGrammar(label)`.
    you: Object.freeze({ grammar: () => youGrammar(''), feature: CORE_FEATURE.you }),
    // The party's mounts (src/v2/domains/mounts.js): their grammar line only while `story-block.mounts` is on.
    mount: Object.freeze({ grammar: () => text('scene.mount.line'), feature: CORE_FEATURE.mounts }),
    // MODULES §F100: off, the kind and its grammar line are left out (a host without Features keeps it).
    loot: Object.freeze({ grammar: () => text('scene.loot.line'), feature: FEATURE.loot }),
    // MODULES §F115: display kinds, read for the reader alone (src/v2/extras.js); each under its feature.
    ...EXTRA_KINDS,
});
