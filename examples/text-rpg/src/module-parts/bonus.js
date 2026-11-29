// The roll bonus of a member for a skill or a stat, and the bonus table the dice note lists.
import { rollBonus } from '../rules/roll.js';
import { rankOf } from '../words/ranks.js';
import { practiceOf } from './practice.js';
import { skillIndex } from './members.js';
import { statKey } from './line-read.js';
import { listedSkills } from './listed.js';
import { levelOf } from './standing.js';
import { abilitiesOf, sharesWord } from './companion-match.js';

// A companion's level step: +1 for every 10 whole levels.
const levelStep = member => Math.floor(levelOf(member) / 10);

/**
 * What `target` (a skill's name or a stat) adds to a member's roll: `{ stat, skill, bonus, unlearned? }`. A skill on the sheet adds its rank × 2; a plain stat
 * is +0; a skill the member does not have is −3 (`unlearned`, no stat). Injuries hampering the stat take 2 each. A companion has no sheet: +2 for a named strength.
 * `ctx` (a `? try`'s): under its reply's rule mark `companionMatch` a companion's +2 also comes from a meaningful word shared with a strength or an NPC State
 * ability, and they add +1 for every 10 whole levels.
 */
export function bonusFor(member, target, ctx = null) {
    if (member?.companion) {
        const want = String(target ?? '').trim().toLowerCase();
        const named = want !== '' && member.companion.strengths.some(text => text.toLowerCase().includes(want));
        if (ctx?.carrier?.rules?.includes('companionMatch') !== true) return { stat: null, skill: null, bonus: named ? 2 : 0 };
        const shared = named || sharesWord(target, member.companion.strengths) || sharesWord(target, abilitiesOf((what, args) => ctx.query(what, args), member.name));
        return { stat: null, skill: null, bonus: (shared ? 2 : 0) + levelStep(member) };
    }
    const at = skillIndex(member, target);
    const skill = at < 0 ? null : member.skills[at];
    const stat = skill ? skill.stat : statKey(target);
    if (!stat) return { stat: null, skill: null, unlearned: true, bonus: rollBonus({ unlearned: true }) };
    const hampered = member.injuries.filter(injury => injury.hampers.includes(stat)).length;
    const rank = skill ? rankOf(practiceOf(member, skill)).index : 0;
    return { stat, skill, bonus: rollBonus({ rank, hampered }) };
}

/**
 * The dice note's rows for the companions, by the rule the reply being written is read under. Marked (`companionMatch`): what each adds to any roll (`base`) and
 * the strengths and abilities (6 at most) whose roll adds 2 more. Not: +0, and 2 more for a roll whose whole name is part of a strength (`whole`).
 */
export function companionRows(members, query, marked = true) {
    return members.filter(member => member.companion).map(member => (marked
        ? { who: member.name, base: levelStep(member), named: [...member.companion.strengths, ...abilitiesOf(query, member.name).slice(0, 6)] }
        : { who: member.name, base: 0, named: [...member.companion.strengths], whole: true }));
}

/** The dice note's table: one row per member, each listed skill's bonus (listed.js); a stat try is +0 and a skill not on the sheet −3, as the note says. */
export function bonusRows(members, text = '') {
    return members.filter(member => !member.companion).map(member => ({
        who: member.name,
        bonuses: listedSkills(member, text).map(skill => [skill.name, bonusFor(member, skill.name).bonus]),
    }));
}
