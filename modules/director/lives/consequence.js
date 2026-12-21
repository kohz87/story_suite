// Something {{user}} did comes back (a beat of the world pulse): a change NPC State recorded two to thirty story days ago shows in one thing said or done, by
// the person it touched or by someone here tied to them. What it reads, all of it NPC State's own (no store of its own):
// * a memory whose line moved that person's trust or affection by 2 or more (the memory's stamp keeps the move and its reply; ages.js reads the reply as a day);
// * something that person saw {{user}} do (a `~ know` of theirs, seen, about the reader's own character, not a secret; it keeps its story day).
// NPC State keeps no debt, promise, theft or killer: those come back only as the memories and sightings their lines left. Told once for each
// deed: the mark is keyed by its words alone, so the same deed held by two people (a memory of one, a sighting of another) comes back once.

import { normalizeName } from '../../people/core/core-text.js';
import { readKnows } from '../../people/notes/npc-notes-knows.js';
import { lineKey } from '../../world/changes.js';
import { agoByReply } from './ages.js';
import { beatKey } from './beats-marks.js';
import { consequenceLine } from './beats-lines.js';

const MIN_DAYS = 2;
const MAX_DAYS = 30;
const MOVE = 2;
const MOVED = new Set(['trust', 'affection']);

// One person's memories that moved them: [{ key, words, days, warmth, size }].
function moved(view, id) {
    const record = view.npcs[id];
    const stamps = record.memoryStamps && typeof record.memoryStamps === 'object' ? record.memoryStamps : {};
    const memories = Array.isArray(record.memories) ? record.memories : [];
    return Object.entries(stamps).flatMap(([norm, stamp]) => {
        const moves = (Array.isArray(stamp?.v) ? stamp.v : []).filter(move => MOVED.has(move?.meter) && Number.isInteger(move.amount) && Math.abs(move.amount) >= MOVE);
        if (!moves.length || !Number.isSafeInteger(stamp.m)) return [];
        const ago = agoByReply(stamp.m, view.lives.now.marks, view.day);
        if (!ago.exact || ago.days < MIN_DAYS || ago.days > MAX_DAYS) return [];
        const words = memories.find(text => typeof text === 'string' && normalizeName(text) === norm);
        if (!words) return [];
        const warmth = moves.reduce((sum, move) => sum + move.amount, 0);
        return [{ key: beatKey('c', norm), words, days: ago.days, warmth, size: Math.max(...moves.map(move => Math.abs(move.amount))) }];
    });
}

// What one person saw the reader's own character do: [{ key, words, days, warmth: 0, size: 0 }].
function seen(view, id) {
    const knows = view.bonds[id]?.knows;
    if (!knows || !view.persona) return [];
    const reader = lineKey(view.persona);
    return readKnows(knows).filter(item => item.how === 'saw' && item.secret !== true && lineKey(item.about) === reader && Number.isSafeInteger(item.day))
        .map(item => ({ key: beatKey('c', normalizeName(item.fact)), words: item.fact, days: view.day - item.day, warmth: 0, size: 0 }))
        .filter(one => one.days >= MIN_DAYS && one.days <= MAX_DAYS);
}

/** The beat for this reply, `{ kind, line, mark() }` or null: the newest such change whose person, or someone tied to them, is here. `view`: beatView(). */
export function comesBack(view, kind, max) {
    if (!view) return null;
    const here = view.people.filter(row => view.shown(row.id)).flatMap(row => {
        const teller = row.present ? null : view.tellerOf(row.id);
        if (!row.present && !teller) return [];
        return [...moved(view, row.id), ...seen(view, row.id)].filter(one => !view.told(one.key)).map(one => ({ ...one, id: row.id, teller }));
    });
    const first = here.sort((a, b) => a.days - b.days || b.size - a.size || (a.key < b.key ? -1 : 1))[0];
    if (!first) return null;
    return view.word(kind, first.key, consequenceLine({ name: view.name(first.id), teller: first.teller ? view.name(first.teller) : '', words: first.words, days: first.days, warmth: first.warmth }, max));
}
