// Defines the view-model shape for the World tab (places, routes, trip, news, factions).

import { SHAPE_TYPES as T } from './shapes.js';

const NULL_STR = { $nullable: T.STRING };

export const WORLD_SHAPE = {
  places: [
    {
      id: T.STRING,
      name: T.STRING,
      kind: T.STRING,
      region: NULL_STR,
      x: T.NUMBER,
      y: T.NUMBER,
      visited: T.BOOLEAN,
      here: T.BOOLEAN,
      danger: { $enum: ['safe', 'risky', 'dangerous'] },
      people: { $optional: [T.STRING] },
      quests: { $optional: [T.STRING] },
      // What the pack says the place is, and its features ("river", "toll").
      note: { $optional: NULL_STR },
      tags: { $optional: [T.STRING] },
      // What its market has plenty of, and what is short there.
      cheap: { $optional: [T.STRING] },
      dear: { $optional: [T.STRING] },
    },
  ],
  // Places the story made up (no map position): listed, not drawn.
  unmapped: { $optional: [{ id: T.STRING, name: T.STRING, kind: T.STRING, region: NULL_STR, visited: T.BOOLEAN, here: T.BOOLEAN, note: { $optional: NULL_STR }, tags: { $optional: [T.STRING] }, cheap: { $optional: [T.STRING] }, dear: { $optional: [T.STRING] } }] },
  terrain: { $optional: { sea: NULL_STR, rivers: [T.STRING], labels: [{ text: T.STRING, x: T.NUMBER, y: T.NUMBER, italic: { $optional: T.BOOLEAN } }] } },
  routes: [{ kind: { $enum: ['road', 'track'] }, a: T.STRING, b: T.STRING }],
  trip: {
    $nullable: {
      state: { $enum: ['planned', 'road', 'arrived'] },
      placeIds: [T.STRING],
      legs: [{ from: T.STRING, to: T.STRING, km: { $nullable: T.NUMBER }, minutes: T.NUMBER, note: NULL_STR, risk: { $optional: NULL_STR } }],
      leave: NULL_STR,
      arrive: NULL_STR,
      mode: { $optional: NULL_STR },
      pace: { $optional: NULL_STR },
      leaveNote: { $optional: NULL_STR },
      arriveOn: { $optional: NULL_STR },
    },
  },
  // The Route box (a calculation, per travel type) and the nearest places with their time on foot.
  route: {
    $optional: {
      $nullable: {
        fromId: T.STRING, toId: T.STRING, from: T.STRING, to: T.STRING, path: [T.STRING],
        modes: Object.fromEntries(['On foot', 'Horse', 'Cart', 'Boat'].map(type => [type, { time: T.STRING, via: T.STRING }])),
      },
    },
  },
  nearby: { $optional: [{ id: T.STRING, name: T.STRING, time: { $optional: T.STRING } }] },
  news: [
    {
      id: T.STRING,
      title: T.STRING,
      state: { $enum: ['looming', 'ongoing', 'rumour', 'resolved'] },
      summary: T.STRING,
      // The calendar date of its last update (the Calendar's day record places ended news by it).
      updatedText: { $optional: T.STRING },
      place: { $optional: T.STRING },
      placeId: NULL_STR,
      factionId: { $optional: NULL_STR },
      heard: [{ where: T.STRING, when: T.STRING, from: NULL_STR }],
    },
  ],
  factions: [
    {
      id: T.STRING,
      name: T.STRING,
      stance: { $enum: ['friendly', 'warm', 'neutral', 'unfriendly', 'hostile'] },
      // The words as stored (what Edit shows); empty when none.
      areaText: { $optional: { $nullable: T.STRING } },
      stanceText: { $optional: { $nullable: T.STRING } },
      summary: T.STRING,
      areaPlaceIds: [T.STRING],
      members: [{ personId: NULL_STR, name: T.STRING }],
    },
  ],
};
