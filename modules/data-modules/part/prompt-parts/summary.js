// Writes one module's state, and every active module's, as plain words for the prompt's tail.
import { activeDefinition, inputsOf } from '../../adapters.js';
import { cutAt } from '../../../../core/text.js';
import { moduleView } from '../views.js';
import { fieldsText } from './field-lines.js';
import { tailRoom } from './tail-room.js';
import { isHolding } from '../../holding/read.js';
import { holdingLine } from '../../holding/tail.js';
import { postRoom } from '../../holding/post-tail.js';

/**
 * One module's state in plain words for the prompt's tail, at most 100 tokens: "Survival — Wessel: hunger 12; fatigue 6."
 */
export function summaryOf(state, module) {
    const definition = activeDefinition(state, module);
    if (!definition) return `${module} — unavailable (damaged or unknown pin).`;
    const view = moduleView(state, { module });
    if (isHolding(definition)) return cutAt(holdingLine(definition, view.chat), (tailRoom(definition) + postRoom(view.chat)) * 4);
    let waiting = '';
    try { const inputs = inputsOf(state, definition); if (definition.timers.some(timer => inputs[timer.clock]?.minutes == null)) waiting = ' Waiting for story time.'; } catch { waiting = ' Waiting.'; }
    const limit = tailRoom(definition) * 4;
    const room = limit - definition.name.length - 4 - waiting.length;
    const body = definition.scope === 'chat' ? fieldsText(definition, view.chat, room)
        : view.characters.map(({ id, name, ...fields }) => `${name}: ${fieldsText(definition, fields, Math.floor(room / view.characters.length) - name.length - 2)}`).join(' | ') || 'no one attached';
    // The host estimates tokens from UTF-16 length; cut on a character boundary within that budget.
    return cutAt(`${definition.name} — ${body}.${waiting}`, limit);
};
const tailLines = state => Object.keys(state?.domains?.dataModules?.active ?? {}).map(module => summaryOf(state, module));

export { tailLines };
