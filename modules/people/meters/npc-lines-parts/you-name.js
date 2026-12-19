// The player's own name in a people line (static rule mark `youName`, owner 3 Dec): a line that names the player by name where it names a person is read as
// it would be for "you". Whether a name is the player's is the one rule Wounds and Strain use too (../../you-name-rule.js: the name Edit stored, else the one
// pinned on the reply, and only when no one else could be meant). A person with a record of that name or alias always wins (the caller asks only when no
// one has it). `~ tie Name | with: <player>` is who the player is to that person, so it fills their "Who you are to them" (toward:) when it is empty; a
// line with the player as the person it is about has no "you" form and stays refused, with a sentence naming them. A reply without the mark reads every
// line as before.
import { labelKey } from '../../dossier/cast-dossier-parts/shared-text.js';
import { clean } from '../npc-meters-config.js';
import { personNamed } from './names.js';
import { isYouName } from '../../you-name-rule.js';

/** A lie told to the player by name, as `to: You` writes it (the line unchanged otherwise). */
export function lieToYou(ctx, line) {
    const label = line?.kind === 'lie' ? Object.keys(line.labels ?? {}).find(key => labelKey(key) === 'to') : null;
    const to = label ? String(line.labels[label] ?? '') : '';
    if (!to || labelKey(to) === 'you' || !isYouName(ctx, to) || personNamed(ctx.read('people')?.npcs, to)) return line;
    return { ...line, labels: { ...line.labels, [label]: 'You' } };
}

const YOU_HINT = Object.freeze({
    know: '~ know is what a listed person learns; what you learn stays in the story',
    lie: '~ lie is a lie told to you (~ lie Name | to: You)',
    milestone: '+ milestone names the other person',
    npc: 'write ~ you … for yourself',
});

/** The refusal of a line whose person is the player (no "you" form). */
export function youRefusal(line) {
    return `${clean(line?.name, 40)} is you; ${YOU_HINT[line?.kind] ?? `~ ${clean(line?.kind, 20)} is for a listed person`}.`;
}

// Who the player is to someone a `+tag` tie names (the tag read from their side: mentor, serves and owes read Name to the other).
const TOWARD = Object.freeze({ kin: 'Kin', partner: 'Their partner', friend: 'A friend', ally: 'An ally', mentor: 'Their pupil', serves: 'The one they serve', rival: 'A rival', enemy: 'An enemy', owes: 'Someone they owe' });

/** The toward: words of a tie's `tag:` text, or null when any tag is a drop (-tag) or not one of the nine. */
function towardOfTags(text) {
    const tags = String(text ?? '').split(',').map(tag => tag.trim().toLowerCase()).filter(Boolean);
    const words = tags.map(tag => TOWARD[tag.replace(/^\+/, '')] ?? null);
    if (!words.length || words.includes(null) || tags.some(tag => tag.startsWith('-'))) return null;
    const joined = [...new Set(words)].map((word, at) => (at ? word.charAt(0).toLowerCase() + word.slice(1) : word));
    return joined.join(', ');
}

/**
 * `~ tie Name | with: <player> | tag: +kin`: `line` is the tie (under the person's full name, `key` their dossier) and `handler` the npc line handler. The tag
 * becomes their "Who you are to them" as a `toward:` would write it, only while they have none (a sentence already there is kept, and the line changes nothing).
 * A line whose tags are all drops (`-mentor`) changes nothing either, without a refusal.
 */
export function youTie(ctx, line, key, handler) {
    const tagLabel = Object.keys(line.labels ?? {}).find(label => labelKey(label) === 'tag');
    const tagText = tagLabel ? line.labels[tagLabel] : '';
    const toward = towardOfTags(tagText);
    // (only drops: the prompt teaches -tag for a tie that ends, and a tie with you keeps no tag to drop, so the line changes nothing and is no problem)
    const tags = String(tagText ?? '').split(',').map(tag => tag.trim()).filter(Boolean);
    if (tags.length && tags.every(tag => tag.startsWith('-'))) return { summary: `${clean(line.name, 40)}: who you are to them stays as it is.`, data: { key, kept: true }, narrate: false };
    if (!toward) ctx.fail('REFUSED', `~ tie ${clean(line.name, 40)}: a tie with you is who you are to them; only a +tag says it (or write ~ npc ${clean(line.name, 40)} | toward: …).`);
    const held = ctx.read('people')?.npcs?.[key];
    if (String(held?.relationshipSummary ?? '').trim()) return { summary: `${clean(line.name, 40)}: who you are to them stays as it is.`, data: { key, kept: true }, narrate: false };
    return handler(ctx, { ...line, kind: 'npc', op: '~', raw: undefined, text: '', labels: { toward }, youTie: true });
}
