// Story Suite v2: what the reader does on the Prompts and card page, over the prompt host: save, reset or keep a block's text, and change the play card's
// fields. Each returns { ok: true } or { ok: false, message }. A change applies from the next reply.

import { setCardField } from './card-fields.js';
import { addCustomField, removeCustomField, updateCustomField } from './card-custom.js';
import { moveCardField } from './card-order.js';

/** The longest override kept. */
const MAX = 20000;

/**
 * `set(id, text, scope)`: 'chat' keeps the all-chats text under it; 'global' also drops this chat's own text, which would hide what was just saved.
 * `reset(id, scope)`: 'chat' takes only this chat's text away; 'global' both, so the built-in text is sent. `keep(id, scope)`: Keep mine.
 */
export function createPromptActions(host) {
    const run = action => {
        try {
            host.registry();
            const answer = action();
            return answer?.error ? { ok: false, message: answer.error } : { ok: true };
        } catch (error) {
            return { ok: false, message: String(error?.message ?? error) };
        }
    };
    const dropChat = id => { if (host.overrides('chat')[id]) host.store.reset(id, 'chat'); };
    // A change to an own field also drops the texts written over its line: the field's id may be used again.
    const drop = id => { dropChat(`card.${id}`); host.store.reset(`card.${id}`, 'global'); };
    const card = (made, then) => {
        if (made.error) return made;
        host.writeCard(made.setting);
        then?.();
        return null;
    };
    return Object.freeze({
        set: (id, text, scope = 'global') => run(() => {
            host.store.set(id, String(text ?? '').slice(0, MAX), scope);
            if (scope === 'global') dropChat(id);
        }),
        reset: (id, scope = 'global') => run(() => {
            host.store.reset(id, scope);
            if (scope === 'global') dropChat(id);
        }),
        keep: (id, scope = 'global') => run(() => host.store.keep(id, scope)),
        cardToggle: (id, on) => run(() => card({ setting: setCardField(host.card(), id, on) })),
        cardMove: (id, to) => run(() => card({ setting: moveCardField(host.card(), id, to) })),
        cardAdd: value => run(() => card(addCustomField(host.card(), value))),
        cardEdit: (id, value) => run(() => card(updateCustomField(host.card(), id, value), () => drop(id))),
        cardRemove: id => run(() => card({ setting: removeCustomField(host.card(), id) }, () => drop(id))),
    });
}
