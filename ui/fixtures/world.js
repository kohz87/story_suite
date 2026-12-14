// Shared world fixtures (map, trip, news, factions) with variants: default, fightOpen (on the road), empty.

const PLACES = [
  ['bluewatch', 'Bluewatch', 'Port town', 'The Salt Coast', 600, 440, true, 'safe', ['temiwa', 'torka', 'brann', 'oyla'], []],
  ['oldweir', 'Old Weir', 'Ford and mill', 'The Salt Coast', 470, 382, true, 'safe', [], []],
  ['auvoth', 'Auvoth', 'Market town', 'Auvoth Vale', 300, 300, false, 'risky', [], ['Missing boatman']],
  ['hollin', 'Hollin’s Reach', 'Village', 'The Salt Coast', 400, 500, true, 'safe', [], []],
  ['wolfmere', 'Wolfmere Outpost', 'Frontier outpost', 'Auvoth Vale', 170, 440, false, 'dangerous', [], []],
  ['varnhold', 'Varnhold Watch', 'Watchtower', 'Auvoth Vale', 140, 170, false, 'risky', [], []],
  ['sails', 'Thousand Sails', 'Free city', 'The Salt Coast', 880, 515, false, 'safe', [], ['Word to the harbour']],
  ['saltmarsh', 'Saltmarsh ruin', 'Ruin', 'The Salt Coast', 470, 575, true, 'dangerous', [], []],
  ['harrowgate', 'Harrowgate', 'Port town', 'Harrow Coast', 950, 300, false, 'safe', [], []],
];

// What the pack says some of them are; the rest have no note, as in a real pack.
const ABOUT = {
  bluewatch: { note: 'Northernmost port of the Salt Coast: river watchpoint, convoy supplies, cold-weather gear.', tags: ['river', 'port'] },
  auvoth: { note: 'Guild market town: charts, adventurer gear, salvage; dear food and beds.', tags: ['toll'] },
};

const ROUTES = [
  ['road', 'bluewatch', 'oldweir'], ['road', 'oldweir', 'auvoth'], ['road', 'bluewatch', 'sails'],
  ['road', 'bluewatch', 'harrowgate'], ['track', 'auvoth', 'varnhold'], ['track', 'auvoth', 'wolfmere'],
  ['track', 'oldweir', 'hollin'], ['track', 'bluewatch', 'saltmarsh'],
];

const LEGS = [
  { from: 'Guild Office', to: 'Bluewatch gate', km: null, minutes: 30, note: 'a short walk in town' },
  { from: 'Bluewatch', to: 'Old Weir', km: 3, minutes: 72, note: 'road' },
  { from: 'Old Weir', to: 'Auvoth', km: 9, minutes: 216, note: 'road', risk: 'risky' },
];

const TERRAIN = {
  sea: 'M-500 650 C 200 600 400 630 520 560 C 580 520 585 470 625 455 C 690 470 720 545 820 545 C 900 545 960 380 1000 300 L1500 300 L1500 1200 L-500 1200Z',
  rivers: ['M430 -50 C 450 150 490 300 470 382 S 520 520 540 560'],
  labels: [{ text: 'AUVOTH VALE', x: 170, y: 250 }, { text: 'THE SALT COAST', x: 640, y: 360 }, { text: 'the Grey Sound', x: 560, y: 660, italic: true }],
};

const NEWS = [
  ['bandit-tolls', 'Bandit tolls on the Auvoth road', 'looming', 'Men in grey collect a “bridge fee” at the Auvoth bridge.', 'auvoth', 'men-in-grey', [['in Bluewatch', 'this morning', 'a carter at the guild']]],
  ['frontier-raids', 'Raids on the frontier road', 'ongoing', 'A caravan burned at the Wolfmere crossing; the guild is hiring guards.', 'wolfmere', 'guild', [['in Bluewatch', 'Goldwane 12', 'the guild notice board'], ['in Bluewatch', 'this morning', 'Oyla, at the guild desk']]],
  ['grain-toll', 'Grain toll in Thousand Sails', 'looming', 'The Council of Sails means to double the river toll.', 'sails', 'council', [['in Bluewatch', 'yesterday, Goldwane 12', 'Captain Ilse']]],
  ['harvest-fair', 'Harvest fair at Auvoth', 'looming', 'The fair is set for Goldwane 16.', 'auvoth', null, [['in Bluewatch', 'Goldwane 12', 'a messenger at the guild']]],
  ['missing-boatman', 'A boatman gone missing', 'rumour', 'Fishwives say Hal the boatman never came back from the Saltmarsh.', 'saltmarsh', null, [['on the east quay', 'Goldwane 11', 'talk among the fishwives']]],
  ['toll-keeper', 'The toll keeper killed', 'resolved', 'Old Marro died at his gate when the bandits passed; you buried him.', null, 'men-in-grey', [['at the toll gate', 'Goldwane 12', null]]],
];

