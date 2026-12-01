// Builds the `story` fixture (plan switch, pulse, trackers) from the shared moment.

const RECENT = [
  [false, '14', 'Rumour', 'A carter talks about men in grey at the Auvoth bridge.', 'rumour recorded'],
  [false, '9', 'Calm', 'nothing happened', null],
  [true, null, 'Skipped', 'quiet scene', null],
  [true, null, 'Skipped', 'resting', null],
  [false, '17', 'Arrival', 'Riders reach the coast road.', 'arrival set'],
].map(([skipped, roll, kind, text, effect]) => ({ skipped, roll, kind, text, effect }));
const TEMPLATES = [
  { id: 'quest-log', name: 'Quest log', about: 'A list of quests the story adds to.' },
  { id: 'reputation', name: 'Reputation by place', about: 'A number for each faction or town, drawn as bars.' },
  { id: 'membership', name: 'Membership card', about: 'One record: who, rank, dues.' },
];
const TRACKERS = [
  {
    id: 'chapel-debt', name: 'Chapel debt', showOnNow: true,
    fields: [
      { label: 'Owed', key: 'owed', raw: '120', edit: 'number', min: 0, max: 144, value: '120 silver', kind: 'bar', pct: 83, tone: 'bad' },
      { label: 'Paid', value: '20 silver', kind: 'bar', pct: 17, tone: 'ok' },
      { label: 'Due', value: 'Goldwane 30 · in 17 days', kind: 'text' },
    ],
  },
  {
    id: 'ships-stores', name: 'Ship’s stores', showOnNow: false, removable: true,
    fields: [
      { label: 'Water', key: 'water', raw: '6', edit: 'number', min: 0, max: 10, value: '6 of 10 casks', kind: 'bar', pct: 60, tone: 'info' },
      { label: 'Rations', value: '14 days', kind: 'bar', pct: 70, tone: 'warn' },
      { label: 'Morale', key: 'morale', raw: 'steady', edit: 'choice', options: ['low', 'steady', 'high'], value: 'steady', kind: 'text' },
    ],
  },
];

export function buildStory(opts = {}) {
  const shown = Boolean(opts.planShown);
  if (opts.empty) {
    return {
      plan: { shown, off: false },
      pulse: { mode: 'lively', quiet: false, latest: null, recent: [] },
      trackers: [], trackersHidden: 0, trackerTemplates: TEMPLATES,
    };
  }
  return {
    plan: { shown, off: false },
    pulse: {
      mode: 'lively',
      quiet: Boolean(opts.quiet),
      // What a roll was and caused is plan-gated; the skip reasons are not spoilers.
      latest: opts.quiet ? null : { roll: 14, kind: shown ? 'Rumour' : null, cause: shown ? 'A carter at the guild talks about men in grey at the Auvoth bridge. It became the news “Bandit tolls on the Auvoth road”.' : null },
      recent: RECENT.map(r => ({ ...r, kind: shown || r.skipped ? r.kind : 'Rolled', text: shown || r.skipped ? r.text : '', effect: shown ? r.effect : null })),
    },
    trackers: TRACKERS.map(t => ({ ...t, fields: t.fields.map(f => ({ ...f })) })),
    trackersHidden: 1,
    trackerTemplates: TEMPLATES,
  };
}
