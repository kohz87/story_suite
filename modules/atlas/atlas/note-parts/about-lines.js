// What the narrator is told places are (owner, 13 Dec: the notes stood on the map only, so in a town without lore of its own the narrator made
// everything up): the line of the scene's place, and those of the places the reader's message and the last reply name. A place's line is the
// one the map shows (world.js `note`: the narrator's or the reader's own, else the pack's).

import { anchorOf } from '../anchor.js';
import { cleanAbout } from '../domain.js';
import { parentOf } from '../parent.js';
import { namedIn } from './places-line.js';

const HERE_CHARS = 360;
const NAMED_CHARS = 420;
const NOTE_CHARS = 160;
const MAX_NAMED = 3;
const STEPS = 4;
/** The two lines' room in tokens (characters / 4). */
export const ABOUT_TAIL_BUDGET = Math.ceil((HERE_CHARS + NAMED_CHARS) / 4);

// A place's line as it is told: one line, without its last full stop, cut at a whole word.
function told(place, max) {
    const whole = cleanAbout(place?.note);
    const text = cleanAbout(whole, max);
    return text.length < whole.length ? `${text}…` : text.replace(/\.$/, '');
}

/** The place whose line tells of the scene's: itself, else the nearest one it lies in that has one ("Pale Market Inn in Auvoth" is told as Auvoth), or null. */
export function notedPlace(world, atlas, pack, here) {
    const raw = String(here ?? '').trim();
    if (!raw) return null;
    let at = world.find(raw) ?? world.find(raw.replace(/^the\s+/i, ''));
    for (let step = 0; step < STEPS && at; step += 1) {
        if (cleanAbout(at.note)) return at;
        at = at.parent ? world.find(at.parent) : parentOf(at.name, world)?.parent ?? null;
    }
    const anchor = anchorOf(world, atlas, pack, raw);
    const town = anchor && ['town', 'parent'].includes(anchor.via) ? world.find(anchor.name) : null;
    return town && cleanAbout(town.note) ? town : null;
}

/** "Here: Ninebarge Crossing — Ferry town on the Ledger road." or ''. `place`: notedPlace's. */
export function hereLine(place) {
    const head = place ? `Here: ${place.name} — ` : '';
    const text = place ? told(place, HERE_CHARS - head.length - 1) : '';
    return text ? `${head}${text}${text.endsWith('…') ? '' : '.'}` : '';
}

/** "Mentioned: Coinwater — Mint town on the Ledger · Auvoth — Guild city." or '': at most three places `said` names, a town's part by its own name too; never `here` or a hidden place. */
export function mentionedLine(world, said, here) {
    const others = world.places.filter(place => !place.hidden && place.id !== here?.id && cleanAbout(place.note));
    let text = '';
    for (const place of namedIn(said, others, { parts: true }).slice(0, MAX_NAMED)) {
        const item = `${place.name} — ${told(place, NOTE_CHARS)}`;
        const next = text ? `${text} · ${item}` : `Mentioned: ${item}`;
        if (next.length + 1 > NAMED_CHARS) break;
        text = next;
    }
    return text && (text.endsWith('…') ? text : `${text}.`);
}
