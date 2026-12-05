// Defines the view-model shape for the Here tab (the people present, and who just arrived).

import { SHAPE_TYPES as T } from './shapes.js';

export const HERE_SHAPE = {
  people: [
    {
      personId: T.STRING,
      name: T.STRING,
      portrait: { $nullable: T.STRING },
      followed: T.BOOLEAN,
      inParty: T.BOOLEAN,
      travelling: { $optional: T.BOOLEAN },
      thought: { $nullable: T.STRING },
      // what they are doing (their stored status); left out or null without one.
      doing: { $optional: { $nullable: T.STRING } },
      tags: [{ id: { $optional: T.STRING }, label: T.STRING, tone: { $nullable: { $enum: ['red', 'amber', 'blue', 'green', 'grey'] } } }],
    },
  ],
  arrived: [T.STRING],
};
