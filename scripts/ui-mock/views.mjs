// The views the mock-match pass compares, and the sizes and themes it compares them at. A view names a section of a mock file
// (the heading that starts it; a heading is an h1-h4 or a .gh group heading) and the steps that reach the same view in the replica. Text RPG and the party or fight views are
// left out: they are deleted by the RPG removal.
export const SIZES = [{ w: 390, h: 844, name: '390' }, { w: 1280, h: 900, name: '1280' }];
export const THEMES = ['dark', 'light'];

const TOPPANEL = 'toppanel.html';
const TABS = 'tabs-mock.html';
const DOSSIER = 'dossier-portrait.html';
const ADMIN = 'admin.html';

export const VIEWS = [
  { id: 'card-phone', mock: { file: TOPPANEL, heading: 'Phone' }, built: { steps: [] } },
  { id: 'card-desktop', mock: { file: TOPPANEL, heading: 'Desktop' }, built: { steps: [] } },
  { id: 'card-opened', mock: { file: TOPPANEL, heading: 'Phone, opened' }, built: { steps: ['Open the card'] } },
  { id: 'card-folds', mock: { file: TOPPANEL, heading: 'Folding sections' }, built: { steps: [] } },
  { id: 'tab-here', mock: { file: TABS, heading: 'Here' }, built: { steps: ['Here'] } },
  { id: 'tab-world', mock: { file: TABS, heading: 'World' }, built: { steps: ['World'] } },
  { id: 'tab-journal', mock: { file: TABS, heading: 'Journal' }, built: { steps: ['Journal'] } },
  { id: 'dossier', mock: { file: DOSSIER, heading: 'Phone and desktop' }, built: { steps: [] } },
  { id: 'game-home', mock: { file: ADMIN, heading: 'Phone · home' }, built: { steps: ['Admin'] } },
  { id: 'game-people', mock: { file: ADMIN, heading: 'People' }, built: { steps: ['Admin', 'People'] } },
  { id: 'game-calendar', mock: { file: ADMIN, heading: 'Calendar' }, built: { steps: ['Admin', 'Calendar'] } },
  { id: 'game-story', mock: { file: ADMIN, heading: 'Story' }, built: { steps: ['Admin', 'Story'] } },
  { id: 'game-pulse', mock: { file: ADMIN, heading: 'Pulse and checks' }, built: { steps: ['Admin', 'Pulse and checks'] } },
  { id: 'game-settings', mock: { file: ADMIN, heading: 'Settings' }, built: { steps: ['Admin', 'Settings'] } },
  { id: 'game-settings-prompts', mock: { file: ADMIN, heading: 'Settings › Prompts and card' }, built: { steps: ['Admin', 'Settings', 'Prompts and card'] } },
  { id: 'game-diagnostics', mock: { file: ADMIN, heading: 'Diagnostics' }, built: { steps: ['Admin', 'Diagnostics'] } },
  { id: 'game-packs', mock: { file: ADMIN, heading: 'Packs' }, built: { steps: ['Admin', 'Packs'] } },
  // One view per settings category: the mock marks each category's page heading with the .gh class (Help has no page in the mock).
  ...['World and time', 'What the suite tracks', 'People', 'Money', 'Look', 'Connections and calls', 'Chat extras', 'Cast and names', 'Budgets', 'Add-ons'].map(name => ({
    id: `game-settings-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    mock: { file: ADMIN, heading: name },
    built: { steps: ['Admin', 'Settings', name] },
  })),
];
