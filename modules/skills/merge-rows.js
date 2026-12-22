// The `merge` rows of `skills.apply`: `{ from, into }`, the reader says two of their skills are one. `from` goes (as a removal does), `into` stays with
// its own name and words, and `from`'s name goes first among the names `into` was called (three at most), so a check or a story line that still says it
// finds `into`. Same rank: the practice of `from` is added to `into`, at most 99 of the rank, as a step the replay clamps (ctx.stepped), so a deleted
// reply never lets the sum cross a rank. Different ranks: the higher one is kept (`into` takes the points of `from` when `from` is higher). Several
// rows may merge into one skill; they are read in order, and each skill takes part in one write once. The rows are all or none with the rest of the write.

import { SKILL_ID } from './ids.js';
import { isRecord } from './shape.js';
import { MAX_FORMER } from './former.js';
import { NEXT } from './progress.js';
import { standingOf } from './row.js';
import { keptWords, roomPhrase } from './room.js';

const low = text => String(text ?? '').trim().toLowerCase();
const pointsPath = id => `/skills/${id}/points`;

// The names `into` was called once `from` joins it: `from`'s own, then the ones either had, the newest first, never its own name.
function namesAfter(from, into) {
    const all = [from.name, ...(from.was ?? []), ...(into.was ?? [])].filter(name => low(name) !== low(into.name));
    return all.filter((name, at) => all.findIndex(other => low(other) === low(name)) === at).slice(0, MAX_FORMER);
}

/** Merges `merges` into the draft `slice` (`held`: ids whose points this write already set), marks the counts, and lists them in `result.merged`. */
export function mergeRows(ctx, slice, merges, held, result) {
    const moved = new Map();
    for (const merge of merges) {
        if (!isRecord(merge) || Object.keys(merge).some(key => !['from', 'into'].includes(key))) ctx.fail('INVALID', 'A merge is { from, into }.');
        if (!SKILL_ID.test(merge.from ?? '') || !SKILL_ID.test(merge.into ?? '')) ctx.fail('INVALID', 'A skill id looks like sk_k3f9a2qz.');
        if (merge.from === merge.into) ctx.fail('INVALID', 'A skill cannot join itself.');
        const from = slice.skills[merge.from];
        const into = slice.skills[merge.into];
        if (!from || !into) ctx.fail('NOT_FOUND', 'A skill to merge is not there.');
        const [a, b] = [standingOf(from), standingOf(into)];
        const top = b.rank * NEXT + NEXT - 1;
        const mark = moved.get(into.id) ?? { by: 0, top, absolute: held.has(into.id), points: into.points };
        let points = into.points;
        // (the step is stored as asked, `from`'s whole practice: the replay clamps it where it lands, so an earlier delete never loses part of it)
        if (a.rank === b.rank) { points = Math.min(top, into.points + a.progress); mark.by += a.progress; }
        else if (a.rank > b.rank) { points = from.points; mark.absolute = true; }
        mark.points = points;
        moved.set(into.id, mark);
        // (a container of either name keeps its room: the number of `from` when `into` says none)
        const own = keptWords(into, into.description);
        const words = own.said ?? own.first ? own : { said: [from.description, from.said, from.first].find(roomPhrase) };
        slice.skills[into.id] = { ...into, points, was: namesAfter(from, into), ...(words.said ?? words.first ? words : {}) };
        delete slice.skills[from.id];
        ctx.absolute('skills', pointsPath(from.id));
        result.merged.push({ from: from.id, into: into.id });
    }
    for (const [id, mark] of moved) {
        if (mark.absolute) ctx.absolute('skills', pointsPath(id));
        else if (mark.by !== 0) ctx.stepped?.('skills', pointsPath(id), mark.by, { min: 0, max: mark.top });
    }
}
