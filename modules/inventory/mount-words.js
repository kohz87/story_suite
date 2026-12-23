// What a mount's `where` words say of who has it now, for the load of a wagon in the scene's town (rule mark `townLoad`; mount-town.js): that it is gone from the
// party ("stolen in the night", "impounded by the reeve", "ridden off by Brock"), or on the move with it ("hitched and rolling north"). Pure.

import { namesMember } from '../scene/mounts-parts/riders.js';

// (not "not stolen", nor "beside the rolling mill": a word of a place's or a thing's name)
const FREE = String.raw`(?<![\p{L}-])(?<!(?:not|never|no\s+longer|nearly|almost|the|an?|old)\s+)`;
const words = list => new RegExp(`${FREE}(?:${list.join('|')})(?![\\p{L}-])`, 'iu');

const GONE = words([
    'stolen', 'seized', 'confiscated', 'impounded', 'commandeered',
    // ("the long abandoned mill", "lost a wheel": something else is)
    String.raw`(?:abandoned|(?<!(?:wheel|spoke|shoe)\s+)lost)(?=\s*(?:$|[,;.()])|\s+(?:at|in|on|by|to|beside|behind|near|under|outside|inside|along|where|when|after|with|for|during|somewhere)(?!\p{L}))`,
    String.raw`taken\s+by`, String.raw`(?:made|making)\s+off\s+with`, String.raw`sent\s+(?:ahead|on|off|away)`,
    // ("driven off the road": it stands beside it)
    String.raw`(?:ridden|driven|rode|drove|carried|hauled|towed)\s+(?:off|away)(?!\s+(?:the|a)\s)`,
]);

const DOER = /(?<!\p{L})(?:by|with)\s+([^,;()]+)/giu;

/** Whether the words say it is no longer in the party's hands; not when one of `crew` (the party's names) has it: "ridden off by Rav". */
export function isGone(where, crew = []) {
    const text = String(where ?? '');
    return GONE.test(text) && !(crew.length && [...text.matchAll(DOER)].some(([, who]) => namesMember(who, crew)));
}

// (hitched to a post it stands; driven by somebody named is not the party's driving)
const MOVING = words([
    String.raw`hitched(?![^,;]*(?<!\p{L})(?:posts?|rails?|rings?|trees?|fences?)(?!\p{L}))`,
    'harnessed', String.raw`in\s+harness`, 'rolling', 'pulling', 'pulled', String.raw`drawn(?!\s+up)`, 'driving', String.raw`driven(?!\s+(?:by|in|into)(?!\p{L}))`,
]);

/** Whether the words say it is on the move with the party, or in harness for it: where it was then is behind it. */
export const onTheMove = where => !isGone(where) && MOVING.test(String(where ?? ''));
