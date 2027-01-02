// The `+ npc Name | role | look` stub (NSD6; with the `stubKnows` mark, `| knows: A, B, C` too: ./knows.js): a new person from one line. Code makes the person first, from the stub alone; a line that names someone already
// listed, the player or the character you play makes nobody. In lines mode a line about a person with no record (`~ npc`, `+ milestone`, the note kinds `~ lie|know|taste|tie`) is refused as well (it makes nobody),
// and so is one about a person who has died; a tie's `with:` must name someone with a record. A first name, surname or role finds the one person it fits (./names.js).
// Under the `youName` mark, the player's own name where a person goes is read as "you" (./you-name.js, ../../you-name-rule.js).
// All of it only while lines mode is on (the hook `linesMode`; off, the line goes the old way, byte for byte).
import { labelKey } from '../../dossier/cast-dossier-parts/shared-text.js';
import { NAME_MAX, NPC_DOMAIN, clean, isObject } from '../npc-meters-config.js';
import { makeNpcId } from '../../core/core-identity.js';
import { isNoteKind } from '../../notes/npc-notes-kinds.js';
import { stubRecord } from './derived.js';
import { takeKnows } from './knows.js';
import { fillDetails, missingDetails } from './stub-details.js';
import { personNamed } from './names.js';
import { ownersOf } from '../npc-meters-parts/owners.js';
import { namesakes, whichRefusal } from '../npc-meters-parts/namesakes.js';
import { lieToYou, youRefusal, youTie } from './you-name.js';
import { isYouName } from '../../you-name-rule.js';

const ROLE_MAX = 60;
export const STUB_LOOK_MAX = 100;   // the approved length; a look is stored exactly as written up to it, never shorter
const STUBS_PER_REPLY = 4;   // b6-soak-2: the same four a reply as the capture block's new people (CAPTURE_NEW_NPCS_PER_BLOCK); it also bounds the fill-ins the stubs own
const PEOPLE_ID = /^npc_[\p{L}\p{N}_-]{1,100}$/u;

const MEMORY_SLOT = /^memory\s*:\s*/i;

/** → { name, role, look, memory?, problems } from a `+ npc` line (read from the line as written: its parts are the role and the look, whatever they hold, and a
 *  `memory:` part after the role, which is the person's first memory and never part of the look: ./memory.js saves it). `marked` (the reply has the `stubKnows` mark):
 *  a `knows:` part is the person's abilities (`knows`, only when it names any) and no part of the role or look; without it, the part reads as it did. */
export function readStub(line, { marked = false } = {}) {
    // The first slot is the role even when empty (`+ npc Ilse || eyes: grey` has a look and no role); only empty slots after it are dropped.
    const slots = (line?.raw === undefined ? String(line?.text ?? '').split(';') : String(line.raw).split('|').slice(1)).map(part => part.trim());
    const taken = marked ? takeKnows(slots) : { slots, knows: [], over: false };
    const [role = '', ...parts] = taken.slots;
    const memory = clean(parts.find(part => MEMORY_SLOT.test(part))?.replace(MEMORY_SLOT, '') ?? '', 300);
    const rest = parts.filter(part => !MEMORY_SLOT.test(part));
    const looks = rest.filter(Boolean);
    const written = clean(looks.join('; '), 10000);
    const look = clean(written, STUB_LOOK_MAX);
    const problems = written.length > look.length ? [`${clean(line.name, 40)}: the look was cut to ${STUB_LOOK_MAX} characters.`] : [];
    if (taken.over) problems.push(`${clean(line.name, 40)}: knows: takes at most three abilities; the first three were kept.`);
    return { name: clean(line?.name, NAME_MAX), role: clean(role, ROLE_MAX), look, ...(memory ? { memory } : {}), ...(taken.knows.length ? { knows: taken.knows } : {}), problems };
}

const isToken = (name, key) => new RegExp(`^\\{\\{\\s*${key}\\s*\\}\\}$`, 'i').test(String(name ?? '').trim());

/** The person a line is about: the dossier it was settled on (`personId`: ./which.js), else the one its name is (knownPerson). */
function personOf(ctx, line) {
    const held = line.personId ? ctx.read('people')?.npcs?.[line.personId] : null;
    return held ? { key: line.personId, record: held } : knownPerson(ctx, line.name);
}

/** The person a name is, among the people (by name or alias, else the one a first name, surname or role fits: ./names.js) and the meter entries: { key, record? } or null. */
export function knownPerson(ctx, name) {
    const asked = labelKey(name);
    if (!asked) return null;
    const person = personNamed(ctx.read('people')?.npcs, name);
    if (person) return person;
    const bonds = ctx.read(NPC_DOMAIN)?.npcs;
    // An entry no stored dossier owns: one that is a dossier's (under an old name they no longer answer to) is not found by that name.
    const owners = ownersOf(ctx.read('people')?.npcs);
    for (const [key, record] of Object.entries(isObject(bonds) ? bonds : {})) if (labelKey(record?.name) === asked && !owners.ownerOf(bonds, key)) return { key };
    // Only the people and the meter entries as this reply sees them: Delta's own list is the head's, so a Re-read of an earlier reply would decide by later replies.
    return null;
}

