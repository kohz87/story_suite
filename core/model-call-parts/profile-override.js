// The extra request fields of a Connection Manager profile call: less thinking and a label, kept on top of the owner's own preset values.

import { CALL_HEADER, effortFor } from './call-kind.js';

// SillyTavern forwards `reasoning_effort` to a Custom (OpenAI-compatible) endpoint only for a few model names, so the value also goes in
// the preset's "include in body" text, where it always reaches the endpoint, as the word a provider reads ('min' is SillyTavern's own word).
const WIRE = Object.freeze({ min: 'minimal', low: 'low' });
const OWN_THINKING = /^(reasoning_effort|reasoning|thinking|thinking_budget|enable_thinking|include_reasoning|chat_template_kwargs)$/i;

/** The owner's own text for a preset key, as SillyTavern sends it (the preset's value, else the live setting; macros filled), or null when it cannot be read. */
function ownText(ctx, profile, key) {
    if (!profile.preset) return '';   // no preset: SillyTavern sends none of the preset's fields
    const preset = ctx.getPresetManager('openai').getCompletionPresetByName(profile.preset);
    if (!preset) return '';
    const live = ctx.chatCompletionSettings ?? {};
    const source = Object.hasOwn(preset, 'chat_completion_source') ? preset.chat_completion_source : live.chat_completion_source;
    if (source !== 'custom') return '';   // SillyTavern only sends them for the Custom source
    const raw = Object.hasOwn(preset, key) ? preset[key] : live[key];
    const text = typeof raw === 'string' ? raw : '';
    if (!text.trim()) return '';
    if (typeof ctx.substituteParams === 'function') return String(ctx.substituteParams(text));
    return text.includes('{{') ? null : text;
}

/** The text as SillyTavern reads it (a list of objects or one object) → one plain object, or null when it cannot be read. */
function ownObject(ctx, text) {
    if (text === null) return null;
    if (!text.trim()) return {};
    // SillyTavern keeps its libraries on the global (SillyTavern.libs), not on getContext()
    const parse = ctx.libs?.yaml?.parse ?? globalThis.SillyTavern?.libs?.yaml?.parse;
    if (typeof parse !== 'function') return null;
    const out = {};
    const value = parse(text);
    if (Array.isArray(value)) value.forEach(item => { if (item && typeof item === 'object' && !Array.isArray(item)) Object.assign(out, item); });
    else if (value && typeof value === 'object') Object.assign(out, value);
    else return null;
    return out;
}

function read(ctx, profile, key) {
    try { return ownObject(ctx, ownText(ctx, profile, key)); } catch { return null; }
}

/**
 * The fifth argument of ConnectionManagerRequestService.sendRequest for a Custom (OpenAI-compatible) profile, or undefined when there is nothing safe
 * to add (another kind of profile, or the owner's own text cannot be read: then nothing of theirs is replaced). `kind` is one of the call kinds.
 */
export function profileOverride(ctx, profile, { role = '', kind = 'other' } = {}) {
    try {
        const api = ctx?.CONNECT_API_MAP?.[profile?.api];
        if (!api || api.selected !== 'openai' || api.source !== 'custom') return undefined;
        const out = {};
        const headers = read(ctx, profile, 'custom_include_headers');
        if (headers && !Object.keys(headers).some(name => name.toLowerCase() === CALL_HEADER.toLowerCase())) {
            out.custom_include_headers = JSON.stringify({ ...headers, [CALL_HEADER]: kind });
        }
        const body = read(ctx, profile, 'custom_include_body');
        if (body && !Object.keys(body).some(name => OWN_THINKING.test(name))) {
            const effort = WIRE[effortFor(role)];
            out.custom_include_body = JSON.stringify({ ...body, reasoning_effort: effort });
            out.reasoning_effort = effort;
        }
        return Object.keys(out).length ? out : undefined;
    } catch {
        return undefined;
    }
}
