// The mood part of a `~ npc` line under the rule mark `moodMoves` (lines mode): `feeling: down | energy: up | control: down | impact: … | why: …` moves the axes it
// names on top of the mood they have; a `mood: word` a model still writes only pulls them toward that word. Written with its reason on the meter record.
import { clean, isInt, isReplyId, readLeaf } from '../npc-meters-config.js';
import { moodFromWord, moodState, moveMood, restMood, restingMood } from '../npc-mood.js';
import { writeMood } from '../npc-meters-slice.js';
import { directionOf } from './direction.js';

/** The labels and the axis each one moves. */
export const MOOD_AXES = Object.freeze({ feeling: 'v', energy: 'a', control: 'd' });

/** up / down, or a signed number read as its direction ("+2", "-1"): the step is the impact's; else null. */
export const moodDirection = raw => directionOf(raw) ?? (/^\s*[+-]\s*[1-9]/.test(String(raw ?? '')) ? (String(raw).trim()[0] === '+' ? 1 : -1) : null);

/** Moves the mood on `record` → { word } (the mood now, in words) or { problem }. `asked`: { said | word, tier, reason }; `world`: as ./live-fields.js has it. */
export function moveLine(ctx, { key, record, dossier, asked, world }) {
    if (!world.moodOn) return { problem: 'mood is off; not used.' };
    if (!isInt(world.minutes)) return { problem: 'mood: there is no story clock; not used.' };
    if (dossier?.lifeState === 'deceased') return { problem: 'mood: they have died; not used.' };
    const toward = asked.said ? null : moodFromWord(clean(asked.word, 60));
    if (!asked.said && !toward) return { problem: `mood: "${clean(asked.word, 40)}" is no mood the list knows; write feeling:, energy: or control: up or down.` };
    const prev = readLeaf(record.mood) ?? restMood(restingMood(dossier?.personality), world.minutes);
    const mood = moveMood(prev, world.minutes, { said: asked.said, toward, tier: asked.tier, reason: clean(asked.reason, 80) });
    writeMood(ctx, key, record, { prev, mood, day: world.minutes, n: isInt(world.at) ? world.at : null, s: isReplyId(world.reply) ? world.reply : null, date: world.date });
    return { word: moodState(mood, !ctx.carrier?.rules?.includes('moodWords')) };
}
