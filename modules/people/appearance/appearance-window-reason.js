/* The reader's own Refresh (merge option reasonFromWindow): a look `change` the answer gave without its reason is given one before the merge
   reads it, on a copy of the answer. Every gate after that is the one a quoted reason meets. */
import { durableSeedGrounded } from '../core/core-mechanics.js';
import { appearanceText, clean, formState } from './appearance-text.js';

const UNSELECTED = ['unknown', 'unspecified', 'clear'];
// When the new text stands in for its own reason, most of its words must be the window's (a stem: the first five letters), not just two of
// them as durableSeedGrounded asks: a look the story did not give stays refused.
const MOSTLY = 0.6;
const COMMON = new Set(['the', 'and', 'with', 'its', 'her', 'his', 'their', 'that', 'this', 'from', 'into', 'for', 'now', 'are', 'was', 'has', 'have', 'who', 'whose', 'but', 'not', 'one', 'all', 'out']);
// (each word once, common words left out: every window holds "the")
const stems = text => [...new Set((String(text || '').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []).filter(word => !COMMON.has(word)).map(word => word.slice(0, 5)))];
// Only the words the new text adds beyond the person's stored looks (`known`) are weighed; a text that adds none passes.
function mostlyFromWindow(text, context, known = '') {
    const held = new Set(stems(known));
    const added = stems(text).filter(stem => !held.has(stem));
    if (!added.length) return true;
    const window = new Set(stems(context));
    return added.filter(stem => window.has(stem)).length / added.length >= MOSTLY;
}
const isChange = value => formState(value) === 'change';

/** The reason for one changed look: the answer's own evidence for that field, else the new text itself when the window grounds it and gave most
 *  of its words; '' otherwise. */
function windowReason(row, field, incoming, context, known = '') {
    const said = (row.evidence ?? row.profileEvidence ?? row.profile_evidence)?.[field];
    const quoted = clean([said].flat().filter(item => typeof item === 'string').join(' ').replace(/\[m\d+\]/gi, ' '), 500);
    if (quoted) return quoted;
    const text = appearanceText(incoming);
    return text && durableSeedGrounded(text, context) && mostlyFromWindow(text, context, known) ? clean(text, 500) : '';
}

function reasonedForm(form, context, known) {
    if (!form || typeof form !== 'object' || !isChange(form.state ?? form.appearanceState ?? form.appearance_state)) return form;
    if (clean(form.reason ?? form.appearanceReason ?? form.appearance_reason, 500)) return form;
    // (a form has no evidence list of its own)
    const reason = windowReason({}, '', form.appearance ?? form.description ?? form.visual ?? form.value, context, known);
    return reason ? { ...form, reason } : form;
}

function reasonedRow(row, context, npcs) {
    if (!row || typeof row !== 'object') return row;
    const known = knownLooks(row, npcs);
    const out = { ...row };
    if (isChange(row.overallAppearanceState ?? row.overall_appearance_state) && !clean(row.overallAppearanceReason ?? row.overall_appearance_reason, 500)) {
        const reason = windowReason(row, 'overallAppearance', row.overallAppearance ?? row.overall_appearance, context, known);
        if (reason) out.overallAppearanceReason = reason;
    }
    const unselected = UNSELECTED.includes(String(row.currentFormState ?? row.current_form_state ?? '').trim().toLowerCase());
    const given = row.appearanceReason ?? row.appearance_reason ?? (unselected ? row.currentFormReason ?? row.current_form_reason : '');
    if (isChange(row.appearanceState ?? row.appearance_state) && !clean(given, 500)) {
        const reason = windowReason(row, 'appearance', row.appearance, context, known);
        if (reason) out.appearanceReason = reason;
    }
    for (const key of ['appearanceForms', 'appearance_forms']) if (Array.isArray(row[key])) out[key] = row[key].map(form => reasonedForm(form, context, known));
    return out;
}

// The stored look texts of the person a row is about (by id, else by name): body, current look and every form.
function knownLooks(row, npcs) {
    const id = String(row.id ?? '').trim();
    const name = String(row.name ?? '').trim().toLowerCase();
    const npc = (Array.isArray(npcs) ? npcs : []).find(item => (id && item?.id === id) || (!id && name && String(item?.name ?? '').trim().toLowerCase() === name));
    if (!npc) return '';
    return [npc.overallAppearance, npc.appearance, npc.unclassifiedAppearance, ...(Array.isArray(npc.appearanceForms) ? npc.appearanceForms.map(form => form?.appearance) : [])].filter(item => typeof item === 'string').join(' ');
}

/** `npcs`: the people the answer is merged into (their stored looks are not new words). */
export function reasonLooksFromWindow(scanResult, context = '', npcs = []) {
    // (without a window every text would count as grounded)
    if (!scanResult || typeof scanResult !== 'object' || !String(context || '').trim()) return scanResult;
    const out = { ...scanResult };
    for (const key of ['npcs', 'profileUpdates', 'profile_updates']) if (Array.isArray(out[key])) out[key] = out[key].map(row => reasonedRow(row, context, npcs));
    return out;
}
