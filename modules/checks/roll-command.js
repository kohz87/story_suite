// The `checks.roll` command: one d20 for a check, the modifier parts (the actor's standalone bonuses, NPC State's social answer), against the
// difficulty, banded, and recorded as one result row for the reply it stands on. Only the story's capture, the pre-roll and the system may ask
// for one. Replay == live: the die comes from the host's seeded roll and the row lives in the checks log. The roller (the reader, a standalone actor, or a person NPC State knows) adds their skill's bonus and practises it
// (skill-use.js, the Skills switch). No Strain here. Under the rule mark rankTasks a task below the roller's rank passes without a die (not a `vs:`
// one, nor while a fight is on), and a failure at Expert rank or above tells the narrator it was no clumsy one (rank-pass.js).

import { STATS, statForCheck } from './stat-words.js';
import { ask } from './ask.js';
import { bandOf } from './band.js';
import { ACTOR_ID } from './ids.js';
import { MAX_LOG } from './limits.js';
import { draftChecks } from './draft.js';
import { combine, socialParts, standaloneParts } from './roll.js';
import { RANK_NAMES, ranksBefore } from './numbers-read.js';
import { LEVEL_WORDS, levelOf } from './difficulty.js';
import { EXPERT_FAILURE, expertFailed, passesUnrolled, unrolledText } from './rank-pass.js';
import { foesLeftover, leanFight, pulseResults } from '../cast/cast/entries-parts/foes.js';
import { STALE_REPLIES } from '../world/pulse/effects-parts/limits.js';
import { checkNumbers, passOn } from '../skills/numbers.js';
import { policyOf } from './state.js';
import { resultRow } from './record.js';
import { rowsFor } from './results.js';
import { skillUse } from './skill-use.js';
import { skillShape } from './skill-standing.js';
import { isRecord } from './is-record.js';
import { hashJson } from '../world/hash.js';
import { idFrom } from '../world/writes.js';

// The modules whose commands may ask for a roll: this one (the `? check` line) and Story Block's (the pre-roll runs `capture.check`).
const CALLERS = ['checks', 'story-block'];
const text = value => String(value ?? '').normalize('NFC').replace(/\p{Cf}+/gu, '').replace(/\s+/gu, ' ').trim();
const BAND_WORDS = { great: 'a great success', success: 'success', 'at a cost': 'success at a cost', failure: 'a failure' };

/** The evidence a check stands on: the block's own, or a proof the story still shows. */
function knownEvidence(ctx, id) {
    if (ctx.source?.evidence === id) return true;
    const proofs = ask(ctx, 'story.evidence', { ids: [id] }).value;
    return Array.isArray(proofs) && proofs.some(proof => isRecord(proof) && (proof.id === id || proof.source?.evidence === id));
}

/** Checks the payload's shape and returns the skill words. */
function checkPayload(ctx, payload) {
    const keys = ['actor', 'stat', 'skill', 'targetNpc', 'who', 'tried', 'dc', 'evidence', 'rankFromTwo', 'skillsPass', 'normalWord', 'rollTeaches', 'rankTasks', 'contested', 'chain'];
    if (!isRecord(payload)) ctx.fail('INVALID', 'checks.roll takes an object.');
    const extra = Object.keys(payload).find(key => !keys.includes(key));
    if (extra) ctx.fail('INVALID', `checks.roll does not take "${extra}".`);
    if (!Object.hasOwn(payload, 'skill') || !Object.hasOwn(payload, 'evidence')) ctx.fail('INVALID', 'checks.roll needs skill and evidence.');
    const skill = text(payload.skill);
    if (!skill || skill.length > 80) ctx.fail('INVALID', 'A check has a skill of at most 80 characters.');
    if (payload.rankFromTwo !== undefined && payload.rankFromTwo !== true) ctx.fail('INVALID', 'rankFromTwo is true or left out.');
    if (payload.skillsPass !== undefined && payload.skillsPass !== true) ctx.fail('INVALID', 'skillsPass is true or left out.');
    if (payload.normalWord !== undefined && payload.normalWord !== true) ctx.fail('INVALID', 'normalWord is true or left out.');
    if (payload.rollTeaches !== undefined && payload.rollTeaches !== true) ctx.fail('INVALID', 'rollTeaches is true or left out.');
    if (payload.rankTasks !== undefined && payload.rankTasks !== true) ctx.fail('INVALID', 'rankTasks is true or left out.');
    if (payload.contested !== undefined && payload.contested !== true) ctx.fail('INVALID', 'contested is true or left out.');
    if (payload.chain !== undefined && !(Number.isSafeInteger(payload.chain) && payload.chain >= 1 && payload.chain <= 5)) ctx.fail('INVALID', 'chain is a roll number from 1 to 5.');
    if (payload.tried !== undefined && (typeof payload.tried !== 'string' || payload.tried.length > 200)) ctx.fail('INVALID', 'tried is at most 200 characters.');
    if (payload.stat !== undefined && !STATS.includes(payload.stat)) ctx.fail('INVALID', `stat is one of ${STATS.join(' ')}.`);
    if (payload.dc !== undefined && !(Number.isSafeInteger(payload.dc) && payload.dc >= 1 && payload.dc <= 40)) ctx.fail('INVALID', 'dc is a whole number from 1 to 40.');
    if (payload.actor !== undefined && !ACTOR_ID.test(payload.actor)) ctx.fail('INVALID', 'An actor id looks like ca_k3f9a2qz.');
    for (const key of ['targetNpc', 'who']) if (payload[key] !== undefined && !/^np_[0-9a-z]{8}$/.test(payload[key])) ctx.fail('INVALID', `${key} is an NPC identity like np_k3f9a2qz.`);
    if (payload.who !== undefined && payload.actor !== undefined) ctx.fail('INVALID', 'A check is rolled by an actor or by a person, not both.');
    if (!/^[a-z]{2}_[0-9a-z]{8}$/.test(payload.evidence ?? '')) ctx.fail('INVALID', 'evidence names the proof or the reply the check stands on.');
    return skill;
}

