/* The reader's own Refresh (merge option reasonFromWindow): a look `change` the answer gave without its reason is given one before the merge
   reads it, on a copy of the answer. Every gate after that is the one a quoted reason meets. */
import { durableSeedGrounded } from '../core/core-mechanics.js';
import { appearanceText, clean, formState } from './appearance-text.js';

const UNSELECTED = ['unknown', 'unspecified', 'clear'];
const isChange = value => formState(value) === 'change';

/** The reason for one changed look: the answer's own evidence for that field, else the new text itself when the window grounds it; '' otherwise. */
function windowReason(row, field, incoming, context) {
    const said = (row.evidence ?? row.profileEvidence ?? row.profile_evidence)?.[field];
    const quoted = clean([said].flat().filter(item => typeof item === 'string').join(' ').replace(/\[m\d+\]/gi, ' '), 500);
    if (quoted) return quoted;
    const text = appearanceText(incoming);
    return text && durableSeedGrounded(text, context) ? clean(text, 500) : '';
}

function reasonedForm(form, context) {
    if (!form || typeof form !== 'object' || !isChange(form.state ?? form.appearanceState ?? form.appearance_state)) return form;
    if (clean(form.reason ?? form.appearanceReason ?? form.appearance_reason, 500)) return form;
    // (a form has no evidence list of its own)
    const reason = windowReason({}, '', form.appearance ?? form.description ?? form.visual ?? form.value, context);
    return reason ? { ...form, reason } : form;
}

function reasonedRow(row, context) {
    if (!row || typeof row !== 'object') return row;
    const out = { ...row };
    if (isChange(row.overallAppearanceState ?? row.overall_appearance_state) && !clean(row.overallAppearanceReason ?? row.overall_appearance_reason, 500)) {
        const reason = windowReason(row, 'overallAppearance', row.overallAppearance ?? row.overall_appearance, context);
        if (reason) out.overallAppearanceReason = reason;
    }
    const unselected = UNSELECTED.includes(String(row.currentFormState ?? row.current_form_state ?? '').trim().toLowerCase());
    const given = row.appearanceReason ?? row.appearance_reason ?? (unselected ? row.currentFormReason ?? row.current_form_reason : '');
    if (isChange(row.appearanceState ?? row.appearance_state) && !clean(given, 500)) {
        const reason = windowReason(row, 'appearance', row.appearance, context);
        if (reason) out.appearanceReason = reason;
    }
    for (const key of ['appearanceForms', 'appearance_forms']) if (Array.isArray(row[key])) out[key] = row[key].map(form => reasonedForm(form, context));
    return out;
}

export function reasonLooksFromWindow(scanResult, context = '') {
    // (without a window every text would count as grounded)
    if (!scanResult || typeof scanResult !== 'object' || !String(context || '').trim()) return scanResult;
    const out = { ...scanResult };
    for (const key of ['npcs', 'profileUpdates', 'profile_updates']) if (Array.isArray(out[key])) out[key] = out[key].map(row => reasonedRow(row, context));
    return out;
}