// The line under the full name of the person it names (unchanged when it already writes that name, or when only a meter entry knows them): an alias or a
// first name would otherwise make the meter entry look for a person by a name the dossier list may not hold yet. `personId`: their dossier's id, so the
// meter entry stays theirs when the full name is a namesake's too.
const named = (line, found) => (typeof found.record?.name === 'string' && labelKey(found.record.name) !== labelKey(line.name) ? { ...line, name: found.record.name, personId: found.key } : line);
const labelsWrite = (record, name) => [record.name, ...(Array.isArray(record.aliases) ? record.aliases : [])].map(labelKey).includes(labelKey(name));

// A tie's `with:` names someone with a record (refused otherwise, as `~ npc` of an unknown name is), written as their full name. A pack person met or present
// here with no dossier yet gets it from the pack first (S2PA B1, `castFirst`: ./cast-first.js). Under the `youName` mark, a `with:` that is the player
// (../../you-name-rule.js) and no one else is marked `withYou`.
function tieWith(ctx, line, castFirst) {
    const label = Object.keys(isObject(line.labels) ? line.labels : {}).find(key => labelKey(key) === 'with');
    const other = label ? String(line.labels[label] ?? '').trim() : '';
    if (!other) return line;
    let found = knownPerson(ctx, other);
    if (!found?.record && typeof castFirst === 'function') {
        const made = castFirst(ctx, other, { entry: found?.key ?? null });
        if (made) found = { key: made.id, record: { name: made.name } };
    }
    if (!found && isYouName(ctx, other)) return { ...line, withYou: true };
    if (!found) ctx.fail('REFUSED', `~ tie ${clean(line.name, 40)}: ${clean(other, 40)} has no record yet; write + npc ${clean(other, 40)} | role | look first.`);
    const full = typeof found.record?.name === 'string' && !labelsWrite(found.record, other) ? found.record.name : other;
    return { ...line, labels: { ...line.labels, [label]: full } };
}

const manualOnly = ctx => { try { return ctx.settings?.()?.admissionMode === 'manual_only'; } catch { return false; } };

// The player or the character you play: nobody a line makes or fills in.
function isPlayerName(name, hooks) {
    let players = [];
    try { players = (hooks.playerNames?.() ?? []).map(labelKey).filter(Boolean); } catch { /* no names known */ }
    return isToken(name, 'user') || isToken(name, 'char') || players.includes(labelKey(name));
}