/** Whether a fight is on for a check: a live foe on a Foes block that is no leftover (the same slots on the pulse results of the replies before
 * this one: the narrator never empties a won fight's slot), as the world pulse and the director read it. */
function fightNow(ctx) {
    const state = { domains: { dataModules: ctx.read('dataModules'), director: ctx.read('director') } };
    return leanFight(state) && !foesLeftover(state, pulseResults(state, pulseAt(ctx)), STALE_REPLIES);
}

/**
 * The `at` this reply's own world pulse result is kept under, left out of what a check reads, as the pulse leaves it out: a story line is read
 * after the reply's pulse (a prelude) has run. The pulse's `at` is the one its stored payload keeps: a Re-read reads it from the receipts the reply
 * had (none when the reply had no pulse); a live reply from its own stored pulse receipt (a Continue after a middle delete keeps the reply's old
 * place), else its place in the chat (a new reply, whose pulse was stored at that place). A pre-roll (no carrier) is made before the pulse runs,
 * so nothing of its reply is there to leave out.
 */
function pulseAt(ctx) {
    if (Array.isArray(ctx.standingReceipts)) {
        const at = ctx.standingReceipts.find(receipt => receipt?.type === 'director.pulse')?.replan?.payload?.at;
        return Number.isSafeInteger(at) ? at : null;
    }
    const index = ctx.carrier?.index;
    if (!Number.isSafeInteger(index)) return null;
    const at = ctx.receipts().findLast(entry => entry.index === index && entry.receipt?.type === 'director.pulse')?.receipt?.replan?.payload?.at;
    return Number.isSafeInteger(at) ? at : index;
}

/** The person a `who` names, as NPC State knows them: { key: the dossier's id, name }. */
function personOf(ctx, id) {
    const identity = ask(ctx, 'npc.identity', { id }).value;
    if (!isRecord(identity) || typeof identity.nativeKey !== 'string' || typeof identity.name !== 'string') ctx.fail('NOT_FOUND', 'No such person.');
    return { key: identity.nativeKey, name: identity.name };
}

