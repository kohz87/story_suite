// The skill part of one check, when the Skills switch is on: the roller's own skill by the name the check gives (the reader's: skills.skill; a
// person's, from their dossier: people.skill), the rank's and the gear's bonus from the Check numbers, the harder try of someone Spent, and the
// practice (with what the receipt shows of it) and Strain the roll costs. Under the rule mark skillsPass the difficulty sets the Strain, with or
// without a matching skill; under rollTeaches an ordinary skill the reader lacks is added after the die, so the roll practises it. Checks work without it: with the switch off nothing is added; with no such skill nothing else is practised. The gear's rarity is asked of the
// Bag (`inventory.tryGear({ owner, words }) -> { made, rarity, item }`: owner 'party' for the reader, else the dossier's id; words: the skill and
// what is tried); with no answer, or no piece made for the try, the gear adds +0.

import { ask } from './ask.js';
import { RANK_NAMES } from './numbers-read.js';
import { isRecord } from './is-record.js';
import { strainPart, tryEffects } from '../skills/condition-try.js';
import { marksOf, undoOf } from './skill-undo.js';
import { ordinaryName } from '../skills/ordinary.js';

const NONE = Object.freeze({ on: false, parts: Object.freeze([]), practise: () => null });

/** What the receipt says of a gain: "Windsense +10 (65/100)", a companion's with their name first. */
function toldOf(person, skill, { gained, rankUp, progress, rank }) {
    const at = rank === RANK_NAMES.length - 1 ? '' : `${progress}/100`;
    const state = [rankUp ? `reaches ${rankUp}` : '', at].filter(Boolean).join(', ');
    return `${person ? `${person.name}: ` : ''}${skill} +${gained}${state ? ` (${state})` : ''}`;
}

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
 * → { on, parts, practise({ check, band }) → { taught?, told?, spent?, undo?, learned? } | null } for `skill` (`enabled`: skill-standing.js says whether this check gets a skill
 * part; `spent`: the strain's line for a wound at Spent) as rolled by `roller`: { reader: true } for the reader, { person: { key, name } } for a person NPC State knows (`key`: the dossier's id), or
 * neither (a standalone actor who is not the reader: no skill). `dc`: the check's difficulty; `pass`: the rule mark skillsPass; `teaches`: the rule mark rollTeaches (`learned`: the id of the skill the roll added).
 */
export function skillUse(ctx, { enabled, skill, tried = '', roller, numbers, dc, pass = false, teaches = false }) {
    if (enabled !== true) return NONE;
    const person = roller.person ?? null;
    if (!person && !roller.reader) return NONE;
    const found = person ? ask(ctx, 'people.skill', { id: person.key, name: skill }) : ask(ctx, 'skills.skill', { name: skill });
    if (!isRecord(found.value)) return pass ? untrained(ctx, person, dc, numbers, teaches && !person ? ordinaryName(skill) : null) : NONE;
    const row = found.value;
    const gear = ask(ctx, 'inventory.tryGear', { owner: person?.key ?? 'party', words: [row.name, tried] }).value;
    // (the try as Strain reads it: the difficulty under skillsPass, else the skill's own cost)
    const strain = pass ? { dc } : { cost: row.cost };
    const strained = tryEffects({ strain: 0, ...strain, band: 'success', numbers }).strainSteps > 0;
    const rule = pass ? { skillsPass: true } : {};
    return {
        on: true,
        parts: [...partsOf(row, gear?.made === true ? gear.rarity : null, numbers, gear?.item), ...(strained ? spentParts(ctx, person, strain, numbers) : [])],
        practise: ({ check, band }) => {
            const before = marksOf(ctx, person, row);
            const out = person ? ctx.call('people.practice', { id: person.key, skill: row.name, check, band, dc, ...rule }) : ctx.call('skills.practice', { skill: row.id, check, band, dc, ...rule });
            const result = out?.data?.v2?.result;
            const gained = Number.isSafeInteger(result?.gained) ? result.gained : 0;
            const taught = gained > 0 ? { gained, ...(typeof result.rankUp === 'string' && result.rankUp ? { rankUp: result.rankUp } : {}) } : null;
            // (after the die: the try's Strain, and a bad result's wound at Spent, count from the next try on)
            const spent = strained ? strainCall(ctx, person, row, { check, band, ...(pass ? { dc } : {}) }) : '';
            const undo = undoOf(ctx, person, row, before, gained);
            return { ...(taught ? { taught, told: toldOf(person, row.name, result) } : {}), ...(spent ? { spent } : {}), ...(undo ? { undo } : {}) };
        },
    };
}

// (skillsPass) A roll with no matching skill still strains from the hard word's number. `on` is true then, so a Re-read keeps the shape
// (skill-standing.js): it strains again, and with Skills off at the first play it does not.
// `teach` (rollTeaches): the ordinary skill's name the roll adds to the reader's list after the die, with this roll's practice; null for none.
function untrained(ctx, person, dc, numbers, teach) {
    const strains = tryEffects({ strain: 0, dc, band: 'success', numbers }).strainSteps > 0;
    if (!strains && !teach) return NONE;
    return {
        on: true,
        parts: strains ? spentParts(ctx, person, { dc }, numbers) : [],
        practise: ({ check, band }) => {
            const before = marksOf(ctx, person, null);
            const spent = strains ? strainCall(ctx, person, null, { check, band, dc }) : '';
            const row = teach ? ctx.call('skills.rolled', { name: teach })?.data?.v2?.result ?? null : null;
            const grown = row ? ctx.call('skills.practice', { skill: row.skill, check, band, dc, skillsPass: true })?.data?.v2?.result : null;
            const undo = undoOf(ctx, person, row ? { id: row.skill, name: row.name } : null, before, 0);
            if (row) return { ...newSkill(row, grown), ...(spent ? { spent } : {}), undo: { skill: row.skill, ...undo }, learned: row.skill };
            return spent || undo ? { ...(spent ? { spent } : {}), ...(undo ? { undo } : {}) } : null;
        },
    };
}

/** What a roll that added a skill taught, and what its receipt says: "New skill: Stealth +10 (10/100)". */
function newSkill(row, grown) {
    if (!(grown?.gained > 0)) return { told: `New skill: ${row.name}` };
    return { taught: { gained: grown.gained, ...(grown.rankUp ? { rankUp: grown.rankUp } : {}) }, told: `New skill: ${toldOf(null, row.name, grown)}` };
}

/** Writes the try's Strain (`row`: the skill used, or null): the line the strain tells, or ''. */
function strainCall(ctx, person, row, given) {
    const out = person
        ? ctx.call('people.strain', { id: person.key, ...(row ? { skill: row.name } : {}), ...given })
        : ctx.call('skills.strain', { ...(row ? { skill: row.id } : {}), ...given });
    return out?.narrate === true ? out.summary : '';
}

/** A straining try by someone already Spent is harder: that part, or none. */
function spentParts(ctx, person, strain, numbers) {
    const view = (person ? ask(ctx, 'people.condition', { id: person.key }) : ask(ctx, 'skills.condition', {})).value;
    const part = strainPart(tryEffects({ strain: view?.strain?.stage ?? 0, ...strain, band: 'success', numbers }));
    return part ? [part] : [];
}
