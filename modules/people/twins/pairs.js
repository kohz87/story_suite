// Which of the held people the records name as twins of each other. Only what a person's own record says is read (relationship entries, role,
// background): never the social graph. An entry "twin sibling" is no evidence either way: it is the copy made for the other side of a tie, which
// can come from "wife of her twin brother" and outlive that entry. A pair either side's own entry
// speaks of otherwise is no pair, and a person with two partners is left alone.
import { labelKey } from '../dossier/cast-dossier-parts/shared-text.js';
import { tieParts } from '../core/core-keyrel-parts/entries.js';
import { socialRelationFamily, kinshipParts } from '../social/social-relations.js';
import { ownTwinClauses, twinRelation, twinSentences } from './wording.js';

const OTHER_KIN = new Set(['parent', 'child', 'partner', 'parent-in-law', 'child-in-law', 'sibling-in-law', 'aunt-uncle', 'niece-nephew', 'cousin', 'grandparent', 'grandchild']);
// The words NPC State's own reconcile copies onto the other person of any tie with "twin" in it, also from "wife of her twin brother".
const COPIED = /^(?:(?:her|his|their|my) )?twin sibling\s*(?:$|[/;,(.])/iu;
const labelsOf = record => [record.name, ...(Array.isArray(record.aliases) ? record.aliases : [])].filter(label => typeof label === 'string' && label.trim()).map(label => label.trim());

// A name or alias, else a first name: of exactly one person, or nobody (-1).
function finder(records) {
    const full = records.map(record => labelsOf(record).map(labelKey).filter(Boolean));
    const first = records.map(record => [labelKey(String(record.name ?? '').trim().split(/\s+/u)[0])]);
    const only = (table, key) => {
        const hits = table.flatMap((keys, at) => (keys.includes(key) ? [at] : []));
        return hits.length === 1 ? hits[0] : (hits.length ? -2 : -1);
    };
    return name => {
        const key = labelKey(name);
        if (!key) return -1;
        const exact = only(full, key);
        return exact === -1 ? Math.max(-1, only(first, key)) : Math.max(-1, exact);
    };
}

const entriesOf = record => (Array.isArray(record.keyRelationships) ? record.keyRelationships : []).map(tieParts);

/** → `[[a, b]]`: the indexes in `records` (the people held, in stored order; a < b) of each pair named as twins. */
export function namedTwins(records = []) {
    if (!records.some(record => /twin/iu.test(JSON.stringify([record?.role, record?.background, record?.keyRelationships])))) return [];
    const find = finder(records);
    const labels = [...new Set(records.flatMap(record => [...labelsOf(record), String(record.name ?? '').trim().split(/\s+/u)[0]]))].filter(Boolean);
    const said = new Map();
    const vetoed = new Set();
    const keyOf = (a, b) => (a < b ? `${a}:${b}` : `${b}:${a}`);
    const say = (a, b) => { if (a >= 0 && b >= 0 && a !== b) said.set(keyOf(a, b), a < b ? [a, b] : [b, a]); };
    records.forEach((record, at) => {
        for (const { text, name, rest } of entriesOf(record)) {
            if (!rest) { for (const other of ownTwinClauses(text, labels)) say(at, find(other)); continue; }
            const other = find(name);
            if (other < 0 || COPIED.test(rest)) continue;
            if (twinRelation(rest, labels)) say(at, other);
            else if (/twin/iu.test(rest) || OTHER_KIN.has(socialRelationFamily(kinshipParts(rest)[0]))) vetoed.add(keyOf(at, other));
        }
        for (const other of ownTwinClauses(record.role, labels)) say(at, find(other));
        for (const text of [record.role, record.background]) for (const [one, two] of twinSentences(text, labels)) say(find(one), find(two));
    });
    const open = [...said].filter(([key]) => !vetoed.has(key)).map(([, pair]) => pair);
    const partners = new Map();
    for (const at of open.flat()) partners.set(at, (partners.get(at) ?? 0) + 1);
    return open.filter(([a, b]) => partners.get(a) === 1 && partners.get(b) === 1);
}
