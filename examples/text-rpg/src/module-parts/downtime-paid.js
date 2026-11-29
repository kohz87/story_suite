// What each reply's `+ downtime` added to each member's xp (`slice.downtime[sid]`), so a later line of the same reply (a Continue's fight or fall) can take it back, once. The domain keeps it as per-reply bookkeeping (`scratch`).
import { DOMAIN, LIMITS } from '../domain/shape.js';

/** Keeps `paid` (`{ memberId: xp added }`) for reply `sid`; nothing is written when nothing was added. */
export function keepPaid(slice, sid, paid) {
    if (!Object.keys(paid).length) return;
    slice.downtime ??= {};
    slice.downtime[sid] = paid;
    const replies = Object.keys(slice.downtime);
    for (const old of replies.slice(0, Math.max(0, replies.length - LIMITS.diceReplies))) delete slice.downtime[old];
}

/**
 * Takes back what this reply's downtime added, from everyone or from member `only`, and forgets it, so it happens once.
 * → the sentence for the line's receipt ("Downtime pay taken back (…): Astra −35 xp."), or '' when there was nothing (then nothing is written).
 */
export function takeBackPaid(ctx, slice, why, only = null) {
    const sid = ctx.reply?.sid;
    const paid = slice.downtime?.[sid];
    if (!paid) return '';
    const said = [];
    for (const id of Object.keys(paid).filter(id => only === null || id === only)) {
        const member = slice.members[id];
        const amount = paid[id];
        delete paid[id];
        if (!member) continue;
        // (as the payment: a replay with the reply a companion joined in deleted passes their share over)
        if (member.companion && typeof ctx.ifThere === 'function') ctx.ifThere(DOMAIN, `/members/${id}`);
        member.xp -= amount;
        said.push(`${member.name} −${amount} xp`);
    }
    if (!Object.keys(paid).length) delete slice.downtime[sid];
    if (!Object.keys(slice.downtime).length) delete slice.downtime;
    return said.length ? `Downtime pay taken back (${why}): ${said.join(', ')}.` : '';
}

/** A line's result with what was taken back (`note`) said after its summary and kept in `data.takenBack`; unchanged with none. */
export function withTakenBack(result, note) {
    return note ? { ...result, summary: `${result.summary} ${note}`, data: { ...result.data, takenBack: note } } : result;
}
