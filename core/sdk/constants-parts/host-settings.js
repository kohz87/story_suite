// The host's own settings: their defaults and their schema.

import { MAX_CHANGE_LINES } from './limits.js';

export const HOST_SETTINGS_DEFAULTS = Object.freeze({ tailBudget: 1500, contextShare: 40, maxChangeLines: MAX_CHANGE_LINES, callQueue: true, keepRecentBlocks: true, font: 'nunito', textSize: '100', sendPending: true, quickConnection: '', backgroundConnection: '', trackerOn: false, trackerItems: false, trackerConnection: '', sealHistory: true });
export const HOST_SETTINGS_SCHEMA = Object.freeze({
    tailBudget: Object.freeze({
        type: 'int', min: 100, max: 20000, label: 'Notes per reply (tokens)',
        help: 'The most Story Suite adds to the end of each reply\'s prompt, about four characters a token.',
    }),
    contextShare: Object.freeze({
        type: 'int', min: 10, max: 90, label: 'Share of the context (%)',
        help: 'The most of SillyTavern\'s context size (less the reply) Story Suite\'s instructions and notes take together; the rest is left for the conversation. The notes are cut to fit, the instructions never are.',
    }),
    maxChangeLines: Object.freeze({
        type: 'int', min: 10, max: 1000, label: 'Change lines per reply',
        help: 'The most change lines one reply may hold; any after them are not used and the Problems list says so.',
    }),
    callQueue: Object.freeze({
        type: 'bool', label: 'Run extra calls one at a time per connection',
        help: 'Story Suite\'s own model calls (Delta\'s scan, the arc planner, Assist) wait for each other when they use the same connection profile. One exception: a call the reply waits on does not wait for a background call already running, so those two can run at once (a server that answers one request at a time takes them in turn). Calls on different profiles still go side by side.',
    }),
    // keep-blocks.js: the history keeps the narrator's own change blocks on its two newest replies (default on).
    keepRecentBlocks: Object.freeze({
        type: 'bool', label: 'Keep the last two replies\' change blocks in the prompt',
        help: 'The two newest replies reach the model with the change block the narrator wrote for them, so it sees its own recent blocks. Older replies lose theirs as before. On by default. Adds about 0.7-3k characters to each prompt (measured live); no extra call. A `+` line it copies from those blocks is not applied again unless the story shows it happening again.',
    }),
    // core/turn/seal-idle.js: older replies are sealed at a quiet moment after a reply (docs/dev/saves-and-persist.md "Sealed history").
    sealHistory: Object.freeze({
        type: 'bool', label: 'Tidy old story history',
        help: 'Once a chat reaches 75 replies, the story changes of replies older than the last 50 are folded into one saved starting point at a quiet moment, at most once every 25 replies. Their text and summaries stay; deleting or editing one no longer changes the story. Long chats get a third or more smaller, and deleting an old reply takes a few seconds instead of up to half a minute. Off: every reply is kept step by step.',
    }),
    // The Models page's two roles (core/model-call/connection-for.js): '' is the chat's connection. Story is always the chat's.
    quickConnection: Object.freeze({
        type: 'profile', label: 'Quick helpers connection',
        help: 'The connection for the short calls a reply waits on: the check roll before the reply and the set-up of a story interaction. Cast moves use it too, in the background. Same as chat: the chat\'s connection.',
    }),
    backgroundConnection: Object.freeze({
        type: 'profile', label: 'Background connection',
        help: 'The connection for work no reply waits on: arc plans and the NPC State scan. Same as chat: the chat\'s connection.',
    }),
    // A separate model keeps the people notes (core/tracker/, modules/assist/tracker.js).
    trackerOn: Object.freeze({
        type: 'bool', label: 'A separate model keeps the people notes',
        help: 'After each reply the Tracking connection writes the NPC State notes, inner chatter and choices, and the story model is no longer asked for them. One extra model call per reply. Off by default.',
    }),
    trackerItems: Object.freeze({
        type: 'bool', label: 'The separate model keeps items, mounts and the map too',
        help: 'With the switch above on: the Tracking connection also writes what is gained, used, worn, moved and stored, what mounts and carts do, and what new places are and where they lie. Coins, and where the scene is, stay with the story model. Off by default.',
    }),
    trackerConnection: Object.freeze({
        type: 'profile', label: 'Tracking connection',
        help: 'The connection that keeps the people notes when that switch is on. Same as chat: the chat\'s connection.',
    }),
    // Story Suite's look: the font and the text size, for every Story Suite screen.
    font: Object.freeze({
        type: 'choice', label: 'Font', options: Object.freeze([
            Object.freeze({ value: 'nunito', label: 'Nunito (soft and round)' }),
            Object.freeze({ value: 'theme', label: 'Your theme\'s font' }),
        ]),
        help: 'Nunito comes with Story Block, so it looks the same offline and with "Forbid external media" on. "Your theme\'s font" uses the font SillyTavern\'s theme sets.',
    }),
    // The size of Story Suite's own text (view/theme.js textSizeOf, view/size.css): Normal adds nothing.
    textSize: Object.freeze({
        type: 'choice', form: 'segmented', label: 'Text size', options: Object.freeze([
            Object.freeze({ value: '100', label: 'Normal' }),
            Object.freeze({ value: '110', label: '110%' }),
            Object.freeze({ value: '120', label: '120%' }),
        ]),
        help: 'Makes the text in Story Suite\'s panels bigger: the Game view, cards, dialogs and these settings. Your SillyTavern chat text keeps its own size (SillyTavern\'s User Settings → Font scale).',
    }),
    // The "Send pending" note above the message box: read only by the old view's note (removed at B4-4), so the row has no effect now.
    sendPending: Object.freeze({
        type: 'bool', label: 'Send pending note',
        help: 'Shows a small note above the message box when a Send could not go yet (the story is still finishing, or a start is holding it), and sends your text once by itself when the story is free. It never changes what you typed.',
    }),
});
