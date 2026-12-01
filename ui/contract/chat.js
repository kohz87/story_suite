// Defines the view-model shape for the chat surfaces: one view per reply (the newest with its closed card), its action line, the modules' cards and the ✦ sheet.

import { SHAPE_TYPES as T } from './shapes.js';
import { LOOT_OFFER_SHAPE } from './loot.js';

// One reply's change line (as the ✦ sheet listed them): its glyph, words, detail, whether it was applied, and `held` for a feeling move held back (the detail is why).
const LINE = { glyph: T.STRING, line: T.STRING, detail: { $nullable: T.STRING }, applied: T.BOOLEAN, assist: T.BOOLEAN, held: { $optional: T.BOOLEAN }, from: { $optional: T.STRING } };

export const CHAT_SHAPE = {
  // One view per story reply drawn (ui/select/reply-log.js), each from the state at that reply.
  replies: [
    {
      index: T.NUMBER,
      // The Rolls section's rows (ui/select/rolls.js).
      rolls: [{ who: T.STRING, what: T.STRING, difficulty: { $nullable: T.STRING }, die: { $nullable: T.NUMBER }, parts: [{ label: T.STRING, amount: T.NUMBER }], total: T.NUMBER, band: { $enum: ['great', 'success', 'cost', 'failure'] }, tone: { $enum: ['good', 'warn', 'bad'] }, word: T.STRING, line: T.STRING, against: { $nullable: T.STRING }, sum: T.STRING, note: { $nullable: T.STRING } }],
      changes: [LINE],
      chatter: [{ name: T.STRING, text: T.STRING }],
      here: [{ personId: T.STRING, name: T.STRING, portrait: { $nullable: T.STRING }, meters: { trust: T.NUMBER, affection: T.NUMBER, desire: T.NUMBER, tension: T.NUMBER } }],
      choices: [T.STRING],
      // The closed card (ui/select/newest-top.js): only the newest story reply has it.
      closed: {
        $optional: {
          date: T.STRING,
          time: T.STRING,
          place: T.STRING,
          weather: { $nullable: T.STRING },
          faces: [{ personId: T.STRING, name: T.STRING, portrait: { $nullable: T.STRING } }],
          you: { name: T.STRING, portrait: { $nullable: T.STRING }, rank: { $nullable: T.STRING } },
          purse: { $nullable: T.STRING },
          tags: [{ tone: { $enum: ['amber', 'red', 'blue', 'grey'] }, text: T.STRING }],
        },
      },
    },
  ],
  // The newest reply (its index) and its action line (ui/select/reply-actions.js); null while the chat has no reply.
  head: {
    $nullable: {
      index: T.NUMBER,
      actions: {
        fight: T.BOOLEAN,
        loot: [LOOT_OFFER_SHAPE],
        points: { $nullable: { n: T.NUMBER, who: [T.STRING] } },
        overdue: { $nullable: { n: T.NUMBER, names: [T.STRING] } },
        joins: [T.STRING],
        offers: T.NUMBER,
        unrecorded: T.BOOLEAN,
      },
    },
  },
  // The modules' cards under the head reply (ui/select/reply-card.js); absent when none answers.
  replyCards: {
    $optional: {
      index: T.NUMBER,
      list: [
        {
          key: T.STRING,
          card: {
            tone: T.STRING,
            title: T.STRING,
            text: T.STRING,
            rows: [{ text: T.STRING, tag: T.STRING }],
            actions: [{ id: T.STRING, label: T.STRING, primary: T.BOOLEAN, command: T.STRING, open: T.STRING, payload: T.ANY }],
          },
        },
      ],
    },
  },
  // The ✦ sheet's reply (null when it has nothing stored): its actions read `repaired`; its lines are the Changes section's.
  replyMenu: {
    $nullable: {
      at: T.STRING,
      lines: [LINE],
      repaired: T.BOOLEAN,
      counts: { changes: T.NUMBER, heldBack: T.NUMBER, notApplied: T.NUMBER },
      stateThen: { place: T.STRING, weather: { $nullable: T.STRING } },
    },
  },
};
