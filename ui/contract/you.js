// Defines the view-model shape of the You tab (selectYou): the reader's name, the condition (its sentence and tags) and the skill meters.

import { SHAPE_TYPES as T } from './shapes.js';

export const YOU_SHAPE = {
  skillsOn: T.BOOLEAN,
  name: T.STRING,
  condition: {
    sentence: T.STRING,
    tags: [{ kind: { $enum: ['wounds', 'strain', 'other', 'gear'] }, text: T.STRING, tone: { $enum: ['red', 'amber', 'blue', 'grey'] } }],
  },
  skills: [{
    id: T.STRING,
    name: T.STRING,
    rank: T.STRING,
    word: T.STRING,
    description: T.STRING,
    cost: { $enum: ['free', 'straining', 'very straining'] },
    strain: { $nullable: T.STRING },
    progress: T.NUMBER,
    pct: T.NUMBER,
    label: T.STRING,
  }],
};
