// The carry limit: whether a take fits, and the reader's own takes refused over it.

import { carryAnswer } from '../queries.js';
import { marked } from '../story-parts/shared-marked.js';
import { aliasKey } from '../../scene/names.js';
import { skillRows } from '../skill-room.js';

// A container called as one of the reader's skills holds what the skill said when this capture began (the reply's own lines, or a Continue's), so a
// line reads what the Bag showed before it. The room it was judged by is kept with the line (`decided`), so a Re-read judges it alike whatever a rank
// gained since, an Edit or the Skills switch says; a line that kept none counted the carry the container has, as one without the `skillRoom` mark (22 Dec) does.
function skillHow(ctx) {
    if (ctx?.cause !== 'story') return {};
    if (!marked(ctx, 'skillRoom')) return { skillRoom: false };
    const { decided } = ctx.carrier;
    const began = ctx.carrier.atStart?.('skills')?.skills;
    const changed = began !== ctx.read('skills')?.skills;
    const rooms = decided?.again ? decided.value?.rooms ?? [] : roomsHeld(ctx, changed ? began ?? {} : undefined);
    if (!rooms.length) return decided?.again || changed ? { skillRoom: false } : {};
    decided?.keep({ rooms });
    return { rooms };
}

// The rooms the reader's skills give the things they hold, `[{ name, room }]`; `skills`: the skill rows as the capture began, when a line changed them since.
function roomsHeld(ctx, skills) {
    const rows = skillRows((name, args) => ctx.query(name, args), skills);
    // (no skill says a number, the usual case: the Bag is not walked, for every item line asks)
    if (!rows.length) return rows;
    const inv = ctx.read('inventory');
    const held = new Set(Object.values(inv?.stacks ?? {}).filter(stack => (stack.owner ?? 'party') === 'party').map(stack => aliasKey(inv.defs?.[stack.def]?.name ?? '')));
    return rows.filter(row => held.has(aliasKey(row.name))).map(({ name, room }) => ({ name, room }));
}

// The carry limit (`items.carry`, MODULES §F39): whether `owner` can take on `add` ([{ defId, qty }])
// → { ok, message }, or null when nothing answers (no limit). Only the reader's own load has one.
// `how`: a mount's riders left out (`riders: false`); `stored`: a story line, whose riders are judged without the live persona name.
// A story line of a reply made before Bag v4 (no `bagCarriers` mark, core turn/rule-marks.js) is held to the limit as it was then (`legacy`);
// one of a reply without the `mountOwners` mark (15 Dec) counts a companion's mount with the party as the reader's, as it did then,
// and one without the `mountPlace` mark (23 Dec) reads where a mount stands from its words alone,
// one without the `mountWhole` mark a `where` cut inside the scene's place's name as another place.
export function carryFits(ctx, add, owner, how = {}) {
    const legacy = ctx?.cause === 'story' && !marked(ctx, 'bagCarriers');
    const shared = ctx?.cause === 'story' && !marked(ctx, 'mountOwners');
    const words = ctx?.cause === 'story' && !marked(ctx, 'mountPlace');
    const cuts = ctx?.cause === 'story' && !marked(ctx, 'mountWhole');
    const fits = carryAnswer((name, args) => ctx.query(name, args), { owner, add, ...(legacy ? { legacy: true } : {}), ...(shared ? { mountOwners: false } : {}), ...(words ? { mountPlaces: false } : {}), ...(cuts ? { mountCuts: false } : {}), ...skillHow(ctx), ...how });
    if (!fits) return null;
    const message = typeof fits.message === 'string' && fits.message ? fits.message : 'There is no room to carry that.';
    return { ok: fits.ok !== false, message };
}

// The reader's own takes and hand-overs (MODULES §F39): over the limit they are refused, nothing moves.
export function readerCarry(ctx, add, owner) {
    const fits = carryFits(ctx, add, owner);
    if (fits && !fits.ok) ctx.fail('REFUSED', fits.message);
}
