// The game screen's fixture: the mock's own sample content (admin.html), for the dev harness, the tests and side-by-side screenshots.

const person = (personId, name, role, extra = {}) => ({ personId, name, role, aliases: [], inParty: false, followed: false, portrait: null, ...extra });
const PEOPLE = {
  here: [
    person('sai', 'Sai', 'companion', { inParty: true, followed: true }),
    person('ys', 'Ys', 'companion', { inParty: true, followed: true }),
    person('clover', 'Clover Inkwell', 'Guild clerk', { followed: true }),
    person('bernd', 'Bernd', 'yard master'),
  ],
  elsewhere: [
    person('bramwick', 'Bramwick', 'gate warden', { lastPlace: 'Bluewatch gate' }),
    person('brina', 'Brina Hollin', 'miller’s wife', { lastPlace: 'Hollin’s Reach' }),
    person('ketter', 'Ketter', 'smith', { lastPlace: 'Hollin’s Reach' }),
    person('mavel', 'Mavel', 'weaver', { lastPlace: 'Hollin’s Reach' }),
  ],
  deceased: [], dormant: [],
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  .map((name, i) => ({ name, length: [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][i], firstWeekday: i === 9 ? 3 : (i * 3) % 7 }));
const event = (day, date, text, month = 9) => ({ year: 611, month, day, date, text });
const CALENDAR = {
  months: MONTHS, weekdays: ['M', 'T', 'W', 'T', 'F', 'S', 'S'], year: 611, era: 'CY', today: { month: 9, day: 1 },
  events: [event(2, '2 Oct', 'Escort leaves for Kingfisher Post'), event(12, '12 Oct', 'Healer looks at Bernd’s rib'), event(20, '20 Oct', 'Muster closes'), event(31, '31 Oct', 'Ys and Sai’s hatch day (3)')],
  // (the journal keeps no clock times, so a record's lines have none)
  records: { '9-1': [{ time: '', text: 'Registered at the Guild: three F-rank tags' }, { time: '', text: 'Passed Bernd’s yard test' }, { time: '', text: 'Took the Kingfisher escort contract' }] },
  now: { year: 611, month: 10, day: 1, minutes: 18 * 60 + 10 },
};

const row = (key, label, type, value, extra = {}) => ({ key, label, type, value, default: value, hint: null, unit: null, ...extra });
const STEER = [
  row('director.note', 'Director’s note', 'txt', 'More of the girls learning the frontier; a rival company at the Muster; keep romance slow.', { hint: 'what you want next' }),
  row('director.keepNote', 'Note applies to', 'seg', false, { bare: true, choices: [[false, 'Next arc only'], [true, 'Every plan']] }),
  row('director.genre', 'Genre and tone', 'txt', 'frontier survival with warmth; grim at the edges, never hopeless', { rows: 1 }),
  row('director.when', 'Plan arcs', 'seg', 'Automatically', { choices: [['When I ask', 'When I press Plan arc'], ['Automatically', 'By itself']] }),
  row('director.autoAccept', 'Accept planned arcs without review', 'sw', false),
  row('director.stallDays', 'An arc has stalled after', 'num', 7, { unit: 'story days' }),
  row('director.lowThreads', 'Running low below', 'num', 2, { unit: 'open threads' }),
  row('director.sceneSpoilers', 'Scene spoilers hidden by default', 'sw', true),
  row('director.hideBehind', 'Plan spoilers hidden by default', 'sw', true),
  row('director.recent', 'The planner reads the last', 'num', 40, { unit: 'messages' }),
  row('director.maxTokens', 'Longest plan', 'num', 1500, { unit: 'tokens' }),
  row('game.dailyPass', 'Daily world-events pass', 'sw', false, { hint: 'may hold one back, with a reason' }),
];

function story(shown) {
  const arc = (id, title, done, total, next, active = true) => ({ id, active, status: active ? 'Active' : 'Ended', done, total, title: shown ? title : '', next: shown ? next : '', text: shown && active ? `ARC: ${title}\nBEAT: The escort — ${next}` : '' });
  const gate = items => ({ count: items.length, items: shown ? items : [] });
  return {
    plan: { shown, off: false }, busy: false, error: '',
    draft: shown ? {
      tag: 'new · from your note', title: 'A rival at the Muster', premise: 'A seasoned company from Glassdock signs up the same morning and starts taking the contracts Clover saved for you.',
      beats: ['Bramwick waves a famous company through the gate with a nod', 'They take the Split-Creek contract out from under you', 'Their captain offers Sai a place, and she is tempted', 'Something on the Kingfisher road forces the two companies to work together', 'Rivals, allies, or a debt owed'],
      people: ['Clover', 'Bramwick', 'Sai', 'a new captain'], threads: ['the Kingfisher road', 'the overdue trappers'], text: 'ARC: A rival at the Muster — a seasoned company signs up\nBEAT: Bramwick waves them through',
    } : { tag: 'new · from your note' },
    arcs: [arc('arc_a', 'The Thinning', 2, 5, 'the escort meets what killed the mules'), arc('arc_b', 'The third shell', 1, 4, '', false), arc('arc_c', 'Hollin’s Reach witch-hunt', 3, 3, '', false)],
    threads: gate([{ title: 'Something heavier than wolves on the Kingfisher road', status: 'open' }, { title: 'Glassdock trappers six days overdue', status: 'open' }, { title: 'The village whispers witchery about the girls', status: 'open' }]),
    offscreen: gate([{ name: 'Bernd', doing: 'nursing his rib; telling the Watch about the three newcomers', distance: 0 }, { name: 'Clover Inkwell', doing: 'filing the day’s registrations at the Guild desk', distance: 0 }, { name: 'The Reach', doing: 'broods out of season pushing toward the north road', distance: 3 }]),
    settings: STEER,
  };
}

const pulseRow = (text, at, skipped = false) => ({ text, kind: 'Event', at, skipped, effect: null });
const check = (who, what, working, band, tone) => ({ who, what, working, band, tone });
const group = (id, label, summary, rows) => ({ id, label, summary, rows });
const number = (key, label, value) => row(`game.checks.${key}`, label, 'num', value);
const PULSE = {
  shown: true,
  pulse: { mode: 'quiet' },
  pulseRows: [
    row('director.pulse', 'World pulse', 'seg', 'Quiet', { choices: [['Off', 'Off'], ['Quiet', 'Quiet'], ['Lively', 'Lively']] }),
    row('director.pulseInvents', 'Pulse invents small events', 'sw', true, { hint: 'from the people and places around you' }),
    row('director.showUnderReply', 'Show the roll under replies', 'sw', false, { hint: '(spoilers)' }),
  ],
  recentPulses: [pulseRow('A tinker’s cart broke an axle at the river-gate', 72), pulseRow('Rain swells the Kingfisher ford', 70), pulseRow('Nothing stirred', 68, true), pulseRow('A Watch patrol returns a man short', 66)],
  checkRows: [
    row('game.preroll', 'Roll checks before the reply', 'sw', true),
    row('game.socialDossier', 'Social checks use the dossier', 'sw', true, { hint: 'trust and tension shift persuade, charm, intimidate' }),
    row('director.defaultDc', 'Difficulty when none is written', 'num', 14),
    row('director.socialScale', 'Social checks: strength', 'num', 50, { unit: '%' }),
  ],
  numbers: {
    fromSettings: true,
    groups: [
      group('words', 'Difficulty words', 'easy 10 · fair 12 · hard 16 · very hard 18 · near impossible 20', [number('dcEasy', 'easy', 10)]),
      group('ranks', 'Rank bonus (with skills on)', 'Novice +2 · Apprentice +4 · Adept +6 · Expert +8 · Master +10 · Grandmaster +12 · Legend +14', [number('rankNovice', 'Novice', 2)]),
      group('gear', 'Gear bonus by rarity', 'common +0 · uncommon +1 · rare +2 · epic +2 · legendary +3', [number('gearCommon', 'common', 0)]),
      group('practice', 'Practice per result', 'trivial 1 · failure 5 · success 10 · hard success 20', [number('practiceTrivial', 'trivial', 1)]),
      group('weight', 'Practice weight by rank', '100 · 100 · 90 · 75 · 60 · 40%', [number('weightNovice', 'Novice', 100)]),
      group('strain', 'Strain and wounds', 'Spent: two steps harder · a bad result costs a wound step', [number('strainSpentSteps', 'steps harder when Spent', 2)]),
    ],
  },
  recentChecks: [check('Rav', 'Archery', 'hard · 17 + 3', 'success', 'good'), check('Sai', 'Brawling', 'fair · 9 + 1', 'at a cost', 'cost'), check('Rav', 'Persuade Bernd', 'fair · 6 + 0', 'failure', 'bad'), check('Ys', 'Herbal lore', 'easy · 14 + 2', 'great', 'great')],
};

const HOME = { people: '8 met', calendar: '1 Oct 611', story: 'a plan waiting', pulse: 'quiet · 4 recent', settings: 'prompts, card, rules', diagnostics: '2 notes', packs: 'Arsveil-Type0 0.1.4' };

/** The game view-model. `empty`: a chat with nobody met and no clock; `planShown`: the director's plan is on screen. */
export function buildGame({ empty = false, planShown = false } = {}) {
  const bare = { plan: { shown: planShown, off: false }, busy: false, error: '', draft: null, arcs: [], threads: { count: 0, items: [] }, offscreen: { count: 0, items: [] }, settings: [] };
  return structuredClone({
    head: { portrait: null, name: 'Rav', sub: 'Arsveil-Type0 · 1 Oct 611' },
    home: HOME,
    people: empty ? { here: [], elsewhere: [], deceased: [], dormant: [] } : PEOPLE,
    calendar: empty ? null : CALENDAR,
    story: empty ? bare : story(planShown),
    pulse: empty ? { ...PULSE, recentPulses: [], recentChecks: [] } : PULSE,
  });
}
