// The skill part of one check, when the Skills switch is on: the roller's own skill by the name the check gives (the reader's: skills.skill; a
// person's, from their dossier: people.skill), the rank's and the gear's bonus from the Check numbers, the harder try of someone Spent, and the
// practice and Strain the roll costs.
// Checks work without it: with the switch off, or no such skill, nothing is added and nothing is practised. The gear's rarity is asked of the
// Bag (`inventory.tryGear({ owner, words }) -> { made, rarity, item }`: owner 'party' for the reader, else the dossier's id; words: the skill and
// what is tried); with no answer, or no piece made for the try, the gear adds +0.

import { ask } from './ask.js';
import { RANK_NAMES } from './numbers-read.js';
import { isRecord } from './is-record.js';
import { strainPart, tryEffects } from '../skills/condition-try.js';

const NONE = Object.freeze({ on: false, parts: Object.freeze([]), practise: () => null });

/** The bonus parts of a skill row: the rank's and the gear's (named for the piece, "Horn-nocked yew bow (uncommon)"), a zero one left out. */
function partsOf(row, rarity, numbers, item = null) {
    const parts = [];
    const rank = numbers.ranks[row.rank] ?? 0;
    if (rank !== 0) parts.push({ source: 'skill', ref: null, reason: `${row.name} (${RANK_NAMES[row.rank]})`, amount: rank });
    const gear = Object.hasOwn(numbers.gear, rarity) ? numbers.gear[rarity] : 0;
    const piece = typeof item?.name === 'string' && item.name ? `${item.name} (${rarity})` : `${rarity} gear`;
    if (gear !== 0) parts.push({ source: 'gear', ref: null, reason: piece, amount: gear });
    return parts;
}

/**
 * → { on, parts, practise({ check, band, dc }) } for `skill` (`enabled`: skill-standing.js says whether this check gets a skill part) as rolled by `roller`: { reader: true } for the reader, { person: { key, name } } for a
 * person NPC State knows (`key`: the dossier's id), or neither (a standalone actor who is not the reader: no skill).
 */
export function skillUse(ctx, { enabled, skill, tried = '', roller, numbers }) {
    if (enabled !== true) return NONE;
    const person = roller.person ?? null;
    if (!person && !roller.reader) return NONE;
    const found = person ? ask(ctx, 'people.skill', { id: person.key, name: skill }) : ask(ctx, 'skills.skill', { name: skill });
    if (!isRecord(found.value)) return NONE;
    const row = found.value;
    const gear = ask(ctx, 'inventory.tryGear', { owner: person?.key ?? 'party', words: [row.name, tried] }).value;
    const strained = row.cost && row.cost !== 'free';
    return {
        on: true,
        parts: [...partsOf(row, gear?.made === true ? gear.rarity : null, numbers, gear?.item), ...(strained ? spentParts(ctx, person, row.cost, numbers) : [])],
        practise: ({ check, band, dc }) => {
            const out = person ? ctx.call('people.practice', { id: person.key, skill: row.name, check, band, dc }) : ctx.call('skills.practice', { skill: row.id, check, band, dc });
            const taught = out?.data?.v2?.result;
            const gained = Number.isSafeInteger(taught?.gained) ? taught.gained : 0;
            const shown = gained > 0 ? { gained, ...(typeof taught.rankUp === 'string' && taught.rankUp ? { rankUp: taught.rankUp } : {}) } : null;
            // (after the die: the try's Strain, and a bad result's wound at Spent, count from the next try on)
            if (strained) {
                if (person) ctx.call('people.strain', { id: person.key, skill: row.name, check, band });
                else ctx.call('skills.strain', { skill: row.id, check, band });
            }
            return shown;
        },
    };
}

/** A straining try by someone already Spent is harder: that part, or none. */
function spentParts(ctx, person, cost, numbers) {
    const view = (person ? ask(ctx, 'people.condition', { id: person.key }) : ask(ctx, 'skills.condition', {})).value;
    const part = strainPart(tryEffects({ strain: view?.strain?.stage ?? 0, cost, band: 'success', numbers }));
    return part ? [part] : [];
}
