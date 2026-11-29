// `+ downtime Party — what they did | days: N | prey: <kind>`: a time skip spent hunting or working pays the whole party a little XP, with no roll. The days are the whole story days the clock moved in the reply (none with no story clock; at most 60), and `days:` only lowers them (missing or unreadable: the clock's); rules/downtime.js has the pay. A reply that set up, hit or ended foes, or one with a battle still current, pays none, whichever line is written first. It claims nothing of `+ xp`; one downtime line counts in a reply. Only replies with the rule mark `downtimeXp`.
import { DOMAIN } from '../../domain/shape.js';
import { MAX_DAYS, downtimePay, preyOf } from '../../rules/downtime.js';
import { requireActive } from '../active.js';
import { labelOf } from '../line-read.js';
import { daysMoved } from '../days-moved.js';
import { diceBefore } from '../dice-source.js';
import { readRules } from '../rules-now.js';
import { partyLevel } from '../foe-pick.js';
import { standing } from '../foes-record.js';
import { joinable } from '../foes-fights.js';
import { payParty, xpAfter } from '../party-xp.js';

const BANDS = ['far beneath', 'beneath', 'even', 'above', 'far above', 'beyond'];
const WHAT = 60;
const daysWord = n => `${n} day${n === 1 ? '' : 's'}`;

// The narrator's own count, or null when the line gives none that reads.
function askedOf(line) {
    const found = /^(\d{1,4})(?:\s*days?)?$/i.exec(labelOf(line, 'days'));
    return found ? Number(found[1]) : null;
}

// A fight in this reply (foes set up, hit or ended: they carry its id) or a battle still standing or just closed (the test the no-foe pay of `+ xp` uses). Read from the foes
// record, so it holds whatever order the lines were written in: foes lines run before this one, and fight XP only comes from foes that stand.
function fought(slice, sid, clock) {
    return Object.values(slice.foes?.groups ?? {}).some(group => group.sid === sid) || standing(slice, clock).length > 0 || joinable(slice, sid, clock) !== null;
}

export function applyDowntime(ctx, line) {
    requireActive(ctx);
    if (ctx.carrier?.rules?.includes('downtimeXp') !== true) ctx.fail('REFUSED', 'This reply is from before downtime XP.');
    const slice = ctx.draft(DOMAIN);
    const sid = ctx.reply?.sid;
    if (!sid || !ctx.claim(`downtime:${sid}`)) ctx.fail('LIMITED', 'Only one downtime line counts in a reply.');
    // The clock, cap and rate are those of the reply's dice step (a reply with no roll has no dice record of its own).
    const step = diceBefore(ctx.reply.index, ctx.receipts(), ctx.standingReceipts ?? []);
    const { cap, rate } = readRules(step?.rules);
    const prey = preyOf(labelOf(line, 'prey'));
    const none = (why, text) => ({ summary: `Downtime: ${text}.`, narrate: false, data: { amount: 0, days: 0, prey, levels: 0, why } });
    if (fought(slice, sid, step?.clock ?? null)) return none('fight', 'no xp: a fight is on or was just fought');
    const moved = daysMoved(ctx);
    if (moved === null) return none('no-clock', '0 days: there is no story clock');
    if (moved < 1) return none('still', '0 days: the clock did not move');
    const days = Math.min(moved, MAX_DAYS, askedOf(line) ?? MAX_DAYS);
    if (days < 1) return none('none-asked', '0 days: the line asked for none');
    const levelAfter = gain => partyLevel({ members: Object.fromEntries(Object.entries(slice.members).map(([id, member]) => [id, { ...member, xp: xpAfter(member, gain, cap) }])) });
    const { amount, from, to } = downtimePay(prey, days, rate, levelAfter);
    const levels = payParty(ctx, slice, amount, cap);
    const what = String(line.text ?? '').replace(/\s+/g, ' ').trim().slice(0, WHAT).trim();
    const band = from === to ? BANDS[from] : `${BANDS[from]} to ${BANDS[to]}`;
    return { summary: `Downtime: ${daysWord(days)}${what ? ` ${what}` : ''} (${prey}, ${band}): ${amount} xp${levels.length ? `; ${levels.join('; ')}` : ''}.`, narrate: levels.length > 0, data: { amount, days, prey, levels: levels.length } };
}
