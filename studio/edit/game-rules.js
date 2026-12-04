// The game pack's Rules (views/route.js EDITORS: you, pacing; mock MK-7 "rules"): your rank's label and the tempo. Each key draws its own groups, and
// the first key the pack has also draws the groups of the key it lacks (in the mock's order), so a field the pack has no key for yet can be
// filled in: its first value writes the key. Clearing the last value of a key takes the key out, unless the part would then be empty.
// (A pack's old `rpg` key is not drawn: it is read and noted, not used.)

import { h } from '../../ui/kit/dom.js';
import { YOU_RANK_LABEL_MAX, GAME_PACING_LIMITS } from '../../packs/limits.js';
import { fieldRow, setProblem } from '../form/fields.js';
import { renderSection } from '../views/records.js';
import { jsonRow } from '../views/json-row.js';

const ORDER = ['you', 'pacing'];
const DRAWN = { you: ['rank'], pacing: ['tempo'] };
const isNode = value => value !== null && typeof value === 'object';
const isRecord = value => isNode(value) && !Array.isArray(value);
const contentOf = ctx => (isRecord(ctx.doc?.doc?.content) ? ctx.doc.doc.content : (isRecord(ctx.doc?.content) ? ctx.doc.content : {}));
const plain = (text, max) => (!text ? '' : text.length > max ? `At most ${max} characters.` : (/[<>{}]/.test(text) ? 'No < > { } in it.' : ''));
const getAt = (node, path) => path.reduce((at, key) => (at !== null && typeof at === 'object' ? at[key] : undefined), node);

// The keys whose groups this section draws: its own, and each key the pack lacks, by the nearest key before it that the pack has (else the first).
function keysFor(key, content) {
    const present = ORDER.filter(each => content[each] !== undefined);
    const owner = each => (present.includes(each) ? each : present.filter(other => ORDER.indexOf(other) < ORDER.indexOf(each)).at(-1) ?? present[0]);
    return ORDER.filter(each => owner(each) === key);
}

// Patches below `content`: `put` builds whatever objects are missing on the way; `drop` takes the value out with each object it leaves empty
// (a top key only while another of the two stays, so the part is not lost).
function writer(ctx, content, say) {
    const base = ['content'];
    const put = (path, value) => {
        let at = 0;
        while (at < path.length - 1 && isNode(getAt(content, path.slice(0, at + 1)))) at += 1;
        const built = path.slice(at + 1).reduceRight((inner, key) => ({ [key]: inner }), value);
        return say(ctx.commit([{ op: 'set', path: [...base, ...path.slice(0, at + 1)], value: built }]));
    };
    const drop = path => {
        if (getAt(content, path) === undefined) return null;
        let at = path.length;
        const others = ORDER.some(key => key !== path[0] && content[key] !== undefined);
        while (at > 1 && Object.keys(getAt(content, path.slice(0, at - 1)) ?? {}).length === 1 && (at > 2 || others)) at -= 1;
        return say(ctx.commit([{ op: 'remove', path: [...base, ...path.slice(0, at)] }]));
    };
    return { put, drop };
}

/** `section`: `{ key: 'you' | 'pacing', where, value, count }`; `ctx`: the editor context (views/route.js). Returns the section's groups. */
export function editSection(section, ctx) {
    const content = contentOf(ctx);
    if (!ORDER.includes(section.key) || ctx.legacy || typeof ctx.commit !== 'function' || !isRecord(section.value)) return [renderSection(section, ctx)];
    const note = h('small', { class: 'st-problem', role: 'status' });
    const say = result => { if (result && !result.ok) note.textContent = result.refusal ?? 'The change was not made.'; return result; };
    const io = writer(ctx, content, say);
    const problemOf = path => (ctx.problems ?? []).find(problem => problem.path === `content.${path}`)?.message ?? '';
    const draw = { you: youGroups, pacing: paceGroups };
    // the other key, when it is not proper objects keep their own read-only cards; they draw nothing here
    // (a new pack's Rules part is drawn from an empty `you` the pack does not hold yet: it counts as held, so it draws both)
    const keys = keysFor(section.key, content[section.key] === undefined ? { ...content, [section.key]: section.value } : content).filter(key => key === section.key || content[key] === undefined);
    const extra = Object.keys(section.value).filter(key => !DRAWN[section.key].includes(key));
    return [h('div', { class: 'st-sec st-rules', dataset: { key: section.key } }, note,
        ...keys.flatMap(key => draw[key](content[key] ?? {}, { io, problemOf, ctx, content })),
        extra.length ? h('section', { class: 'sgrp' }, h('div', { class: 'gt' }, 'Only in the JSON'),
            h('p', { class: 'fine' }, `Also in content.${section.key}: ${extra.join(', ')}. The form has no field for ${extra.length === 1 ? 'it' : 'them'}.`),
            jsonRow({ value: section.value, steps: ['content', section.key], noun: `${section.key} section`, problems: ctx.problems ?? [], state: ctx.keep?.(`json:rules.${section.key}`) ?? {} }, patches => say(ctx.commit(patches)))) : null)];
}

// A text row with a plain-text check; blank takes the value out.
function textRow({ key, label, hint, value, max, path, problem, size = 'short' }, io) {
    const row = fieldRow({ type: 'text', key, label, hint, value: value ?? '', problem, size }, (_, typed) => {
        const next = String(typed).trim();
        const wrong = plain(next, max);
        setProblem(row, wrong);
        if (wrong || next === (value ?? '')) return;
        if (next) io.put(path, next); else io.drop(path);
    });
    return row;
}

// A number row in its bounds (`whole` for whole numbers); blank takes the value out.
function numberRow({ key, label, hint, value, bounds, whole = true, path, problem }, io) {
    const row = fieldRow({ type: 'number', key, label, hint, value: value ?? null, problem }, (_, typed) => {
        if (typed === null) { setProblem(row, ''); io.drop(path); return; }
        const fits = (!whole || Number.isInteger(typed)) && typed >= bounds.min && typed <= bounds.max;
        setProblem(row, fits ? '' : `${label} must be ${whole ? 'a whole number' : 'a number'} from ${bounds.min} to ${bounds.max}.`);
        if (fits && typed !== value) io.put(path, typed);
    });
    return row;
}

const group = (title, ...rows) => h('section', { class: 'sgrp' }, h('div', { class: 'gt' }, title), ...rows.filter(Boolean));

function youGroups(you, { io, problemOf }) {
    return [group('Your rank', textRow({ key: 'you.rank.label', label: 'Rank label', hint: `What Home and the Status card call your rank (1 to ${YOU_RANK_LABEL_MAX} characters). Blank: no rank`,
        value: isRecord(you.rank) ? you.rank.label : '', max: YOU_RANK_LABEL_MAX, path: ['you', 'rank', 'label'], problem: problemOf('you.rank.label') || problemOf('you.rank'), size: 'narrow' }, io))];
}

function paceGroups(pacing, { io, problemOf }) {
    return [group('Pace', numberRow({ key: 'pacing.tempo', label: 'Tempo', hint: `How fast the world moves: 2 = seasons last twice as long (${GAME_PACING_LIMITS.min} to ${GAME_PACING_LIMITS.max}). Blank: the reader's Tempo setting`,
        value: pacing.tempo, bounds: GAME_PACING_LIMITS, whole: false, path: ['pacing', 'tempo'], problem: problemOf('pacing.tempo') }, io))];
}
