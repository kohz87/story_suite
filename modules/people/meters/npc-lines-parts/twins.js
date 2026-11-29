// The twins' shared birthday as a step after a reply's lines. A reply with the `twinBirthdays` mark whose lines leave named twins with two
// birthdays gets one `npc.twins` step; one that also brings a person in shares inside that `npc.arrive` step, after the records are made.
import { replyTwinChanges, TWIN_MARK } from '../../twins/reply.js';

export const TWINS_COMMAND = 'npc.twins';

/**
 * `arrive`: ./present.js createArrivals. → { afterCapture(view, info), arrive(ctx, payload) (the `npc.arrive` handler), command(ctx) (the `npc.twins`
 * handler) }. A reply without the mark gets exactly what `arrive` answers.
 */
export function withTwinSteps(arrive, linesMode) {
    function afterCapture(view, info = {}) {
        const out = arrive.afterCapture(view, info);
        if (!linesMode() || !info.rules?.includes(TWIN_MARK)) return out;
        const arrival = out?.commands?.[0];
        if (arrival) return { commands: [{ ...arrival, payload: { ...arrival.payload, [TWIN_MARK]: true } }] };
        const changes = replyTwinChanges(view?.state?.domains?.people, (name, args) => view.query(name, args));
        return Object.keys(changes).length ? { commands: [{ type: TWINS_COMMAND, payload: {} }] } : out;
    }
    function arriveThenShare(ctx, payload = {}) {
        const out = arrive.command(ctx, payload);
        if (payload[TWIN_MARK] === true) ctx.call('people.twins', {});   // (also when nobody was made: the reply's lines may have named a pair)
        return out;
    }
    function command(ctx) {
        if (ctx.cause !== 'system') ctx.fail('REFUSED', 'The twins\' birthday is the reply\'s own step.');
        ctx.call('people.twins', {});
        return { summary: 'NPC State: twins share one birthday.', data: {}, narrate: false };
    }
    return { afterCapture, arrive: arriveThenShare, command };
}
