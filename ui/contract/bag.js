// Defines the shape of the item rows the Bag's item sheet reads (selectBag: items, givees, whether the RPG is on).

import { SHAPE_TYPES as T } from './shapes.js';

const ITEM = {
  stack: T.STRING,
  name: T.STRING,
  kind: { $enum: ['gear', 'use', 'supply', 'goods', 'material', 'quest'] },
  glyph: T.STRING,
  // A supply only: the kind the Edit can put it back to.
  wasKind: { $optional: T.STRING },
  rarity: { $enum: ['common', 'uncommon', 'rare', 'epic'] },
  qty: T.NUMBER,
  wornBy: { $nullable: T.STRING },
  isNew: T.BOOLEAN,
  wear: { $nullable: { $enum: ['good', 'torn'] } },
  weight: T.NUMBER,
  worth: T.STRING,
  soak: T.NUMBER,
  desc: T.STRING,
  from: T.STRING,
  // The reader's note, a hand-made piece's flag and its base slot: only what the Edit form needs.
  note: { $optional: T.STRING },
  hand: { $optional: T.BOOLEAN },
  slot: { $optional: { $nullable: T.STRING } },
  // The reader may change a gear piece's slot (the story's and a pack's too; not a cast member's): the Edit form's Slot.
  slotEdit: { $optional: T.BOOLEAN },
  // The story's goods or equipment (not a cast member's): the Edit form's Kind may turn one into the other.
  kindEdit: { $optional: T.BOOLEAN },
  // The most soak the piece's slot lets it give (body and off-hand 2, head 1, the rest 0): the Edit form's Soak field.
  soakMax: { $optional: T.NUMBER },
  // The grouped piece count (inventory.counts) the Edit form's Count starts from; null when the query gave none.
  // The item's own rarity word (the tile class folds legendary into epic); the Edit form's Rarity starts from it.
  realRarity: { $optional: { $nullable: T.STRING } },
  count: { $optional: { $nullable: T.NUMBER } },
  // A cast member's piece.
  bound: { $optional: T.BOOLEAN },
  // Same-named unworn non-gear stacks share a pile key: the grid shows them as one tile that opens a list of the piles.
  pile: { $optional: T.STRING },
  // It can be carried as a bag (Carry as bag…), and it is someone's bag now.
  bagLike: { $optional: T.BOOLEAN },
  isBag: { $optional: T.BOOLEAN },
  // Whoever holds it left the party (their name): Take back.
  gone: { $optional: T.STRING },
  // A carried stack of yours: the container it is in ('' for none) and those the Edit form's Container offers.
  inside: { $optional: T.STRING },
  boxes: { $optional: [{ stack: T.STRING, name: T.STRING }] },
};

export const BAG_SHAPE = {
  rpg: T.BOOLEAN,
  // The gear view answers, and whether the starting kit is open (the + Add form's Rarity).
  gear: { $optional: { on: T.BOOLEAN, kit: T.BOOLEAN } },
  items: [ITEM],
  // The people present that Give to… offers (an item becomes their keepsake).
  givees: { $optional: [{ id: T.STRING, name: T.STRING, portrait: { $nullable: T.STRING } }] },
};
