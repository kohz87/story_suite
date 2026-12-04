// The `skills.hit` command: a blow lands on the reader (`~ hit you | steps: n`). Armour and shield are asked of Bag; the wound steps that land are
// counted. Once per line key (the reply's line), so a retry is the same hit. Story-written only (not a button).

import { isRecord } from './shape.js';
import { draftCondition } from './condition-draft.js';
import { conditionOf } from './condition-state.js';
import { armourOf, runHit, writeCondition } from './condition-hit-run.js';
import { stepCondition } from './condition-stepped.js';
import { WOUND_MAX } from './condition-wounds.js';

const FIELDS = ['steps', 'key', 'fight'];

/** `skills.hit` as a command handler: → { summary, narrate, data }. */
export function hitReader(ctx, payload) {
    if (!isRecord(payload)) ctx.fail('INVALID', 'skills.hit takes an object.');
    const extra = Object.keys(payload).find(key => !FIELDS.includes(key));
    if (extra) ctx.fail('INVALID', `skills.hit does not take "${extra}".`);
    if (ctx.cause === 'ui') ctx.fail('REFUSED', 'Wounds are written by the story.');
    if (!Number.isSafeInteger(payload.steps) || payload.steps < 1 || payload.steps > 5) ctx.fail('INVALID', 'steps is a whole number from 1 to 5.');
    if (typeof payload.key !== 'string' || !payload.key) ctx.fail('INVALID', 'A hit needs the key of its line.');
    if (!ctx.claim(`skills:hit:${payload.key}`)) return { summary: '', narrate: false, data: { v2: { key: `skills.hit:${payload.key}`, result: { applied: 0, blocked: 0 } } } };
    const held = draftCondition(ctx);
    const prev = conditionOf(held);
    const fight = typeof payload.fight === 'string' && payload.fight ? payload.fight : String(ctx.reply?.sid ?? payload.key).slice(0, 80);
    const { cond, applied, blocked, requested } = runHit(prev, { steps: payload.steps, fight, armour: armourOf(ctx, 'party') });
    writeCondition(held, prev, cond);
    stepCondition(ctx, 'skills', '/condition/wounds', requested, WOUND_MAX);
    const summary = applied > 0 ? `You take ${applied} wound step${applied === 1 ? '' : 's'}${blocked ? ` (${blocked} turned)` : ''}.` : 'The blow is turned.';
    return { summary, narrate: true, data: { v2: { key: `skills.hit:${payload.key}`, result: { applied, blocked, wounds: cond.wounds } } } };
}
