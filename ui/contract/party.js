// Defines the view-model shape for the Party tab (members, sheets, gear slots, skills).

import { SHAPE_TYPES as T } from './shapes.js';

const SLOT_KEYS = ['head', 'armor', 'cloak', 'feet', 'mount', 'weapon', 'offhand', 'accessory1', 'accessory2', 'bag'];
const RARITIES = ['common', 'uncommon', 'rare', 'epic'];
const RANKS = ['Novice', 'Apprentice', 'Adept', 'Expert', 'Master', 'Grandmaster', 'Legend'];

const STATS = {
  STR: T.NUMBER, DEX: T.NUMBER, AGI: T.NUMBER, VIT: T.NUMBER, INT: T.NUMBER, WIS: T.NUMBER, CHA: T.NUMBER,
};

const SLOT = {
  key: { $enum: SLOT_KEYS },
  item: {
    $nullable: {
      stack: T.STRING,
      name: T.STRING,
      rarity: { $enum: RARITIES },
      soak: T.NUMBER,
      torn: T.BOOLEAN,
      // What the worn piece adds to stats, as gear.view writes it ("+2 STR", '' for none): a weapon or offhand piece's slot sheet says "Gives" it.
      bonus: { $optional: T.STRING },
      // The Mount slot's mount (kind, km a day, what it carries) and the Bag slot's bag (the load it adds); a mount's stack is its Bag Transport asset id.
      kind: { $optional: T.STRING },
      pace: { $optional: T.NUMBER },
      carry: { $optional: T.NUMBER },
    },
  },
};

const SKILL = {
  glyph: T.STRING,
  name: T.STRING,
  kind: { $enum: ['attack', 'area', 'magic', 'heal', 'stance'] },
  stat: T.STRING,
  resource: { $enum: ['stamina', 'mana'] },
  cost: T.NUMBER,
  rank: { $enum: RANKS },
  mastery: T.NUMBER,
  // The practice (0..600) and the next rank ({ name, at, from, minLevel, levelOk }, null at the top): the sheet's progress to the next mastery.
  practice: { $optional: T.NUMBER },
  next: { $optional: { $nullable: { name: T.STRING, at: T.NUMBER, from: T.NUMBER, minLevel: T.NUMBER, levelOk: T.BOOLEAN } } },
  // Optional ready-made sheet line; the selector leaves it out until there is a data source (owner question), so the line is built from kind, stat and cost.
  line: { $optional: { $nullable: T.STRING } },
  // A stance skill's stance (Defence, Speed or Focus): the kind line reads "Speed stance".
  stance: { $optional: T.STRING },
  // A plug-in sheet's own skill type, which its skill form shows and sends back.
  type: { $optional: T.STRING },
};

const MEMBER = {
  id: T.STRING,
  name: T.STRING,
  portrait: { $nullable: T.STRING },
  line: T.STRING,
  level: T.NUMBER,
  xpPct: T.NUMBER,
  xpLabel: { $optional: { $nullable: T.STRING } },
  points: T.NUMBER,
  away: { $nullable: { where: T.STRING, lastSeen: T.STRING, short: { $optional: T.STRING } } },
  soakPct: { $nullable: T.NUMBER },
  bars: [{ kind: { $enum: ['hp', 'mp', 'sp'] }, value: T.NUMBER, max: T.NUMBER }],
  effects: [{ id: T.STRING, label: T.STRING, note: T.STRING, tone: { $enum: ['buff', 'debuff'] } }],
  stats: STATS,
  // The stats worn gear adds ({ STR: 1 }, only those above 0); the stat tiles mark them.
  bonus: { $optional: T.ANY },
  // A plug-in sheet's own command names ({ spend?, skillEdit? }), sent instead of the RPG's.
  commands: { $optional: T.ANY },
  // A plug-in sheet's skill form (the Party tab then adds, edits and removes skills itself with `commands.skillEdit`); null: this member's skills cannot be edited.
  skillForm: { $optional: { $nullable: { slots: T.NUMBER, types: [T.STRING], nameMax: T.NUMBER, aboutMax: T.NUMBER, costMax: T.NUMBER } } },
  slots: [SLOT],
  skills: [SKILL],
  // The name shown instead of `name` for a companion a story line renamed (commands keep `name`).
  shownName: { $optional: T.STRING },
  // A companion's keepsakes from their NPC State profile: a read-only list, never gear.
  keepsakes: { $optional: [{ name: T.STRING, note: T.STRING }] },
  // A companion's own load against their own limit, while they hold things or a bag of their own.
  carrying: { $optional: { load: T.NUMBER, capacity: T.NUMBER } },
};

// What the Mount and Bag pickers list: every mount (riders from its `where`; one rider per counted mount) and every bag-like item (whose it is, whether it is their bag).
const CARRIERS = {
  mounts: [{ name: T.STRING, kind: T.STRING, pace: T.NUMBER, count: T.NUMBER, carry: T.NUMBER, riders: [T.STRING], withParty: T.BOOLEAN, where: T.STRING }],
  packs: [{ stack: T.STRING, name: T.STRING, carry: T.NUMBER, owner: T.STRING, by: T.STRING, bag: T.BOOLEAN, bound: T.STRING }],
};

export const PARTY_SHAPE = {
  pcId: T.STRING,
  max: T.NUMBER,
  canInvite: T.BOOLEAN,
  members: [MEMBER],
  carriers: { $optional: CARRIERS },
  // The screen a plug-in sheet opens for Create character (else Story Block's New character window).
  newCharacterScreen: { $optional: T.STRING },
};