/** `checks.roll` as a command handler: → { summary, narrate, data }. */
export function checksRoll(ctx, payload) {
    const skill = checkPayload(ctx, payload);
    if (ctx.cause === 'ui' || (ctx.caller && !CALLERS.includes(ctx.caller))) {
        ctx.fail('REFUSED', 'A check is rolled by the story\'s capture, not asked for.');
    }
    const settings = ctx.settings() ?? {};
    // (static mark skillsPass, or a pre-roll made under it: today's check numbers and the skills pass rules; an older reply keeps the numbers it had)
    const pass = payload.skillsPass === true || passOn(ctx);
    // (static mark rankTasks, or a pre-roll made under it: the difficulty is a task level, the adept one when none is written)
    const ranked = payload.rankTasks === true || ctx.carrier?.rules?.includes('rankTasks') === true;
    const numbers = checkNumbers(ctx, pass, ranked);
    // (static mark rankFromTwo, or a pre-roll made under it: the rank bonus defaults Novice +2 … Legend +8; an older reply keeps Novice 0 … Legend 6
    // where the reader chose no value, so a Re-read rolls what it first rolled)
    if (payload.rankFromTwo !== true && ctx.carrier?.rules?.includes('rankFromTwo') !== true) numbers.ranks = ranksBefore(ctx.chosenSettings?.() ?? settings);
    const policy = policyOf(ctx.read('checks'));
    const person = payload.who === undefined ? null : personOf(ctx, payload.who);
    const actorId = person ? null : payload.actor ?? policy.defaultActor;
    // With no actor set up, a check is the player's with no bonuses.
    const actor = actorId === null || actorId === undefined ? null : policy.actors[actorId] ?? null;
    if (actorId !== null && actorId !== undefined && !actor) ctx.fail('NOT_FOUND', 'That actor is not there.');
    if (!knownEvidence(ctx, payload.evidence)) ctx.fail('NOT_FOUND', 'No such evidence for this check.');
    const stat = statForCheck(skill, payload.stat);
    const dc = payload.dc ?? numbers.defaultDc;
    // One use per evidence and meaning: the same request twice is the same check, not a second die.
    const request = hashJson({ actor: actorId ?? null, stat, skill: skill.toLowerCase(), targetNpc: payload.targetNpc ?? null, dc, ...(person ? { who: payload.who } : {}) });
    // Assist previews the seed for the prompt and commits on the generated reply; a swipe retracts the claim and rolls once on the new source.
    // A Re-read keeps the skill shape its first play had (skill-standing.js); a refusal makes the bus run it again with the features it had then.
    const shape = skillShape(ctx, request.slice(0, 16), ctx.receiptId);
    if (shape.refuse) ctx.fail('FEATURE_OFF', 'Skills was on when this check was played.');
    // (a pre-rolled list may hold the same try twice: its number tells the two apart)
    const scope = `${ctx.cause === 'system' ? `:r${ctx.rev}` : ''}${payload.chain === undefined ? '' : `:n${payload.chain}`}`;
    if (!ctx.claim(`checks:check:${payload.evidence}:${request.slice(0, 16)}${scope}`)) ctx.fail('REFUSED', 'That evidence already made this check.');

    // The target person: unknown is NOT_FOUND; NPC State absent or off adds nothing.
    let target = null;
    if (payload.targetNpc !== undefined) {
        const identity = ask(ctx, 'npc.identity', { id: payload.targetNpc });
        if (identity.ok && identity.value === null) ctx.fail('NOT_FOUND', 'No such person.');
        target = identity.ok && isRecord(identity.value) && typeof identity.value.name === 'string' ? identity.value.name : null;
    }
    // The reader rolls when nobody else is named (the default actor is the reader's own set-up).
    // (static mark rollTeaches, or a pre-roll made under it: capture.js puts it in the payload)
    const use = skillUse(ctx, { teaches: payload.rollTeaches === true, enabled: shape.enabled, skill, tried: payload.tried ?? '', numbers, dc, pass, ranked, roller: { person, reader: !person && (payload.actor === undefined || payload.actor === policy.defaultActor) } });
    // (rankTasks: the task's level and the roller's rank in the skill used; a task below it passes without a die, unless it is contested: a `vs:`
    // check, known to NPC State or not, a pre-roll's opposed try, or any check while a fight is on, read only when it would pass)
    const level = ranked ? levelOf(dc, numbers.levels) : null;
    const rank = ranked && Number.isSafeInteger(use.rank) ? use.rank : null;
    const who = person?.name ?? actor?.name ?? 'You';
    const verb = actor || person ? 'tries' : 'try';
    if (passesUnrolled({ level, rank, contested: payload.targetNpc !== undefined || payload.contested === true }) && !fightNow(ctx)) {
        return unrolled(ctx, { payload, request, actorId, who, verb, skill, stat, dc, numbers, use, rank, level });
    }
    let parts = [...standaloneParts(actor, stat, skill), ...use.parts];
    // (the social answer is how a person feels about the reader, so it is not added to another person's roll)
    if (!person && target !== null && settings.social !== false) {
        const social = ask(ctx, 'npc.socialModifier', { name: target, skill });
        parts = [...parts, ...(social.ok ? socialParts(social.value) : [])];
    }
    const { parts: modifiers, mod } = combine(parts);
    const die = ctx.roll('1d20').total;
    const total = die + mod;
    const band = bandOf({ die, total, dc });

    // The difficulty's word, when the number is one of the Check numbers words (a default or a bare number may match none).
    // (static mark normalWord, or a pre-roll made under it: under skillsPass the default difficulty is named "normal"; a word that matches wins)
    const named = payload.normalWord === true || ctx.carrier?.rules?.includes('normalWord') === true;
    const difficulty = ranked ? levelWord(dc, numbers) : Object.keys(numbers.words).find(word => numbers.words[word] === dc) ?? (named && pass && dc === numbers.defaultDc ? 'normal' : null);
    const { log, id } = newRow(ctx, payload.evidence, { actor: actorId ?? null, who, skill, stat, difficulty, dc, die, parts: modifiers, mod, total, band });
    // (what the roll taught, for the reply's Rolls: "practice +5"; kept on the row only when it taught something. `spent`: the wound a try
    // at Spent cost under skillsPass, told with the result)
    const { taught, told, spent, undo, teaches } = use.practise({ check: id, band }) ?? {};
    // (a numbered pre-roll keeps its number, and what it did beyond the row, for `- check <number> — not reached`: unreached.js)
    if (payload.chain !== undefined) Object.assign(log[id], { chain: payload.chain }, undo ? { undo } : {});
    // (the ordinary skill this roll may teach, read after the reply's lines: skills/rolled-step.js)
    if (teaches) log[id].teaches = teaches;
    // (a companion's is kept on the row only under skillsPass: an older reply's Re-read stores the row it stored)
    if (taught && (!person || pass)) log[id].practice = taught;

    const sign = mod >= 0 ? `+${mod}` : String(mod);
    const result = { check: id, request: request.slice(0, 16), skill: use.on === true, actor: actorId ?? null, die, modifiers, mod, total, dc, band };
    // (rankTasks: a failure at Expert rank or above names the rank and tells the narrator it was no clumsy one)
    const expert = expertFailed(band, rank);
    // (`data.aside`: the practice the reply's Rolls show after the result. It stays out of the summary, which the narrator and the story's day facts read.)
    return {
        summary: `${who} ${verb} ${skill}${expert ? ` (${RANK_NAMES[rank]})` : ''}: d20 ${die} ${sign} = ${total} against ${dc}, ${BAND_WORDS[band]}.${expert ? ` ${EXPERT_FAILURE}` : ''}${spent ? ` ${spent}` : ''}`,
        narrate: true,
        data: { v2: { key: `check:${id}`, result }, ...(told ? { aside: told } : {}) },
    };
}

