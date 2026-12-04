/* Named appearance forms: normalising, formatting, parsing and looking one up by name. A form's `body` is 'same' (only what it changes on the
   person's own body: a tail, wings) or 'own' (a different body described in full: a dragon); a row without one keeps none here (the model reads
   it, ./canonical.js). A part of appearance-model.js. */
import { APPEARANCE_FORM_LIMIT, appearanceText, clean, formKey, formState } from '../appearance-text.js';

const BODY_TAG = /^(.*?)\s*\((same|own)\s+body\)\s*$/i;
const bodyOf = value => {
    const word = String(value ?? '').trim().toLowerCase().replace(/\s+body$/, '');
    return word === 'same' || word === 'own' ? word : '';
};

export function normalizeAppearanceForms(value, { updates = false } = {}) {
    const source = Array.isArray(value)
        ? value
        : (value && typeof value === 'object'
            ? Object.entries(value).map(([name, form]) => form && typeof form === 'object' ? { name, ...form } : { name, appearance: form })
            : []);
    const forms = [];
    for (const raw of source) {
        if (!raw || typeof raw !== 'object') continue;
        const name = clean(raw.name ?? raw.form ?? raw.formName ?? raw.form_name, 120);
        const appearance = appearanceText(raw.appearance ?? raw.description ?? raw.visual ?? raw.value);
        if (!name || !appearance) continue;
        const body = bodyOf(raw.body);
        const entry = body ? { name, appearance, body } : { name, appearance };
        if (updates) {
            entry.state = formState(raw.state ?? raw.appearanceState ?? raw.appearance_state);
            entry.reason = clean(raw.reason ?? raw.appearanceReason ?? raw.appearance_reason, 500);
        }
        const index = forms.findIndex(item => formKey(item.name) === formKey(name));
        if (index >= 0) forms[index] = entry;
        else forms.push(entry);
        if (forms.length >= APPEARANCE_FORM_LIMIT) break;
    }
    return forms;
}

// "Ephemeral-tail (same body) | a six-foot tail …" / "Azure Dragon (own body) | …"; a row without the tag is 'own'.
export function formatAppearanceForms(value) {
    return normalizeAppearanceForms(value).map(form => `${form.name} (${form.body || 'own'} body) | ${form.appearance}`).join('\n');
}
export function parseAppearanceFormsText(value) {
    const lines = String(value ?? '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (lines.length > APPEARANCE_FORM_LIMIT) throw new Error(`Appearance forms are limited to ${APPEARANCE_FORM_LIMIT}.`);
    const forms = [];
    const keys = new Set();
    for (const line of lines) {
        const split = line.indexOf('|');
        if (split <= 0) throw new Error('Each appearance form must use: Form name | Description');
        const tagged = BODY_TAG.exec(line.slice(0, split).trim());
        const name = clean(tagged ? tagged[1] : line.slice(0, split), 120);
        const appearance = appearanceText(line.slice(split + 1));
        const key = formKey(name);
        if (!name || !appearance) throw new Error('Each appearance form needs both a name and description.');
        if (!key || keys.has(key)) throw new Error(`Duplicate appearance form: ${name}`);
        keys.add(key);
        forms.push({ name, appearance, body: tagged ? tagged[2].toLowerCase() : 'own' });
    }
    return forms;
}
export function appearanceFormByName(npc = {}, name = '') {
    const key = formKey(name);
    if (!key) return null;
    return normalizeAppearanceForms(npc.appearanceForms ?? npc.appearance_forms).find(form => formKey(form.name) === key) || null;
}
