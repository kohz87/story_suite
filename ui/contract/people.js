// Defines the view-model shape for the People page (here, elsewhere, deceased, ties for the map).

import { SHAPE_TYPES as T } from './shapes.js';

const METERS = { trust: T.NUMBER, affection: T.NUMBER, desire: T.NUMBER, tension: T.NUMBER };

const PERSON_CARD = {
  personId: T.STRING,
  name: T.STRING,
  portrait: { $nullable: T.STRING },
  role: { $optional: { $nullable: T.STRING } },
  followed: T.BOOLEAN,
  inParty: T.BOOLEAN,
  mood: { $nullable: T.STRING },
  meters: METERS,
  where: { $nullable: T.STRING },
  lastSeenTurn: { $optional: { $nullable: T.NUMBER } },
};

const ELSEWHERE_CARD = {
  ...PERSON_CARD,
  lastPlace: { $nullable: T.STRING },
  lastSeen: { $nullable: T.STRING },
  said: { $nullable: T.STRING },
  // Someone away (followed or not): what they are doing and when they are due back (Story Director's away record, director.away.view); absent for the rest.
  doing: { $optional: { $nullable: T.STRING } },
  back: { $optional: { $nullable: T.STRING } },
  away: { $optional: T.BOOLEAN },
};

const DECEASED_CARD = {
  ...PERSON_CARD,
  death: { how: T.STRING, when: T.STRING, where: { $nullable: T.STRING }, presumed: T.BOOLEAN },
};

export const PEOPLE_SHAPE = {
  filter: { $enum: ['all', 'party', 'followed', 'deceased', 'dormant'] },
  counts: {
    all: T.NUMBER,
    party: T.NUMBER,
    followed: T.NUMBER,
    deceased: T.NUMBER,
    notSeenLately: T.NUMBER,
  },
  here: [PERSON_CARD],
  elsewhere: [ELSEWHERE_CARD],
  notSeenLately: T.NUMBER,
  // The dormant people themselves (36.12), optional: the fixtures send only the count.
  dormant: { $optional: [ELSEWHERE_CARD] },
  deceased: [DECEASED_CARD],
  ties: {
    $optional: [{ a: T.STRING, b: T.STRING, kind: { $enum: ['friend', 'kin', 'rival', 'owes'] } }],
  },
  // NPC State's death check: people it flagged but could not mark (ui/select/death-asks.js), asked about at the top of the page.
  deathAsks: { $optional: [{ personId: T.STRING, name: T.STRING, index: T.NUMBER }] },
};
