// Defines the shape of the `story` view-model: the World pulse and this chat's trackers.

import { SHAPE_TYPES as T } from './shapes.js';

export const STORY_SHAPE = {
  plan: { shown: T.BOOLEAN, off: T.BOOLEAN },
  pulse: {
    mode: { $enum: ['off', 'quiet', 'lively'] },
    quiet: T.BOOLEAN,
    latest: {
      $nullable: {
        roll: { $nullable: T.NUMBER },
        kind: { $nullable: T.STRING },
        cause: { $nullable: T.STRING },
      },
    },
    recent: [
      {
        skipped: T.BOOLEAN,
        roll: { $nullable: T.STRING },
        kind: T.STRING,
        text: T.STRING,
        effect: { $nullable: T.STRING },
      },
    ],
  },
  trackers: [
    {
      id: T.STRING,
      name: T.STRING,
      showOnNow: T.BOOLEAN,
      removable: { $optional: T.BOOLEAN },
      fields: [
        {
          label: T.STRING,
          // For Edit: the block's field name, the stored value, how it is edited and its limits (absent = not editable by hand).
          key: { $optional: T.STRING },
          raw: { $optional: T.STRING },
          edit: { $optional: { $enum: ['number', 'text', 'choice'] } },
          min: { $optional: { $nullable: T.NUMBER } },
          max: { $optional: { $nullable: T.NUMBER } },
          options: { $optional: [T.STRING] },
          value: T.STRING,
          kind: { $enum: ['bar', 'number', 'text'] },
          pct: { $optional: { $nullable: T.NUMBER } },
          tone: { $optional: { $nullable: T.STRING } },
        },
      ],
    },
  ],
  trackersHidden: T.NUMBER,
  // The templates "Add from a template" lists; absent = no button.
  trackerTemplates: { $optional: [{ id: T.STRING, name: T.STRING, about: T.STRING }] },
};
