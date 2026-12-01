// The Settings categories of the game screen (design: play-strip/admin.html): their order, names and the line the phone's list shows under each. Which rows each one draws is ui/select/settings-places.js.

/** The thirteen categories under Setup › Settings, in the order the left column lists them. `id` is the page id (ui/settings/category-page.js). */
export const SETTINGS_CATEGORIES = [
  { id: 'prompts', name: 'Prompts and card', desc: 'every prompt’s wording; what the play card shows' },
  { id: 'suite', name: 'What the suite tracks', desc: 'preset and every module and feature switch' },
  { id: 'people', name: 'People', desc: 'feelings, pacing, stages, dossiers, refresh, portraits' },
  { id: 'cast', name: 'Cast and names', desc: 'new faces, unmet cast, banned names, initiative' },
  { id: 'world', name: 'World and time', desc: 'calendar, weather, map, time skips, world events' },
  { id: 'rpg', name: 'Text RPG', desc: 'combat rules, progression, fights, what you carry' },
  { id: 'money', name: 'Money', desc: 'coins, money word, price scale' },
  { id: 'extras', name: 'Chat extras', desc: 'choices, your look, inner chatter' },
  { id: 'models', name: 'Connections and calls', desc: 'the three connections and the fallback call' },
  { id: 'budgets', name: 'Budgets', desc: 'notes per reply, context share, change lines' },
  { id: 'look', name: 'Look', desc: 'panel style, glass, font, text size' },
  { id: 'addons', name: 'Add-ons', desc: 'installed modules' },
  { id: 'help', name: 'Help', desc: 'questions and answers' },
];
