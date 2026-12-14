// Story Director v2, tracker part (note): builds the Director's static prompt text.

import { blockText } from '../../../../core/prompt-blocks/block-text.js';
import { TRACKER_PROMPT_BLOCKS } from '../prompt-blocks.js';

// The Director's rules, who knows what, the breathing rule and the Pacing paragraph are prompt blocks (../prompt-blocks.js): the reader may edit them.
// The date rule is in the rules block, not in a grammar line, so it is said while the threads feature is off too.
const text = id => blockText(TRACKER_PROMPT_BLOCKS, id);

/**
 * The Director's part of the static prompt: no names, counts, times or dice. The same bytes for one
 * set of modules. `threads: false` leaves out the Pacing paragraph, which belongs to the feature
 * `story-director.threads` (the module hands it to the host as a context part under that feature, so
 * it is sent only while the feature is on). `fights` no longer changes it: the encounter field is in the beat grammar.
 * `calendarRule` (calendar-settings.js calendarRule) is the one line a custom calendar without weekdays adds: the world's own month
 * names and no real-world day or month names. The calendar is a setting, so the line is the same every reply of a story.
 */
export function staticText({ threads = true, calendarRule = '' } = {}) {
    return [text('story-director.rules'), calendarRule, text('story-director.who-knows'), text('story-director.breathe'), threads ? text('story-director.pacing.threads') : ''].filter(Boolean).join('\n');
}

/** The Pacing paragraph (a due item comes in only where it fits), the feature `story-director.threads`' own. */
export const pacingText = () => text('story-director.pacing.threads');
