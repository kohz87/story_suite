// The Pulse and checks page's view-model: the World pulse settings, the recent pulses, the check settings and numbers, and the recent checks.
import { selectStory } from './story.js';
import { gameRows } from './game-rows.js';
import { checkRows } from './game-checks.js';
import { checkNumbers } from './game-numbers.js';

const RECENT_SHOWN = 8;
const PULSE = [
  ['director.pulse', { label: 'World pulse', hint: null }],
  ['director.pulseInvents', { label: 'Pulse invents small events', hint: 'from the people and places around you' }],
  ['director.showUnderReply', { label: 'Show the roll under replies', hint: '(spoilers)' }],
];
const featureOf = (answers, id) => (answers?.features ?? []).find(f => f?.id === id) ?? null;
const switchRow = (key, label, hint, on) => ({ key, type: 'sw', label, hint, value: on, default: null });

// The Checks card: the two switches (features), the difficulty when none is written and the social strength.
function checkSettings(answers, values) {
  const preroll = featureOf(answers, 'story-block.preroll');
  const social = featureOf(answers, 'npc-state-delta.social');
  const own = Number.isFinite(values?.defaultDc)
    ? [{ key: 'game.checks.defaultDc', type: 'num', label: 'Difficulty when none is written', value: values.defaultDc, default: 15 }]
    : gameRows(answers, [['director.defaultDc', {}]]);
  return [
    ...(preroll ? [switchRow('game.preroll', 'Roll checks before the reply', null, preroll.on === true)] : []),
    ...(social ? [switchRow('game.socialDossier', 'Social checks use the dossier', 'trust and tension shift persuade, charm, intimidate', social.on === true)] : []),
    ...own,
    ...gameRows(answers, [['director.socialScale', { label: 'Social checks: strength', hint: null }]]),
  ];
}

/** `ctx` = { planShown, answers, checkValues (the checks module's settings or null) }. */
export function selectGamePulse(read, ctx = {}) {
  const shown = ctx.planShown === true;
  const pulse = selectStory(read, { planShown: shown }).pulse;
  return {
    shown,
    pulse: { mode: pulse.mode, quiet: pulse.quiet },
    pulseRows: gameRows(ctx.answers, PULSE),
    recentPulses: pulse.recent.slice(0, RECENT_SHOWN),
    checkRows: checkSettings(ctx.answers, ctx.checkValues),
    numbers: checkNumbers(ctx.checkValues, ctx.answers),
    recentChecks: checkRows(read('checks.recent', { limit: RECENT_SHOWN })),
  };
}
