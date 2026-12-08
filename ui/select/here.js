// Builds the Here view-model from the store: the people present with their thought, what they are doing, condition tags and travelling mark, and who joined the scene this reply.

import { selectPeople, isHere } from './people.js';
import { peopleParts } from './people-parts.js';
import { replyIndexes } from './reply-log.js';
import { justArrived } from './here-order.js';
import { tagsOfView } from './here-tags.js';

const list = value => (Array.isArray(value) ? value : []);
const fold = value => String(value ?? '').trim().toLocaleLowerCase();
// A person's condition tags from NPC State's people.condition query; without an answer, the stored row's own.
const tagsOf = (read, id, row) => tagsOfView(read('people.condition', { id })) ?? list(row.tags);

// The ids of the people who were here at reply `index`, read from the state at that reply.
function idsAt(read, index) {
  const present = read('scene.present', { asOf: index });
  const place = read('scene.place', { asOf: index })?.name ?? null;
  return list(read('people.list', { asOf: index })).filter(row => row && isHere(row, place, Array.isArray(present) ? present : null)).map(row => row.id);
}

// The newest reply's Inner chatter line of a person, by their name or another of their names; the last one wins.
function thoughtOf(card, chatter) {
  const labels = new Set([card.name, ...list(card.aliases)].map(fold).filter(Boolean));
  return list(chatter).filter(line => labels.has(fold(line?.name)) && String(line?.text ?? '').trim()).at(-1)?.text.trim() ?? null;
}

/**
 * { people, arrived } for the Here tab. `chat` is the chat's messages: `arrived` lists who is here now and was not at the story reply before the newest
 * (nobody while there is no earlier reply), so a swipe, a rewind or a reload answers the same. `doing` is the row's status (null without one). `tags` come from the people.condition query (the stored
 * row's own without it);
 * `travelling` from the people.travelling query (without it the tab counts party people as travelling).
 */
export function selectHere(read, chat = []) {
  const parts = peopleParts(read);
  const rows = new Map(list(parts.list).map(row => [row?.id, row]));
  const chatter = read('chatter.head', {});
  // NPC State's "travelling with you" answer; a build without the query leaves the mark unset (party people then count).
  const travelling = read('people.travelling', {});
  const withYou = Array.isArray(travelling) ? new Set(travelling.map(row => row?.id)) : null;
  const people = selectPeople(parts).here.map(card => {
    const row = rows.get(card.personId) ?? {};
    return {
      ...card,
      thought: thoughtOf(card, chatter),
      doing: String(row.status ?? '').trim() || null,   // (the stored status, as the dossier's Right now "Doing")
      tags: tagsOf(read, card.personId, row),
      ...(withYou ? { travelling: withYou.has(card.personId) } : {}),
    };
  });
  const previous = replyIndexes(chat).at(-2);
  const before = Number.isInteger(previous) ? idsAt(read, previous) : null;
  return { people, arrived: justArrived(people.map(person => person.personId), before) };
}
