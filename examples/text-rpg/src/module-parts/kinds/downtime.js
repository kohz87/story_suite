// `+ downtime Party — what they did | days: N | prey: <kind>`: a time skip spent hunting or working pays the whole party a little XP, with no roll. The days are the whole story days the clock moved since the reply began (none with no story clock; at most 60), and `days:` only lowers them (missing or unreadable: the clock's); rules/downtime.js has the pay, rated by the highest level among those not fallen. A reply that set up, hit or ended foes, or one with foes still standing, pays none: the line runs after the reply's other lines, and a fight a Continue adds takes the pay back (downtime-paid.js). It claims nothing of `+ xp`; one downtime line counts in a reply. Only replies with the rule mark `downtimeXp`; the prey is rated by the level steps under `foeSteps`, else by the finer bands.
import { DOMAIN } from '../../domain/shape.js';
import { MAX_DAYS, downtimePay, preyOf } from '../../rules/downtime.js';
import { requireActive } from '../active.js';
import { labelOf } from '../line-read.js';
import { replyStartClock } from '../reply-start.js';
import { keepPaid } from '../downtime-paid.js';
import { diceBefore } from '../dice-source.js';
import { readRules } from '../rules-now.js';
import { levelOf } from '../standing.js';
import { standing } from '../foes-record.js';
import { payParty, xpAfter } from '../party-xp.js';

const BANDS = ['far beneath', 'beneath', 'even', 'above', 'far above', 'beyond'];
const WHAT = 60;
const daysWord = n => `${n} day${n === 1 ? '' : 's'}`;

// The narrator's own count, or null when the line gives none that reads.
function askedOf(line) {
    const found = /^(\d+)(?:\s*days?)?$/i.exec(labelOf(line, 'days'));
    return found ? Number(found[1]) : null;
}

// A fight in this reply (foes set up, hit or ended: they carry its id) or foes still standing as it began. Read from the foes record: the line runs after the reply's others.
// A battle that closed in an earlier reply does not count (a pay needs a whole day on the clock).
function fought(slice, sid, clock) {
    return Object.values(slice.foes?.groups ?? {}).some(group => group.sid === sid) || standing(slice, clock).length > 0;
}

// The level the prey is rated against once `gain` xp is added: the highest among those not fallen, the Down too (null when nobody is left).
function levelWith(slice, gain, cap) {
    const left = Object.values(slice.members).filter(member => !member.fallen);
    return left.length ? Math.max(...left.map(member => levelOf({ ...member, xp: xpAfter(member, gain, cap) }))) : null;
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
    const start = replyStartClock(ctx);
    if (fought(slice, sid, start)) return none('fight', 'no xp: a fight is on or was just fought');
    if (levelWith(slice, 0, cap) === null) return none('nobody', 'no xp: no one is left to earn it');
    const now = ctx.time?.();
    if (start === null || !Number.isInteger(now)) return none('no-clock', '0 days: there is no story clock');
    const moved = Math.floor((now - start) / 1440);
    if (moved < 1) return none('still', '0 days: the clock did not move');
    const days = Math.min(moved, MAX_DAYS, askedOf(line) ?? MAX_DAYS);
    if (days < 1) return none('none-asked', '0 days: the line asked for none');
    const { amount, from, to } = downtimePay(prey, days, rate, gain => levelWith(slice, gain, cap), ctx.carrier.rules.includes('foeSteps') ? 'steps' : 'fine');
    const held = Object.fromEntries(Object.entries(slice.members).map(([id, member]) => [id, member.xp]));
    const levels = payParty(ctx, slice, amount, cap);
    keepPaid(slice, sid, Object.fromEntries(Object.entries(slice.members).filter(([id, member]) => member.xp > held[id]).map(([id, member]) => [id, member.xp - held[id]])));
    const what = String(line.text ?? '').replace(/\s+/g, ' ').trim().slice(0, WHAT).trim();
    const band = from === to ? BANDS[from] : `${BANDS[from]} to ${BANDS[to]}`;
    return { summary: `Downtime: ${daysWord(days)}${what ? ` ${what}` : ''} (${prey}, ${band}): ${amount} xp${levels.length ? `; ${levels.join('; ')}` : ''}.`, narrate: levels.length > 0, data: { amount, days, prey, levels: levels.length } };
}
