// How many different skills one person's `~ train` lines of a reply train (rule mark sharedTraining): one time skip pays at most 60 points in all
// per person, so each line of that person pays at most floor(60 / n) (gain.js trainPoints). `n` is counted over the lines of the capture that runs
// the line (`ctx.carrier.lines()`), so it is the same for every line of the reply whatever their order. A line counts for the person whose skill it names,
// once for a skill however many lines name it; a line that names no skill the person has, or a person who is not travelling with you, or that has bad
// sessions, counts for nothing. A Continue's capture holds only its own new lines, so the lines it adds share a 60 of their own.
// A reply under the later mark trainMonths is paid by ./train-pay.js, which reads the lines the same way. Pure apart from reads.

import { MAX_NAME } from './ids.js';
import { cleanText } from './shape.js';
import { labelOf } from './line-labels.js';
import { skillCalled } from './former.js';
import { passOn } from './numbers.js';
import { ask } from './ask.js';
import { findRoller } from '../checks/capture.js';

/** The sessions a train line asks for (1 when it names none), or NaN when it is not a whole number of at least 1. */
export function sessionsOf(line) {
    const text = labelOf(line, 'sessions');
    const sessions = text === undefined || text === '' ? 1 : /^\d+$/u.test(text) ? Number(text) : NaN;
    return Number.isSafeInteger(sessions) && sessions >= 1 ? sessions : NaN;
}

/** → line => { owner, skill }: 'you' or the dossier id of the person it trains, and the skill's own key; null when the line trains nobody's skill. */
export function claimReader(ctx) {
    let walking = null;
    const travelling = id => {
        walking ??= ask(ctx, 'people.travelling', {}).value;
        return Array.isArray(walking) && walking.some(row => row?.id === id);
    };
    return line => claimOf(ctx, line, travelling);
}

function claimOf(ctx, line, travelling) {
    if (line?.kind !== 'train' || Number.isNaN(sessionsOf(line))) return null;
    const name = cleanText(line.name, MAX_NAME + 1);
    if (!name) return null;
    const who = passOn(ctx) ? String(labelOf(line, 'who') ?? '').trim() : '';
    const roller = who ? findRoller(ctx, who) : {};
    if (!roller || roller.actor) return null;
    if (!roller.who) {
        const row = skillCalled(ctx.read('skills'), name);
        return row ? { owner: 'you', skill: row.id } : null;
    }
    const owner = ask(ctx, 'npc.identity', { id: roller.who }).value?.nativeKey;
    if (typeof owner !== 'string' || !travelling(owner)) return null;
    const former = ctx.carrier?.rules?.includes('abilityRenamed') === true;
    const ability = ask(ctx, 'people.skill', { id: owner, name, ...(former ? { former } : {}) }).value?.name;
    return typeof ability === 'string' ? { owner, skill: ability.toLowerCase() } : null;
}

/** → the number of different skills the person of `line` trains in this capture's lines (at least 1), or undefined when the reply is not under the mark. */
export function trainShare(ctx, line) {
    const lines = ctx.carrier?.rules?.includes('sharedTraining') === true && typeof ctx.carrier.lines === 'function' ? ctx.carrier.lines() : null;
    if (!Array.isArray(lines)) return undefined;
    const claim = claimReader(ctx);
    const own = claim(line);
    if (!own) return undefined;
    const skills = new Set();
    for (const each of lines) {
        const other = claim(each);
        if (other?.owner === own.owner) skills.add(other.skill);
    }
    return Math.max(1, skills.size);
}
