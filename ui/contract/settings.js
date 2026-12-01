// Defines the view-model shape for the Settings overlay (schema rows, module sets, connections).

import { SHAPE_TYPES as T } from './shapes.js';

const SCALAR = { $oneOf: [T.STRING, T.NUMBER, T.BOOLEAN, T.NULL] };
const MODULE_SET = { $objectOf: { on: T.BOOLEAN, subs: { $objectOf: T.BOOLEAN } } };

export const SETTINGS_ROW_TYPES = ['sw', 'seg', 'num', 'multi', 'sel', 'txt', 'area', 'chips', 'btn', 'info', 'lines', 'prompt']; // area: several lines of text; prompt: the editor for a long text, empty meaning the row's `builtin` text

const ROW = {
  key: T.STRING,
  group: T.STRING,
  type: { $enum: SETTINGS_ROW_TYPES },
  label: T.STRING,
  hint: { $nullable: T.STRING },
  value: { $oneOf: [SCALAR, [SCALAR], { $objectOf: SCALAR }] },
  default: { $oneOf: [SCALAR, [SCALAR], { $objectOf: SCALAR }] },
  options: { $nullable: [T.STRING] },
  unit: { $nullable: T.STRING },
  tags: [T.STRING],
  wide: T.BOOLEAN,
  builtin: { $optional: T.STRING },
  max: { $optional: T.NUMBER },
  list: { $optional: { items: [{ $objectOf: SCALAR }], unused: [T.NUMBER], note: { $nullable: T.STRING }, meters: { $optional: [T.STRING] } } },
};

// The Packs page: one row per installed pack, the pair's lines (format 4) and this chat's data-module trackers.
// (a world pack with lore carries its lorebook row: ui/select/packs-lorebook.js)
const LOREBOOK_ROW = { id: T.STRING, name: T.STRING, state: { $enum: ['create', 'update', 'current'] }, button: T.STRING, desc: T.STRING, upToDate: T.BOOLEAN, attach: T.BOOLEAN, linked: T.BOOLEAN, move: T.BOOLEAN, use: { on: T.BOOLEAN, disabled: T.BOOLEAN, note: T.STRING } };
// (and a world pack the character card row: ui/settings/packs-card.js)
const PACK_ROW = {
  id: T.STRING, name: T.STRING, version: T.STRING, kind: T.STRING, size: T.STRING, status: T.STRING, on: T.BOOLEAN, updateVersion: { $nullable: T.STRING },
  detail: T.STRING, problem: { $nullable: T.STRING }, inUse: T.BOOLEAN, use: { $nullable: { $enum: ['pick', 'switch'] } },
  lorebook: { $optional: LOREBOOK_ROW }, card: { $optional: { id: T.STRING, on: T.BOOLEAN, note: T.STRING } },
};
const PAIRING = {
  worldName: T.STRING,
  gameName: T.STRING,
  suggest: { $nullable: { id: T.STRING, game: T.STRING, installed: T.BOOLEAN } },
  lines: [{ level: { $enum: ['error', 'warning'] }, text: T.STRING }],
};
const TRACKER_ROW = { id: T.STRING, name: T.STRING, desc: T.STRING, from: T.STRING, on: T.BOOLEAN, locked: T.BOOLEAN, own: T.BOOLEAN, canMigrate: T.BOOLEAN, migrateTo: T.STRING, canEdit: T.BOOLEAN };

export const SETTINGS_SHAPE = {
  subtitle: { $nullable: T.STRING },
  sent: {
    $nullable: {
      used: T.NUMBER,
      cap: T.NUMBER,
      total: { $nullable: T.NUMBER },
      budget: [{ name: T.STRING, used: T.NUMBER, cap: { $nullable: T.NUMBER }, color: T.STRING }],
      text: T.STRING,
      tools: [{ label: T.STRING, hint: T.STRING, button: T.STRING }],
      limits: [ROW],
    },
  },
  removed: [T.STRING],
  // The rows drawn on the Story page and on the Pulse and checks page, not in Settings.
  story: { $optional: [ROW] },
  pulse: { $optional: [ROW] },
  packs: {
    rows: [PACK_ROW],
    pairing: { $optional: PAIRING },
    trackers: { rows: [TRACKER_ROW], count: T.NUMBER, cap: T.NUMBER, canAdd: T.BOOLEAN, rpgOwned: { $optional: [T.STRING] } },
  },
  sections: [
    {
      id: T.STRING,
      group: { $enum: ['Play', 'Rules', 'Setup', 'Tools'] },
      name: T.STRING,
      desc: T.STRING,
      icon: { $optional: T.STRING },
      special: { $nullable: { $enum: ['start', 'models', 'prompts', 'help'] } },
      rows: [
        ROW,
      ],
    },
  ],
  modules: {
    scope: { $enum: ['chat', 'newChats'] },
    chat: MODULE_SET,
    newChats: MODULE_SET,
    preset: { $nullable: { $enum: ['lean', 'standard', 'full'] } },
    presets: [{ id: T.STRING, name: T.STRING, desc: T.STRING, tokens: { $nullable: T.NUMBER } }],
    defs: [
      {
        id: T.STRING, name: T.STRING, icon: T.STRING, section: T.STRING, desc: T.STRING, off: T.STRING, tokens: { $nullable: T.NUMBER },
        subs: [{ key: T.STRING, label: T.STRING, hint: T.STRING, on: T.BOOLEAN, tags: { $optional: [T.STRING] }, needs: { $optional: T.STRING }, locked: { $optional: T.BOOLEAN }, lockWhy: { $optional: T.STRING } }],
      },
    ],
  },
  // The tabs under each reply, in order (Settings › Chat extras › Tabs).
  replyTabs: { $optional: [{ id: { $enum: ['changes', 'chatter', 'here', 'choices'] }, on: T.BOOLEAN }] },
  connections: [
    {
      id: { $enum: ['story', 'quick', 'background'] },
      name: T.STRING,
      desc: T.STRING,
      choice: T.STRING,
      value: { $optional: T.STRING },
      options: { $optional: [{ value: T.STRING, label: T.STRING }] },
      note: { $optional: T.STRING },
      readOnly: T.BOOLEAN,
      usedFor: [T.STRING],
      testSeconds: { $optional: T.NUMBER },
    },
  ],
};