/** The sentence refusing a stub for this name, or ''. */
function refusalOf(ctx, name, hooks) {
    if (!name) return 'The + npc line names no one: + npc Name | role | look.';
    const asked = labelKey(name);
    if (isPlayerName(name, hooks)) return `${name} is the player or the character you play; + npc is only for someone new.`;
    // A shown form (Name "Nickname") is settled first: nobody is ever made under it.
    const form = /["“]/.test(name) ? namesakes(ctx.read('people')).asForm(name) : null;
    const known = form?.found.length ? { record: (form.one ?? { record: form.found[0] }).record } : knownPerson(ctx, name);
    const as = known?.record?.name && labelKey(known.record.name) !== asked ? ` as ${known.record.name}` : '';
    if (known) return `${name} is already listed${as}; + npc is only for someone new.`;
    return form?.group ? whichRefusal(form.group) : '';
}

/**
 * `handler` (the npc line handler) with the stub and the unknown-person rule in front, while lines mode is on. `deps`: { hooks, linesMode(ctx) → boolean, baseline() → meters, note(slice, rev, problems),
 * castFirst(ctx, name) → { id, name } of a pack person's dossier it made, or null }.
 * Runs inside the reply's transaction: a refusal makes no person and no meter entry.
 */
export function withStubs(handler, { hooks, linesMode, baseline, note, castFirst = null }) {
    return function stubbedLine(ctx, line = {}) {
        if (!linesMode(ctx)) return handler(ctx, line);
        const on = { ...line, linesOn: true };   // (the label readers of npc-lines-parts/facts.js run only on a marked line)
        const aboutPerson = line.kind === 'npc' || line.kind === 'milestone' || isNoteKind(line.kind);
        if (!aboutPerson) return handler(ctx, on);
        if (line.kind === 'npc' && line.op === '+') {
            const stub = readStub(line, { marked: ctx.carrier?.rules?.includes('stubKnows') === true });
            const refused = refusalOf(ctx, stub.name, hooks);
            // (rule mark `stubFills`) someone listed with no role or no look yet takes them from this line: ./stub-details.js.
            const listed = refused && ctx.carrier?.rules?.includes('stubFills') && !isPlayerName(stub.name, hooks) ? knownPerson(ctx, stub.name) : null;
            const details = missingDetails(listed?.record, stub);
            if (details) return fillDetails(ctx, { id: listed.key, record: listed.record, details, run: more => handler(ctx, { ...on, ...more }) });
            // (rule mark `packMeet`) a pack person the reader removed leaves only a meter entry: the line brings their dossier back from the pack, onto that entry.
            const back = ctx.carrier?.rules?.includes('packMeet') === true;
            const bare = refused && back && typeof castFirst === 'function' && !isPlayerName(stub.name, hooks) && !manualOnly(ctx) ? knownPerson(ctx, stub.name) : null;
            const again = bare && !bare.record ? castFirst(ctx, stub.name, { entry: bare.key, named: true, back }) : null;
            if (again) return handler(ctx, { ...on, labels: {}, name: again.name, stubKey: again.id });
            if (refused) ctx.fail('REFUSED', refused);
            // F41: "Who gets a dossier: Manual only" (admissionMode manual_only): every dossier needs the reader's + Add, so the story's line makes nobody.
            if (manualOnly(ctx)) ctx.fail('REFUSED', `Who gets a dossier is Manual only; ${stub.name} gets a dossier only when you add them.`);
            // S2PA B2: a pack person met or present here (the story brings them in) is not someone new: their dossier is made from the pack (./cast-first.js),
            // with the pack's role, look, abilities, keepsakes and portrait, and the line's own role and look are not used.
            // LF4-1: also a pack person off-scene whom the line names exactly (their full name or an alias), so no plain double of them is made.
            // (rule mark `packMeet`) Also one whose dossier the reader removed: the story brings them back, as the pack has them.
            const pack = typeof castFirst === 'function' ? castFirst(ctx, stub.name, { named: true, back }) : null;
            if (pack) return handler(ctx, { ...on, labels: {}, name: pack.name, stubKey: pack.id });
            // This reply's stubs are the people stamped with its index (the identity the fill-in finds them by).
            const stamp = Number.isInteger(ctx.carrier?.index) ? ctx.carrier.index + 1 : 1;
            const made = Object.values(ctx.read('people')?.npcs ?? {}).filter(record => record?.createdAt === stamp && !record.castFrom).length;   // (a pack person's dossier, ./cast-first.js, is not a new person)
            if (made >= STUBS_PER_REPLY) ctx.fail('REFUSED', `Only four new people a reply; ${stub.name} waits for a later reply that names them again.`);
            // One id for the dossier and its meter entry: free among the people and the meter entries both.
            const taken = [...Object.keys(ctx.read('people')?.npcs ?? {}), ...Object.keys(ctx.read(NPC_DOMAIN)?.npcs ?? {})];
            const id = makeNpcId(stub.name, taken);
            if (!PEOPLE_ID.test(id)) ctx.fail('INVALID', `${stub.name} cannot be given an id.`);
            ctx.call('people.stub', { id, record: stubRecord(stub, id, baseline(), stamp) });
            // (a namesake's new entry is theirs by id: the shared name could be the other one's)
            const shares = ownersOf(ctx.read('people')?.npcs).named(stub.name).length > 1;
            const out = handler(ctx, { ...on, labels: {}, name: stub.name, stubKey: id, ...(shares ? { personId: id } : {}) });
            if (stub.problems.length) note(ctx.draft(NPC_DOMAIN), ctx.rev, stub.problems);
            return stub.problems.length ? { ...out, data: { ...out.data, problems: [...(out.data?.problems ?? []), ...stub.problems] } } : out;
        }
        let found = personOf(ctx, line);
        // F50 with SFF4 #1: a first name, surname or role that found one listed person but also fits a pack person who has no dossier yet fits two: nobody.
        if (found?.record && !labelsWrite(found.record, line.name) && typeof castFirst?.fits === 'function' && castFirst.fits(ctx, line.name)) found = null;
        if (!found?.record) {
            // SFF4 #1: a pack person met or present in this reply's scene has their dossier made from the pack here (./cast-first.js), also when only their
            // meter entry is there yet (the step after the meeting made it); anyone else is refused, and a meter entry alone goes on as before.
            const made = typeof castFirst === 'function' ? castFirst(ctx, line.name, { entry: found?.key ?? null }) : null;
            if (made) { found = { key: made.id, record: { name: made.name } }; on.stubKey = made.id; }
            else if (!found && isYouName(ctx, line.name)) ctx.fail('REFUSED', youRefusal(line));
            else if (!found) ctx.fail('REFUSED', `${clean(line.name, 40)} has no record yet; write + npc ${clean(line.name, 40)} | role | look first.`);
        }
        // F44: a death is final (a `~ npc` line of theirs moves no feeling, ./guard.js keeps the frozen fields; any other line is refused); F50: the line goes on
        // under the person's full name (the meter entry and the dossier are found by it; also an alias of someone made in this very reply); F34: a tie names a known person.
        const dead = found.record?.lifeState === 'deceased';
        if (dead && line.kind !== 'npc') ctx.fail('REFUSED', `${clean(found.record.name, 40)} has died; lines about them change nothing now.`);
        if (line.kind !== 'tie') return handler(ctx, { ...lieToYou(ctx, named(on, found)), ...(dead ? { dead: true } : {}) });
        const tied = tieWith(ctx, named(on, found), castFirst);
        return tied.withYou ? youTie(ctx, tied, found.key, handler) : handler(ctx, tied);
    };
}
