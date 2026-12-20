// Story Director v2, part **ready** (setting `ready.on`, default off): people tell their pack secrets. Before a reply code picks one person whose next secret
// the story has earned (pick.js) and stores what the reply is asked (ask-command.js); after it settle.js
// writes what became of it. It runs first of the parts.

import { ASK, askCommand } from './ask-command.js';
import { readyDomain } from './domain.js';
import { heldLine } from './held.js';
import { SETTLE, settleCommand, settleHook } from './settle.js';

export const part = {
    domains: { ready: readyDomain },
    commands: { [ASK]: Object.assign((ctx, payload) => askCommand(ctx, payload), { prelude: true }), [SETTLE]: settleCommand },
    kinds: { held: { grammar: '', heads: ['~ held'], apply: heldLine } },
    hooks: { afterCapture: settleHook },
    settings: {
        defaults: { on: false },
        schema: { on: { type: 'bool', label: 'Let people tell their secrets', help: 'On: when someone trusts you enough, the narrator is asked to let one of their pack secrets come out in the reply, one at a time. Needs World events and a pack whose people have secrets. Off: secrets come out only when the narrator thinks of it.' } },
    },
};
