// The shared parts of a companion's ability practice: the row a roll reads (the dossier's row plus the practice counted apart in `skillGain`),
// where an ability stands in a dossier, the claim one person's ability shares between a check and a practice line, and one gain written.
// `skillGain["<id> <ability>"]` is a count a replay adds and takes away, so deleting a reply takes back only its own practice.

import { NEXT, progressStep } from '../../skills/progress.js';
import { escapeKey } from '../../../core/ops.js';
import { pointsOf, rowOfPoints } from './skill-points.js';

const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
const gainKey = (id, row) => `${id} ${String(row?.name ?? '').trim().toLowerCase()}`;
const gainOf = (slice, id, row) => (Number.isSafeInteger(slice?.skillGain?.[gainKey(id, row)]) ? slice.skillGain[gainKey(id, row)] : 0);

/** The row a roll reads for ability `row` of person `id`: { rank, progress }. */
export const effective = (slice, id, row) => rowOfPoints(pointsOf(row) + gainOf(slice, id, row));

/** Where the ability `name` stands in a person's record (any case), or -1. */
export const abilityAt = (record, name) => (Array.isArray(record?.abilities) ? record.abilities.findIndex(row => same(row?.name, name)) : -1);

/** The claim a check's practice and a practice line share for one person's ability in one reply. */
export const usedKey = (sid, id, row) => `people:used:${sid}:${gainKey(id, row)}`;

/**
 * Adds `points` (weighed by the rank) to ability `row` of person `id` in domain `domain`: the progressStep answer; nothing is written when it gains 0.
 * `stop`: the rank the gain may not leave (progressStep).
 * Points below 0 take back that much of the counted practice as it is (no weight): { gained } is then the points taken.
 */
export function growAbility(ctx, domain, id, row, points, numbers, stop = null) {
    const slice = ctx.read(domain);
    const step = points < 0 ? { gained: Math.max(points, -gainOf(slice, id, row)) } : progressStep(effective(slice, id, row), points, numbers, stop);
    if (!step.gained && !Object.hasOwn(slice?.skillGain ?? {}, gainKey(id, row))) return step; // (nothing to count, and no count a replay could move)
    // (the count is the practice over the dossier's own row, so its top is the stop less what that row says where the replay lands it, whatever an earlier reply became)
    const less = { list: `/domains/${escapeKey(domain)}/npcs/${escapeKey(id)}/abilities`, name: row.name, by: { rank: NEXT, progress: 1 } };
    if (step.asked > 0) ctx.stepped?.(domain, `/skillGain/${escapeKey(gainKey(id, row))}`, step.asked, { min: 0, max: stop * NEXT + NEXT - 1, over: true, less });
    if (!step.gained && !(step.asked > 0)) return step;
    const total = gainOf(slice, id, row) + step.gained;
    const draft = ctx.draft(domain);
    draft.skillGain ??= {};
    draft.skillGain[gainKey(id, row)] = total;
    return step;
}
