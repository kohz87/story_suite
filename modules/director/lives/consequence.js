// Something {{user}} did comes back (a beat of the world pulse): a change NPC State recorded two to thirty story days ago shows in one thing said or done, by
// the person it touched or by someone here tied to them. What it reads, all of it NPC State's own (no store of its own):
// * a memory whose line moved that person's trust or affection by 2 or more (the memory's stamp keeps the move and its reply; ages.js reads the reply as a day),
//   whose words have {{user}} as the one who acted ("Corin pulled him from the river"; never "He told Corin he cannot see": that is their own deed), and
//   carry nobody's confidence: no other person of the cast named in them (but the one who holds it) and no told, confided, confessed, admitted or secret;
// * something that person saw {{user}} do (a `~ know` of theirs, seen, about the reader's own character, not a secret; it keeps its story day), its fact
//   with no one else as the one who acted (said of its `about` unless it opens with another person's name, a word of it or an alias).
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
const OPENING = 40;   // (a short opening phrase before the one who acted: "At the ford, Corin waded in")
const TITLES = new Set(['sir', 'lady', 'lord', 'dame', 'old', 'young', 'the', 'master', 'mistress', 'captain', 'brother', 'sister', 'father', 'mother']);
const LETTER = /[\p{L}\p{N}]/u;
const CONFIDED = /\b(?:told|tell(?:s|ing)?|confid(?:e|es|ed|ing)|confess(?:es|ed|ing)?|admit(?:s|ted|ting)?|secrets?|secretly)\b/iu;

// A name and each word of it of three letters or more that is no title ("Old Brannock": "old brannock", "brannock"), lowercased.
function nameWords(name) {
    const whole = String(name ?? '').trim().toLowerCase().replace(/\s+/gu, ' ');
    return whole ? [whole, ...whole.split(' ').filter(word => word.length >= 3 && !TITLES.has(word) && word !== whole)] : [];
}

// The ways the words may name the reader's character as the one who acted: {{user}}, you, your, and the persona's name or a word of it.
const readerNames = persona => [...new Set(['{{user}}', 'you', 'your', ...nameWords(persona)])];

// Whether `words` open with one of `names` (lowercase) as a whole word, after at most a short opening phrase ending in a comma; "Corin's lie" counts.
function opensWith(words, names) {
    const text = String(words ?? '').trim().toLowerCase();
    const comma = text.indexOf(',');
    const starts = [text, ...(comma > 0 && comma <= OPENING ? [text.slice(comma + 1).trim()] : [])];
    return starts.some(start => names.some(name => name && start.startsWith(name) && !LETTER.test(start.charAt(name.length))));
}

// Whether `text` has one of `names` (as stored, case kept) as a whole word anywhere.
function mentions(text, names) {
    return names.some(name => {
        for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + 1)) if (!LETTER.test(text.charAt(at - 1)) && !LETTER.test(text.charAt(at + name.length))) return true;
        return false;
    });
}

// `id => names`: the cast's names and words of them (aliases too, case kept) but the reader's character's and those of the person `id` (who holds the memory).
function othersOf(view) {
    const reader = lineKey(view.persona);
    const mine = new Set(nameWords(view.persona));
    const cast = view.people.filter(row => lineKey(row.name) !== reader).map(row => ({ id: row.id, names: [row.name, ...(Array.isArray(row.aliases) ? row.aliases : [])]
        .flatMap(name => { const whole = String(name ?? '').trim().replace(/\s+/gu, ' '); return whole ? [whole, ...whole.split(' ').filter(word => word.length >= 3 && !TITLES.has(word.toLowerCase()) && word !== whole)] : []; }) }));
    return id => {
        const own = new Set([...mine, ...(cast.find(row => row.id === id)?.names ?? []).map(name => name.toLowerCase())]);
        return cast.filter(row => row.id !== id).flatMap(row => row.names).filter(name => !own.has(name.toLowerCase()));
    };
}

/** Whether `words` open with the reader's character (`persona`, {{user}} or you) as the one who acted. */
export const byReader = (words, persona) => opensWith(words, readerNames(persona));

// One person's memories that moved them: [{ key, words, days, warmth, size }]. `others`: othersOf(view).
function moved(view, id, others) {
    const record = view.npcs[id];
    const stamps = record.memoryStamps && typeof record.memoryStamps === 'object' ? record.memoryStamps : {};
    const memories = Array.isArray(record.memories) ? record.memories : [];
    let names = null;
    return Object.entries(stamps).flatMap(([norm, stamp]) => {
        const moves = (Array.isArray(stamp?.v) ? stamp.v : []).filter(move => MOVED.has(move?.meter) && Number.isInteger(move.amount) && Math.abs(move.amount) >= MOVE);
        if (!moves.length || !Number.isSafeInteger(stamp.m)) return [];
        const ago = agoByReply(stamp.m, view.lives.now.marks, view.day);
        if (!ago.exact || ago.days < MIN_DAYS || ago.days > MAX_DAYS) return [];
        const words = memories.find(text => typeof text === 'string' && normalizeName(text) === norm);
        if (!words || !byReader(words, view.persona) || CONFIDED.test(words) || mentions(words, names ??= others(id))) return [];
        const warmth = moves.reduce((sum, move) => sum + move.amount, 0);
        return [{ key: beatKey('c', norm), words, days: ago.days, warmth, size: Math.max(...moves.map(move => Math.abs(move.amount))) }];
    });
}

// What one person saw the reader's own character do: [{ key, words, days, warmth: 0, size: 0 }].
function seen(view, id) {
    const knows = view.bonds[id]?.knows;
    if (!knows || !view.persona) return [];
    const reader = lineKey(view.persona);
    // (a fact is said of its `about`, the reader's character, unless it opens with another person's name, or a word or alias of it)
    const others = view.people.filter(row => lineKey(row.name) !== reader).flatMap(row => [row.name, ...(Array.isArray(row.aliases) ? row.aliases : [])].flatMap(nameWords));
    const theirs = fact => byReader(fact, view.persona) || !opensWith(fact, others);
    return readKnows(knows).filter(item => item.how === 'saw' && item.secret !== true && lineKey(item.about) === reader && Number.isSafeInteger(item.day) && theirs(item.fact))
        .map(item => ({ key: beatKey('c', normalizeName(item.fact)), words: item.fact, days: view.day - item.day, warmth: 0, size: 0 }))
        .filter(one => one.days >= MIN_DAYS && one.days <= MAX_DAYS);
}

/** The beat for this reply, `{ kind, line, mark() }` or null: the newest such change whose person, or someone tied to them, is here. `view`: beatView(). */
export function comesBack(view, kind, max) {
    if (!view) return null;
    const others = othersOf(view);
    const here = view.people.filter(row => view.shown(row.id)).flatMap(row => {
        const teller = row.present ? null : view.tellerOf(row.id);
        if (!row.present && !teller) return [];
        return [...moved(view, row.id, others), ...seen(view, row.id)].filter(one => !view.told(one.key)).map(one => ({ ...one, id: row.id, teller }));
    });
    const first = here.sort((a, b) => a.days - b.days || b.size - a.size || (a.key < b.key ? -1 : 1))[0];
    if (!first) return null;
    return view.word(kind, first.key, consequenceLine({ name: view.name(first.id), teller: first.teller ? view.name(first.teller) : '', words: first.words, days: first.days, warmth: first.warmth }, max));
}
