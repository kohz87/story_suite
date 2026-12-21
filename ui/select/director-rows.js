// The Director settings page's rows (mock v7, Settings › Director): which real setting each row is, in what group, with the mock's words.
// A row is { key (the view key), module, field (the key in that module's settings), group, label, hint?, unit?, tags?, labels? ({ stored value: shown label }) }.

import { NUMBER_SCHEMA } from '../../modules/checks/numbers.js';

const G = { checks: 'Checks', numbers: 'Check numbers', spoilers: 'Spoilers', secrets: 'Secrets', pulse: 'World pulse', planner: 'Planner (arcs and the cast)', cast: 'The cast', names: 'Names and initiative' };
const D = 'story-director';
const N = 'npc-state-delta';
const C = 'checks';
const row = (group, key, module, field, label, extra = {}) => ({ group, key: `director.${key}`, module, field, label, ...extra });

export const DIRECTOR_ROWS = Object.freeze([
  row(G.checks, 'defaultDc', C, 'defaultDc', 'Difficulty when none is written'),
  row(G.checks, 'social', C, 'social', 'Add how a person feels about you (NPC State)'),
  row(G.checks, 'socialScale', N, 'socialScale', 'Feelings in social checks: strength', { unit: '%', tags: ['merged:D6'] }),
  row(G.checks, 'socialCap', N, 'socialCap', 'Feelings in social checks: most a check moves'),
  ...Object.entries(NUMBER_SCHEMA).filter(([field]) => field !== 'defaultDc').map(([field, def]) => row(G.numbers, `check.${field}`, C, field, def.label, def.hint ? { hint: def.hint } : undefined)),
  row(G.spoilers, 'hideBehind', D, 'screens.hideBehind', 'Plan spoilers hidden by default', { hint: 'Agendas, planned beats, clocks and secrets stay hidden on the game screen’s Story page until you show them', tags: ['merged:D12'] }),
  row(G.secrets, 'tellSecrets', D, 'ready.on', 'Let people tell their secrets', { hint: 'When someone trusts you enough, the narrator is asked to let one of their secrets come out, one at a time. Someone you have met with no secret of their own may be given a made-up one, written by a side call after a reply (the Story page’s Secrets section shows it). Small signs may come first, if the world pack has them and the World pulse is on.', tags: ['cost:tokens'] }),
  row(G.secrets, 'worldNews', D, 'ready.news', 'Let world news reach you', { hint: 'Now and then a reply brings in news that has reached this place. Needs World events.', tags: ['cost:tokens'] }),
  row(G.secrets, 'lives', D, 'lives.on', 'People live on while you are away', { hint: 'When a story day passes, up to three people you have met get on with their goals. You hear how it went when you meet again. Needs the World pulse.', tags: ['cost:tokens'] }),
  row(G.pulse, 'pulse', D, 'pulse.mode', 'Pulse', { labels: { off: 'Off', quiet: 'Quiet', lively: 'Lively' } }),
  row(G.pulse, 'pulseInvents', D, 'pulse.invents', 'The pulse may invent events', { hint: 'The narrator invents them inside the reply; no extra call', tags: ['cost:tokens'] }),
  row(G.pulse, 'showUnderReply', D, 'pulse.showUnderReply', 'Show the roll under replies'),
  row(G.planner, 'when', D, 'arc.trigger', 'When to plan', { hint: 'Automatic plans when threads run low or the story stalls', labels: { manual: 'When I ask', auto: 'Automatically' } }),
  row(G.planner, 'autoAccept', D, 'arc.autoAccept', 'Accept plans automatically'),
  row(G.planner, 'genre', D, 'arc.genre', 'Genre and tone'),
  row(G.planner, 'recent', D, 'arc.recent', 'Arc plans: messages read'),
  row(G.planner, 'maxTokens', D, 'arc.maxTokens', 'Arc plans: longest plan', { unit: 'tokens' }),
  row(G.planner, 'stallDays', D, 'arc.stallDays', 'Stalled after', { unit: 'story days without a beat' }),
  row(G.planner, 'lowThreads', D, 'arc.lowThreads', 'Running low below', { hint: 'open threads (0: never)' }),
  row(G.planner, 'note', D, 'arc.note', 'Director’s note for the next plan'),
  row(G.planner, 'keepNote', D, 'arc.keepNote', 'Keep the note for every plan'),
  row(G.cast, 'faces', D, 'cast.faces', 'New faces at most', { labels: { day1: '1 a day', day2: '2 a day', week1: '1 a week' } }),
  row(G.cast, 'unmetDie', D, 'cast.unmetDie', 'Unmet people can die off-screen'),
  row(G.names, 'banned', D, 'names.banned', 'Banned names'),
  row(G.names, 'suggestions', D, 'names.suggestions', 'Name suggestions per new person'),
  row(G.names, 'cooldown', D, 'tracker.initiativeCooldown', 'Replies before the same person acts again'),
  row(G.names, 'elsewhere', D, 'tracker.elsewhere', 'Threads elsewhere named to the narrator', { tags: ['cost:tokens'] }),
]);

/** The one Director row that is not a module setting: this chat's Scene spoilers (no page reads it since the dossier's own switch went; stored in the chat's view prefs, written through the view's prefs). On = hidden. */
export const SCENE_SPOILERS = Object.freeze({ group: G.spoilers, key: 'director.sceneSpoilers', label: 'Scene spoilers hidden by default', hint: 'No page hides anything with this now', tags: ['chat'] });
