// What the part reads of the story for its world news: the events worth asking for (with the one costly question, world.heardHere, asked only when the
// chronicle holds one that could count) and the words that prove a given event was told.

import { isPersona, personaName } from '../../time/tracker/initiative.js';
import { ask } from '../../time/tracker/scene.js';
import { newsPossible, newsToAsk } from './events.js';
import { dullWords, proofWords } from './news-words.js';
import { clockNow } from './skip.js';

const text = value => (typeof value === 'string' ? value : '');
const dullHere = (query, state) => dullWords({ calendar: ask(query, 'director.calendar', {}, null), place: text(ask(query, 'scene.place', {}, null)?.name) || text(state?.domains?.scene?.place?.name) });

// Who is here, the reader's own character aside: [{ name, names, home }]. Stored people by every name they go by; with no people store, the scene's names.
function peopleHere(query, state) {
    const rows = ask(query, 'people.list', {}, null);
    const npcs = state?.domains?.people?.npcs ?? {};
    const here = Array.isArray(rows) ? rows.filter(row => row.present && row.lifeState !== 'deceased').map(row => ({ name: row.name, names: [row.name, ...row.aliases], home: text(npcs[row.id]?.homeBase) }))
        : (ask(query, 'scene.present', {}, []) ?? []).map(name => ({ name: text(name), names: [text(name)], home: '' }));
    const me = personaName();
    return here.filter(person => person.name && !isPersona(person, me));
}

/** The world events worth asking for at `view`, best first (events.js newsToAsk). `marks`: the events told or given up. */
export function newsOffers(view, marks) {
    const { state } = view;
    const now = clockNow(state);
    if (!newsPossible(state?.domains?.chronicle?.events, marks, now)) return [];
    const query = (name, args) => view.query(name, args);
    const heard = ask(query, 'world.heardHere', {}, null);
    return heard?.length ? newsToAsk({ heard, marks, now, people: peopleHere(query, state), dull: dullHere(query, state) }) : [];
}

/** The words that prove the chronicle's event `id` was told in the scene of `state`; [] when it is not there. */
export function newsWords(query, state, id) {
    const event = state?.domains?.chronicle?.events?.[id];
    return event ? proofWords(event, dullHere(query, state)) : [];
}
