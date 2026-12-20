// Before a reply, with the switch on: picks at most one secret, sends its request as one kept line and the step that stores it. The text is read from the
// stored person for this one prompt and goes nowhere else. On a Continue nothing is stored; the same request goes again while that reply has not answered it.

import { slotValue } from '../../../core/slot.js';
import { ASK, dayOf } from './ask-command.js';
import { pickSecret } from './pick.js';
import { READY_NOW } from './queries.js';
import { readReady } from './domain.js';
import { secretText, toldIn } from './read.js';
import { clockNow, skipFor } from './skip.js';
import { requestText } from './wording.js';

const request = (state, row, name, continued = false) => {
    const text = secretText(state, row.person, row.note);
    return text ? [{ text: requestText({ name, text, id: row.note, continued }), keep: true }] : [];
};

export function askHook(view, info) {
    if (view.settings()?.on !== true) return undefined;
    const { state } = view;
    const open = () => { try { return view.query('npc.secrets.open', {}) ?? []; } catch { return []; } };   // (no NPC State: nobody)
    if (info?.type === 'continue') {
        const asked = view.query(READY_NOW, {})?.asked;
        return asked ? { lines: request(state, asked, open().find(row => row.person === asked.person)?.name ?? state.domains.people.npcs[asked.person].name ?? '', true) } : undefined;
    }
    if (info?.commit === false) return undefined;
    const people = open();
    const slice = state?.domains?.ready;
    if (!slice && !people.length) return undefined;   // (a story whose people have no pack secrets stores nothing)
    const before = slotValue(slice?.now);
    const at = view.chat.length - (info?.type === 'swipe' ? 1 : 0);
    const skip = skipFor(state, before);
    const pick = skip ? { why: skip } : pickSecret({ people, rows: readReady(slice).rows, turn: (before?.turn ?? 0) + 1, day: dayOf(clockNow(state)), told: toldIn(state) });
    const lines = pick.person ? request(state, pick, pick.name) : [];
    const payload = lines.length ? { at, person: pick.person, note: pick.note } : { at, why: pick.why ?? 'none' };
    return { lines, commands: [{ type: ASK, payload }] };
}
