// Story Director v2, part **ready**: people tell their secrets, a pack's or one the story made up (the notebook part's; setting `ready.on`) and world news reaches you (`ready.news`), both off by default. Before
// a reply code picks one secret the story has earned or one world event heard here (pick.js, events.js), sends the request (ask-hook.js, wording.js) and stores
// what the reply is asked (ask-command.js); after it settle.js writes what became of it. It runs first of the parts. NPC State asks director.ready.now what to
// leave to it, and the world pulse gives way to a request.

import { ASK, askCommand } from './ask-command.js';
import { askHook } from './ask-hook.js';
import { readyDomain } from './domain.js';
import { heldLine } from './held.js';
import { newsLine } from './news-line.js';
import { queries } from './queries.js';
import { SETTLE, settleCommand, settleHook } from './settle.js';
import { redactRequest } from './wording.js';
import { hideClue } from '../notebook/clue-line.js';

// The request with a secret at its longest: what the module's own budget grows by while a switch is on.
const REQUEST_TOKENS = 450;

export const part = {
    domains: { ready: readyDomain },
    commands: { [ASK]: Object.assign((ctx, payload) => askCommand(ctx, payload), { prelude: true }), [SETTLE]: settleCommand },
    kinds: { held: { grammar: '', heads: ['~ held'], apply: heldLine }, news: { grammar: '', heads: ['~ news'], apply: newsLine } },
    queries,
    context: { budget: 0, budgetOf: settings => (settings?.on === true || settings?.news === true ? REQUEST_TOKENS : 0) },
    // (what was sent shows neither the asked secret nor the words of a clue or a sign)
    hooks: { beforeGenerate: askHook, afterCapture: settleHook, redactSent: text => hideClue(redactRequest(text)) },
    settings: {
        defaults: { on: false, news: false, live: 3 },
        // (the world pulse's mode: a made-up secret waits for its clues only while the pulse can tell one)
        reads: { pulse: 'pulse.mode' },
        schema: {
            on: { type: 'bool', label: 'Let people tell their secrets', help: 'On: when someone trusts you enough, the narrator is asked to let one of their pack secrets come out in the reply, one at a time. Needs World events and a pack whose people have secrets. Off: secrets come out only when the narrator thinks of it. Small signs may come first, if the world pack has them and the World pulse is on.' },
            news: { type: 'bool', label: 'Let world news reach you', help: 'Now and then a reply brings in news that has reached this place. Needs World events.' },
            // (owner 21 Dec: three to five; notebook/read.js holds anything else to it)
            live: { type: 'int', label: 'Secrets in play at once', help: 'How many people’s secrets the Director keeps ready to come out, 3 to 5. It still brings in at most one a reply.', min: 3, max: 5 },
        },
    },
};
