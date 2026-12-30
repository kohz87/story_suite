// Which lines the reply's own block does not already hold: repeats and scene-kind lines are dropped.

import { parseChanges, sameChangeLine } from '../../../core/capture.js';
import { foldKey } from '../../../core/text.js';
import { isShownKind, isTrackedKind } from '../../../core/tracker/kinds.js';

// Two lines are one change when C-1 calls them the same line, or when they share op, kind and name
// (a `- item Pelt` the block wrote is not handed over twice because the extractor added a label).
const nameKey = line => `${line.op} ${String(line.kind ?? '').toLowerCase()} ${String(line.name ?? '').trim().replace(/\s+/g, ' ').toLowerCase()}`;
// Kinds that describe the whole scene, one value at a time: where it is, when, and its weather. Once the
// reply's own block sets one of them, the safety net's line of that kind for the same reply is not used,
// whatever name it gives: another wording of the same place would read as a move and leave everyone present
// behind, and a second `! time` would move the clock on twice. A late line (the reply before's, applied after
// the next reply's own lines) that sets a value the next reply set again is older and not used either; but a
// late `! time` (time that passed in the reply before) still adds.
export const SCENE_KINDS = Object.freeze(['place', 'time', 'weather']);
const THINGS = new Set(['item', 'mount']);
// The tracking model's line that only says what the place the reply went to is and where it lies (tracker-parts/map.js): no move, nobody named.
const placeDetail = (line, went) => line?.kind === 'place' && Boolean(went) && foldKey(line.name) === foldKey(went.name) && !line.text && !['with', 'present'].some(key => line.labels?.[key] !== undefined);
const sceneKind = line => {
    const kind = String(line?.kind ?? '').toLowerCase();
    return SCENE_KINDS.includes(kind) ? kind : null;
};
/**
 * The raw lines of `lines` (raw[]) the reply's `written` lines (raw[]) do not already hold (nor repeat among
 * themselves), and none of a scene kind (SCENE_KINDS) that `scene` (raw[], default `written`: the lines that set the
 * scene, never an older reply's late lines) already sets. `late`: `lines` are late lines; a `! time` among them is kept.
 * `many`: one thing may have several lines among them (a stored answer, deduped when it came, or the tracking model's: a rope given to two people), and a place line that only describes the place `scene` went to is no other move.
 */
export function notWritten(lines, written, { scene = written, late = false, many = false } = {}) {
    const parsed = parseChanges(written.join('\n')).lines;
    const same = new Set(written.map(sameChangeLine));
    const names = new Set(parsed.map(nameKey));
    const set = new Set(parseChanges(scene.join('\n')).lines.map(sceneKind).filter(Boolean));
    const went = many ? parseChanges(scene.join('\n')).lines.findLast(line => line.kind === 'place') : null;
    const out = [];
    for (const raw of lines) {
        const line = parseChanges(raw).lines[0];
        const kind = sceneKind(line);
        const sceneSet = kind !== null && set.has(kind) && !(late && line.op === '!' && kind === 'time');
        const detail = placeDetail(line, went);
        if (!line || same.has(sameChangeLine(raw)) || (!detail && (names.has(nameKey(line)) || sceneSet))) continue;
        same.add(sameChangeLine(raw));
        // (one person may have several lines of their own in one answer: a goal, a memory, a feeling)
        if (!(isTrackedKind(line.kind) || (many && THINGS.has(String(line.kind).toLowerCase()))) || isShownKind(line.kind)) names.add(nameKey(line));
        out.push(raw);
    }
    return out;
}
