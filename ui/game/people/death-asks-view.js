// The People page's death questions (NPC State's death check could not tell, or was off): "Did Hessa die?" with Mark dead and Not dead.
import { h } from '../../kit/dom.js';

/** The block for `asks` ([{ personId, name, index }]), or null when there are none or `answer(personId, dead)` is not given. */
export function deathAsksBlock(asks, answer) {
    const list = Array.isArray(asks) ? asks : [];
    if (!list.length || typeof answer !== 'function') return null;
    return h('div', { class: 'gasks', dataset: { note: 'death-asks' }, role: 'group', 'aria-label': 'Possible deaths' },
        list.map(ask => h('div', { dataset: { ask: ask.personId } },
            h('p', { class: 'ghint' }, `Did ${ask.name} die? Message #${ask.index} reads like it, but no death was recorded.`),
            h('div', { class: 'gacts' },
                h('button', { type: 'button', class: 'glink', dataset: { answer: 'dead' }, onClick: () => answer(ask.personId, true) }, 'Mark dead'),
                h('button', { type: 'button', class: 'glink', dataset: { answer: 'alive' }, onClick: () => answer(ask.personId, false) }, 'Not dead')))));
}
