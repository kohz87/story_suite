// Shared answers for the per-person dossier selectors: a small chat (three people, one dead, one in the party) read through a counting fake of the sdk's query.

const LONG = 'Long text '.repeat(40).trim();
const PORTRAIT = 'https://example.invalid/temiwa.png';

// people.list rows (the store's people queries) carry the same fields as people.dossier, so one record serves both.
export const ROWS = {
  a: {
    id: 'a', name: 'Sister Temiwa', aliases: ['Tem'], role: 'Guild chaplain', species: 'Human', gender: 'Female', age: '26', homeBase: 'Bluewatch chapel',
    appearance: LONG, personality: 'Careful with strangers.', speech: 'Quiet and precise.', background: LONG,
    mannerisms: ['Folds her hands before answering'], behaviorProfile: ['Checks the door'], memories: ['Handed back the offering coin.'],
    keyRelationships: ['Torka — childhood friend | Tem to her'], mood: 'wary hope', location: 'by the notice board', status: 'Waiting for the clerk',
    lifeState: 'alive', present: true, followed: true, lastSeenTurn: 12, portrait: PORTRAIT, dormant: false,
    meters: { trust: 22, affection: 9, desire: 0, tension: -4 }, relationship: { trust: 1, affection: 1, desire: 1, tension: 1 }, stages: {}, unlocked: ['s1'],
  },
  b: {
    id: 'b', name: 'Torka', aliases: [], role: 'Dock hand', species: 'Human', gender: 'Male', age: '31', homeBase: 'Harbour',
    personality: 'Loud and loyal.', location: 'Harbour Road', lifeState: 'alive', present: false, followed: false, lastSeenTurn: 3, dormant: true,
    portrait: null, meters: { trust: 5, affection: 2, desire: 0, tension: 0 }, stages: {}, unlocked: [],
  },
  c: {
    id: 'c', name: 'Old Maren', aliases: ['Maren'], role: 'Ferrywoman', species: 'Human', gender: 'Female', age: '70', homeBase: 'Ferry Steps',
    location: 'Ferry Steps', lifeState: 'deceased', lifeStateCertainty: 'inferred', lifeStateReason: 'Missing since the flood', present: false, followed: false,
    lastSeenTurn: 1, dormant: false, portrait: null, meters: {}, stages: {}, unlocked: [],
  },
  d: {
    id: 'd', name: 'Old Hob', aliases: [], role: 'Gatekeeper', species: 'Human', gender: 'Male', age: '60', homeBase: 'North Gate',
    location: 'North Gate', lifeState: 'alive', present: false, followed: false, lastSeenTurn: 2, dormant: true, portrait: null,
    meters: {}, stages: {}, unlocked: [],
  },
};

const CAST = { key: 'a', name: 'Sister Temiwa', present: true, mood: { word: 'hopeful' }, opened: [], locked: [] };

/**
 * A fake `read(name, args)` over the fixture chat; `log` collects every [name, args] asked, so a test can count the queries.
 * `overrides` replaces any named answer (a function takes the args).
 */
export function fakeReader(log = [], overrides = {}) {
  const answers = {
    'people.list': Object.values(ROWS),
    'people.dossier': ({ id }) => ROWS[id] ?? null,
    'people.travelling': [{ id: 'b', name: 'Torka' }],
    'people.ties': [],
    'director.away.view': { people: [{ key: 'torka', name: 'Torka', newsAgo: 'two days ago' }] },
    'scene.place': { name: 'Bluewatch' },
    'scene.present': ['Sister Temiwa'],
    'npc.meters': ({ name }) => ({ key: String(name).toLocaleLowerCase(), name, meters: {}, stages: {}, unlocked: [], recent: [] }),
    'npc.next': () => null,
    'npc.cast': ({ departed } = {}) => (departed ? [] : [CAST]),
    'journal.witnesses': () => ({ on: false, lines: [] }),
    ...overrides,
  };
  return (name, args) => {
    log.push([name, args ?? {}]);
    const answer = answers[name];
    return typeof answer === 'function' ? answer(args ?? {}) : (answer ?? null);
  };
}
