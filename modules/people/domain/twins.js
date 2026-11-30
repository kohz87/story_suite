// `people.twins {}`: gives the twins the stored people name one shared birthday (../twins/share.js), inside the reply's own transaction and dated by
// that reply. Only a module's own command may send it, for a reply with the `twinBirthdays` rule mark. A delete or swipe of the reply takes it back.
import { replyTwinChanges } from '../twins/reply.js';

const clone = value => JSON.parse(JSON.stringify(value));

/** The twin birthday command of the people domain named `domain`. */
export function peopleTwins(domain) {
    return {
        'people.twins': {
            internal: false,
            handler(ctx) {
                if (typeof ctx.caller !== 'string' || !ctx.caller || ctx.caller.startsWith('event:')) return ctx.fail('REFUSED', 'Only a module\'s own command may share the twins\' birthdays.');
                const changes = replyTwinChanges(ctx.read(domain), (name, args) => ctx.query(name, args));
                const ids = Object.keys(changes);
                if (ids.length) {
                    const draft = ctx.draft(domain);
                    for (const id of ids) Object.assign(draft.npcs[id], clone(changes[id]));
                }
                return { summary: ids.length ? 'Twins share one birthday.' : '', data: { ids }, narrate: false };
            },
        },
    };
}
