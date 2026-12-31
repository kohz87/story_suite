// Adds, changes or ends one record of someone with young: the `pregnancy` story line and the reader's own `scene.expecting`. Kept apart from condition and status, so neither can wipe it.

import { escapeKey } from '../../../core/ops.js';
import { labelOf } from '../domains/common.js';
import { cleanName, trimText } from '../names.js';
import { isYouName } from '../../people/you-name-rule.js';
import { nameKey } from '../mounts-parts/shared-keys.js';
import { dayClock } from './clock.js';
import { daysOf, termOf } from './term.js';
import { MAX_EXPECTING, MAX_WORDS } from './validate.js';
import { carrierOf, isMinor } from './who.js';

const MAX_TERM_YEARS = 20;
const told = ctx => ctx.cause !== 'story';
const text = value => (value === null || value === undefined ? null : trimText(String(value), MAX_WORDS));

// The record that is `who`'s, by the name it has now or the one it was made under.
function find(ctx, scene, who, written) {
    const same = name => [who.name, written].some(other => nameKey(other) === nameKey(name));
    return Object.entries(scene.expecting ?? {}).find(([, row]) => same(row.name) || same(carrierOf(row.name, { mounts: scene.mounts, query: (name, args) => ctx.query(name, args) }).name)) ?? [null, null];
}

function end(ctx, scene, key, row, why) {
    if (!row) {
        if (ctx.cause === 'story') return { summary: 'There was no pregnancy to end.', data: { missing: true }, narrate: false };
        return ctx.fail('NOT_FOUND', 'Nobody by that name is with young.');
    }
    ctx.ifThere('scene', `/expecting/${escapeKey(key)}`);
    delete scene.expecting[key];
    const name = row.name === '{{user}}' ? 'You' : row.name;
    return { summary: /born|birth|foal|litter|calv|whelp|deliver/iu.test(why) ? `${name}: the young is born.` : `${name}: no longer with young.`, data: { name: row.name, removed: true }, narrate: told(ctx) };
}

/** `given`: { name, by, kind, since, along, term, due, why } (null: not said); `mode`: 'add' (one already kept only gains what it lacks), 'edit' or 'end'. */
function change(ctx, given, mode) {
    const written = cleanName(given.name);
    if (!written) ctx.fail('INVALID', 'Say who is with young.');
    const query = (name, args) => ctx.query(name, args);
    const scene = ctx.draft('scene');
    const who = carrierOf(written, { mounts: scene.mounts, query, you: isYouName(ctx, written) });
    const [key, row] = find(ctx, scene, who, written);
    if (mode === 'end') return end(ctx, scene, key, row, given.why ?? '');
    if (isMinor(who, query)) ctx.fail('REFUSED', `${who.name} is not an adult, so no pregnancy is kept.`);
    const clock = dayClock(query);
    const problems = [];
    const dateOf = (said, past, label) => {
        if (!said) return null;
        const day = clock.read(said, past);
        if (day === null) problems.push(clock.today === null ? 'The story has no date yet, so no dates were kept.' : `"${label}: ${said}" was not understood: write a date, or a time like 3 weeks.`);
        return day;
    };
    const fresh = !row || mode === 'edit' || row.since === null;
    const start = fresh ? dateOf(given.since, true, 'since') ?? dateOf(given.along, true, 'along') : null;
    const kind = text(given.kind) || row?.kind || trimText(who.kind, MAX_WORDS);
    const span = fresh && given.term ? daysOf(given.term, clock) : null;
    if (fresh && given.term && !span) problems.push(`"term: ${given.term}" was not understood: write it like 11 months.`);
    const term = Math.min(clock.year * MAX_TERM_YEARS, Math.max(1, span ?? (row && row.since !== null && !given.kind ? row.due - row.since : termOf(kind))));
    let due = fresh ? dateOf(given.due, false, 'due') : null;
    let since = start ?? row?.since ?? (due !== null ? Math.min(clock.today, due - term) : clock.today);
    if (since !== null && since > clock.today) { problems.push('It cannot have begun after today, so it begins today.'); since = clock.today; }
    if (due !== null && due <= since) { problems.push('The birth cannot be due before it began, so that date was not used.'); due = null; }
    if (due === null && since !== null) due = row && !start && !span && !given.kind && row.due !== null ? row.due : Math.round(since + term);
    const next = { name: who.name, by: (mode === 'edit' && text(given.by)) || row?.by || text(given.by) || '', kind, since, due };
    if (mode === 'edit' && given.by === '') next.by = '';
    const note = problems.length ? { problem: problems.join(' ') } : {};
    const shown = who.type === 'you' ? 'You' : who.name;
    if (!row) {
        if (Object.keys(scene.expecting ?? {}).length >= MAX_EXPECTING) ctx.fail('REFUSED', `At most ${MAX_EXPECTING} can be kept as with young.`);
        scene.expecting ??= {};
        scene.expecting[`e:${nameKey(who.name)}`] = next;
        return { summary: `${shown}: with young${next.by ? ` by ${next.by}` : ''}${due === null ? '' : `, due about ${clock.show(due)}`}.`, data: { name: who.name, created: true }, narrate: told(ctx), ...note };
    }
    // Only this record's own changes are written, so a replay after an earlier reply was deleted passes over it.
    ctx.ifThere('scene', `/expecting/${escapeKey(key)}`);
    const changed = Object.keys(next).filter(field => next[field] !== row[field]);
    for (const field of changed) row[field] = next[field];
    return { summary: changed.length ? `${shown}: with young${row.by ? ` by ${row.by}` : ''}${row.due === null ? '' : `, due about ${clock.show(row.due)}`}.` : `${shown} is known to be with young already.`, data: { name: who.name, changed }, narrate: told(ctx) && changed.length > 0, ...note };
}

/** `+ pregnancy Pip | by: Asta | since: February 2 | term: 11 months` (`along:`, `due:`, `kind:`), `~ pregnancy Pip | due: January 8`, `- pregnancy Pip | born`. */
export function captureExpecting(ctx, line) {
    const said = (...names) => labelOf(line, ...names) || null;
    const why = [line?.text, ...Object.entries(line?.labels ?? {}).flat()].filter(Boolean).join(' ');
    return change(ctx, { name: line?.name, by: said('by', 'father', 'sire', 'with'), kind: said('kind', 'species'), since: said('since', 'from', 'began'), along: said('along'), term: said('term', 'carries'), due: said('due'), why }, line?.op === '-' ? 'end' : line?.op === '~' ? 'edit' : 'add');
}

/** `scene.expecting({ name, by?, since?, due?, end? })`: the reader's own edit of a record, or its end. */
export function setExpecting(ctx, payload = {}) {
    if (ctx.cause !== 'ui' || (ctx.caller ?? null) !== null) ctx.fail('REFUSED', 'Only the reader changes this here; the story writes a pregnancy line.');
    for (const field of ['name', 'by', 'since', 'due']) if (payload[field] !== undefined && typeof payload[field] !== 'string') ctx.fail('INVALID', `"${field}" must be text.`);
    const result = change(ctx, { by: null, since: null, due: null, ...payload, kind: null, along: null, term: null, why: '' }, payload.end === true ? 'end' : 'edit');
    if (result.problem) ctx.fail('INVALID', result.problem);
    return { ...result, data: { ...result.data, edit: true } };
}
