// After a reply, with the switch on: asks for a draw when the story day is another than at the last one. A Re-read draws again only where the reply had a draw
// (whatever the switch says now) or is the chat's last, so reading an old reply again never puts a draw in the middle of the story. The draw carries the reply's
// place in the chat (`at`), `beats: 1` (a draw made since the pulse's beats) and `bands: 1` (since the picks spread over time, choose.js); a Re-read gives
// back the ones its earlier draw had, so a reply read again after a middle delete keeps the place it was written at, and one written before stays without them.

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
    const had = reread ? (Array.isArray(info.previous) ? info.previous : []).find(receipt => receipt?.type === DRAW) : undefined;
    if (reread && !had && !(on && info.index === view.chat.length - 1)) return undefined;
    const was = had?.replan?.payload ?? {};
    const marks = had ? { ...(was.beats === 1 ? { beats: 1 } : {}), ...(Number.isSafeInteger(was.at) ? { at: was.at } : {}), ...(was.bands === 1 ? { bands: 1 } : {}) }
        : { beats: 1, ...(Number.isSafeInteger(info.index) ? { at: info.index } : {}), bands: 1 };
    return { commands: [{ type: DRAW, payload: { persona: personaName(), ...marks } }] };
}
