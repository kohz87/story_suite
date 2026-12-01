// The static prompt lines for the pinned modules.
import { activeDefinition } from '../../adapters.js';
import { moduleGrammar, referenceOf } from '../../grammar.js';
import { isHolding } from '../../holding/read.js';

/** The static lines for the pinned modules (empty without a pin); they change only when a pin does. A long list of values is told once. */
export function grammarFor(state) {
    const active = Object.keys(state?.domains?.dataModules?.active ?? {});
    const seen = new Map();
    const lines = active.map(id => {
        const definition = activeDefinition(state, id);
        // (the holding's post lines are taught in the prompt's tail, once there is a seat: holding/post-tail.js)
        return definition ? moduleGrammar(definition, referenceOf(active, id), { seen, ...(isHolding(definition) ? { without: /^(?:un)?post$/u } : {}) }) : '';
    }).filter(Boolean);
    return lines.length ? `Data modules in this story (write these lines exactly; a refused line changes nothing):\n${lines.join('\n')}` : '';
}
