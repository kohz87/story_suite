// Builds the Models page's four connection cards from the host settings and the Connection Manager's profile list.

import { profileChoices } from '../../core/model-call/profile-field.js';
import { ROLE_SETTING } from '../../core/model-call/connection-for.js';

const CARDS = [
  { id: 'story', name: 'Story', desc: 'Follows the chat’s connection; change it in SillyTavern', usedFor: ['narration', 'change lines', 'pulse ideas (inside the reply)'] },
  { id: 'quick', name: 'Quick helpers', desc: 'Short calls; the reply waits only for the pre-roll, so keep this fast', usedFor: ['checks rolled before the reply (up to 20 s)', 'repair of a reply’s missing changes (after the reply)', 'cast moves and the people you look for (after the reply)', 'world events: judging and filling them in (after the reply)'] },
  { id: 'background', name: 'Background', desc: 'Calls nobody waits on; they run behind the others', usedFor: ['new-person fill-in (with hidden notes)', 'Refresh', 'the people scan (when a reply has no people lines)', 'arc plans (never started while a reply is sent)', 'the fallback for forgotten lines (when it is on)'] },
  { id: 'tracker', name: 'Tracking', desc: 'Keeps the people notes after each reply, when its switch below is on; a light, quick model does', usedFor: ['NPC State notes: feelings, goals, looks, new people, deaths', 'inner chatter and choices'] },
];

/**
 * `host`: the host settings (the Quick, Background and Tracking profile names); `list`: listProfiles()'s answer (or null when it was not read).
 * → the contract's `connections`: Story is read-only; the others carry their dropdown (`options`, `value` = the stored name, '' for the chat's)
 * and the one-line `note` (no profiles, Connection Manager off, or the stored profile gone).
 */
export function selectConnections(host, list) {
  return CARDS.map(card => {
    if (card.id === 'story') return { ...card, choice: 'The chat’s own', value: '', options: [], readOnly: true, usedFor: [...card.usedFor] };
    const { options, selected, note } = profileChoices(host?.[ROLE_SETTING[card.id]], list ?? undefined);
    const shown = options.find(o => o.value === selected);
    return { ...card, choice: shown ? shown.label : selected, value: selected, options, note, readOnly: false, usedFor: [...card.usedFor] };
  });
}
