// `director.arc.edit { arc, from, plan }` (cause ui): the running arc's plan text as the reader edited it. `from` is the text the window opened with
// (director.arc.text), so only what the reader changed is written: a line changed, added, renamed or deleted, and the arc's own name and words.

import { lineKey } from '../../world/changes.js';
import { currentArc } from '../domain.js';
import { readPlan } from '../plan.js';
import { DATE_PARTS } from '../plan/shared.js';
import { fail, has, planOptions } from './shared-helpers.js';
import { applyLines, lineOf } from './shared-apply.js';

const NOTHING_LEFT = /has no beats, agendas/;
const byKey = items => new Map(items.map(item => [lineKey(item.key), item]));

// A text read as written: dates are not resolved, so a line the reader left alone reads the same on both sides.
const asWritten = text => readPlan(String(text ?? ''), { fights: true });

// The thread a line of `from` stands for, while it is still open.
function openThread(director, arcId, key) {
    const id = has(director.keys, key) ? director.keys[key] : null;
    const thread = id && has(director.threads, id) ? director.threads[id] : null;
    return thread?.status === 'active' && thread.track?.arc === arcId ? thread : null;
}

// A line deleted: its thread goes with it. One the story had before the arc took it up is let go of instead, and stays the story's.
// (director.arc.update claims each thread it takes up)
function remove(ctx, director, arcId, thread) {
    if (ctx.claimed(`arc:${arcId}:${lineKey(thread.key)}`)) {
        const { arc: _arc, ...track } = thread.track;
        thread.track = track;
        return;
    }
    for (const [name, id] of Object.entries(director.keys)) if (id === thread.id) delete director.keys[name];
    for (const [name, step] of Object.entries(director.steps ?? {})) if (step?.thread === thread.id) delete director.steps[name];
    delete director.threads[thread.id];
}

// Another name for the same line: the thread stays itself, and a beat that comes after it names it as it is called now.
function rename(ctx, director, arcId, thread, key) {
    const was = lineKey(thread.key);
    if (has(director.keys, lineKey(key)) && director.keys[lineKey(key)] !== thread.id) fail(ctx, 'CONFLICT', `"${key}" is already the name of another thread.`);
    if (director.keys[was] === thread.id) delete director.keys[was];
    director.keys[lineKey(key)] = thread.id;
    if (ctx.claimed(`arc:${arcId}:${was}`)) ctx.claim(`arc:${arcId}:${lineKey(key)}`);
    thread.key = key;
    for (const other of Object.values(director.threads)) if (other.track?.arc === arcId && other.fields?.after && lineKey(other.fields.after) === was) other.fields.after = key;
}

/** Writes the reader's edit of the running arc. A line that cannot be read, or a date that cannot be, refuses the whole edit with its reason. */
export function editArc(ctx, payload = {}) {
    const slice = ctx.draft('arc');
    const current = currentArc(slice);
    if (!current?.active || current.id !== payload?.arc) fail(ctx, 'REFUSED', 'That arc is not the current one.');
    const director = ctx.draft('director');
    const before = asWritten(payload.from);
    const plan = asWritten(payload.plan);
    const wrong = plan.findings.filter(entry => !(NOTHING_LEFT.test(entry.text) && plan.arc));
    if (wrong.length) fail(ctx, 'INVALID', wrong.map(entry => entry.text).join(' '));
    const dated = byKey(readPlan(String(payload.plan ?? ''), planOptions(ctx, director)).items);
    const options = planOptions(ctx, director);
    // A date as the story's calendar writes it; one it cannot read, or one already past, is said.
    const valueOf = (item, name) => {
        if (!DATE_PARTS.has(name) || !options.calendar || options.now === null) return item.parts[name];
        return dated.get(lineKey(item.key))?.parts[name] ?? fail(ctx, 'INVALID', `"${item.key}": "${item.parts[name]}" is not a date still to come on this story's calendar.`);
    };
    const old = byKey(before.items);
    const now = byKey(plan.items);
    const gone = before.items.filter(item => !now.has(lineKey(item.key)));
    const fresh = plan.items.filter(item => !old.has(lineKey(item.key)));
    const counts = { changed: 0, added: 0, removed: 0 };

    const change = (item, was, thread) => {
        const names = [...new Set([...Object.keys(was.parts), ...Object.keys(item.parts)])].filter(name => was.parts[name] !== item.parts[name]);
        if (item.desc === was.desc && !names.length) return false;
        const parts = Object.fromEntries(names.filter(name => item.parts[name]).map(name => [name, valueOf(item, name)]));
        applyLines(ctx, director, current.id, [lineOf({ ...item, desc: item.desc === was.desc ? '' : item.desc, parts }, current.id, 0, '~')]);
        const written = director.threads[thread.id];
        if (item.desc !== was.desc) written.summary = item.desc;
        written.fields = { ...written.fields, ...parts };
        for (const name of names) if (!item.parts[name]) delete written.fields[name];
        return true;
    };

    for (const item of plan.items) {
        const was = old.get(lineKey(item.key));
        if (!was) continue;
        const same = item.kind === was.kind && item.desc === was.desc && JSON.stringify(item.parts) === JSON.stringify(was.parts);
        if (same) continue;
        if (item.kind !== was.kind) fail(ctx, 'INVALID', `"${item.key}" is ${was.kind === 'agenda' ? 'an' : 'a'} ${was.kind}; to make it ${item.kind === 'agenda' ? 'an' : 'a'} ${item.kind}, give it another name.`);
        const thread = openThread(director, current.id, lineKey(item.key));
        if (!thread) fail(ctx, 'REFUSED', `"${item.key}" has already played out: close this window and open Edit again.`);
        if (change(item, was, thread)) counts.changed += 1;
    }
    for (const was of gone) {
        const thread = openThread(director, current.id, lineKey(was.key));
        if (!thread) continue;
        const at = was.desc ? fresh.findIndex(item => item.kind === was.kind && item.desc === was.desc) : -1;
        if (at < 0) {
            remove(ctx, director, current.id, thread);
            counts.removed += 1;
            continue;
        }
        const [item] = fresh.splice(at, 1);
        rename(ctx, director, current.id, thread, item.key);
        change(item, was, thread);
        counts.changed += 1;
    }
    for (const item of fresh) {
        const taken = director.threads[director.keys[lineKey(item.key)]];
        if (taken?.status === 'active') fail(ctx, 'CONFLICT', `"${item.key}" is already the name of ${taken.kind === 'agenda' ? 'an' : 'a'} ${taken.kind} the story follows: give that line another name.`);
        const parts = Object.fromEntries(Object.keys(item.parts).map(name => [name, valueOf(item, name)]));
        const [result] = applyLines(ctx, director, current.id, [lineOf({ ...item, parts }, current.id, 0, '+')]);
        if (!result?.data?.thread) fail(ctx, 'REFUSED', `"${item.key}" could not be added: the story already follows as many threads as it can. Delete a line first.`);
        counts.added += 1;
    }
    const record = slice.arcs[current.id];
    if (plan.arc.key !== before.arc?.key || plan.arc.desc !== before.arc?.desc) {
        Object.assign(record, { key: plan.arc.key, desc: plan.arc.desc });
        counts.changed += 1;
    }
    const said = Object.entries(counts).filter(([, n]) => n).map(([word, n]) => `${n} ${word}`).join(', ');
    return { summary: `The arc's plan edited (${said || 'nothing changed'}).`, narrate: false, data: { arc: current.id, ...counts, edit: true } };
}
