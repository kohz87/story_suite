// The game screen's left column: the PLAY pages, then the SETUP pages, in the mock's order (admin.html: People, Calendar, Story, Pulse and checks; Settings, Diagnostics, Packs).
// Each item is { id (the page id), label (the words a person reads) }; the phone home lists the same items.

export const GAME_NAV_GROUPS = Object.freeze([
  Object.freeze({
    group: 'PLAY',
    items: Object.freeze([
      Object.freeze({ id: 'people', label: 'People' }),
      Object.freeze({ id: 'calendar', label: 'Calendar' }),
      Object.freeze({ id: 'story', label: 'Story' }),
      Object.freeze({ id: 'pulse', label: 'Pulse and checks' }),
    ]),
  }),
  Object.freeze({
    group: 'SETUP',
    items: Object.freeze([
      Object.freeze({ id: 'settings', label: 'Settings' }),
      Object.freeze({ id: 'diagnostics', label: 'Diagnostics' }),
      Object.freeze({ id: 'packs', label: 'Packs' }),
    ]),
  }),
]);

/** Every nav item in order (PLAY then SETUP). */
export function gameNavItems() {
  return GAME_NAV_GROUPS.flatMap(group => group.items);
}

/** The words for a page id ("Pulse and checks" for pulse); the id itself when it is not a nav page (for example "home"). */
export function gamePageLabel(id) {
  return gameNavItems().find(item => item.id === id)?.label ?? (id === 'home' ? 'Game screen' : String(id));
}
