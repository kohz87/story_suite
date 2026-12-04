// The trackers of the mock's sample (trackers-mock.html): the Frontier rules pack's Standing with the powers, Fame by region, Your Holding (not
// founded) and the Guild rank (a card chip only), with the mock's values. `trackerAnswers()` answers the queries the trackers selectors read.

const PACK = 'ersveil-game';
const id = slug => `pack.${PACK}/${slug}`;
const map = (keys, min) => ({ type: 'map', keys, values: { type: 'int', min, max: 100, default: 0 } });
const screen = (slug, title, tab, tabTitle, order, props) => ({ id: `ersveil-${slug}`, title, mounts: ['tab', 'card'], tab, tabTitle, order, layout: { root: { type: 'story-block.fields', props: { module: id(slug), title, ...props } } } });

const POWERS = { highmark: 'Highmark', confederacy: 'River Confederacy', shornmarch: 'Shornmarch', church: 'Church of the Eternal Flame', auvoth: 'Auvoth Compact', guild: 'Adventurer Guild', nightingale: 'Nightingale', hand: 'Hand of Oblivion', veil: 'Ashen Veil', 'broken-chain': 'Broken Chain' };
const REGIONS = { bluewatch: 'Bluewatch', shornmarch: 'Shornmarch', auvoth: 'Auvoth', confederacy: 'River Confederacy', highmark: 'Highmark', aurelion: 'Aurelion and Ashmere', 'border-kingdoms': 'Border Kingdoms', ironanvil: 'Ironanvil', chieftainates: 'Chieftainates', ardelia: 'Ardelia', shackles: 'Shackles and the Barrens', vargate: 'Vargate and the Emerald Coast', tidebound: 'Tidebound', verdantleaf: 'Verdantleaf', ashkaran: 'Ashkaran', startrace: 'Startrace' };
const HOLDING = ['name', 'type', 'rank', 'seat', 'region', 'tier', 'retainers', 'treasury', 'renown', 'loyalty'];

const DEFINITIONS = {
  standing: { id: id('standing'), name: 'Standing with the powers', scope: 'chat', state: { standing: map(Object.keys(POWERS), -100) },
    screens: [screen('standing', 'Standing with the powers', 'reputation', 'Reputation', 43, { field: 'standing', names: POWERS, known: 'the ones you have met', noun: 'powers' })] },
  fame: { id: id('fame'), name: 'Fame by region', scope: 'chat', state: { fame: map(Object.keys(REGIONS), 0) },
    screens: [screen('fame', 'Fame by region', 'reputation', 'Reputation', 44, { field: 'fame', names: REGIONS, known: 'where you are known', noun: 'regions' })] },
  'guild-membership': { id: id('guild-membership'), name: 'Adventurer Guild membership', scope: 'chat', state: { registered: { type: 'bool', default: false }, letter: { type: 'enum', values: ['F', 'E', 'D', 'C', 'B', 'A', 'S'], default: 'F' } },
    screens: [{ id: 'ersveil-guild-membership', title: 'Adventurer Guild', mounts: ['card'], layout: { root: { type: 'story-block.fields', props: { module: id('guild-membership'), as: 'chip', fields: ['letter'], when: 'registered', text: '{letter}-rank adventurer' } } } }] },
  holding: { id: id('holding'), name: 'Your Holding', scope: 'chat', state: { founded: { type: 'bool', default: false }, name: { type: 'text', label: 'Name' }, type: { type: 'enum', values: ['company', 'fief', 'powerhouse'], label: 'Type' }, rank: { type: 'text', label: 'Rank' }, seat: { type: 'text', label: 'Seat' }, region: { type: 'text', label: 'Region' }, tier: { type: 'int', min: 0, max: 5, label: 'Tier' }, retainers: { type: 'int', min: 0, max: 5000, label: 'Retainers' }, treasury: { type: 'int', min: 0, max: 1000000, label: 'Treasury' }, renown: { type: 'int', min: 0, max: 100, label: 'Renown' }, loyalty: { type: 'int', min: 0, max: 100, label: 'Loyalty' } },
    screens: [screen('holding', 'Your Holding', 'holding', 'Holding', 45, { as: 'record', fields: HOLDING, units: { treasury: 'gold' }, when: 'founded', empty: 'No holding founded yet. It fills in when the story founds one.' })] },
};

const VALUES = {
  standing: { standing: { highmark: 6, confederacy: 0, shornmarch: -4, church: 2, auvoth: 0, guild: 12, nightingale: 0, hand: -15, veil: 0, 'broken-chain': 0 } },
  fame: { fame: { ...Object.fromEntries(Object.keys(REGIONS).map(key => [key, 0])), bluewatch: 8, shornmarch: 2 } },
  'guild-membership': { registered: true, letter: 'E' },
  holding: { founded: false, name: '', type: 'fief', rank: 'camp', seat: '', region: '', tier: 0, retainers: 0, treasury: 0, renown: 0, loyalty: 60 },
};

/** `read(name, args)` for the trackers selectors over the sample: dataModules.setup, dataModules.view, packs.list and dataModules.chips. */
export function trackerAnswers() {
  const rows = Object.entries(DEFINITIONS).map(([slug, definition]) => ({ module: id(slug), packId: PACK, pinned: true, pinnedDefinition: structuredClone(definition) }));
  return (name, args = {}) => {
    if (name === 'dataModules.setup') return structuredClone(rows);
    if (name === 'dataModules.view') { const slug = String(args.module ?? '').split('/')[1]; return VALUES[slug] ? { chat: structuredClone(VALUES[slug]) } : null; }
    if (name === 'packs.list') return [{ id: PACK, name: 'Frontier rules' }];
    if (name === 'dataModules.chips') return [{ module: id('guild-membership'), text: 'E-rank adventurer' }];
    return null;
  };
}
