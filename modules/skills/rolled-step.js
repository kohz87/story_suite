// The ordinary skills a reply's rolls teach (rule mark rollTeaches): after the reply's own lines, each skill its rolls name as `teaches` (checks/skill-use.js),
// a roll not reached left out, is one `skills.rolled` step. A step of its own, so replay may pass it over without touching the roll, the Strain or the
// other skills. A skill the reply's own + skill line taught first takes the practice instead. Under the rule mark rankTasks (the reply's, `info.rules`)
// the practice is a check's under it (skills/gain.js).

import { MAX_SKILLS } from './ids.js';
import { isRecord } from './shape.js';
import { skillRow, standingOf } from './row.js';
import { findSkill, skillsOf } from './state.js';
import { draftSkills } from './draft.js';
import { NEXT, progressStep } from './progress.js';
import { practiceGain } from './gain.js';
import { checkNumbers } from './numbers.js';
import { usedKey } from './use-command.js';
import { ordinaryDescription, ordinaryName } from './ordinary.js';
import { idFrom } from '../world/writes.js';
import { sha256 } from '../world/hash.js';

const CHECK_ID = /^ck_[0-9a-z]{8}$/;
const BANDS = ['great', 'success', 'at a cost', 'failure'];

/** The afterCapture steps: one `skills.rolled` for each skill the reply's reached rolls teach. */
export function rolledSteps(view, info = {}) {
    const log = view?.state?.domains?.checks?.log ?? {};
    const made = (Array.isArray(info?.receipts) ? info.receipts : []).flatMap(({ data } = {}) => [data?.v2?.result?.check, data?.check, ...(Array.isArray(data?.rolls) ? data.rolls.map(roll => roll?.check) : [])]);
    const byName = new Map();
    for (const id of new Set(made.filter(id => typeof id === 'string'))) {
        const row = Object.hasOwn(log, id) ? log[id] : null;
        if (typeof row?.teaches !== 'string' || row.reached === false) continue;
        const key = row.teaches.toLowerCase();
        const step = byName.get(key) ?? { name: row.teaches, rolls: [] };
        step.rolls.push({ check: id, band: row.band, dc: row.dc });
        byName.set(key, step);
    }
    const ranked = Array.isArray(info?.rules) && info.rules.includes('rankTasks');
    return [...byName.values()].map(payload => ({ type: 'skills.rolled', payload: ranked ? { ...payload, rankTasks: true } : payload }));
}

/** `skills.rolled({ name, rolls: [{ check, band, dc }], rankTasks? })`: adds the skill at Novice, or finds it, and practises it by those rolls, each once. */
export function rolledSkill(ctx, payload) {
    if (ctx.cause === 'ui') ctx.fail('REFUSED', 'A roll teaches a skill in the story.');
    const sound = roll => isRecord(roll) && CHECK_ID.test(roll.check ?? '') && BANDS.includes(roll.band) && Number.isSafeInteger(roll.dc);
    const name = isRecord(payload) ? ordinaryName(payload.name) : null;
    if (!name || !Array.isArray(payload.rolls) || !payload.rolls.every(sound)) ctx.fail('INVALID', 'skills.rolled takes { name, rolls: [{ check, band, dc }] }.');
    if (payload.rankTasks !== undefined && payload.rankTasks !== true) ctx.fail('INVALID', 'rankTasks is true or left out.');
    const ranked = payload.rankTasks === true;
    const slice = draftSkills(ctx);
    const held = findSkill(slice, { name });
    // (a full list: the roll stands and teaches nothing)
    if (!held && skillsOf(slice).length >= MAX_SKILLS) return quiet(name);
    const rolls = payload.rolls.filter(roll => ctx.claim(`skills:rolled:${roll.check}`));
    // (a practice line of the reply for the skill it taught has paid already)
    if (!rolls.length || (ctx.reply?.sid && !ctx.claim(usedKey(ctx.reply.sid, held?.id ?? idOf(name))))) return quiet(name);
    const numbers = checkNumbers(ctx, true, ranked);
    const points = rolls.reduce((sum, roll) => sum + practiceGain(roll, numbers, true, ranked), 0);
    const row = held ?? newRow(ctx, slice, name);
    const step = progressStep(standingOf(row), points, numbers);
    if (held) ctx.ifThere('skills', `/skills/${row.id}`);
    slice.skills[row.id] = { ...row, points: step.rank * NEXT + step.progress };
    const told = `${held ? '' : 'New skill: '}${row.name} +${step.gained} practice${step.rankUp ? `, reaches ${step.rankUp}` : ''}`;
    return { summary: `${told}.`, narrate: false, data: { v2: { key: `skills.rolled:${row.id}`, result: { skill: row.id, name: row.name, gained: step.gained, rank: step.rank, progress: step.progress, rankUp: step.rankUp, added: !held } }, card: { line: told } } };
}

/** The id a rolled skill is kept under: the same for the same name, so two replies that each add it on replay never make two of it. */
function idOf(name) {
    return `sk_${BigInt(`0x${sha256(`rolled:${name.toLowerCase()}`).slice(0, 16)}`).toString(36).padStart(8, '0').slice(-8)}`;
}

function newRow(ctx, slice, name) {
    const id = Object.hasOwn(slice.skills, idOf(name)) ? idFrom(ctx, 'sk', slice.skills) : idOf(name);
    // (on replay, with the skill there after all, the step is passed over: its first reply's row stands)
    ctx.whileSame('skills', `/skills/${id}`);
    return skillRow({ id, name, description: ordinaryDescription(name) });
}

function quiet(name) {
    return { summary: '', narrate: false, data: { v2: { key: `skills.rolled:${name.toLowerCase()}`, result: null } } };
}
