// The views the mock-match pass compares, and the sizes and themes it compares them at. A view names a section of a mock file
// (the heading that starts it; a heading is an h1-h4 or a .gh group heading) and the steps that reach the same view in the replica. Text RPG and the party or fight views are
// left out: they are deleted by the RPG removal.
export const SIZES = [{ w: 390, h: 844, name: '390' }, { w: 1280, h: 900, name: '1280' }];
export const THEMES = ['dark', 'light'];

const TOPPANEL = 'toppanel.html';
const TABS = 'tabs-mock.html';
const DOSSIER = 'dossier-portrait.html';
const ADMIN = 'admin.html';
// The replica's own words: the closed card opens the tabs (its aria-label); its grid button opens the game screen.
const CARD = 'Your status. Enter opens your tabs';
const GAME = 'Open the game screen';
// The settings categories sit in the left column (desktop) or the phone's list; a few share a name with a Play page.
const SETTINGS_NAV = '.sov .subnav, .sov .phonelist';
// On a phone the Settings click opens the overlay's home list, where Settings is picked again; on a desktop it is already on a category.
const SETTINGS_OPEN = [GAME, 'Game screen', 'Settings', { label: 'Settings', within: '.sov' }];
// A game-screen frame of the admin mock: the first visible frame in the section whose h2 is `h2` (desktop on a wide page, phone on a narrow one).
const frameOf = (h2, inner = '.gsw') => `section.gsec:has(> h2:text-is("${h2}")) ${inner}`;
const REPLY = '#chat .mes.last_mes';

export const VIEWS = [
  { id: 'card-phone', mock: { file: TOPPANEL, heading: 'Phone' }, built: { steps: [], crop: REPLY } },
  { id: 'card-desktop', mock: { file: TOPPANEL, heading: 'Desktop' }, built: { steps: [], crop: REPLY } },
  { id: 'card-opened', mock: { file: TOPPANEL, heading: 'Phone, opened' }, built: { steps: [CARD], crop: REPLY } },
  { id: 'card-folds', mock: { file: TOPPANEL, heading: 'Folding sections' }, built: { steps: [], crop: REPLY } },
  { id: 'tab-here', mock: { file: TABS, heading: 'Here' }, built: { steps: [CARD, 'Here'], crop: REPLY } },
  { id: 'tab-world', mock: { file: TABS, heading: 'World' }, built: { steps: [CARD, 'World'], crop: REPLY } },
  { id: 'tab-journal', mock: { file: TABS, heading: 'Journal' }, built: { steps: [CARD, 'Journal'], crop: REPLY } },
  { id: 'dossier', mock: { file: DOSSIER, heading: 'Phone and desktop' }, built: { steps: [GAME, 'Game screen', 'People', { label: 'Clover Inkwell', within: '.gbody' }] } },
  { id: 'game-home', mock: { file: ADMIN, heading: 'Phone · home' }, built: { steps: [GAME, 'Game screen'] } },
  { id: 'game-people', mock: { file: ADMIN, heading: 'People', frame: frameOf('People') }, built: { steps: [GAME, 'Game screen', 'People'] } },
  { id: 'game-calendar', mock: { file: ADMIN, heading: 'Calendar', frame: frameOf('Calendar') }, built: { steps: [GAME, 'Game screen', 'Calendar'] } },
  { id: 'game-story', mock: { file: ADMIN, heading: 'Story', frame: frameOf('Story') }, built: { steps: [GAME, 'Game screen', 'Story'] } },
  { id: 'game-pulse', mock: { file: ADMIN, heading: 'Pulse and checks', frame: frameOf('Pulse and checks') }, built: { steps: [GAME, 'Game screen', 'Pulse and checks'] } },
  { id: 'game-settings', mock: { file: ADMIN, heading: 'Settings', frame: frameOf('Settings', '.setw') }, built: { steps: SETTINGS_OPEN } },
  { id: 'game-settings-prompts', mock: { file: ADMIN, heading: 'Settings › Prompts and card', frame: frameOf('Settings › Prompts and card') }, built: { steps: [...SETTINGS_OPEN, { label: 'Prompts and card', within: SETTINGS_NAV }] } },
  { id: 'game-diagnostics', mock: { file: ADMIN, heading: 'Diagnostics', frame: frameOf('Diagnostics') }, built: { steps: [GAME, 'Game screen', 'Diagnostics'] } },
  { id: 'game-packs', mock: { file: ADMIN, heading: 'Packs', frame: frameOf('Packs') }, built: { steps: [GAME, 'Game screen', 'Packs'] } },
  // One view per settings category: the mock marks each category's page heading with the .gh class (Help has no page in the mock).
  ...['World and time', 'What the suite tracks', 'People', 'Money', 'Look', 'Connections and calls', 'Chat extras', 'Cast and names', 'Budgets', 'Add-ons'].map(name => ({
    id: `game-settings-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    mock: { file: ADMIN, heading: name, frame: frameOf('Settings', '.setw'), steps: [{ css: '.setw .sn', text: name }] },
    built: { steps: [...SETTINGS_OPEN, { label: name, within: SETTINGS_NAV }] },
  })),
];
