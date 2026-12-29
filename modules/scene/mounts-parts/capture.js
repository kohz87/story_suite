// Captures the story's `+ mount` / `~ mount` / `- mount` lines.

import { labelOf } from '../domains/common.js';
import { cleanName } from '../names.js';
import { STRINGS, fill } from '../../../core/strings.js';
import { MAX_NAME, MAX_KIND, MAX_CONDITION, MAX_WHERE } from './caps-text.js';
import { MAX_COUNT, MAX_PACE } from './caps-count.js';
import { textOf, whole, paceNumber } from './shared-parse.js';
import { apply, remove } from './apply.js';
import { itemMount } from './one-mount.js';
import { nameKey } from './shared-keys.js';
import { MAX_DESC, OLD_DESC, WHERE_SHOWN } from './caps-told.js';
import { mountMeant } from './known-name.js';
import { namedIn } from './named-in.js';
import { stowedWhere } from './stowed.js';
import { toldAt } from './told-at.js';
import { isYouName } from '../../people/you-name-rule.js';

const M = STRINGS.mounts;
// "Rav" or "beside Rav", the reader's own name, is with the party and no place (rule mark `mountYou`; owner, 29 Dec: nothing could be loaded on Asta).
const withYou = (ctx, where) => typeof where === 'string' && ctx.carrier?.rules?.includes('mountYou') === true && isYouName(ctx, where.trim().replace(/^(?:beside|under|near|by|follows|following)\s+/iu, ''));

/**
 * `+ mount Grey Mare | kind: horse | count: 1 | pace: 35 | where: ridden by Wessel` (a mount the party gets; one already
 * here is updated by what the line gives), `~ mount Burr | condition: lame | where: stabled at the Stray Oar`, `- mount Burr`.
 * Under the `mountTold` mark also `~ mount Burr | name: Sorrel` (its load, rider and place stay), `desc:` (`note:`, `look:`) and `age:`, and a name it had
 * before or "Burr (Sorrel)" finds it (known-name.js).
 * Under the `mountPlace` mark "(named Sorrel)" in its `where` is the rename too (named-in.js).
 * Under the `townLoad` mark the place it was told at is kept with the `where` (`wroteAt`: told-at.js).
 * Under the `mountStowed` mark one put inside a bag you carry is with the party (stowed.js).
 * Under the `mountWhole` mark the whole `where` is kept, not its first 80 characters.
 * A missing pace takes the kind's usual one. A thirteenth row is refused (a seventh on a reply without the `mountRiders` mark).
 */
export function captureMount(ctx, line) {
    const written = cleanName(line?.name);
    if (!written) ctx.fail('INVALID', M.needName);
    const tells = ctx.carrier?.rules?.includes('mountTold') === true;
    const maxWhere = ctx.carrier?.rules?.includes('mountWhole') ? MAX_WHERE : WHERE_SHOWN;
    const scene = ctx.read('scene');
    const here = Object.values(scene?.mounts ?? {}).some(row => nameKey(row.name) === nameKey(written));
    const item = itemMount(ctx, written);
    const said = labelOf(line, 'where', 'at', 'with');
    const wrote = withYou(ctx, said) ? 'with the party' : stowedWhere(ctx, said) ?? said;
    // (the one your Bag holds as an item has that name now, so it comes before a mount that had it once)
    const known = tells && !here && !item ? mountMeant(ctx, scene, written, wrote ?? '') : null;
    // (`+` with a kind is an animal the party gets: when only a name another had before fits, it is a new one of that name)
    const meant = known?.old && line.op === '+' && labelOf(line, 'kind', 'type') ? null : known;
    const name = meant && !(meant.once && line.op === '-') ? scene.mounts[meant.key].name : written;
    const held = text => { if (Array.from(text).length > MAX_NAME) ctx.fail('INVALID', fill(M.longName, { max: MAX_NAME })); return text; };
    held(name);
    if (line.op === '-') {
        const gone = remove(ctx, name, { byOld: meant?.once === true });
        if (!item) return gone;
        ctx.call('inventory.mountJoined', { stack: item.stack, key: null });
        return { ...gone, summary: fill(M.removed, { name }), data: { name, removed: true } };
    }
    if (line.op !== '+' && line.op !== '~') ctx.fail('INVALID', fill(M.badOp, { op: line.op }));
    const notes = [];
    const kind = textOf(labelOf(line, 'kind', 'type'), MAX_KIND);
    const fields = {
        kind,
        count: whole(ctx, labelOf(line, 'count', 'qty', 'quantity'), 'count', MAX_COUNT, notes),
        pace: whole(ctx, labelOf(line, 'pace', 'speed'), 'pace', MAX_PACE, notes, paceNumber),
        condition: textOf(labelOf(line, 'condition', 'state'), MAX_CONDITION),
        where: textOf(wrote, maxWhere),
        wroteAt: toldAt(ctx, line, wrote, scene),
    };
    if (tells) {
        const rename = cleanName(labelOf(line, 'name', 'rename') ?? '');
        fields.rename = rename ? held(rename) : meant?.name ?? namedIn(ctx, scene, Object.values(scene?.mounts ?? {}).find(row => nameKey(row.name) === nameKey(name)) ?? null, name, wrote);
        fields.nameAsDesc = !rename && Boolean(meant?.name);
        // (a label with nothing after it says nothing)
        fields.desc = textOf(labelOf(line, 'desc', 'description', 'note', 'look') || null, ctx.carrier?.rules?.includes('mountRoom') ? MAX_DESC : OLD_DESC);
        fields.age = labelOf(line, 'age') || null;
    }
    // `~` names a mount the party has; `+` makes it when it is new and updates it when it is not.
    // (the one your Bag holds as an item is that mount: one entry, with its load)
    const out = apply(ctx, { ...fields, match: name, ...(item && !here ? { kind: kind ?? item.kind, carry: item.carry, where: fields.where ?? (item.place ? textOf(`stabled at ${item.place}`, maxWhere) : null) } : {}) }, { create: line.op === '+' || item !== null, notes });
    if (item) ctx.call('inventory.mountJoined', { stack: item.stack, key: out.data.key });
    return out;
}