// (rankTasks) The task level's word when the difficulty is that level's number, else none.
function levelWord(dc, numbers) {
    const at = numbers.levels.indexOf(dc);
    return at < 0 ? null : LEVEL_WORDS[at];
}

// A new row in the results log for `evidence`, the oldest dropped past MAX_LOG: → { log, id }.
function newRow(ctx, evidence, fields) {
    const log = draftChecks(ctx).log;
    const id = idFrom(ctx, 'ck', log);
    log[id] = resultRow({ id, evidence, seq: rowsFor(log, evidence).length + 1, ...fields });
    for (const key of Object.keys(log).slice(0, Math.max(0, Object.keys(log).length - MAX_LOG))) delete log[key];
    return { log, id };
}

// (rankTasks) A task below the roller's rank: no die, a success the row and the result mark `unrolled` (the rank's name), practised as a trivial
// success; its Strain still follows the difficulty's number.
function unrolled(ctx, { payload, request, actorId, who, verb, skill, stat, dc, numbers, use, rank, level }) {
    const fields = { actor: actorId ?? null, who, skill, stat, difficulty: levelWord(dc, numbers), dc, die: 0, parts: [], mod: 0, total: 0, band: 'success' };
    const { log, id } = newRow(ctx, payload.evidence, fields);
    log[id].unrolled = RANK_NAMES[rank];
    const { taught, told, spent, undo } = use.practise({ check: id, band: 'success', unrolled: true }) ?? {};
    if (payload.chain !== undefined) Object.assign(log[id], { chain: payload.chain }, undo ? { undo } : {});
    if (taught) log[id].practice = taught;
    const result = { check: id, request: request.slice(0, 16), skill: use.on === true, actor: actorId ?? null, die: 0, modifiers: [], mod: 0, total: 0, dc, band: 'success', unrolled: RANK_NAMES[rank] };
    return {
        summary: `${who} ${verb} ${skill}. ${unrolledText(rank, level)}${spent ? ` ${spent}` : ''}`,
        narrate: true,
        data: { v2: { key: `check:${id}`, result }, ...(told ? { aside: told } : {}) },
    };
}
