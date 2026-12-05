/* Growth the story states about a person (a creature that grew): whether it is stated, and which size traits it may change. A part of appearance-physical.js. */
import { developmentBindingLabels, developmentContextSegments } from '../../core/core-durable-episodes.js';
import { normalizeName } from '../../core/core-text.js';
import { TRAIT_AXES } from './swap-axes.js';
import { physicalTraitSwaps } from './trait-swaps.js';

// The words of a swap that say "larger" for each size trait; a swap that says anything else (a colour, a shape, smaller) is still a swap.
const LENGTH = ['long'];
const LARGER = Object.freeze({
    height: ['tall', 'towering', 'statuesque'],
    build: ['stocky', 'curvy', 'burly', 'brawny', 'muscular', 'plump', 'heavyset', 'stout', 'full', 'broad', 'voluptuous', 'buxom', 'hulking', 'portly', 'rotund'],
    tail: LENGTH, horns: LENGTH, claws: LENGTH, fangs: LENGTH, tusks: LENGTH, ears: LENGTH,
});
const VERB = 'grew|grown|grows|outgrew|outgrown';
const REASON = new RegExp(`\\b(?:${VERB}|growth|growing)\\b`);
const LINK = '(?:(?:has|had|have|is|was|now|since|visibly|suddenly|steadily)\\s+){0,3}';
const FILLER = '(?:(?:to|into|by|a|an|and|much|far|even|so|very|more|almost|nearly|fully|about)\\s+){0,4}';
const SIZE = '(?:[a-z0-9]+\\s+times|twice|double|triple|bigger|larger|taller|longer|thicker|broader|heavier|huge|enormous|massive|in\\s+size)';

// A window sentence that names this person as the one who grew, followed at once by a size or by a word the new look uses for it.
function growthSentence(record, said, context) {
    const labels = developmentBindingLabels({ npc: record });
    if (!labels.length) return false;
    const names = labels.map(label => label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const sizes = [SIZE, ...said].join('|');
    const grew = new RegExp(`\\b(?:${names})\\s+(?:s\\s+(?:body|frame)\\s+)?${LINK}(?:${VERB})\\s+${FILLER}(?:${sizes})\\b`);
    return developmentContextSegments(context).some(sentence => {
        const normalized = normalizeName(sentence);
        return !/\b(?:not|never|would|could|might|if|unless|imagined|wished)\b/.test(normalized) && grew.test(normalized);
    });
}

/**
 * null unless the `reason` names growth and the story states that this person grew; else the Set of size traits (build, height, a length)
 * `incoming` makes larger than `current` in words the window holds, which that growth may change.
 */
export function statedGrowth(record, current, incoming, reason, context) {
    if (!REASON.test(normalizeName(reason))) return null;
    const larger = physicalTraitSwaps(current, incoming)
        .filter(swap => TRAIT_AXES[swap.trait] && swap.said.split(' ').every(word => LARGER[swap.trait]?.includes(word)));
    const said = larger.flatMap(swap => swap.said.split(' '));
    if (!growthSentence(record, said, context)) return null;
    const window = ` ${normalizeName(context)} `;
    return new Set(larger.filter(swap => swap.said.split(' ').every(word => window.includes(` ${word} `))).map(swap => swap.trait));
}
