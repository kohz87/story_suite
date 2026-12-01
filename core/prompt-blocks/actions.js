// Story Suite v2: what the reader does on the Prompts and card page, over the prompt host: save, reset or keep a block's text, and change the play card's
// fields. Each returns { ok: true } or { ok: false, message }. A change applies from the next reply.

import { setCardField } from './card-fields.js';
import { addCustomField, readCustomFields, removeCustomField, updateCustomField } from './card-custom.js';
import { moveCardField } from './card-order.js';

/** The longest override kept. */
const MAX = 20000;

/**
 * `set(id, text, scope)`: 'chat' keeps the all-chats text under it; 'global' also drops this chat's own text, which would hide what was just saved.
 * `reset(id, scope)`: 'chat' takes this chat's own entry away; when this chat has none and an all-chats text applies, it sets this chat back to the
 * built-in text. 'global' drops both, so the built-in text is sent. `keep(id, scope)`: Keep mine.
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
    // Removing an own field, or changing what to keep, drops the texts written over its line (a removed field's id may be used again); a rename keeps them.
    const drop = id => { dropChat(`card.${id}`); host.store.reset(`card.${id}`, 'global'); };
    const card = (made, then) => {
        if (made.error) return made;
        host.writeCard(made.setting);
        then?.();
        return null;
    };
    const keepOf = id => readCustomFields(host.card()).find(item => item.id === id)?.keep;
    return Object.freeze({
        set: (id, text, scope = 'global') => run(() => {
            host.store.set(id, String(text ?? '').slice(0, MAX), scope);
            if (scope === 'global') dropChat(id);
        }),
        reset: (id, scope = 'global') => run(() => {
            if (scope === 'chat' && !host.overrides('chat')[id] && host.overrides('global')[id]) {
                host.store.set(id, host.registry().get(id).text, 'chat');
                return;
            }
            host.store.reset(id, scope);
            if (scope === 'global') dropChat(id);
        }),
        keep: (id, scope = 'global') => run(() => host.store.keep(id, scope)),
        cardToggle: (id, on) => run(() => card({ setting: setCardField(host.card(), id, on) })),
        cardMove: (id, to) => run(() => card({ setting: moveCardField(host.card(), id, to) })),
        cardAdd: value => run(() => card(addCustomField(host.card(), value))),
        cardEdit: (id, value) => run(() => {
            const before = keepOf(id);
            return card(updateCustomField(host.card(), id, value), () => { if (keepOf(id) !== before) drop(id); });
        }),
        cardRemove: id => run(() => card({ setting: removeCustomField(host.card(), id) }, () => drop(id))),
    });
}
