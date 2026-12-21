// The pulse part definition: its static sentence, before-reply hook, feature, commands and settings.

import { blockText } from '../../../../core/prompt-blocks/block-text.js';
import { WORLD_PROMPT_BLOCKS } from '../../prompt-blocks.js';
import { personaName } from '../../../time/tracker/initiative.js';
import { FEATURE, PULSE, QUIET } from './ids.js';
import { isInt } from './shared-guards.js';
import { pulseOn, modeOf, settingsOf } from './settings.js';
import { pulseCommand, quietCommand } from './command.js';

/** The one static sentence, taught while the feature is on: the same bytes every reply. */
export const pulseStatic = () => blockText(WORLD_PROMPT_BLOCKS, 'story-director.pulse.static');

/** `beforeGenerate(view, info)`: one `director.pulse` step per reply written (a normal reply, a swipe or a regenerate; a Continue commits nothing). */
export function pulseHook(view, info = {}) {
    if (!view?.state?.domains?.director || !pulseOn(view) || modeOf(settingsOf(view.settings)) === 'off') return undefined;
    const type = String(info?.type ?? 'normal').toLowerCase();
    const length = view?.chat?.length;
    if (info?.commit === false || !['normal', 'swipe', 'regenerate'].includes(type) || !isInt(length)) return undefined;
    // The chat holds the reply being swiped, so the reply's place is one below its length. `unseen: 1` (new replies): a schedule shift out of sight tells the narrator nothing.
    // `word: 1`, only while one of the Director's own switches is on (read from its parts): the pulse gives way to its request, with `lives: 1` to news of someone you know, with `clues: 1` to a clue
    // (a reply from before clues carries `signs: 1`: a small sign), with `beats: 1` to the beats of the people you know (a reply written with lives before the beats has no beat when re-read),
    // and `talk: 1` with either: someone who cannot talk yet (director/can-talk.js) is given no clue's place, no news to pass on and no word from before (a reply from before is re-read as it was).
    // `catchup: 1` (new replies): a jump of a month or more since the last step is caught up in one line (director/catch-up.js).
    // `live: 4 | 5` with `clues: 1`: how many people's secrets are live (ready's setting, 3 to 5), which the clue is chosen among; three is sent as nothing, as before it was.
    const { secrets, news, lives, live } = settingsOf(view.settings);
    const talk = secrets === true || lives === true ? { talk: 1 } : {};
    const most = Number.isSafeInteger(live) ? Math.min(5, Math.max(3, live)) : 3;
    const clues = secrets === true ? { clues: 1, ...(most !== 3 ? { live: most } : {}) } : {};
    const word = secrets === true || news === true || lives === true ? { word: 1, ...(lives === true ? { lives: 1, beats: 1 } : {}), ...clues, ...talk } : {};
    return { commands: [{ type: PULSE, payload: { at: Math.max(0, length - (type === 'swipe' ? 1 : 0)), age: 1, reach: 3, pulse: 2, unseen: 1, catchup: 1, persona: personaName(), ...word } }] };
}

// A prelude (Story Block registry.isPrelude): the host previews it for the prompt and stores it on the generated reply with the same seed.
const tagged = (fn, extra = {}) => Object.assign(fn, { feature: FEATURE, ...extra });

export const part = {
    features: [{
        id: FEATURE,
        label: 'World pulse',
        describe: 'Before each reply a d20 decides if something small happens around you: an incident, news, a chance meeting, an arrival. One line goes with the reply. Skipped after a rest or a long jump, and in a quiet scene.',
        default: true,
    }],
    commands: { [PULSE]: tagged((ctx, payload) => pulseCommand(ctx, payload), { prelude: true }), [QUIET]: tagged((ctx, payload) => quietCommand(ctx, payload)) },
    context: { parts: [{ feature: FEATURE, static: pulseStatic }] },
    hooks: { beforeGenerate: pulseHook },
    settings: {
        defaults: { mode: 'lively', showUnderReply: false, invents: true },
        reads: { secrets: 'ready.on', news: 'ready.news', lives: 'lives.on', live: 'ready.live' },
        schema: {
            mode: {
                type: 'choice', form: 'segmented', label: 'World pulse', feature: FEATURE,
                options: [{ value: 'off', label: 'Off' }, { value: 'quiet', label: 'Quiet' }, { value: 'lively', label: 'Lively' }],
                help: 'Off: nothing. Quiet: small background touches only. Lively: rumours, meetings, arrivals and schedule shifts too.',
            },
            invents: { type: 'bool', label: 'Pulse invents events (model)', help: 'On: the note asks the narrator to invent one small event from the people and threads in play. Off: fixed lines.', feature: FEATURE },
            showUnderReply: { type: 'bool', label: 'Show the roll under replies', help: 'Off: only the game screen shows it (spoilers).', feature: FEATURE },
        },
    },
};
