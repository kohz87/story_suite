// Defines the view-model shape for one person's dossier page, including the Death card.

import { SHAPE_TYPES as T } from './shapes.js';

const BAR = [-3, -2, -1, 0, 1, 2, 3];
const NULL_STR = { $nullable: T.STRING };

export const DOSSIER_SHAPE = {
  id: T.STRING,
  name: T.STRING,
  portrait: NULL_STR,
  idLine: T.STRING,
  life: { $enum: ['alive', 'deceased', 'presumed'] },
  genderUnknown: T.BOOLEAN,
  following: T.BOOLEAN,
  inParty: T.BOOLEAN,
  // For the dossier library: here now, "not seen lately", and when last seen (an ordering number, never shown; left out when unknown).
  here: { $optional: T.BOOLEAN },
  dormant: { $optional: T.BOOLEAN },
  seenTurn: { $optional: T.NUMBER },
  // The "Add to party" join card (the engine's rpg.partyAdd), or null when this person may not join (not RPG, You, dead, in the party, no room).
  partyAdd: {
    $optional: {
      $nullable: {
        title: T.STRING,
        rows: [{ text: T.STRING }],
        actions: [{ id: T.STRING, label: T.STRING, primary: { $optional: T.BOOLEAN }, command: { $optional: T.STRING }, open: { $optional: T.STRING }, payload: T.ANY }],
      },
    },
  },
  meters: { trust: T.NUMBER, affection: T.NUMBER, desire: T.NUMBER, tension: T.NUMBER },
  // at / of: the stage's place on the ladder ("Bonded 3/5"), left out when unknown.
  stage: { $nullable: { now: T.STRING, next: NULL_STR, needs: NULL_STR, at: { $optional: T.NUMBER }, of: { $optional: T.NUMBER } } },
  // The reader's own feelings beyond the four (each with its own range and, once reached, its stage word), and the stage word of each built-in feeling that has one; both left out when there are none.
  extraMeters: { $optional: [{ key: T.STRING, label: T.STRING, value: T.NUMBER, min: T.NUMBER, max: T.NUMBER, stage: { $optional: T.STRING } }] },
  axisStages: { $optional: { trust: { $optional: T.STRING }, affection: { $optional: T.STRING }, desire: { $optional: T.STRING }, tension: { $optional: T.STRING } } },
  // reply: the message index of the reply the change came in (the meters' recent rows' `n`), left out when unknown; note: why a held-back move moved less.
  changes: [{ date: T.STRING, meter: T.STRING, delta: T.NUMBER, why: T.STRING, heldBack: T.BOOLEAN, reply: { $optional: T.NUMBER }, note: { $optional: T.STRING } }],
  // NPC State's summary of who the reader is to them.
  toward: { $optional: NULL_STR },
  mood: NULL_STR,
  // Mood meters on NPC State's -3..+3 scale (whole numbers); absent when it has no mood numbers.
  moodBars: { $optional: { feeling: { $enum: BAR }, energy: { $enum: BAR }, control: { $enum: BAR } } },
  // NPC State's mood history (newest first): the reply (message index, null when unknown), the story date, each axis moved and the recorded reason ('' when none); left out when there is none.
  moodChanges: { $optional: [{ reply: { $nullable: T.NUMBER }, date: T.STRING, moves: [{ axis: { $enum: ['feeling', 'energy', 'control'] }, delta: T.NUMBER }], why: T.STRING }] },
  // The reply (message index) of their last recorded change or memory, for the top bar's "Reply #N"; left out when nothing recorded one.
  lastReply: { $optional: T.NUMBER },
  now: {
    $oneOf: [
      { where: NULL_STR, doing: NULL_STR, wearing: NULL_STR, thought: NULL_STR },
      { lastPlace: NULL_STR, lastSeen: NULL_STR, said: NULL_STR },
    ],
  },
  scene: { $nullable: { wants: T.STRING, hiding: NULL_STR } },
  // portrait: optional tie portrait URL; the selector leaves it out until there is a data source (owner question), so ties draw letters.
  ties: [{ personId: { $nullable: T.STRING }, name: T.STRING, line: T.STRING, portrait: { $optional: { $nullable: T.STRING } } }],
  // date: the memory's story date from NPC State's memory stamps ('' without one); reply: the stamp's message index, left out without one.
  // value: the meters the memory's reply moved ("Trust +2"), left out when none is recorded.
  past: [{ date: T.STRING, text: T.STRING, dayRef: NULL_STR, reply: { $optional: T.NUMBER }, value: { $optional: T.STRING } }],
  // What they can do: a rank word and the practice out of 100 when stored, else the one-line description; left out when there is none.
  abilities: { $optional: [{ name: T.STRING, rank: { $optional: T.STRING }, value: { $optional: T.NUMBER }, max: { $optional: T.NUMBER }, line: { $optional: T.STRING } }] },
  secrets: {
    opened: T.NUMBER,
    total: T.NUMBER,
    items: [{ open: T.BOOLEAN, title: NULL_STR, rule: NULL_STR, text: NULL_STR }],
  },
  profile: {
    gender: NULL_STR,
    species: NULL_STR,
    age: NULL_STR,
    home: NULL_STR,
    aliases: NULL_STR,
    looks: NULL_STR,
    personality: NULL_STR,
    speech: NULL_STR,
    background: NULL_STR,
    habits: [T.STRING],
    // Optional likes for the Profile summary ("Likes …"); the selector leaves it out until there is a data source (owner question).
    likes: { $optional: [T.STRING] },
    // born: NPC State's birth date as it displays it; custom: the reader's own card fields as [label, value]. Both left out when empty.
    born: { $optional: T.STRING },
    custom: { $optional: [[T.STRING, T.STRING]] },
  },
  death: {
    $nullable: {
      how: T.STRING,
      when: T.STRING,
      where: NULL_STR,
      certainty: { $enum: ['confirmed', 'presumed'] },
      referenceLine: T.STRING,
    },
  },
};
