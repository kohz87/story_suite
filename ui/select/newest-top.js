// Reads the closed card on the newest reply from the state at that reply: date and time, place, weather, the faces of the people here, the reader's
// own portrait, name and rank tag (shown only once earned: a pack module's card chip, "E-rank adventurer", else the rank the story stated), the purse
// and the condition tags (amber, red, blue or grey). Plain text only.

import { selectCard } from './card.js';
import { money } from './money.js';

const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => (typeof value === 'string' ? value.trim() : '');
const list = value => (Array.isArray(value) ? value : []);
const TONES = Object.freeze(['amber', 'red', 'blue', 'grey']);

// The condition tags: `scene.you.tags` ([{ tone, text }], as the statuses lanes write them) when given, else the condition text cut at each ";" and
// "," into blue tags (grey is kept for gear damage).
function tagsOf(you, condition) {
  const given = list(you?.tags).filter(isRec)
    .map(tag => ({ tone: TONES.includes(tag.tone) ? tag.tone : 'grey', text: text(tag.text) }))
    .filter(tag => tag.text);
  if (given.length) return given;
  return condition.split(/[;,]/u).map(text).filter(Boolean).map(words => ({ tone: 'blue', text: words }));
}

// The first card chip a pinned module gives (`dataModules.chips`: [{ module, text }]), '' when none.
const chipOf = chips => text(list(chips).find(chip => isRec(chip) && text(chip.text))?.text);

/**
 * `answers`: the state at the reply (as selectReplyLog reads it). `opts`: { here: [{ personId, name, portrait }] (the people here at that reply),
 * persona: the reader's name, portrait: the reader's portrait or null, rank: the reader's rank word; without one, a module's card chip, then the rank the story stated (`scene.you.rank`, answered only while the pack gives ranks) }.
 * → { date, time, place, weather, faces, you: { name, portrait, rank }, purse, tags }; the purse is the coin in words ("3 gold") or null.
 */
export function newestTopOf(answers = {}, opts = {}) {
  const card = selectCard(answers, { persona: opts.persona ?? '', portrait: opts.portrait ?? null });
  const wallet = isRec(answers['inventory.wallet']) ? answers['inventory.wallet'] : null;
  const coin = Number.isFinite(wallet?.coin) ? wallet.coin : null;
  const condition = text(answers['scene.you']?.condition);
  return {
    date: card.scene.date,
    time: card.scene.time,
    place: card.scene.place,
    weather: card.scene.weather,
    faces: list(opts.here).filter(isRec).map(person => ({ personId: text(person.personId), name: text(person.name), portrait: text(person.portrait) || null })),
    you: { name: card.you.name, portrait: card.you.portrait, rank: text(opts.rank) || chipOf(answers['dataModules.chips']) || text(answers['scene.you']?.rank) || null },
    purse: coin === null ? null : money(coin, answers['inventory.currency'], { short: true }) || null,
    tags: tagsOf(answers['scene.you'], condition),
  };
}
