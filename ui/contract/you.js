// Defines the view-model shape of the You tab (selectYou): the reader's name, the skill meters, and the lasting note once one is set.

import { SHAPE_TYPES as T } from './shapes.js';

export const YOU_SHAPE = {
  skillsOn: T.BOOLEAN,
  name: T.STRING,
  always: { $optional: T.STRING },
  // Their own row of `scene.expecting`, while there is one.
  expecting: { $optional: { key: T.STRING, name: T.STRING, by: T.STRING, along: T.STRING, dueText: T.STRING } },
  // The skills the opening gives with the first message, until it is sent.
  start: { $optional: [{ name: T.STRING, note: T.STRING, desc: T.STRING }] },
  skills: [{
    id: T.STRING,
    name: T.STRING,
    rank: T.STRING,
    word: T.STRING,
    description: T.STRING,
    cost: { $enum: ['free', 'straining', 'very straining'] },
    progress: T.NUMBER,
    pct: T.NUMBER,
    label: T.STRING,
  }],
};
