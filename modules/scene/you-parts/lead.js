// The Condition line's first words: the reader's wounds and strain, which the Skills module keeps, lead the free condition text ("wounded, tired;
// left boot soaked"). With Skills off or absent the text is left as it is. Pure apart from the ask.

import { conditionLead } from '../../skills/condition-lead.js';

/** The reader's condition view (`skills.condition`) as `source` answers it (a query's tools or a tail's view), or null. */
export function leadOf(source) {
    try {
        if (typeof source?.query !== 'function' || source.hasQuery?.('skills.condition') === false) return null;
        return source.query('skills.condition', {}) ?? null;
    } catch {
        return null;
    }
}

/** `text` with the wounds and strain of the view `lead` in front of it (unchanged with no view). */
export function leadCondition(lead, text) {
    return lead ? conditionLead({ wounds: lead.wounds.stage, strain: lead.strain.stage, text }) : text;
}
