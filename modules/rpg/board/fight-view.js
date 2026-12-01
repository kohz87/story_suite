// The fight kind's `view(state, setup, steps, preview, choosers)`: FIGHT_SHAPE for the Fight tab, built on the Combat Rules v1 engine's record (board/fight-view-v1.js).
// `result` rides along unchanged (the page's own Auto and note read it from `current().view`); a fight's is the settle envelope, which has the `stop` Auto reads.
import { v1View } from './fight-view-v1.js';

// The heroes asked for a choice: the ones the reader may choose for (their own and everyone travelling with them), the rest play on Auto. With none
// of them standing, every hero stays listed, so a pick is refused with the policy's own sentence.
function askedOf(view, choosers) {
    const mine = Array.isArray(choosers) ? view.actors.filter(actor => choosers.includes(actor.id)) : [];
    if (!mine.length) return view;
    return { ...view, actors: mine, actor: { id: mine[0].id, stance: mine[0].stance, groups: mine[0].groups } };
}

/** `preview` = what the kind's `play` answered; `choosers` = the actor ids the reader may choose for. */
export function fightView(state, setup, steps, preview, choosers = null) {
    return { ...askedOf(v1View(state, setup, steps, preview.view.result, preview.result?.paid), choosers), result: preview.result };
}
