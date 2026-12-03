// The player's own name in a story line (static rule mark `youName`, owner 3 Dec), one rule for NPC State's lines and for Wounds and Strain
// (skills/condition-route.js). The player's name is the one Edit stored (state), else the one pinned on the reply the first time a live capture
// asks (`ctx.carrier.you`); the live persona name is never read, so a Re-read after a rename reads the reply as it was. A name is the player's only
// when no one else could be meant by it: no person (their name or alias), no pack cast person (met or not) and no one a new-person line of this
// same reply makes (`ctx.carrier.lines`, whatever their order) holds every word of it. A reply without the mark never reads a name as the player.
import { labelKey } from './dossier/cast-dossier-parts/shared-text.js';
import { bareTokens } from './core/core-merge-names-parts/shared-name-tokens.js';
import { NPC_DOMAIN } from './meters/npc-meters-config.js';

const YOU_NAME_RULE = 'youName';
// The lines that make someone new: a person, a companion.
const NEW_PERSON = new Set(['npc', 'companion']);

const ask = (ctx, name, args = {}) => { try { return ctx.query(name, args) ?? null; } catch { return null; } };
const list = value => (Array.isArray(value) ? value : []);
const labelsOf = record => [record?.name, ...list(record?.aliases)].filter(item => typeof item === 'string' && item.trim());

/** The player's name a marked line is read by: the name Edit stored, else the one pinned on the reply ('' when neither). */
export function playerNameOf(ctx) {
    return String(ask(ctx, 'skills.reader')?.name || ctx?.carrier?.you || '').trim();
}

// Every name and alias someone other than the player goes by, as this reply sees them (`own`: the player's name, never counted as a new person's).
function otherNames(ctx, own) {
    const read = domain => { try { return ctx.read(domain); } catch { return null; } };
    const people = Object.values(read('people')?.npcs ?? {}).flatMap(labelsOf);
    const meters = Object.values(read(NPC_DOMAIN)?.npcs ?? {}).flatMap(labelsOf);
    const pack = list(ask(ctx, 'packs.content', { kind: 'cast' })).flatMap(labelsOf);
    const met = list(ask(ctx, 'director.cast')).flatMap(person => [...labelsOf(person), ...labelsOf(person?.entry)]);
    const made = list(ctx?.carrier?.lines).filter(line => line?.op === '+' && NEW_PERSON.has(line?.kind) && labelKey(line?.name) !== labelKey(own)).map(line => line.name);
    return [...people, ...meters, ...pack, ...met, ...made];
}

/** True when the line's reply has the mark and `name` is the player: "you", or their whole name or first name that no one else could be meant by. */
export function isYouName(ctx, name) {
    if (ctx?.carrier?.rules?.includes(YOU_NAME_RULE) !== true) return false;
    const asked = labelKey(name);
    if (!asked) return false;
    if (asked === 'you') return true;
    const own = playerNameOf(ctx);
    const first = own.split(/\s+/)[0];
    if (!own || (asked !== labelKey(own) && (first === own || asked !== labelKey(first)))) return false;
    const words = bareTokens(name);
    if (!words.length) return false;
    return !otherNames(ctx, own).some(label => { const theirs = new Set(bareTokens(label)); return words.every(word => theirs.has(word)); });
}
