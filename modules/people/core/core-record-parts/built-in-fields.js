// The built-in story fields of a person record: Level, Abilities and Keepsakes (pack format 4). Level is a whole number from 1 to 99 or absent;
// Abilities and Keepsakes are lists of { name, description }; an ability that is a skill also has `rank` (1..6), `progress` (1..99 toward the next
// rank) and `cost` (straining or very straining), each left out while Novice, 0 and free. The limits are cut, never refused: a person write that was over a limit still stores.
// Empty means absent (the record carries no key), so a person without these fields is stored exactly as before.
// "Only goes up" is the writers' rule (the narrator's line, the RPG), not the normalizer's: a reader's edit may lower a Level.
import { cleanText } from '../core-text.js';
import { RANK_NAMES, rankIndexOf } from '../../../skills/ranks.js';
import { costOf } from '../../../skills/strain.js';

export const BUILT_IN_LIMITS = Object.freeze({ levelMax: 99, abilities: 16, keepsakes: 12, name: 60, description: 200 });

const DASH = /\s+[—–-]\s+/;
// The reader's own rank on an editor line: "Name [Adept]".
const RANK_TAG = /\s*\[([A-Za-z]+)\]$/;

// The skill part of an entry, only what differs from Novice, 0 and free (so a plain ability is stored as before). A rank may be its word.
function skillExtras({ rank, progress, cost }) {
    const at = typeof rank === 'string' ? rankIndexOf(rank) : rank;
    const tag = costOf(cost);
    return {
        ...(Number.isSafeInteger(at) && at > 0 && at < RANK_NAMES.length ? { rank: at } : {}),
        ...(Number.isSafeInteger(progress) && progress > 0 && progress < 100 ? { progress } : {}),
        ...(tag && tag !== 'free' ? { cost: tag } : {}),
    };
}

/** The Level as a whole number from 1 to 99, or null (a number or a text of digits only). */
export function normalizeLevel(value) {
    const text = typeof value === 'number' ? String(value) : (typeof value === 'string' ? value.trim() : '');
    if (!/^\d{1,3}$/.test(text)) return null;
    const level = Number(text);
    return level >= 1 && level <= BUILT_IN_LIMITS.levelMax ? level : null;
}

/** A list of { name, description }: names cut to 60 and descriptions to 200 characters, names unique without regard to case (the first wins), at most `max`. A text entry reads as "Name — description"; its later dashes become "—", unless `asWritten` keeps the description as typed. */
export function normalizeStoryList(value, max, { asWritten = false } = {}) {
    const seen = new Set();
    const out = [];
    for (const entry of Array.isArray(value) ? value : []) {
        let name = '';
        let description = '';
        let extras = {};
        if (typeof entry === 'string') {
            const [head, ...rest] = entry.split(DASH);
            const dash = DASH.exec(entry);
            name = head;
            description = asWritten && dash ? entry.slice(dash.index + dash[0].length) : rest.join(' — ');
        } else if (entry && typeof entry === 'object') {
            name = entry.name;
            description = entry.description;
            extras = skillExtras(entry);
        }
        name = cleanText(name, BUILT_IN_LIMITS.name);
        const key = name.toLowerCase();
        if (!name || seen.has(key)) continue;
        seen.add(key);
        out.push({ name, description: cleanText(description, BUILT_IN_LIMITS.description), ...extras });
        if (out.length >= max) break;
    }
    return out;
}

/** The editor's lines ("Name [Rank] — description", one per line, the rank optional) as entries, cut by normalizeStoryList. A name `previous` had keeps its practice and strain cost; no [Rank] is Novice. */
export function parsePairLines(text, max, previous = []) {
    const had = new Map((Array.isArray(previous) ? previous : []).map(row => [String(row?.name ?? '').toLowerCase(), row]));
    const lines = String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    return normalizeStoryList(lines.map(line => {
        const [head, ...rest] = line.split(DASH);
        const tag = RANK_TAG.exec(head);
        const rank = tag ? rankIndexOf(tag[1]) : null;
        const name = rank === null ? head : head.slice(0, tag.index);
        const kept = had.get(cleanText(name, BUILT_IN_LIMITS.name).toLowerCase());
        return { name, description: rest.join(' — '), rank: rank ?? 0, progress: kept?.progress, cost: kept?.cost };
    }), max);
}
