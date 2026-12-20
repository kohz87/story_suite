// After a reply, with the switch on: asks for a draw when the story day is another than at the last one. A Re-read draws again only where the reply had a draw
// (whatever the switch says now) or is the chat's last, so reading an old reply again never puts a draw in the middle of the story.

import { slotValue } from '../../../core/slot.js';
import { personaName } from '../../time/tracker/initiative.js';
import { DRAW } from './command.js';

const DAY = 1440;

export function livesHook(view, info = {}) {
    const on = view.settings()?.on === true;
    const reread = info.type === 'reread';
    if (!on && !reread) return undefined;
    const minutes = view.state?.domains?.director?.time?.minutes;
    if (!Number.isSafeInteger(minutes)) return undefined;
    const now = slotValue(view.state.domains.lives?.now);
    if (now && Math.floor(minutes / DAY) === now.day) return undefined;
    if (reread) {
        const had = (Array.isArray(info.previous) ? info.previous : []).some(receipt => receipt?.type === DRAW);
        if (!had && !(on && info.index === view.chat.length - 1)) return undefined;
    }
    return { commands: [{ type: DRAW, payload: { persona: personaName() } }] };
}
