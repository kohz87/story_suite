// The carry limit: whether a take fits, and the reader's own takes refused over it.

import { carryAnswer } from '../queries.js';
import { marked } from '../story-parts/shared-marked.js';

// A container called as one of the reader's skills holds what the skill said when the reply began (`skills`), so a rank gained in the reply decides alike
// live, in a Continue and on a Re-read; a reply without the `skillRoom` mark (22 Dec) reads the carry the container has.
function skillHow(ctx) {
    if (ctx?.cause !== 'story') return {};
    if (!marked(ctx, 'skillRoom')) return { skillRoom: false };
    if (typeof ctx.carrier.beforeReply !== 'function') return {};
    const began = ctx.carrier.beforeReply('skills')?.skills;
    // (no skill changed in this reply, the usual case: the present ones are read, and nothing is copied along)
    return began === ctx.read('skills')?.skills ? {} : { skills: began ?? {} };
}

// The carry limit (`items.carry`, MODULES §F39): whether `owner` can take on `add` ([{ defId, qty }])
// → { ok, message }, or null when nothing answers (no limit). Only the reader's own load has one.
// `how`: a mount's riders left out (`riders: false`); `stored`: a story line, whose riders are judged without the live persona name.
// A story line of a reply made before Bag v4 (no `bagCarriers` mark, core turn/rule-marks.js) is held to the limit as it was then (`legacy`);
// one of a reply without the `mountOwners` mark (15 Dec) counts a companion's mount with the party as the reader's, as it did then.
export function carryFits(ctx, add, owner, how = {}) {
    const legacy = ctx?.cause === 'story' && !marked(ctx, 'bagCarriers');
    const shared = ctx?.cause === 'story' && !marked(ctx, 'mountOwners');
    const fits = carryAnswer((name, args) => ctx.query(name, args), { owner, add, ...(legacy ? { legacy: true } : {}), ...(shared ? { mountOwners: false } : {}), ...skillHow(ctx), ...how });
    if (!fits) return null;
    const message = typeof fits.message === 'string' && fits.message ? fits.message : 'There is no room to carry that.';
    return { ok: fits.ok !== false, message };
}

// The reader's own takes and hand-overs (MODULES §F39): over the limit they are refused, nothing moves.
export function readerCarry(ctx, add, owner) {
    const fits = carryFits(ctx, add, owner);
    if (fits && !fits.ok) ctx.fail('REFUSED', fits.message);
}
