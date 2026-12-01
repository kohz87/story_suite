// The Settings categories of the game screen (design: play-strip/admin.html): their order, names, icons and one-line descriptions. Which rows each one draws is ui/select/settings-places.js.

/** The thirteen categories under Setup › Settings, in the order the left column lists them. `id` is the page id (ui/settings/category-page.js). */
export const SETTINGS_CATEGORIES = [
  { id: 'prompts', name: 'Prompts and card', icon: '✎', desc: 'Every prompt’s wording, and what the play card shows.' },
  { id: 'suite', name: 'What the suite tracks', icon: '◎', desc: 'The preset, and every module and feature switch.' },
  { id: 'people', name: 'People', icon: '♥', desc: 'Feelings, pacing, stages, dossiers, refresh and portraits.' },
  { id: 'cast', name: 'Cast and names', icon: '☺', desc: 'New faces, unmet cast, banned names and initiative.' },
  { id: 'world', name: 'World and time', icon: '◍', desc: 'Calendar, weather, the map, time skips and world events.' },
  { id: 'rpg', name: 'Text RPG', icon: '⚔', desc: 'Tone, survival and the narrator’s rules, until the module is removed.' },
  { id: 'money', name: 'Money', icon: '◉', desc: 'Coins, the money word and the price scale.' },
  { id: 'extras', name: 'Chat extras', icon: '✦', desc: 'Choices, reply cards, your look and inner chatter.' },
  { id: 'models', name: 'Connections and calls', icon: '⚡', desc: 'The three connections and the one fallback call.' },
  { id: 'budgets', name: 'Budgets', icon: '▤', desc: 'Notes per reply, the share of the context and change lines.' },
  { id: 'look', name: 'Look', icon: '◐', desc: 'Panel style, glass, font and text size.' },
  { id: 'addons', name: 'Add-ons', icon: '✚', desc: 'The plug-in modules installed.' },
  { id: 'help', name: 'Help', icon: '?', desc: 'Questions and answers about how the suite plays.' },
];

/** The category with this id, or null. */
export function categoryById(id) {
  return SETTINGS_CATEGORIES.find(category => category.id === id) ?? null;
}
