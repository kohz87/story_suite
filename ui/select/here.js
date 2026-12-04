// Builds the Here view-model from the store: the people present with their thought, condition tags and travelling mark, and who joined the scene this reply.

import { selectPeople, isHere } from './people.js';
import { peopleParts } from './people-parts.js';
import { replyIndexes } from './reply-log.js';
import { justArrived } from './here-order.js';

const list = value => (Array.isArray(value) ? value : []);
const fold = value => String(value ?? '').trim().toLocaleLowerCase();
// The tag colours of a condition's kinds (modules/skills/condition-tags.js): wounds red, Strain amber, other states blue, gear damage grey.
const TONE_OF = Object.freeze({ wounds: 'red', strain: 'amber', other: 'blue', gear: 'grey' });

// A person's condition tags from NPC State's people.condition query, in its order, as { id, label, tone }; without an answer, the stored row's own.
function tagsOf(read, id, row) {
  const view = read('people.condition', { id });
  if (!Array.isArray(view?.tags)) return list(row.tags);
  return view.tags.filter(tag => String(tag?.text ?? '').trim()).map(tag => ({ id: `${tag.kind}:${tag.text}`, label: String(tag.text).trim(), tone: TONE_OF[tag.kind] ?? null }));
}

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
 * (nobody while there is no earlier reply), so a swipe, a rewind or a reload answers the same. `tags` come from the people.condition query (the stored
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
      tags: tagsOf(read, card.personId, row),
      ...(withYou ? { travelling: withYou.has(card.personId) } : {}),
    };
  });
  const previous = replyIndexes(chat).at(-2);
  const before = Number.isInteger(previous) ? idsAt(read, previous) : null;
  return { people, arrived: justArrived(people.map(person => person.personId), before) };
}