// Twelve older ended items (newest first, one a day back from Goldwane 11): the Journal shows the last ten under Past news; the two oldest are in the Calendar.
const PAST_NEWS = Array.from({ length: 12 }, (_, i) => [`past-${i + 1}`, `Old news ${i + 1}`, 'resolved', `It was settled on Goldwane ${Math.max(1, 11 - i)}.`, null, null, [['in Bluewatch', `Goldwane ${Math.max(1, 11 - i)}`, null]], `Goldwane ${Math.max(1, 11 - i)}, 611`]);

const FACTIONS = [
  ['guild', 'Bluewatch Guild', 'friendly', 'The adventurers’ guild of the Salt Coast; holds your writ.', ['bluewatch'], [[null, 'Oyla'], ['brann', 'Brann']]],
  ['chapel', 'Bluewatch Chapel', 'warm', 'The harbour chapel; owes the Harbour Master a debt.', ['bluewatch'], [['temiwa', 'Sister Temiwa']]],
  ['council', 'Council of Sails', 'neutral', 'The merchant council that rules Thousand Sails.', ['sails'], [[null, 'the Harbour Master']]],
  ['red-cord', 'Red Cord', 'unfriendly', 'A sellsword company out of Harrowgate. Torka owes them.', ['harrowgate'], []],
  ['men-in-grey', 'Men in Grey', 'hostile', 'Bandits taking tolls on the Auvoth road. You know little more.', ['auvoth'], []],
];

export const WORLD = Object.freeze({ places: PLACES, routes: ROUTES, legs: LEGS, news: [...NEWS, ...PAST_NEWS], factions: FACTIONS });

function buildTrip(fightOpen) {
  return {
    state: fightOpen ? 'road' : 'planned',
    placeIds: ['bluewatch', 'oldweir', 'auvoth'],
    legs: LEGS.map(l => ({ ...l })),
    leave: 'about 10:00 am',
    arrive: 'about 3:18 pm',
    mode: 'on foot',
    pace: '20 km a day',
    leaveNote: 'when the guild business is done',
    arriveOn: 'Goldwane 13',
  };
}

// The Route box to Auvoth and the three nearest places, as ui/select/world-travel.js answers them.
const ROUTE = {
  fromId: 'bluewatch', toId: 'auvoth', from: 'Bluewatch', to: 'Auvoth', path: ['bluewatch', 'oldweir', 'auvoth'],
  modes: {
    'On foot': { time: '1 day', via: 'by road, via Old Weir' }, Horse: { time: '½ day', via: 'by road, via Old Weir' },
    Cart: { time: '1 day', via: 'by road, via Old Weir' }, Boat: { time: 'no water route', via: '' },
  },
};
const NEARBY = [{ id: 'oldweir', name: 'Old Weir', time: '½ day' }, { id: 'hollin', name: 'Hollin’s Reach', time: '1 day' }, { id: 'saltmarsh', name: 'Saltmarsh ruin', time: '1½ days' }];

export function worldFor(variant = 'default') {
  const key = typeof variant === 'string' ? variant.toLowerCase() : '';
  const fightOpen = key === 'fightopen' || key === 'fight-open';
  if (key === 'empty') return { places: [], routes: [], trip: null, news: [], factions: [] };
  const places = PLACES.map(([id, name, kind, region, x, y, visited, danger, people, quests]) => ({
    id, name, kind, region, x, y, visited, here: !fightOpen && id === 'bluewatch', danger,
    people: fightOpen ? [] : [...people], quests: [...quests],
    ...(ABOUT[id] ? { note: ABOUT[id].note, tags: [...ABOUT[id].tags] } : {}),
  }));
  if (fightOpen) {
    places.push({ id: 'auvoth-bridge', name: 'Auvoth bridge', kind: 'Bridge', region: 'Auvoth Vale', x: 360, y: 330, visited: true, here: true, danger: 'dangerous', people: [], quests: [] });
  }
  return {
    places,
    routes: ROUTES.map(([kind, a, b]) => ({ kind, a, b })),
    trip: buildTrip(fightOpen),
    ...(fightOpen ? {} : { route: structuredClone(ROUTE), nearby: structuredClone(NEARBY) }),
    terrain: { ...TERRAIN, rivers: [...TERRAIN.rivers], labels: TERRAIN.labels.map(l => ({ ...l })) },
    news: [...NEWS, ...PAST_NEWS].map(([id, title, state, summary, placeId, factionId, heard, updatedText]) => ({
      id, title, state, summary, placeId, factionId, ...(updatedText ? { updatedText } : {}),
      heard: heard.map(([where, when, from]) => ({ where, when, from })),
    })),
    factions: FACTIONS.map(([id, name, stance, summary, areaPlaceIds, members]) => ({
      id, name, stance, summary, areaPlaceIds: [...areaPlaceIds],
      members: members.map(([personId, nm]) => ({ personId, name: nm })),
    })),
  };
}
