// What the pulse's beats of the people you know read, once for a reply: the lives slice, NPC State's dossiers and count, the people as people.list gives them,
// the story day, and the lives draw's own order (a hash of the story's seed, the day and the person: the same reply read again gives the same).

import { isTerminalNpcDeath } from '../../people/core/terminal-lifecycle.js';
import { canTalk } from '../can-talk.js';
import { isPersona } from '../../time/tracker/initiative.js';
import { cutPoints } from '../../time/tracker/scene.js';
import { lineKey } from '../../world/changes.js';
import { sha256 } from '../../world/hash.js';
import { beatStands, markBeat } from './beats-marks.js';
import { readLives } from './domain.js';

const DAY = 1440;
const NAME_CHARS = 40;

/**
 * `{ ctx, query, payload, clock }` (the pulse's tools) → null while the switch is off (or for a reply written before the beats: no `beats: 1`), before the first draw or without a clock; else
 * `{ lives, npcs, bonds, day, turn, people, byId, alive(id), shown(id), talks(id), name(id), tellerOf(id), tiedTo(id), inOrder(list, idOf), told(key), word(kind, key, line), persona, query }`
 * (`turn`: NPC State's count of replies before the one being written, as the marks count them; `talks`: they can talk yet, ../can-talk.js, asked only for a reply whose
 * payload carries `talk: 1`, so one from before is re-read as it was; a teller is always one).
 */
export function beatView({ ctx, query, payload, clock }) {
    if (payload?.lives !== 1 || payload?.beats !== 1 || !query || !Number.isSafeInteger(clock)) return null;
    const read = name => { try { return ctx.read(name) ?? {}; } catch { return {}; } };
    const lives = readLives(read('lives'));
    if (!lives.now) return null;
    const { npcs = {}, turn = 0, bonds } = read('people');
    const day = Math.floor(clock / DAY);
    const people = (query('people.list', {}) ?? []).filter(row => npcs[row?.id]);
    const byId = new Map(people.map(row => [row.id, row]));
    const persona = typeof payload.persona === 'string' ? payload.persona : '';
    const alive = id => byId.get(id)?.lifeState !== 'deceased' && !isTerminalNpcDeath(npcs[id]);
    // Someone the beats may be about: alive, not left out by the reader, not the reader's own character.
    const shown = id => byId.has(id) && alive(id) && npcs[id].leaveOut !== true && !isPersona({ key: lineKey(byId.get(id).name), name: byId.get(id).name, names: [byId.get(id).name, ...(byId.get(id).aliases ?? [])] }, persona);
    const talks = id => payload.talk !== 1 || canTalk(npcs[id]);
    let ties = null;
    const tiedTo = id => new Set((ties ??= query('people.ties', {}) ?? []).flatMap(({ aId, bId }) => (aId === id ? [bId] : bId === id ? [aId] : [])));
    const name = id => cutPoints(byId.get(id)?.name ?? '', NAME_CHARS);
    const tellerOf = id => { const others = tiedTo(id); return people.find(row => row.present && row.id !== id && others.has(row.id) && shown(row.id) && talks(row.id))?.id ?? null; };
    const hash = id => sha256(`${lives.now.seed}|${day}|${id}`);
    const inOrder = (list, idOf) => list.map(item => [hash(idOf(item)), item]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(([key, item]) => ({ ...item, hash: key }));
    const word = (kind, key, line) => ({ kind, line, mark: () => markBeat(ctx, key, turn + 1, beatStands({ npcs, lives, day })) });
    return { lives, npcs, bonds: bonds?.npcs ?? {}, day, turn, people, byId, alive, shown, talks, name, tellerOf, tiedTo, inOrder, told: key => Object.hasOwn(lives.beats, key), word, persona, query };
}
